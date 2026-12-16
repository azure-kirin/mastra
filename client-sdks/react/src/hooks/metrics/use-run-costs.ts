import type { UseQueryResult } from '@tanstack/react-query';
import { useQuery } from '@tanstack/react-query';
import { useMastraClient } from '../../mastra-client-context';

const INPUT_TOKEN_METRIC = 'mastra_model_total_input_tokens';
const OUTPUT_TOKEN_METRIC = 'mastra_model_total_output_tokens';
const GROUP_LIMIT = 1000;

/**
 * The estimated model cost of every run in a thread, by run id, in dollars: one metrics breakdown filtered by the
 * thread and grouped by run. A run whose cost the server could not estimate, or estimated in another unit, is left
 * out rather than counted as free.
 */
export const useRunCosts = ({
  threadId,
  enabled = true,
  refetchInterval = false,
}: {
  threadId: string | undefined;
  enabled?: boolean;
  refetchInterval?: number | false;
}): UseQueryResult<Map<string, number>, Error> => {
  const client = useMastraClient();
  return useQuery({
    queryKey: ['run-costs', threadId],
    enabled: enabled && Boolean(threadId),
    queryFn: async () => {
      const response = await client.getMetricBreakdown({
        name: [INPUT_TOKEN_METRIC, OUTPUT_TOKEN_METRIC],
        aggregation: 'sum',
        groupBy: ['runId', 'name'],
        filters: { threadId },
        limit: GROUP_LIMIT,
      });
      const costs = new Map<string, number>();
      for (const group of response.groups) {
        const runId = group.dimensions.runId;
        if (!runId || group.estimatedCost == null) continue;
        if (group.costUnit && group.costUnit.toLowerCase() !== 'usd') continue;
        costs.set(runId, (costs.get(runId) ?? 0) + group.estimatedCost);
      }
      return costs;
    },
    refetchInterval,
  });
};
