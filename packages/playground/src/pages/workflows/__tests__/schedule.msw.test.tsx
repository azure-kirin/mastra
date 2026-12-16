import type { AgentSchedule, ListScheduleTriggersResponse } from '@mastra/client-js';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SchedulePage from '../schedule';
import {
  NOW,
  PROMPT,
  RUN_1,
  RUN_2,
  SCHEDULE_ID,
  THREAD_ID,
  TRACE_1,
  TRACE_2,
  pausedSchedule,
  costGroup,
  runCosts,
  runningSchedule,
  secondFailed,
  spcxThread,
  tracesByRun,
  twoRuns,
} from './fixtures/schedule';
import { TestLinkProvider } from '@/test/link-provider';
import { server } from '@/test/msw-server';
import { renderWithProviders, TEST_BASE_URL } from '@/test/render';

const SWITCH_KEY = 'mastra-studio:stream-principle';

/** Answers the schedule page's requests: the schedule, its runs, their costs and traces, the thread it came from. */
function serveSchedule({
  schedule = runningSchedule,
  triggers = twoRuns,
  manualRun,
}: {
  schedule?: AgentSchedule | null;
  triggers?: ListScheduleTriggersResponse;
  /** How a manual run goes once the server records it (`recorded()`): its trigger's outcome and error. */
  manualRun?: { outcome: 'succeeded' | 'failed'; error?: string };
} = {}) {
  const calls = { pause: vi.fn<() => void>(), remove: vi.fn<() => void>(), run: vi.fn<() => void>() };
  let current = schedule;
  let recorded = false;
  const manualTrigger = manualRun && {
    scheduleId: SCHEDULE_ID,
    runId: 'manual-run',
    scheduledFireAt: NOW,
    actualFireAt: NOW + 5,
    outcome: manualRun.outcome,
    ...(manualRun.error ? { error: manualRun.error } : {}),
    triggerKind: 'manual' as const,
  };
  server.use(
    http.get(`${TEST_BASE_URL}/api/schedules/:scheduleId`, () =>
      current ? HttpResponse.json(current) : HttpResponse.json({ error: 'Not found' }, { status: 404 }),
    ),
    http.get(`${TEST_BASE_URL}/api/schedules/:scheduleId/triggers`, () =>
      HttpResponse.json(recorded && manualTrigger ? { triggers: [manualTrigger, ...triggers.triggers] } : triggers),
    ),
    http.post(`${TEST_BASE_URL}/api/schedules/:scheduleId/run`, () => {
      calls.run();
      return HttpResponse.json({
        scheduleId: SCHEDULE_ID,
        claimId: `manual_${SCHEDULE_ID}_${NOW}`,
        scheduledFireAt: NOW,
      });
    }),
    http.post(`${TEST_BASE_URL}/api/observability/metrics/breakdown`, () =>
      // The manual run's cost lands with its trigger.
      HttpResponse.json(
        recorded && manualTrigger?.runId
          ? { groups: [...runCosts.groups, costGroup(manualTrigger.runId, 0.1)] }
          : runCosts,
      ),
    ),
    http.get(`${TEST_BASE_URL}/api/observability/traces/light`, ({ request }) => {
      const runId = new URL(request.url).searchParams.get('runId') ?? '';
      return HttpResponse.json(tracesByRun[runId] ?? { spans: [] });
    }),
    http.get(`${TEST_BASE_URL}/api/memory/threads/:threadId`, () => HttpResponse.json(spcxThread)),
    http.post(`${TEST_BASE_URL}/api/schedules/:scheduleId/pause`, () => {
      calls.pause();
      current = current && { ...current, status: 'paused' };
      return HttpResponse.json(current);
    }),
    http.delete(`${TEST_BASE_URL}/api/schedules/:scheduleId`, () => {
      calls.remove();
      current = null;
      return HttpResponse.json({ message: 'Schedule deleted' });
    }),
  );
  return {
    ...calls,
    /** The server records the manual run: the next read of the triggers has it. */
    record: () => {
      recorded = true;
    },
  };
}

/** The head's actions by name, in keyboard order. */
const headActions = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-schedule-head] :is(button, a[href])')).map(
    control => control.getAttribute('aria-label') ?? control.textContent?.trim(),
  );

const renderPage = (navigate = vi.fn<(path: string) => void>()) => ({
  navigate,
  ...renderWithProviders(
    <TestLinkProvider navigate={navigate}>
      <Routes>
        <Route path="/workflows/schedules/:scheduleId" element={<SchedulePage />} />
      </Routes>
    </TestLinkProvider>,
    { router: { initialEntries: [`/workflows/schedules/${SCHEDULE_ID}`] } },
  ),
});

/** The rows of the runs list, each as its cells' text. */
const runRows = () =>
  Array.from(screen.getByRole('region', { name: 'Runs' }).querySelectorAll<HTMLElement>('.data-list-row')).map(
    row => row,
  );

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
  window.localStorage.removeItem(SWITCH_KEY);
});

/**
 * The head's facts as they read: one line whose live figures (the countdown, the cost) are spans of their own, so the
 * line is matched whole.
 */
