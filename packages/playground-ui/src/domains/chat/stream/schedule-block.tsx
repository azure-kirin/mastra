import { ActBlock } from './act-block';
import { Facts, ScheduleLine } from './act-line';
import { scheduleActions, scheduleMetaFacts } from './model';
import type { ScheduleControl, ScheduleState } from './model';
import { ObjectIdChip } from './object-link';

/** A schedule as the stream shows it: what the host knows of it, in the stream's words. */
export interface ScheduleView {
  id: string;
  /** The cadence in words: "every minute". */
  cadence: string;
  /** What each run asks the agent. */
  prompt: string;
  state: ScheduleState;
  /** Runs so far; `runsMore` when there are more than the count says. */
  runs?: number;
  runsMore?: boolean;
  /** Seconds to the next run, while it runs. */
  secondsLeft?: number;
  /** What its runs have cost so far, in dollars. */
  cost?: number;
  /** The last run's time ("11:32"), for a schedule that is done. */
  lastRunAt?: string;
  /** Why its last run failed, while that run is its latest (running or paused). */
  failure?: string;
  /** A manual run was asked for and the server has not recorded it yet. */
  runStarting?: boolean;
  /** Its pause / resume control, from its status on the server (`scheduleControl`); none once done or gone. */
  control?: ScheduleControl;
  /** Its own page. */
  href?: string;
}

/** What a schedule's actions do; an action the host does not pass is not offered. */
export interface ScheduleHandlers {
  onPause?: () => unknown;
  onResume?: () => unknown;
  /** Runs it once by hand, out of its cadence. */
  onRun?: () => unknown;
}

/**
 * The schedule a step made: the schedule line as its header (its state, its cadence, the link to its page, its
 * actions), then the prompt it runs, then its meta: when it runs next, its runs and what they cost, and its ID as the
 * stream's object chip, which copies it and does not open it again.
 */
export function ScheduleBlock({ schedule, ...handlers }: { schedule: ScheduleView } & ScheduleHandlers) {
  const idChip = scheduleActions(schedule, { place: 'tracker', canRun: Boolean(handlers.onRun) }).idChip;
  return (
    <ActBlock
      aria-label="Schedule"
      line={<ScheduleLine schedule={schedule} place="tracker" {...handlers} />}
      description={schedule.prompt}
      meta={<Facts facts={scheduleMetaFacts(schedule)} />}
      reference={idChip && <ObjectIdChip id={schedule.id} kind="schedule" />}
      state={schedule.state}
    />
  );
}
