import type { ReactNode } from 'react';
import { ActActions, StateMark } from './act-block';
import { ActLine, ApprovalLine, PauseControl, ScheduleLine } from './act-line';
import { requestWords, schedulesWords } from './dock-lines';
import {
  SCHEDULE_ACTION_WORDS,
  STATE_WORDS,
  factText,
  openLineName,
  scheduleFactList,
  scheduleShortFacts,
  sentence,
} from './model';
import type { ScheduleControl } from './model';
import type { ScheduleHandlers, ScheduleView } from './schedule-block';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * The dock: the one standing place for what runs, is paused or waits. Up to two Act lines over the input
 * (`act-line.tsx`, the line a tracker's header shows), one per matter, on one Act surface: the request, then, always
 * directly over the input, the schedule. A request never takes the schedule's place: runs go on and cost money while
 * it waits.
 * ---------------------------------------------------------------------------------------------------------------- */

/** What the request line shows for 4 s after a decision taken there or in the stream, before it moves on. */
export type DockOutcome = { kind: 'approved' | 'declined'; title: string };

/** Content shown, content faded (beat one), surface faded (beat two). */
export type DockPhase = 'shown' | 'content-out' | 'surface-out';

/** A call waiting for a person: the oldest of the thread's. */
export interface DockRequest {
  title: string;
  /** Its place among the ones that wait ("1 of 3"), when there are several. */
  count?: { place: number; total: number };
  onApprove?: () => unknown;
  onDecline?: () => unknown;
  disabled?: boolean;
}

/** The thread's standing schedules: one as itself, several as one line. */
export type DockSchedule =
  | ({ kind: 'schedule'; schedule: ScheduleView } & ScheduleHandlers)
  | {
      kind: 'schedules';
      /** How many stand in each state; together, all of them. */
      running: number;
      failed: number;
      paused: number;
      /** Their runs together; `runsMore` when one has more than its count says. */
      runs?: number;
      runsMore?: boolean;
      cost?: number;
      href?: string;
      /** Pauses every schedule that fires, or, with all of them paused, resumes them; `count` is how many it acts on. */
      control?: { action: ScheduleControl; count: number; onClick: () => unknown };
    };

/** The dock's two lines. An outcome holds the request line; the next request waits behind it. */
export interface DockLines {
  request?: DockRequest;
  outcome?: DockOutcome;
  /** How far the outcome has left. */
  phase?: DockPhase;
  schedule?: DockSchedule;
}

/**
 * Several schedules' line: their states, then their runs and cost together, and one control for all of them. No Run
 * again: the line leads to the list, where each can be run.
 */
function SchedulesLine({
  running,
  failed,
  paused,
  href,
  control,
  ...figures
}: Extract<DockSchedule, { kind: 'schedules' }>) {
  const { state, label, beside } = schedulesWords({ running, failed, paused });
  // While any of them fires, their cost goes on: "so far".
  const facts = scheduleFactList(beside, { ...figures, state: state === 'paused' ? 'paused' : 'running' });
  const all = `${control ? SCHEDULE_ACTION_WORDS[control.action] : ''} all`;
  return (
    <ActLine
      lead={<StateMark state={state} label={label} />}
      rest={facts}
      narrow="facts"
      short={[beside, ...scheduleShortFacts(undefined, { ...figures, state: 'paused' })].filter(
        fact => fact !== undefined,
      )}
      numeric
      link={href ? { href, name: openLineName('schedules', sentence(label, ...facts.map(factText))) } : undefined}
      actions={
        control && (
          <ActActions
            objects={
              <PauseControl
                action={control.action}
                place="dock"
                onClick={control.onClick}
                label={all}
                name={`${all}: ${control.count} ${control.count === 1 ? 'schedule' : 'schedules'}`}
              />
            }
          />
        )
      }
    />
  );
}

function ScheduleRow({ line }: { line: DockSchedule }) {
  if (line.kind === 'schedules') return <SchedulesLine {...line} />;
  const { kind: _kind, schedule, ...handlers } = line;
  return <ScheduleLine schedule={schedule} place="dock" {...handlers} />;
}

function outcomeWords(outcome: DockOutcome): string {
  return sentence(STATE_WORDS[outcome.kind], outcome.title);
}

const FADE = 'transition-opacity duration-normal ease-out-custom motion-reduce:transition-none';
const ROW = 'min-h-(--stream-dock-height) min-w-0 ps-(--stream-dock-pad-start) pe-(--stream-dock-pad-end)';

/**
 * The lines stand in a slot the input zone always keeps over the composer, one row (40) tall: one line comes and goes
 * inside that slot, so neither the stream above nor the composer moves. The schedule line is the slot's last row, right
 * over the composer, and never moves; a request above it adds a row, as does an object that does not stand whole beside
 * its buttons, and the slot grows with it: the input zone grows upward. The surface runs on under the composer's top
 * edge (as `ComposerHeader` does), so the two read as one piece with no gap. Render it inside `Composer`, whose radius
 * it takes, before the composer's box. `scroll` is the scroll-to-end button: an overlay centred over the slot, never in
 * a line, an attach step (8) above what the input zone shows first: the top line, or with no line the composer
 * (`stream-register.css`). It moves up with a taller dock.
 *
 * A screen reader hears a new request once, and its outcome, from one status line apart from the visible ones: the
 * figures that tick on them are never announced.
 */
export function Dock({ request, outcome, phase = 'shown', schedule, scroll }: DockLines & { scroll?: ReactNode }) {
  const asked = outcome || request;
  const shown = asked || schedule;
  return (
    <div data-dock-slot className="relative flex min-h-(--stream-dock-height) shrink-0 flex-col">
      {shown && (
        <div
          role="region"
          aria-label="Running and waiting"
          data-dock=""
          className={cn(
            // The surface's end under the composer, its 1 px top border included, is taken back off the slot.
            'relative -mb-(--composer-radius) rounded-t-(--composer-radius) border border-b-0 border-border bg-card pb-[calc(var(--composer-radius)-1px)]',
            FADE,
            phase === 'surface-out' && 'opacity-0',
          )}
        >
          {asked && (
            <div
              data-dock-line={outcome ? `outcome-${outcome.kind}` : 'request'}
              className={cn(ROW, FADE, phase !== 'shown' && 'opacity-0')}
            >
              {outcome ? (
                <ApprovalLine title={outcome.title} state={outcome.kind} />
              ) : (
                request && <ApprovalLine {...request} state="approval" />
              )}
            </div>
          )}
          {schedule && (
            <div data-dock-line={schedule.kind} className={ROW}>
              <ScheduleRow line={schedule} />
            </div>
          )}
        </div>
      )}
      {scroll && (
        <div
          data-dock-scroll
          data-line={shown ? '' : undefined}
          className="pointer-events-none absolute inset-x-0 flex justify-center"
        >
          {scroll}
        </div>
      )}
      <span role="status" className="sr-only">
        {outcome ? outcomeWords(outcome) : request ? requestWords(request) : ''}
      </span>
    </div>
  );
}
