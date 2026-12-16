import { MastraClient } from '@mastra/client-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDemoHandlers } from '../handlers';
import { SCENARIOS } from '../scenarios';
import { waitingCalls } from '../scenarios/build';
import { DemoServer, RUN_LANDS_MS, STATE_KEY } from '../server';
import type { DemoStorage } from '../server';
import type { StoredMessage } from '../types';
import { server as msw } from '@/test/msw-server';

const BASE_URL = 'http://localhost:4111';
const SCENARIO = 'schedule-and-approval';
const THREAD_ID = 'b4798366-ddaf-4e34-af5c-dfeb55581bf6';
const SCHEDULE_ID = 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f';
const NOW = Date.parse('2026-12-11T12:00:20.000Z');

function memoryStorage(): DemoStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  };
}

function demoServer({
  step,
  storage = memoryStorage(),
  scenarioId = SCENARIO,
}: { step?: number; storage?: DemoStorage; scenarioId?: string } = {}) {
  return new DemoServer({ scenarios: SCENARIOS, scenarioId, step, storage, now: () => Date.now() });
}

/** The thread's cost groups of one run. */
const costOf = (server: DemoServer, runId: string | null | undefined) =>
  (server.snapshot().costs[THREAD_ID] ?? []).filter(group => group.dimensions.runId === runId);

function stepIndex(title: string): number {
  const index = SCENARIOS.find(scenario => scenario.id === SCENARIO)!.steps.findIndex(step => step.title === title);
  if (index < 0) throw new Error(`No step "${title}"`);
  return index;
}

