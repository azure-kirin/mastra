import type { AgentSchedule, ListSchedulesResponse } from '@mastra/client-js';
import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { manualRunRecorded, useStreamPrincipleFeature } from '../stream-principle';
import { server } from '@/test/msw-server';
import { renderHookWithProviders, TEST_BASE_URL } from '@/test/render';

const THREAD_ID = 'b4798366-ddaf-4e34-af5c-dfeb55581bf6';
const SCHEDULE_ID = 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f';
const PROMPT = 'Look up the latest SPCX stock price.';

const schedule: AgentSchedule = {
  id: SCHEDULE_ID,
  agentId: 'agent',
  threadId: THREAD_ID,
  resourceId: 'agent',
  prompt: PROMPT,
  cron: '* * * * *',
  status: 'active',
  nextFireAt: 1_796_981_480_000,
  createdAt: 1_796_981_420_656,
  updatedAt: 1_796_981_420_656,
};

/** The reply whose `start_schedule` step returned the schedule it made. */
const startedSchedule: MastraDBMessage = {
  id: 'reply-1',
  role: 'assistant',
  threadId: THREAD_ID,
  resourceId: 'agent',
  createdAt: new Date(1_796_981_420_000),
  content: {
    format: 2,
    parts: [
      {
        type: 'tool-invocation',
        toolInvocation: {
          state: 'result',
          toolCallId: 'call-1',
          toolName: 'start_schedule',
          args: { cron: '* * * * *', prompt: PROMPT },
          result: { id: SCHEDULE_ID, cron: '* * * * *', prompt: PROMPT, status: 'active' },
        },
      },
    ],
  },
};

const FAILED = {
  scheduleId: SCHEDULE_ID,
  runId: 'run-2',
  scheduledFireAt: 1_796_981_460_000,
  actualFireAt: 1_796_981_460_004,
  outcome: 'failed' as const,
  error: 'The run failed.',
  triggerKind: 'schedule-fire' as const,
};

/** The cost the server reports for a run, in dollars, by run id. */
const groupsOf = (costs: Record<string, number>) =>
  Object.entries(costs).map(([runId, estimatedCost]) => ({ dimensions: { runId }, value: 1, estimatedCost }));

const serveList = (
  list: ListSchedulesResponse,
  triggers: { current: unknown[] } = { current: [] },
  costs: { current: Record<string, number> } = { current: {} },
) => {
  let requests = 0;
  server.use(
    http.get(`${TEST_BASE_URL}/api/schedules`, () => {
      requests += 1;
      return HttpResponse.json(list);
    }),
    http.get(`${TEST_BASE_URL}/api/schedules/:scheduleId/triggers`, () =>
      HttpResponse.json({ triggers: triggers.current }),
    ),
    http.post(`${TEST_BASE_URL}/api/observability/metrics/breakdown`, () =>
      HttpResponse.json({ groups: groupsOf(costs.current) }),
    ),
  );
  return () => requests;
};

const renderFeature = () =>
  renderHookWithProviders(() =>
    useStreamPrincipleFeature({ threadId: THREAD_ID, messages: [startedSchedule], enabled: true }),
  );

describe('useStreamPrincipleFeature', () => {
  describe('while the schedule the thread made exists', () => {
    it('reads it from the API as Running', async () => {
      serveList({ schedules: [schedule] });
      const { result } = renderFeature();

      await waitFor(() => expect(result.current?.schedules[SCHEDULE_ID]?.state).toBe('running'));
    });
  });

  describe('once the schedule the thread made is deleted', () => {
    it('keeps it as Deleted, from its step’s record, with nothing to open', async () => {
      const requests = serveList({ schedules: [] });
      const { result } = renderFeature();

      await waitFor(() => expect(result.current?.schedules[SCHEDULE_ID]?.state).toBe('deleted'));
      expect(result.current?.schedules[SCHEDULE_ID]).toMatchObject({ cadence: 'every minute', prompt: PROMPT });
      expect(result.current?.schedules[SCHEDULE_ID]?.href).toBeUndefined();
      // Only a list read after the step named the schedule says it is gone.
      expect(requests()).toBeGreaterThanOrEqual(2);
    });
  });

  describe('a manual run', () => {
    it('reads as starting from the request until the server records it, then the run counts and the failure goes', async () => {
      const firedAt = 1_796_981_500_000;
      const triggers = { current: [FAILED] as unknown[] };
      const costs = { current: {} as Record<string, number> };
      serveList({ schedules: [schedule] }, triggers, costs);
      server.use(
        http.post(`${TEST_BASE_URL}/api/schedules/:scheduleId/run`, () =>
          HttpResponse.json({
            scheduleId: SCHEDULE_ID,
            claimId: `manual_${SCHEDULE_ID}_${firedAt}`,
            scheduledFireAt: firedAt,
          }),
        ),
      );
      const { result } = renderFeature();
      await waitFor(() => expect(result.current?.schedules[SCHEDULE_ID]?.failure).toBe('The run failed.'));

      let run: Promise<unknown> | undefined;
      act(() => {
        run = result.current?.onRunSchedule?.(SCHEDULE_ID);
      });
      await act(() => run);
      expect(result.current?.schedules[SCHEDULE_ID]?.runStarting).toBe(true);

      costs.current = { 'run-3': 0.11 };
      triggers.current = [
        {
          ...FAILED,
          runId: 'run-3',
          outcome: 'succeeded',
          error: undefined,
          actualFireAt: firedAt + 3,
          triggerKind: 'manual',
        },
        FAILED,
      ];
      await waitFor(() => expect(result.current?.schedules[SCHEDULE_ID]?.runStarting).toBeUndefined(), {
        timeout: 5000,
      });
      await waitFor(() =>
        expect(result.current?.schedules[SCHEDULE_ID]).toMatchObject({
          state: 'running',
          runs: 2,
          cost: 0.11,
          failure: undefined,
        }),
      );
    });
  });
});

describe('manualRunRecorded', () => {
  const triggers = [{ ...FAILED, triggerKind: 'manual' as const, actualFireAt: 10, runId: 'agent-run' }];

  it('waits for the server’s answer before looking', () => {
    expect(manualRunRecorded({ askedAt: 0 }, triggers)).toBe(false);
  });

  it('knows an agent schedule’s manual trigger by its kind and time, and a workflow’s by the claim id', () => {
    expect(manualRunRecorded({ askedAt: 0, firedAt: 9, claimId: 'claim' }, triggers)).toBe(true);
    expect(manualRunRecorded({ askedAt: 0, firedAt: 11, claimId: 'claim' }, triggers)).toBe(false);
    expect(
      manualRunRecorded({ askedAt: 0, firedAt: 11, claimId: 'claim' }, [
        { ...FAILED, runId: 'claim', actualFireAt: 12 },
      ]),
    ).toBe(true);
  });
});
