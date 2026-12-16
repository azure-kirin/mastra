import type { DockRequest, DockSchedule } from './dock';
import { STATE_WORDS, sentence } from './model';
import type { ScheduleControl, ScheduleState } from './model';
import type { ScheduleView } from './schedule-block';

/* ----------------------------------------------------------------------------------------------------------------
 * What the dock's two lines say, from what the thread holds. Each line answers its own question, so neither hides the
 * other: the request line, what waits for a person; the schedule line, what runs or is paused. Pure.
 * ---------------------------------------------------------------------------------------------------------------- */

/** A request's place among the ones that wait, "1 of 3"; none for a single one. The line always shows the oldest. */
export function requestCount(waiting: number): DockRequest['count'] {
  return waiting > 1 ? { place: 1, total: waiting } : undefined;
}

/** The count in words, "1 of 3". */
export function countWords({ place, total }: NonNullable<DockRequest['count']>): string {
  return `${place} of ${total}`;
}

/** What a schedule's line can do, by schedule id. */
export interface DockScheduleActions {
  pause: (scheduleIds: string[]) => unknown;
  resume: (scheduleIds: string[]) => unknown;
  run?: (scheduleId: string) => unknown;
  /** The page of all schedules. */
  schedulesHref?: string;
}

/**
 * The thread's schedules as the dock's one line. A schedule stays on it while it exists, firing (a failed last run
 * included) or paused; a done or deleted one does not. One schedule is its own line; several are one line, each of
 * them counted in it. None: no line.
 */
export function dockSchedule(
  schedules: Record<string, ScheduleView>,
  actions: DockScheduleActions,
): DockSchedule | undefined {
  const standing = Object.entries(schedules).filter(([, { state }]) => state !== 'done' && state !== 'deleted');
  const [first] = standing;
  if (!first) return undefined;
  if (standing.length === 1) {
    const [id, schedule] = first;
    return {
      kind: 'schedule',
      schedule: { ...schedule, id },
      onPause: () => actions.pause([id]),
      onResume: () => actions.resume([id]),
      onRun: actions.run && (() => actions.run?.(id)),
    };
  }

  const inState = (state: ScheduleState) => standing.filter(([, schedule]) => schedule.state === state).length;
  const offering = (control: ScheduleControl) =>
    standing.filter(([, schedule]) => schedule.control === control).map(([id]) => id);
  // A total is shown only when every schedule's figure is known.
  const total = (figure: (schedule: ScheduleView) => number | undefined) => {
    const figures = standing.map(([, schedule]) => figure(schedule));
    return figures.every(value => value !== undefined)
      ? figures.reduce<number>((sum, value) => sum + (value ?? 0), 0)
      : undefined;
  };
  // While any of them fires, the one control pauses those; with all paused it resumes them all.
  const active = offering('pause');
  const paused = offering('resume');
  return {
    kind: 'schedules',
    running: inState('running'),
    failed: inState('failed'),
    paused: inState('paused'),
    runs: total(schedule => schedule.runs),
    runsMore: standing.some(([, schedule]) => schedule.runsMore),
    cost: total(schedule => schedule.cost),
    href: actions.schedulesHref,
    ...(active.length > 0
      ? { control: { action: 'pause', count: active.length, onClick: () => actions.pause(active) } }
      : paused.length > 0
        ? { control: { action: 'resume', count: paused.length, onClick: () => actions.resume(paused) } }
        : {}),
  };
}

/**
 * The line of several schedules in words. The state that matters most leads, counted against all of them ("1 of 2
 * schedules failed": a failed schedule never reads as running), and paused ones are named beside it, so every schedule
 * is accounted for. All in one state: "2 schedules running".
 */
export function schedulesWords({ running, failed, paused }: { running: number; failed: number; paused: number }): {
  state: Extract<ScheduleState, 'running' | 'failed' | 'paused'>;
  label: string;
  /** The paused ones beside the leading state: "1 paused". */
  beside?: string;
} {
  const total = running + failed + paused;
  const state = failed > 0 ? 'failed' : running > 0 ? 'running' : 'paused';
  const leading = { running, failed, paused }[state];
  return {
    state,
    label: `${leading === total ? total : `${leading} of ${total}`} schedules ${state}`,
    beside: state !== 'paused' && paused > 0 ? `${paused} paused` : undefined,
  };
}

/** What a screen reader hears once when a request starts to wait: "Approval required · Delete notes.md · 1 of 2". */
export function requestWords({ title, count }: DockRequest): string {
  return sentence(STATE_WORDS.approval, title, count && countWords(count));
}