function deleteCall(messages: StoredMessage[]) {
  for (const message of messages) {
    for (const part of message.content.parts) {
      if (part.type === 'tool-invocation' && part.toolInvocation.toolName === 'mastra_workspace_delete') {
        return part.toolInvocation;
      }
    }
  }
  return undefined;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DemoServer', () => {
  describe('when the main scenario starts', () => {
    it('stands at an empty thread that is not listed yet', () => {
      const server = demoServer({ step: 0 });

      expect(server.snapshot().messages[THREAD_ID]).toEqual([]);
      expect(server.snapshot().threads.some(thread => thread.id === THREAD_ID)).toBe(false);
    });
  });

  describe('when stepping forward through the main scenario', () => {
    it('plays the steps in their scripted order', () => {
      const server = demoServer({ step: 0 });
      const titles = [server.step.title];
      while (server.nextStep) {
        server.next();
        titles.push(server.step.title);
      }

      expect(titles).toEqual([
        'New thread',
        'Searching the web',
        'Schedule running',
        'First scheduled run',
        'Second scheduled run',
        'Delete waits for approval',
        'Approved',
        'Schedule paused',
      ]);
    });

    it('rebases the schedule so its next run is ahead of now', () => {
      const server = demoServer({ step: stepIndex('Schedule running') });
      const schedule = server.schedule(SCHEDULE_ID);

      expect(schedule?.status).toBe('active');
      expect(schedule?.nextFireAt).toBeGreaterThan(NOW);
      expect(schedule?.nextFireAt).toBeLessThanOrEqual(NOW + 60_000);
    });

    it('counts the runs fired by each step', () => {
      const server = demoServer({ step: stepIndex('Schedule running') });
      const counts = [server.snapshot().triggers[SCHEDULE_ID]?.length];
      server.next();
      counts.push(server.snapshot().triggers[SCHEDULE_ID]?.length);
      server.next();
      counts.push(server.snapshot().triggers[SCHEDULE_ID]?.length);

      expect(counts).toEqual([0, 1, 2]);
    });
  });

  describe('when any scenario stands at any step', () => {
    it('serves no past moment ahead of now: schedules, their runs and the thread list', () => {
      const ahead: string[] = [];
      for (const scenario of SCENARIOS) {
        scenario.steps.forEach((step, index) => {
          const snapshot = demoServer({ scenarioId: scenario.id, step: index }).snapshot();
          const where = `${scenario.id} step ${index}`;
          const check = (what: string, at: string | number | Date | null | undefined) => {
            if (at != null && new Date(at).getTime() > NOW) ahead.push(`${where}: ${what}`);
          };
          for (const schedule of snapshot.schedules) {
            check(`${schedule.id} lastFireAt`, schedule.lastFireAt);
            check(`${schedule.id} createdAt`, schedule.createdAt);
            check(`${schedule.id} updatedAt`, schedule.updatedAt);
          }
          for (const [scheduleId, triggers] of Object.entries(snapshot.triggers)) {
            for (const trigger of triggers) {
              check(`${scheduleId} trigger scheduledFireAt`, trigger.scheduledFireAt);
              check(`${scheduleId} trigger actualFireAt`, trigger.actualFireAt);
            }
          }
          for (const thread of snapshot.threads) check(`thread ${thread.id} updatedAt`, thread.updatedAt);
        });
      }

      expect(ahead).toEqual([]);
    });
  });

  describe('when the running schedule is paused outside the script', () => {
    it('changes the status and leaves the next fire time where it was', () => {
      const server = demoServer({ step: stepIndex('Schedule running') });
      const before = server.schedule(SCHEDULE_ID)?.nextFireAt;

      const paused = server.setSchedule(SCHEDULE_ID, 'pause');

      expect(paused?.status).toBe('paused');
      expect(paused?.nextFireAt).toBe(before);
      expect(server.step.title).toBe('Schedule running');
    });
  });

  describe('when a paused schedule is resumed', () => {
    it('runs again, next at the coming minute', () => {
      const server = demoServer({ step: stepIndex('Schedule running') });
      server.setSchedule(SCHEDULE_ID, 'pause');
      vi.setSystemTime(NOW + 95_000);

      const resumed = server.setSchedule(SCHEDULE_ID, 'resume');

      expect(resumed?.status).toBe('active');
      expect(resumed?.nextFireAt).toBe(Math.floor((NOW + 95_000) / 60_000) * 60_000 + 60_000);
    });
  });

  describe('when the schedule is paused at the step that scripts it', () => {
    it('plays the next step', () => {
      const server = demoServer({ step: stepIndex('Approved') });

      const paused = server.setSchedule(SCHEDULE_ID, 'pause');

      expect(server.step.title).toBe('Schedule paused');
      expect(paused?.status).toBe('paused');
    });
  });

  describe('when the waiting call is approved', () => {
    it('plays the Approved step, the decision kept on the call', () => {
      const server = demoServer({ step: stepIndex('Delete waits for approval') });
      const asked = deleteCall(server.snapshot().messages[THREAD_ID] ?? []);

      server.decide(asked!.toolCallId, true);

      expect(server.step.title).toBe('Approved');
      expect(deleteCall(server.snapshot().messages[THREAD_ID] ?? [])?.approval).toMatchObject({ approved: true });
    });
  });

  describe('when the schedule is paused while a call waits', () => {
    it('stays at the request, and the schedule is still paused once the request is approved', () => {
      const server = demoServer({ step: stepIndex('Delete waits for approval') });
      const asked = deleteCall(server.snapshot().messages[THREAD_ID] ?? []);

      server.setSchedule(SCHEDULE_ID, 'pause');
      expect(server.step.title).toBe('Delete waits for approval');
      expect(server.run()?.status).toBe('suspended');

      server.decide(asked!.toolCallId, true);
      expect(server.step.title).toBe('Approved');
      expect(server.schedule(SCHEDULE_ID)?.status).toBe('paused');

      server.restart();
      server.goTo(stepIndex('Approved'));
      expect(server.schedule(SCHEDULE_ID)?.status).toBe('active');
    });
  });

  describe('when several calls wait at once', () => {
    const waiting = (server: DemoServer) => waitingCalls(server.snapshot().messages[THREAD_ID] ?? []);
    const at = () => demoServer({ scenarioId: 'requests-and-schedules', step: 1 });

    it('plays the next step for the first, then records the others, the run waiting until the last', () => {
      const server = at();
      const [first, second, third] = waiting(server);

      server.decide(first, true);
      expect(server.step.title).toBe('One approved, two wait');
      expect(waiting(server)).toEqual([second, third]);

      server.decide(second, false);
      expect(waiting(server)).toEqual([third]);
      expect(server.run()?.status).toBe('suspended');

      server.decide(third, true);
      expect(waiting(server)).toEqual([]);
      expect(server.run()).toBeUndefined();
    });

    it('records a decision on another one without playing the step', () => {
      const server = at();
      const [first, second, third] = waiting(server);

      server.decide(second, true);
      expect(server.step.title).toBe('Three deletes wait for approval');
      expect(waiting(server)).toEqual([first, third]);

      server.decide(first, true);
      expect(server.step.title).toBe('One approved, two wait');
      expect(waiting(server)).toEqual([third]);
    });
  });

  describe('when the waiting call is declined although approval is scripted', () => {
    it('records the decline on the call and ends the waiting run', () => {
      const server = demoServer({ step: stepIndex('Delete waits for approval') });
      const asked = deleteCall(server.snapshot().messages[THREAD_ID] ?? []);

      server.decide(asked!.toolCallId, false);
      const call = deleteCall(server.snapshot().messages[THREAD_ID] ?? []);

      expect(server.step.title).toBe('Delete waits for approval');
      expect(call).toMatchObject({ state: 'result', result: 'Tool call was not approved by the user' });
      expect(call?.approval).toMatchObject({ approved: false });
      expect(server.run()).toBeUndefined();
    });
  });

  describe('when the page reloads mid-scenario', () => {
    it('continues at the same step with what the page did', () => {
      const storage = memoryStorage();
      const first = demoServer({ step: stepIndex('Schedule running'), storage });
      first.setSchedule(SCHEDULE_ID, 'pause');

      const reloaded = new DemoServer({ scenarios: SCENARIOS, scenarioId: SCENARIO, resume: true, storage });

      expect(storage.values.has(STATE_KEY)).toBe(true);
      expect(reloaded.step.title).toBe('Schedule running');
      expect(reloaded.schedule(SCHEDULE_ID)?.status).toBe('paused');
    });
  });

  describe('when the page deletes the schedule', () => {
    it('drops the schedule and its runs, keeps the thread and the traces, and brings both back on restart', () => {
      const server = demoServer({ step: stepIndex('Second scheduled run') });
      const traces = server.snapshot().traces.length;

      expect(server.deleteSchedule(SCHEDULE_ID)).toBe(true);
      expect(server.schedule(SCHEDULE_ID)).toBeUndefined();
      expect(server.snapshot().triggers[SCHEDULE_ID]).toBeUndefined();
      expect(server.snapshot().messages[THREAD_ID]?.length).toBeGreaterThan(0);
      expect(server.snapshot().traces).toHaveLength(traces);
      expect(server.deleteSchedule(SCHEDULE_ID)).toBe(false);

      server.restart();
      server.goTo(stepIndex('Second scheduled run'));

      expect(server.schedule(SCHEDULE_ID)).toBeDefined();
    });
  });

  describe('when another tab of the same demo changes the stored state', () => {
    it('takes it and tells this page', () => {
      const storage = memoryStorage();
      const chat = demoServer({ step: stepIndex('Second scheduled run'), storage });
      const page = new DemoServer({ scenarios: SCENARIOS, scenarioId: SCENARIO, resume: true, storage });
      const changes: string[] = [];
      chat.subscribe(change => changes.push(change.kind));

      page.deleteSchedule(SCHEDULE_ID);
      chat.sync(storage.getItem(STATE_KEY));

      expect(chat.schedule(SCHEDULE_ID)).toBeUndefined();
      expect(changes).toEqual(['edit']);
    });
  });

  describe('when a schedule whose last run failed is run again by hand', () => {
    it('records a manual run once it has started, gone as the recorded first run went, and Restart takes it back', () => {
      const server = demoServer({ scenarioId: 'schedule-failed', step: 1 });
      const before = server.snapshot().triggers[SCHEDULE_ID] ?? [];
      const next = server.schedule(SCHEDULE_ID)?.nextFireAt;
      expect(before[0]?.outcome).toBe('failed');

      const answer = server.runSchedule(SCHEDULE_ID);
      expect(answer).toMatchObject({ scheduleId: SCHEDULE_ID, scheduledFireAt: NOW });
      // Not recorded until the run has started.
      expect(server.snapshot().triggers[SCHEDULE_ID]).toHaveLength(before.length);

      vi.setSystemTime(NOW + RUN_LANDS_MS);
      const [manual, ...rest] = server.snapshot().triggers[SCHEDULE_ID] ?? [];
      const recorded = before.find(trigger => trigger.outcome !== 'failed');
      expect(rest).toEqual(before);
      expect(manual).toMatchObject({ outcome: 'succeeded', triggerKind: 'manual', scheduledFireAt: NOW });
      expect(manual?.actualFireAt).toBeGreaterThanOrEqual(NOW);
      // The recorded run's cost and trace, under the manual run's own id; the next fire time stays.
      expect(costOf(server, manual?.runId).map(group => group.estimatedCost)).toEqual(
        costOf(server, recorded?.runId).map(group => group.estimatedCost),
      );
      expect(server.snapshot().traces.some(trace => trace.runId === manual?.runId)).toBe(true);
      expect(server.schedule(SCHEDULE_ID)?.nextFireAt).toBe(next);

      server.restart();
      server.goTo(1);
      expect(server.snapshot().triggers[SCHEDULE_ID]).toHaveLength(before.length);
    });

    it('fails again where the scenario scripts it, with no cost and no trace', () => {
      const server = demoServer({ scenarioId: 'schedule-failed-again', step: 1 });
      const traces = server.snapshot().traces.length;

      server.runSchedule(SCHEDULE_ID);
      vi.setSystemTime(NOW + RUN_LANDS_MS);
      const [manual] = server.snapshot().triggers[SCHEDULE_ID] ?? [];

      expect(manual).toMatchObject({ outcome: 'failed', triggerKind: 'manual' });
      expect(manual?.error).toMatch(/^The run failed/);
      expect(costOf(server, manual?.runId)).toEqual([]);
      expect(server.snapshot().traces).toHaveLength(traces);
    });

    it('runs a schedule that has not run yet as its later recorded run went', () => {
      const server = demoServer({ step: stepIndex('Schedule running') });

      server.runSchedule(SCHEDULE_ID);
      vi.setSystemTime(NOW + RUN_LANDS_MS);
      const [manual] = server.snapshot().triggers[SCHEDULE_ID] ?? [];

      expect(manual).toMatchObject({ outcome: 'succeeded', triggerKind: 'manual' });
      expect(costOf(server, manual?.runId).length).toBeGreaterThan(0);
    });
  });

  describe('when a message is sent with no user turn scripted next', () => {
    it('sends nothing and stays at the step', () => {
      const server = demoServer({ step: stepIndex('Schedule running') });

      expect(server.send('client-1')).toBeUndefined();
      expect(server.step.title).toBe('Schedule running');
    });
  });
});

