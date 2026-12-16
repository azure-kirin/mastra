import type { GetWorkflowResponse, ListSchedulesResponse, ListWorkflowRunCountsResponse } from '@mastra/client-js';

const workflow = (name: string, description: string): GetWorkflowResponse => ({
  name,
  description,
  stepGraph: [],
  inputSchema: '{}',
  outputSchema: '{}',
  stateSchema: '{}',
  steps: {},
  allSteps: {},
});

/** What `GET /api/workflows` answers: the registered workflows by registry key. */
export const listedWorkflows: Record<string, GetWorkflowResponse> = {
  prdFixProduct: workflow('prd-fix-product', 'Bug pipeline'),
  engRunner: workflow('eng-runner', 'Long running ticket shipper'),
};

export const noWorkflows: Record<string, GetWorkflowResponse> = {};

/** Server-aggregated counts, keyed by registry key, as `GET /api/workflows/run-counts` answers. */
export const runCounts: ListWorkflowRunCountsResponse = {
  prdFixProduct: { running: 0, suspended: 2 },
  engRunner: { running: 3, suspended: 0 },
};

/** A project with no workflows can still hold schedules: an agent's. */
export const agentSchedules: ListSchedulesResponse = {
  schedules: [
    {
      id: 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
      agentId: 'agent',
      threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
      resourceId: 'agent',
      prompt: 'Look up the latest SPCX stock price.',
      cron: '* * * * *',
      status: 'active',
      nextFireAt: 1_796_981_580_000,
      createdAt: 1_796_981_420_656,
      updatedAt: 1_796_981_420_656,
    },
  ],
};
