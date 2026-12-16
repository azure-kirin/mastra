import type { AgentSchedule, ListScheduleTriggersResponse, SerializedRouteResponse } from '@mastra/client-js';

type ListTracesLightResponse = SerializedRouteResponse<'GET /observability/traces/light'>;
type GetMetricBreakdownResponse = SerializedRouteResponse<'POST /observability/metrics/breakdown'>;
type ThreadResponse = SerializedRouteResponse<'GET /memory/threads/:threadId'>;

/** The agent schedule the SPCX thread started, two runs in, as the API serves it. */
export const SCHEDULE_ID = 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f';
export const THREAD_ID = 'b4798366-ddaf-4e34-af5c-dfeb55581bf6';
export const NOW = Date.parse('2026-12-11T09:32:10.000Z');
export const RUN_1 = '0d9b95ea-8d20-4842-9b4c-95ea3f67129a';
export const RUN_2 = 'a4ec9ec8-5718-4894-a811-8bb0fa254ee6';
export const TRACE_1 = '79b4e0df6a49f64510da5b4faaea9f36';
export const TRACE_2 = '138b7ae0c6dac52286f9fbca76ec1612';
export const PROMPT =
  "Look up the latest SpaceX (Nasdaq: SPCX) stock price and report it in one short line: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.";

export const runningSchedule: AgentSchedule = {
  id: SCHEDULE_ID,
  agentId: 'agent',
  threadId: THREAD_ID,
  resourceId: 'agent',
  prompt: PROMPT,
  cron: '* * * * *',
  status: 'active',
  nextFireAt: NOW + 50_000,
  lastFireAt: NOW - 10_000,
  createdAt: NOW - 110_000,
  updatedAt: NOW - 10_000,
};

export const pausedSchedule: AgentSchedule = { ...runningSchedule, status: 'paused', nextFireAt: NOW - 20_000 };

/** Two runs, newest first; the server sends no `run` for an agent schedule, only that each fire started one. */
export const twoRuns: ListScheduleTriggersResponse = {
  triggers: [
    {
      id: 'b0e6029f-e521-4346-9a5a-14763176b69d',
      scheduleId: SCHEDULE_ID,
      runId: RUN_2,
      scheduledFireAt: NOW - 10_000,
      actualFireAt: NOW - 10_000,
      outcome: 'succeeded',
      triggerKind: 'schedule-fire',
    },
    {
      id: 'f340dab9-499b-4510-a523-4556f5ada13d',
      scheduleId: SCHEDULE_ID,
      runId: RUN_1,
      scheduledFireAt: NOW - 70_000,
      actualFireAt: NOW - 70_000,
      outcome: 'succeeded',
      triggerKind: 'schedule-fire',
    },
  ],
};

/** The second fire failed before it started a run: no run id, so no trace and no cost. */
const [newest, oldest] = twoRuns.triggers;
const { runId: _never, ...failedFire } = newest;
export const secondFailed: ListScheduleTriggersResponse = {
  triggers: [{ ...failedFire, outcome: 'failed', error: 'Thread is missing' }, oldest],
};

const root = (traceId: string, runId: string, startedAt: number, endedAt: number) => ({
  traceId,
  spanId: `${traceId}-root`,
  name: "agent run: 'agent'",
  spanType: 'agent_run' as const,
  isEvent: false,
  startedAt: new Date(startedAt).toISOString(),
  endedAt: new Date(endedAt).toISOString(),
  status: 'success' as const,
  metadata: { runId },
  createdAt: new Date(startedAt).toISOString(),
  updatedAt: new Date(endedAt).toISOString(),
});

/** Each run's trace, by run id, as `GET /observability/traces/light?runId=` answers. */
export const tracesByRun: Record<string, ListTracesLightResponse> = {
  [RUN_1]: { spans: [root(TRACE_1, RUN_1, NOW - 69_995, NOW - 66_575)] },
  [RUN_2]: { spans: [root(TRACE_2, RUN_2, NOW - 9_997, NOW - 7_322)] },
};

/** One run's cost, as the breakdown reports it. */
export const costGroup = (runId: string, estimatedCost: number): GetMetricBreakdownResponse['groups'][number] => ({
  dimensions: { runId, name: 'mastra_model_total_input_tokens' },
  value: 1,
  estimatedCost,
  costUnit: 'USD',
});

/** The thread's run costs (input and output tokens of each run). */
export const runCosts: GetMetricBreakdownResponse = {
  groups: [
    {
      dimensions: { runId: RUN_1, name: 'mastra_model_total_input_tokens' },
      value: 52859,
      estimatedCost: 0.105718,
      costUnit: 'USD',
    },
    {
      dimensions: { runId: RUN_1, name: 'mastra_model_total_output_tokens' },
      value: 309,
      estimatedCost: 0.00309,
      costUnit: 'USD',
    },
    {
      dimensions: { runId: RUN_2, name: 'mastra_model_total_input_tokens' },
      value: 70098,
      estimatedCost: 0.140196,
      costUnit: 'USD',
    },
    {
      dimensions: { runId: RUN_2, name: 'mastra_model_total_output_tokens' },
      value: 352,
      estimatedCost: 0.00352,
      costUnit: 'USD',
    },
  ],
};

export const spcxThread: ThreadResponse = {
  id: THREAD_ID,
  resourceId: 'agent',
  title: 'SPCX stock price now and recurring every-minute updates',
  createdAt: new Date(NOW - 120_000).toISOString(),
  updatedAt: new Date(NOW - 10_000).toISOString(),
};
