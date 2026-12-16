import type { ScheduleView } from './schedule-block';
import type { IconButtonSize } from '@/ds/components/Button/Button';
import { formatClock as formatLocaleClock } from '@/utils/date-format';

/**
 * Where an Act block stands. A schedule moves between the first four and ends deleted; an approval moves between the
 * last three. A schedule's run takes the schedule's words: running, done or failed.
 */
export type ActState = 'running' | 'paused' | 'failed' | 'done' | 'deleted' | 'approval' | 'approved' | 'declined';

export const STATE_WORDS: Record<ActState, string> = {
  running: 'Running',
  paused: 'Paused',
  failed: 'Failed',
  done: 'Done',
  deleted: 'Deleted',
  approval: 'Approval required',
  approved: 'Approved',
  declined: 'Declined',
};

export type ScheduleState = Extract<ActState, 'running' | 'paused' | 'failed' | 'done' | 'deleted'>;
/** How one of a schedule's runs stands. */
export type RunState = Extract<ActState, 'running' | 'done' | 'failed'>;
export type ApprovalState = Extract<ActState, 'approval' | 'approved' | 'declined'>;

/**
 * The stream writes a step and a block's meta as one sentence, its parts joined by a middle dot
 * ("Searched the web · SPCX stock price today · 9 results"), where Mastra's metadata rows use separate items and a
 * gap. The one place the dot is written; the stream's exception to `no-text-separators`.
 */
// oxlint-disable-next-line playground-ui/no-text-separators
export const MIDDLE_DOT = ' · ';

export function sentence(...parts: Array<string | undefined | false>): string {
  return parts.filter(Boolean).join(MIDDLE_DOT);
}