describe('createDemoHandlers', () => {
  const client = new MastraClient({ baseUrl: BASE_URL });

  describe('when the page sends the scripted message', () => {
    it('answers with the run the step starts and stores the message under the page’s id', async () => {
      const server = demoServer({ step: 0 });
      msw.use(...createDemoHandlers(server));

      const sent = await client.getAgent('agent').sendMessage({
        message: {
          contents: 'Tell me the SPCX stock price now, then every minute.',
          metadata: { clientMessageId: 'c-1' },
        },
        resourceId: 'agent',
        threadId: THREAD_ID,
      });
      const { messages } = await client.getMemoryThread({ threadId: THREAD_ID, agentId: 'agent' }).listMessages();

      expect(sent.runId).toBe(server.run()?.id);
      expect(server.step.title).toBe('Searching the web');
      expect(messages[0]?.content.metadata?.signal).toMatchObject({ metadata: { clientMessageId: 'c-1' } });
    });
  });

  describe('when the page pauses the running schedule through the API', () => {
    it('lists the schedule as paused', async () => {
      const server = demoServer({ step: stepIndex('Schedule running') });
      msw.use(...createDemoHandlers(server));

      await client.pauseSchedule(SCHEDULE_ID);
      const { schedules } = await client.listSchedules({ threadId: THREAD_ID });

      expect(schedules.map(schedule => schedule.status)).toEqual(['paused']);
    });
  });

  describe('when the schedule page asks for each run’s trace', () => {
    it('answers with the run’s recorded root span, and none for a run that never happened', async () => {
      const server = demoServer({ step: stepIndex('Second scheduled run') });
      msw.use(...createDemoHandlers(server));
      const { triggers } = await client.listScheduleTriggers(SCHEDULE_ID);
      const runId = triggers[0]?.runId ?? '';

      const found = await client.listTracesLight({ filters: { runId } });
      const missing = await client.listTracesLight({ filters: { runId: 'no-such-run' } });

      expect(found.spans).toHaveLength(1);
      expect(found.spans[0]).toMatchObject({ status: 'success', metadata: { runId } });
      expect(missing.spans).toEqual([]);
    });
  });

  describe('when the page runs a schedule by hand through the API', () => {
    it('answers as the API does, and lists the manual trigger once it has started', async () => {
      const server = demoServer({ scenarioId: 'schedule-failed', step: 1 });
      msw.use(...createDemoHandlers(server));

      const answer = await client.runSchedule(SCHEDULE_ID);
      expect(answer).toMatchObject({ scheduleId: SCHEDULE_ID, scheduledFireAt: NOW });
      vi.setSystemTime(NOW + RUN_LANDS_MS);
      const { triggers } = await client.listScheduleTriggers(SCHEDULE_ID);

      expect(triggers[0]).toMatchObject({ triggerKind: 'manual', outcome: 'succeeded' });
      await expect(client.runSchedule('no-such-schedule')).rejects.toThrow();
    });
  });

  describe('when the page deletes a schedule through the API', () => {
    it('no longer lists it, and a second delete is a 404', async () => {
      const server = demoServer({ step: stepIndex('Schedule running') });
      msw.use(...createDemoHandlers(server));

      await client.deleteSchedule(SCHEDULE_ID);
      const { schedules } = await client.listSchedules({ threadId: THREAD_ID });

      expect(schedules).toEqual([]);
      await expect(client.deleteSchedule(SCHEDULE_ID)).rejects.toThrow();
    });
  });
});
