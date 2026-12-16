import type { MastraClient } from '@mastra/client-js';
import { useQueries } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useMastraClient } from '../../mastra-client-context';

type ListTracesLightResponse = Awaited<ReturnType<MastraClient['listTracesLight']>>;
type TraceRoot = ListTracesLightResponse['spans'][number];

/** The trace a run left: where to open it, when it ran and how it ended. */
export interface RunTrace {
  traceId: string;
  startedAt: number;
  endedAt?: number;
  /** How the run ended; `running` while it has not. */
  status: 'success' | 'error' | 'running';
}

export interface RunTraces {
  /** Each run's trace by run id; `null` once the server answered that the run has none, missing while in flight. */
  byRun: Record<string, RunTrace | null | undefined>;
  isLoading: boolean;
}

const time = (value: Date | string | null | undefined): number | undefined => {
  if (value === null || value === undefined) return undefined;
  const at = new Date(value).getTime();
  return Number.isNaN(at) ? undefined : at;
};

/** A trace's root span as a run's outcome: its own status when the server gives one, else its end and error. */
function toRunTrace(root: TraceRoot): RunTrace {
  const endedAt = time(root.endedAt);
  const status = root.status ?? (root.error ? 'error' : endedAt !== undefined ? 'success' : 'running');
  return { traceId: root.traceId, startedAt: time(root.startedAt) ?? 0, endedAt, status };
}

// Stable, so the combined result keeps its identity until a request's data changes.
const combine = (results: Array<UseQueryResult<RunTrace | null>>) => ({
  data: results.map(result => result.data),
  isLoading: results.some(result => result.isLoading),
});

/**
 * The trace of each of several runs (a schedule's runs), one request per run: the traces list filtered by run id. A
 * run still going is read again every few seconds; a finished one is settled and never read again.
 */
export const useRunTraces = ({
  runIds,
  enabled = true,
}: {
  runIds: readonly string[];
  enabled?: boolean;
}): RunTraces => {
  const client = useMastraClient();
  const { data, isLoading } = useQueries({
    queries: runIds.map(runId => ({
      queryKey: ['run-trace', runId],
      enabled,
      queryFn: async (): Promise<RunTrace | null> => {
        const response = await client.listTracesLight({
          filters: { runId },
          pagination: { page: 0, perPage: 5 },
        });
        const root = response.spans.find(span => !span.parentSpanId) ?? response.spans[0];
        return root ? toRunTrace(root) : null;
      },
      staleTime: (query: { state: { data?: RunTrace | null } }) =>
        query.state.data && query.state.data.status !== 'running' ? Infinity : 0,
      refetchInterval: (query: { state: { data?: RunTrace | null } }) =>
        query.state.data?.status === 'running' ? 5_000 : false,
    })),
    combine,
  });
  return useMemo(() => {
    const byRun: RunTraces['byRun'] = {};
    runIds.forEach((runId, index) => {
      byRun[runId] = data[index];
    });
    return { byRun, isLoading };
  }, [runIds, data, isLoading]);
};