export function formatCost(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatRuns(runs: number, more = false): string {
  return `${runs}${more ? '+' : ''} ${runs === 1 && !more ? 'run' : 'runs'}`;
}

/**
 * A piece of a fact on a schedule's line: its words, or a figure that changes in place (`live`: the countdown, the
 * cost). The line inks a live figure in the main ink and the words around it muted, so the one figure that moves is
 * the one the eye finds; the run count, which steps once a minute at most, stays with the words.
 */
export interface FactPiece {
  text: string;
  live?: boolean;
}

/** A fact as pieces ("next in" and "42s"); a plain string is a fact with no live figure. */
export type Fact = FactPiece[] | string;

/** A fact's words, pieces joined. */
export function factText(fact: Fact): string {
  return typeof fact === 'string' ? fact : fact.map(piece => piece.text).join('');
}

/** Seconds to a moment, as the stream counts down, the figure live: "in 42s", "in 3m", "in 2h"; "due" once it is. */
export function countdown(seconds: number): FactPiece[] {
  if (seconds <= 0) return [{ text: 'due', live: true }];
  const figure =
    seconds < 60 ? `${seconds}s` : seconds < 3600 ? `${Math.round(seconds / 60)}m` : `${Math.round(seconds / 3600)}h`;
  return [{ text: 'in ' }, { text: figure, live: true }];
}

/** The countdown in words: "in 42s", "due". */
export function formatCountdown(seconds: number): string {
  return factText(countdown(seconds));
}

/** A countdown after its words: "Next run" and "in 42s". */
export function countdownFact(words: string, seconds: number): FactPiece[] {
  return [{ text: `${words} ` }, ...countdown(seconds)];
}

/** A wall-clock time in the browser's locale and clock: "11:31"; empty for a value that is not a time. */
export function formatClock(at: Date | string | number): string {
  return formatLocaleClock(at) ?? '';
}

const NUMBER = /^\d+$/;
const STEP = /^\*\/(\d+)$/;

function twoDigits(value: string): string {
  return value.padStart(2, '0');
}

/**
 * A cron in the words people use: "every minute", "every 15 minutes", "every hour", "every day at 09:00",
 * "weekdays at 09:00". A cron outside these shapes is shown as written.
 */
export function cadenceWords(cron: string): string {
  const fields = cron.trim().split(/\s+/);
  if (fields.length !== 5) return cron;
  const [minute = '', hour = '', dayOfMonth = '', month = '', dayOfWeek = ''] = fields;
  const anyDay = dayOfMonth === '*' && month === '*';
  const everyDay = anyDay && dayOfWeek === '*';
  const minuteStep = STEP.exec(minute)?.[1];
  const hourStep = STEP.exec(hour)?.[1];

  if (everyDay && hour === '*' && (minute === '*' || minuteStep === '1')) return 'every minute';
  if (everyDay && hour === '*' && minuteStep) return `every ${minuteStep} minutes`;
  if (everyDay && hour === '*' && NUMBER.test(minute)) return 'every hour';
  if (everyDay && hourStep && NUMBER.test(minute)) return hourStep === '1' ? 'every hour' : `every ${hourStep} hours`;
  if (anyDay && NUMBER.test(minute) && NUMBER.test(hour)) {
    const time = `${twoDigits(hour)}:${twoDigits(minute)}`;
    if (dayOfWeek === '*') return `every day at ${time}`;
    if (dayOfWeek === '1-5') return `weekdays at ${time}`;
  }
  return cron;
}

/** A schedule's status on the server, the one thing its pause / resume control follows. */
export type ScheduleStatus = 'active' | 'paused' | 'completed';

/** The control that pauses or resumes a schedule: its one icon control, the last in its row. */
export type ScheduleControl = 'pause' | 'resume';

/**
 * Which pause / resume control a schedule offers, from its status on the server: an active schedule pauses, a paused
 * one resumes, a completed one has none. The state word is a separate question: a schedule whose last run failed reads
 * Failed and still fires, so it still pauses.
 */
export function scheduleControl(status: ScheduleStatus | undefined): ScheduleControl | undefined {
  if (status === 'active') return 'pause';
  if (status === 'paused') return 'resume';
  return undefined;
}

/** A schedule's one labelled action, a manual run: Run again after a failed run, Run now on its own page otherwise. */
export type ScheduleRunAction = 'run-again' | 'run-now';

/** Where a schedule's actions stand: the dock over the composer, the tracker in the step that made it, its own page. */
export type SchedulePlace = 'dock' | 'tracker' | 'page';

/** The words of a schedule's actions: the labelled ones' labels, the icon control's names and tooltips. */
export const SCHEDULE_ACTION_WORDS = {
  'run-again': 'Run again',
  'run-now': 'Run now',
  pause: 'Pause',
  resume: 'Resume',
} as const;

/**
 * The name of a line that is the way to an object's page: what it does, then the line's own words ("Open schedule:
 * Running · every minute"), so a screen reader hears where it goes and a voice user can say what they see.
 */
export function openLineName(kind: string, words: string): string {
  return `Open ${kind}: ${words}`;
}

/** What a schedule's facts say in the cost's place while a manual run starts: until the server records its trigger. */
export const RUN_STARTING = 'starting a run';

/** A schedule's actions, by meaning (`scheduleActions`). */
export interface ScheduleActionSet {
  /** Where its line (on the dock, as the tracker's header) leads: its own page. None on that page. */
  href?: string;
  /** The labelled action, the signal "this needs you": a manual run. */
  run?: ScheduleRunAction;
  /** A manual run is starting: the labelled action shows its loading state. */
  running: boolean;
  /** The one icon control, last in the row: pause or resume. */
  control?: ScheduleControl;
  /** Its ID as the stream's object chip, which copies it: in the tracker only (its page's details carry one). */
  idChip: boolean;
}

/**
 * Which actions a schedule offers, by meaning; the one source for the dock, the tracker and the schedule's page, so
 * they never disagree. Navigation is not an action on the schedule: the line that names it (the schedule line, on the
 * dock and as the tracker's header) is the link to its page, except on that page. The right side holds only what acts on its running:
 * a labelled button when the schedule needs the person (its last run failed: Run again, while it still fires or paused
 * alike, the server runs a schedule by hand in any status; on its own page always, as Run now, a way to try the
 * prompt without waiting for the cadence), then the pause / resume icon. `canRun` says the host can run it by hand.
 * A deleted schedule has nothing: no page to go to, nothing to run.
 */
export function scheduleActions(
  schedule: Pick<ScheduleView, 'id' | 'state' | 'control' | 'failure' | 'runStarting' | 'href'>,
  { place, canRun }: { place: SchedulePlace; canRun: boolean },
): ScheduleActionSet {
  if (schedule.state === 'deleted') return { running: false, idChip: false };
  const run: ScheduleRunAction | undefined = !canRun
    ? undefined
    : schedule.failure !== undefined
      ? 'run-again'
      : place === 'page'
        ? 'run-now'
        : undefined;
  return {
    href: place === 'page' ? undefined : schedule.href,
    run,
    running: Boolean(run && schedule.runStarting),
    control: schedule.control,
    idChip: place === 'tracker' && Boolean(schedule.id),
  };
}

export type ScheduleFigures = Pick<ScheduleView, 'state' | 'runs' | 'runsMore' | 'cost' | 'failure' | 'runStarting'>;

/**
 * A schedule's facts in the one order the tracker's meta and the dock's line share: when it runs · how many runs · what
 * they cost ("Next run in 42s · 2 runs · $0.25 so far"). The count stands next to the cost it explains; a schedule whose
 * last run failed (`failure`) says why in the cost's place, running or paused, and a manual run that is starting says
 * so there ("starting a run") until the server records it. While it runs the cost is "so far". Before the first run
 * neither figure shows: nothing has run, so "0 runs · $0.00" would say nothing. A figure the host does not have is left
 * out, never guessed. The countdown (in `when`) and the cost are live figures (`FactPiece`); the reason and "starting
 * a run" in the cost's place are words.
 */
export function scheduleFactList(
  when: Fact | undefined | false,
  { state, runs, runsMore, cost, failure, runStarting }: ScheduleFigures,
): Fact[] {
  const unrun = runs === 0 && !runsMore;
  const count = runs === undefined || unrun ? undefined : formatRuns(runs, runsMore);
  const spent: Fact | undefined =
    cost === undefined || unrun
      ? undefined
      : [{ text: formatCost(cost), live: true }, ...(state === 'running' ? [{ text: ' so far' }] : [])];
  const last = runStarting ? RUN_STARTING : (failure ?? spent);
  return [when, count, last].filter((fact): fact is Fact => Boolean(fact));
}

/**
 * A schedule's facts where its line is narrow (a phone's dock): what it cost, then when it runs next, so the cost is the
 * last to go. The cadence, the run count and "so far" are in the tracker, on the page and in the line's name.
 */
export function scheduleShortFacts(when: Fact | undefined | false, figures: ScheduleFigures): Fact[] {
  // "So far" belongs to a running schedule's words; the paused form is the figure alone.
  const spent = scheduleFactList(undefined, { ...figures, state: 'paused', runs: undefined });
  const unrun = figures.runs === 0 && !figures.runsMore;
  return [...(unrun && !figures.runStarting ? [] : spent), when].filter((fact): fact is Fact => Boolean(fact));
}

/** `scheduleFactList` in words, one sentence. */
export function scheduleFacts(when: Fact | undefined | false, figures: ScheduleFigures): string {
  return sentence(...scheduleFactList(when, figures).map(factText));
}

/** The tracker's meta: the schedule's facts, led by its next or last run. */
export function scheduleMetaFacts(schedule: ScheduleView): Fact[] {
  const { state, secondsLeft, lastRunAt } = schedule;
  const when =
    state === 'running'
      ? secondsLeft !== undefined && countdownFact('Next run', secondsLeft)
      : state === 'paused'
        ? 'Next run on resume'
        : state === 'done' && lastRunAt && `Last run ${lastRunAt}`;
  return scheduleFactList(when, schedule);
}

/** The tracker's meta in words. */
export function scheduleMeta(schedule: ScheduleView): string {
  return sentence(...scheduleMetaFacts(schedule).map(factText));
}

/** The object kinds an answer can name by ID; the word is how the stream says it ("schedule"). */
export type ObjectKind = 'schedule';

/** An object the thread knows, as an answer's text can name it: its ID, what it is and its own page. */
export interface AnswerObject {
  id: string;
  kind: ObjectKind;
  href: string;
}

const ID_HEAD = 4;
const ID_TAIL = 5;
const ELLIPSIS = '…';

/**
 * An object's ID shortened in the middle, the one rule wherever the stream shows an ID: the kind prefix up to its
 * underscore and 4 characters after it, an ellipsis, the last 5 (`agent_d1ba…6df6f`). An ID without an underscore keeps
 * its first 4. An ID the ellipsis would not shorten is shown whole.
 */
export function shortObjectId(id: string): string {
  const underscore = id.indexOf('_');
  const head = id.slice(0, underscore + 1 + ID_HEAD);
  if (head.length + ELLIPSIS.length + ID_TAIL >= id.length) return id;
  return `${head}${ELLIPSIS}${id.slice(-ID_TAIL)}`;
}

/** The register's attribute, for a region that is already an element of its own (the chat shell). */
export function streamRegisterProps() {
  return { 'data-stream-register': '' } as const;
}

/* The message block's attributes (`message-block.tsx`; its rules are the register's). */

export type MessageSurface = 'none' | 'fill' | 'raised';

/** Every icon button in a block's action row: Mastra's `icon-md`, the rung the register's `--stream-action-*` name. */
export const MESSAGE_ACTION_SIZE = 'icon-md' satisfies IconButtonSize;

/** The attribute that makes an element a message block on `surface`. */
export function messageBlockProps(surface: MessageSurface) {
  return { 'data-message-block': surface } as const;
}

/** The attributes of a block's parts, for parts the block does not render itself (the composer's). */
export const messageBlockSlot = {
  text: { 'data-message-block-text': '' },
  actions: { 'data-message-block-actions': '' },
  start: { 'data-message-block-actions-start': '' },
  end: { 'data-message-block-actions-end': '' },
} as const;