function headFacts(text: string | RegExp) {
  return (_: string, element: Element | null) =>
    element?.parentElement?.matches('[data-schedule-head]') === true &&
    (typeof text === 'string' ? element.textContent === text : text.test(element.textContent ?? ''));
}

describe('Schedule page, by the stream principle', () => {
  describe('while the schedule runs, two runs in', () => {
    it('names it, says it is Running, and gives its facts in the dock’s order', async () => {
      serveSchedule();
      renderPage();

      expect(await screen.findByRole('heading', { level: 1, name: 'Runs every minute' })).not.toBeNull();
      const head = document.querySelector<HTMLElement>('[data-schedule-head]')!;
      expect(within(head).getByText('Running')).not.toBeNull();
      expect(await within(head).findByText(headFacts('Next run in 50s · 2 runs · $0.25 so far'))).not.toBeNull();
      expect(within(head).getByRole('button', { name: 'Pause' })).not.toBeNull();
      expect(within(head).getByRole('button', { name: 'Delete' })).not.toBeNull();
    });

    it('shows what it sends, what runs it, the conversation it came from and its ID', async () => {
      serveSchedule();
      renderPage();

      expect(await screen.findByText(PROMPT)).not.toBeNull();
      // The agent itself, not a new empty chat: its index only redirects to one, so its Schedules tab.
      expect(screen.getByRole('link', { name: 'agent' }).getAttribute('href')).toBe('/agents/agent/schedules');
      expect(screen.getByRole('link', { name: 'agent' }).getAttribute('target')).toBeNull();
      expect((await screen.findByRole('link', { name: spcxThread.title })).getAttribute('href')).toBe(
        `/agents/agent/threads/${THREAD_ID}`,
      );
      expect(screen.getByRole('group', { name: `Schedule ${SCHEDULE_ID}` }).textContent).toContain('agent_d1ba…6df6f');
    });

    it('lists each run, newest first, Done as its trace says, with its duration, its cost and its trace', async () => {
      serveSchedule();
      renderPage();

      await waitFor(() => expect(runRows()).toHaveLength(2));
      await waitFor(() => expect(runRows()[1]?.textContent).toContain('$0.11'));
      const [newest, oldest] = runRows();

      expect(newest?.textContent).toContain('Done');
      expect(newest?.textContent).toContain('2.67s');
      expect(newest?.textContent).toContain('$0.14');
      expect(newest?.getAttribute('href')).toBe(`/traces?traceId=${TRACE_2}`);
      expect(oldest?.textContent).toContain('3.42s');
      expect(oldest?.getAttribute('href')).toBe(`/traces?traceId=${TRACE_1}`);
      expect(screen.queryByText('pending')).toBeNull();
    });
  });

  describe('its actions, by meaning', () => {
    it('offers Run now, then Pause, then Delete apart; the ID is copied from its chip in the details', async () => {
      serveSchedule();
      renderPage();

      await screen.findByRole('button', { name: 'Run now' });
      expect(headActions()).toEqual(['Run now', 'Pause', 'Delete']);
      expect(screen.getByRole('button', { name: 'Pause' }).getAttribute('data-shape')).toBe('icon');
      expect(screen.getAllByRole('button', { name: 'Copy schedule ID' })).toHaveLength(1);
      expect(screen.getByRole('button', { name: 'Copy schedule ID' }).closest('[data-schedule-head]')).toBeNull();
    });

    it('runs it by hand: loading and "starting a run" until the server records it, then the run is counted', async () => {
      const calls = serveSchedule({ manualRun: { outcome: 'succeeded' } });
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: 'Run now' }));

      expect(await screen.findByText(headFacts('Next run in 50s · 2 runs · starting a run'))).not.toBeNull();
      expect(calls.run).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: 'Run now' }).hasAttribute('data-button-loading')).toBe(true);

      calls.record();
      await waitFor(
        () => expect(screen.getByText(headFacts('Next run in 50s · 3 runs · $0.35 so far'))).not.toBeNull(),
        {
          timeout: 5000,
        },
      );
      expect(screen.getByRole('button', { name: 'Run now' }).hasAttribute('data-button-loading')).toBe(false);
    });
  });

  describe('when paused from the page', () => {
    it('reads Paused, with the next run on resume and no countdown', async () => {
      const calls = serveSchedule();
      renderPage();
      const pause = await screen.findByRole('button', { name: 'Pause' });

      fireEvent.click(pause);

      expect(await screen.findByText(headFacts('Next run on resume · 2 runs · $0.25'))).not.toBeNull();
      expect(screen.getByText('Paused')).not.toBeNull();
      expect(screen.getByRole('button', { name: 'Resume' })).not.toBeNull();
      expect(calls.pause).toHaveBeenCalledTimes(1);
    });
  });

  describe('when a paused schedule’s stored next fire is in the past', () => {
    it('never shows it', async () => {
      serveSchedule({ schedule: pausedSchedule });
      renderPage();

      expect(await screen.findByText(headFacts('Next run on resume · 2 runs · $0.25'))).not.toBeNull();
      expect(screen.queryByText(/ago/, { selector: '[data-schedule-head] *' })).toBeNull();
    });
  });

  describe('when the latest fire failed', () => {
    it('reads Failed with the reason, and lists that run without a trace or a cost', async () => {
      serveSchedule({ triggers: secondFailed });
      renderPage();

      expect(await screen.findByText('2 runs · Thread is missing')).not.toBeNull();
      await waitFor(() => expect(runRows()).toHaveLength(2));
      const [failed] = runRows();
      expect(failed?.textContent).toContain('Failed');
      expect(failed?.textContent).toContain('Thread is missing');
      expect(failed?.tagName).not.toBe('A');
    });
  });

  describe('when the latest run failed and the schedule still fires', () => {
    it('reads Failed, offers Run again before the controls, and still Pause', async () => {
      serveSchedule({ triggers: secondFailed });
      renderPage();

      await screen.findByText('2 runs · Thread is missing');
      const head = document.querySelector<HTMLElement>('[data-schedule-head]')!;
      expect(within(head).getByText('Failed')).not.toBeNull();
      expect(headActions()).toEqual(['Run again', 'Pause', 'Delete']);
    });

    it('recovers once Run again’s run is recorded: the failure gives way to the facts, the button to Run now', async () => {
      const calls = serveSchedule({ triggers: secondFailed, manualRun: { outcome: 'succeeded' } });
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: 'Run again' }));
      expect(await screen.findByText('2 runs · starting a run')).not.toBeNull();

      calls.record();
      await waitFor(() => expect(screen.getByRole('button', { name: 'Run now' })).not.toBeNull(), { timeout: 5000 });
      const head = document.querySelector<HTMLElement>('[data-schedule-head]')!;
      expect(within(head).getByText('Running')).not.toBeNull();
      // The count and the sum move together, once the run's cost is in.
      await waitFor(() => expect(head.textContent).toContain('3 runs · $0.21 so far'));
      expect(head.textContent).not.toContain('Thread is missing');
    });

    it('says the new failure when Run again’s run fails too', async () => {
      const calls = serveSchedule({
        triggers: secondFailed,
        manualRun: { outcome: 'failed', error: 'Thread is still missing' },
      });
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: 'Run again' }));
      await screen.findByText('2 runs · starting a run');
      calls.record();

      expect(await screen.findByText('3 runs · Thread is still missing', {}, { timeout: 5000 })).not.toBeNull();
      expect(screen.getByRole('button', { name: 'Run again' }).hasAttribute('data-button-loading')).toBe(false);
    });

    it('reads Paused once paused, still saying why the last run failed', async () => {
      serveSchedule({ triggers: secondFailed });
      renderPage();

      fireEvent.click(await screen.findByRole('button', { name: 'Pause' }));

      expect(await screen.findByText(headFacts('Next run on resume · 2 runs · Thread is missing'))).not.toBeNull();
      const head = document.querySelector<HTMLElement>('[data-schedule-head]')!;
      expect(within(head).getByText('Paused')).not.toBeNull();
      expect(headActions()).toEqual(['Run again', 'Resume', 'Delete']);
    });
  });

  describe('before its first run', () => {
    it('says only when it runs, and that there are no runs yet', async () => {
      serveSchedule({ triggers: { triggers: [] } });
      renderPage();

      expect(await screen.findByText(headFacts('Next run in 50s'))).not.toBeNull();
      expect(await screen.findByText('No runs yet.')).not.toBeNull();
    });
  });

  describe('when deleted', () => {
    it('asks first, naming the schedule and what goes, then deletes it and goes to the schedules', async () => {
      const calls = serveSchedule();
      const { navigate } = renderPage();

      fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
      const dialog = await screen.findByRole('alertdialog');
      expect(within(dialog).getByText('Delete schedule?')).not.toBeNull();
      expect(
        within(dialog).getByText(
          "This deletes the schedule that runs every minute (agent_d1ba…6df6f) and its run history; the conversation and the runs' traces stay.",
        ),
      ).not.toBeNull();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete schedule' }));

      await waitFor(() => expect(navigate).toHaveBeenCalledWith('/schedules'));
      expect(calls.remove).toHaveBeenCalledTimes(1);
    });
  });

  describe('when the schedule does not exist', () => {
    it('says it was not found', async () => {
      serveSchedule({ schedule: null });
      renderPage();

      const heading = await screen.findByRole('heading', { name: 'Schedule not found' });
      // In the register, so its description takes the stream's 14, not Mastra's 12 px caption.
      expect(heading.closest('[data-stream-register]')).not.toBeNull();
    });
  });
});

describe('Schedule page, as it ships (stream=today)', () => {
  it('keeps the shipped page', async () => {
    window.localStorage.setItem(SWITCH_KEY, 'today');
    serveSchedule();
    renderPage();

    expect(await screen.findByText('Trigger history')).not.toBeNull();
    expect(screen.getByTestId('schedule-toggle-button').textContent).toContain('Pause');
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(screen.getByText(RUN_1)).not.toBeNull();
    expect(screen.getByText(RUN_2)).not.toBeNull();
  });
});
