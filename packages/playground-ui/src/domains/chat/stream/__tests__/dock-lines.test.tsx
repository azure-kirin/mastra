// @vitest-environment jsdom
import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatMessagesContext } from '../../context/chat-context';
import { ToolCallProvider } from '../../context/tool-call-context';
import { Dock } from '../dock';
import { dockSchedule, requestCount, schedulesWords } from '../dock-lines';
import type { ScheduleState } from '../model';
import { StreamActionsProvider, useStreamActions } from '../stream-actions';
import type { StreamSchedule } from '../stream-actions';
import { TooltipProvider } from '@/ds/components/Tooltip';
import { toast } from '@/utils/toast';

beforeEach(() => {
  window.matchMedia ??= vi.fn().mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const FAILURE = 'The run failed.';

/** A schedule of the thread in `state`, one run at $0.10; a failed one's last run says why. */
function schedule(id: string, state: ScheduleState): StreamSchedule {
  return {
    id,
    cadence: 'every minute',
    prompt: 'Look up the price.',
    state,
    runs: 1,
    cost: 0.1,
    failure: state === 'failed' ? FAILURE : undefined,
    control: state === 'paused' ? 'resume' : state === 'running' || state === 'failed' ? 'pause' : undefined,
    href: `/schedules/${id}`,
  };
}

const thread = (...states: ScheduleState[]) =>
  Object.fromEntries(states.map((state, index) => [`s${index + 1}`, schedule(`s${index + 1}`, state)]));

/** A reply whose deletes of `paths` all wait for a person. */
function asking(...paths: string[]): MastraDBMessage[] {
  if (paths.length === 0) return [];
  const calls = paths.map(path => ({
    toolCallId: `call-${path}`,
    toolName: 'mastra_workspace_delete',
    args: { path },
  }));
  return [
    {
      id: 'reply',
      role: 'assistant',
      threadId: 't',
      resourceId: 'r',
      createdAt: new Date(1_796_981_420_000),
      content: {
        format: 2,
        parts: calls.map(call => ({ type: 'tool-invocation', toolInvocation: { state: 'call', ...call } })),
        metadata: {
          pendingToolApprovals: Object.fromEntries(calls.map(call => [call.toolCallId, { ...call, runId: 'run' }])),
        },
      },
    },
  ];
}

function ThreadDock() {
  const { dock } = useStreamActions();
  return <Dock {...dock} />;
}

interface Host {
  messages?: MastraDBMessage[];
  schedules?: Record<string, StreamSchedule>;
  approvals?: Record<string, { status: 'approved' | 'declined' }>;
  onPause?: (id: string) => Promise<unknown>;
  onResume?: (id: string) => Promise<unknown>;
  onApprove?: (id: string) => void;
  busy?: boolean;
}

function dockOf({
  messages = [],
  schedules = {},
  approvals = {},
  onPause = () => Promise.resolve(),
  onResume = () => Promise.resolve(),
  onApprove = () => {},
  busy = false,
}: Host) {
  const none = () => {};
  return (
    <TooltipProvider>
      <ChatMessagesContext.Provider value={{ messages }}>
        <ToolCallProvider
          approveToolcall={onApprove}
          declineToolcall={none}
          approveToolcallGenerate={none}
          declineToolcallGenerate={none}
          approveNetworkToolcall={none}
          declineNetworkToolcall={none}
          isRunning={busy}
          toolCallApprovals={approvals}
          networkToolCallApprovals={{}}
        >
          <StreamActionsProvider
            feature={{
              schedules,
              onPauseSchedule: onPause,
              onResumeSchedule: onResume,
              onRunSchedule: () => Promise.resolve(),
              schedulesHref: '/schedules',
            }}
          >
            <ThreadDock />
          </StreamActionsProvider>
        </ToolCallProvider>
      </ChatMessagesContext.Provider>
    </TooltipProvider>
  );
}

/** The dock's lines from the top: the words on screen, then the controls by name. */
function lines(): string[] {
  return [...document.querySelectorAll<HTMLElement>('[data-dock-line]')].map(line => {
    const words = [...line.querySelectorAll('[data-line-words] :is([data-state], [data-line-sentence])')].map(
      part => part.textContent,
    );
    const count = line.querySelector('[data-count="words"]')?.textContent;
    const controls = [...line.querySelectorAll('button')].map(
      button => button.getAttribute('aria-label') ?? button.textContent,
    );
    return [words.join(' '), count, controls.join(', ')].filter(Boolean).join(' | ');
  });
}

const announced = () => screen.getAllByRole('status').find(status => status.className.includes('sr-only'))?.textContent;

const REQUEST = 'Approval required · Delete notes.md | Decline, Approve';

const SCHEDULE_LINES: Array<[string, ScheduleState[], string | undefined]> = [
  ['none', [], undefined],
  ['running', ['running'], 'Running · every minute · 1 run · $0.10 so far | Pause'],
  ['paused', ['paused'], 'Paused · every minute · 1 run · $0.10 | Resume'],
  ['failed', ['failed'], 'Failed · every minute · 1 run · The run failed. | Run again, Pause'],
  ['several running', ['running', 'running'], '2 schedules running · 2 runs · $0.20 so far | Pause all: 2 schedules'],
  ['several paused', ['paused', 'paused'], '2 schedules paused · 2 runs · $0.20 | Resume all: 2 schedules'],
  [
    'one running, one paused',
    ['running', 'paused'],
    '1 of 2 schedules running · 1 paused · 2 runs · $0.20 so far | Pause all: 1 schedule',
  ],
  [
    'one of them failed',
    ['running', 'failed'],
    '1 of 2 schedules failed · 2 runs · $0.20 so far | Pause all: 2 schedules',
  ],
  [
    'one failed, one paused, one running',
    ['failed', 'paused', 'running'],
    '1 of 3 schedules failed · 1 paused · 3 runs · $0.30 so far | Pause all: 2 schedules',
  ],
  ['all failed', ['failed', 'failed'], '2 schedules failed · 2 runs · $0.20 so far | Pause all: 2 schedules'],
  [
    'a done and a deleted one aside',
    ['running', 'done', 'deleted'],
    'Running · every minute · 1 run · $0.10 so far | Pause',
  ],
];

describe('the dock’s two lines', () => {
  it.each(SCHEDULE_LINES)('schedules %s: their line, with and without a request over it', (_name, states, line) => {
    render(dockOf({ schedules: thread(...states) }));
    expect(lines()).toEqual(line ? [line] : []);
    cleanup();
    render(dockOf({ schedules: thread(...states), messages: asking('notes.md') }));
    expect(lines()).toEqual(line ? [REQUEST, line] : [REQUEST]);
  });

  it('puts the request before the schedule in keyboard order, and keeps Approve the only filled button', () => {
    render(dockOf({ schedules: thread('failed'), messages: asking('notes.md') }));
    const dock = screen.getByRole('region', { name: 'Running and waiting' });
    const order = [...dock.querySelectorAll('button, a[href]')].map(
      control => control.getAttribute('aria-label') ?? control.textContent,
    );
    expect(order).toEqual([
      'Decline',
      'Approve',
      'Open schedule: Failed · every minute · 1 run · The run failed.',
      'Run again',
      'Pause',
    ]);
    expect([...dock.querySelectorAll('[data-variant="primary"]')].map(button => button.textContent)).toEqual([
      'Approve',
    ]);
  });

  it('pauses the schedule while the request waits', () => {
    const onPause = vi.fn(() => Promise.resolve());
    render(dockOf({ schedules: thread('running'), messages: asking('notes.md'), onPause }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(onPause).toHaveBeenCalledWith('s1');
    expect(lines()[0]).toBe(REQUEST);
  });

  it('holds only the decision while the chat is busy, not the schedule’s control', () => {
    render(dockOf({ schedules: thread('running'), messages: asking('notes.md'), busy: true }));
    const held = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name }).disabled;
    expect([held('Approve'), held('Decline'), held('Pause')]).toEqual([true, true, false]);
  });

  it.each([
    ['one schedule', ['running'], 'Pause', 'Pause'],
    ['several', ['running', 'running'], 'Pause all: 2 schedules', 'Pause all'],
  ] satisfies Array<[string, ScheduleState[], string, string]>)(
    'opens the control’s tooltip away from the request’s buttons and lets clicks through it: %s',
    async (_name, states, name, label) => {
      render(dockOf({ schedules: thread(...states), messages: asking('notes.md') }));
      act(() => screen.getByRole('button', { name }).focus());
      const tooltip = await screen.findByRole('tooltip');
      expect(tooltip.textContent).toBe(label);
      expect(tooltip.getAttribute('data-side')).toBe('bottom');
      expect(tooltip.parentElement?.style.pointerEvents).toBe('none');
    },
  );
});

describe('several requests', () => {
  it('counts a request among the ones that wait, and a single one not at all', () => {
    expect(requestCount(1)).toBeUndefined();
    expect(requestCount(3)).toEqual({ place: 1, total: 3 });
  });

  it('shows the oldest with its count, and counts down as they are answered', () => {
    vi.useFakeTimers();
    const onApprove = vi.fn();
    const messages = asking('a.md', 'b.md', 'c.md');
    const { rerender } = render(dockOf({ messages, onApprove }));
    expect(lines()).toEqual(['Approval required · Delete a.md | 1 of 3 | Decline, Approve']);

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(onApprove).toHaveBeenCalledWith('call-a.md');
    const approvals = { 'call-a.md': { status: 'approved' as const } };
    rerender(dockOf({ messages, approvals, onApprove }));
    // The outcome holds the line: a second press in the same place cannot decide on the next request.
    expect(lines()).toEqual(['Approved · Delete a.md']);
    act(() => void vi.advanceTimersByTime(4000));
    act(() => void vi.advanceTimersByTime(0));
    expect(lines()).toEqual(['Approval required · Delete b.md | 1 of 2 | Decline, Approve']);

    rerender(
      dockOf({ messages, approvals: { ...approvals, 'call-b.md': { status: 'declined' as const } }, onApprove }),
    );
    expect(lines()).toEqual(['Approval required · Delete c.md | Decline, Approve']);
  });

  it('shortens the count on screen only: a screen reader hears it in words', () => {
    render(dockOf({ messages: asking('a.md', 'b.md') }));
    const count = document.querySelector('[data-line-count]');
    expect(count?.querySelector('[data-count="short"]')?.textContent).toBe('1/2');
    const heard = [...(count?.children ?? [])].filter(part => !part.hasAttribute('aria-hidden'));
    expect(heard.map(part => part.textContent)).toEqual(['1 of 2']);
  });
});

describe('the outcome', () => {
  const decide = (schedules: Record<string, StreamSchedule>) => {
    vi.useFakeTimers();
    const messages = asking('notes.md');
    const { rerender } = render(dockOf({ messages, schedules }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    rerender(dockOf({ messages, schedules, approvals: { 'call-notes.md': { status: 'approved' } } }));
  };
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it('stands over the schedule for 4 s, then its content fades and its row goes, the schedule’s line untouched', () => {
    decide(thread('running'));
    const running = 'Running · every minute · 1 run · $0.10 so far | Pause';
    const pause = screen.getByRole('button', { name: 'Pause' });
    expect(lines()).toEqual(['Approved · Delete notes.md', running]);
    wait(4000);
    wait(0);
    expect(document.querySelector('[data-dock-line="outcome-approved"]')?.className).toContain('opacity-0');
    expect(document.querySelector('[data-dock]')?.className).not.toContain('opacity-0');
    wait(200);
    expect(lines()).toEqual([running]);
    expect(screen.getByRole('button', { name: 'Pause' })).toBe(pause);
  });

  it('leaves with the dock’s surface where nothing stands under it', () => {
    decide({});
    expect(lines()).toEqual(['Approved · Delete notes.md']);
    wait(4000);
    wait(0);
    wait(200);
    expect(document.querySelector('[data-dock]')?.className).toContain('opacity-0');
    wait(200);
    expect(document.querySelector('[data-dock]')).toBeNull();
  });
});

describe('what a screen reader hears', () => {
  it('announces a new request once, apart from the figures that tick', () => {
    vi.useFakeTimers();
    const schedules = { s1: { ...schedule('s1', 'running'), nextFireAt: Date.now() + 40_000 } };
    const { rerender } = render(dockOf({ schedules }));
    expect(announced()).toBe('');
    rerender(dockOf({ schedules, messages: asking('notes.md') }));
    const said = document.querySelector('[data-dock-slot] > [role="status"]');
    const text = said?.firstChild;
    expect(said?.textContent).toBe('Approval required · Delete notes.md');
    const before = lines()[1];
    act(() => void vi.advanceTimersByTime(3000));
    expect(lines()[1]).not.toBe(before);
    expect(said?.firstChild).toBe(text);
    expect(said?.textContent).toBe('Approval required · Delete notes.md');
  });

  it('says how many wait', () => {
    render(dockOf({ messages: asking('a.md', 'b.md') }));
    expect(announced()).toBe('Approval required · Delete a.md · 1 of 2');
  });
});

describe('Pause all and Resume all', () => {
  it('pauses every schedule that fires, each through its own action, and leaves the paused ones', async () => {
    const onPause = vi.fn((_id: string) => Promise.resolve());
    render(dockOf({ schedules: thread('running', 'paused', 'failed'), onPause }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause all: 2 schedules' }));
    expect(onPause.mock.calls).toEqual([['s1'], ['s3']]);
    await act(async () => {});
  });

  it('resumes them all once all are paused', async () => {
    const onResume = vi.fn((_id: string) => Promise.resolve());
    render(dockOf({ schedules: thread('paused', 'paused'), onResume }));
    fireEvent.click(screen.getByRole('button', { name: 'Resume all: 2 schedules' }));
    expect(onResume.mock.calls).toEqual([['s1'], ['s2']]);
    await act(async () => {});
  });

  it('says in one toast what the server refused, and the line says what the server holds', async () => {
    const error = vi.spyOn(toast, 'error').mockImplementation(() => '');
    const onPause = (id: string) => (id === 's2' ? Promise.reject(new Error('Server is busy')) : Promise.resolve());
    const { rerender } = render(dockOf({ schedules: thread('running', 'running'), onPause }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause all: 2 schedules' }));
    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to pause 1 of 2 schedules: Server is busy'));
    expect(error).toHaveBeenCalledTimes(1);
    rerender(dockOf({ schedules: thread('paused', 'running'), onPause }));
    expect(lines()).toEqual(['1 of 2 schedules running · 1 paused · 2 runs · $0.20 so far | Pause all: 1 schedule']);
  });

  it('says in a toast that one schedule could not be paused', async () => {
    const error = vi.spyOn(toast, 'error').mockImplementation(() => '');
    render(dockOf({ schedules: thread('running'), onPause: () => Promise.reject(new Error('Server is busy')) }));
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to pause schedule: Server is busy'));
  });

  it('offers no Run again on the line of several: it leads to the list', () => {
    render(dockOf({ schedules: thread('failed', 'running') }));
    const dock = within(screen.getByRole('region', { name: 'Running and waiting' }));
    expect(dock.queryByRole('button', { name: 'Run again' })).toBeNull();
    expect(dock.getByRole('link').getAttribute('href')).toBe('/schedules');
  });
});

describe('the words of several schedules', () => {
  it('leaves out a total one of them does not know', () => {
    const schedules = { ...thread('running', 'running'), s3: { ...schedule('s3', 'running'), cost: undefined } };
    const line = dockSchedule(schedules, { pause: () => {}, resume: () => {} });
    expect(line).toMatchObject({ kind: 'schedules', running: 3, runs: 3, cost: undefined });
  });

  it('never counts a failed schedule as running', () => {
    expect(schedulesWords({ running: 1, failed: 1, paused: 0 })).toEqual({
      state: 'failed',
      label: '1 of 2 schedules failed',
      beside: undefined,
    });
  });
});
