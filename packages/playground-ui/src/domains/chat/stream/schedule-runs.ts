import { shortObjectId } from './model';
import type { RunState } from './model';

/* ----------------------------------------------------------------------------------------------------------------
 * A schedule's run, as its page lists it: when it fired, how it stands, how long it took, what it cost and its trace.
 * Pure: the host reads the trigger and the trace and hands them in.
 * ---------------------------------------------------------------------------------------------------------------- */

/** What a schedule's trigger records about one fire (`GET /schedules/:id/triggers`). */
export interface RunTrigger {
  /** How the fire went: whether it started a run (`succeeded`, `published`, `delivered`, `persisted`), or not. */
  outcome?: string;
  /** Why the fire failed. */
  error?: string;
  /** A workflow run's own summary; the server sends it for workflow schedules only. */
  run?: { status: string; durationMs?: number; error?: string };
}

/** What a run's trace says about it. */
export interface RunTraceOutcome {
  status: 'success' | 'error' | 'running';
  startedAt: number;
  endedAt?: number;
}

export interface RunOutcome {
  /** The run's state in the stream's words (Running, Done, Failed). */
  state?: RunState;
  /** An outcome the stream has no state for, as the server names it ("Skipped"). */
  word?: string;
  /** Why it failed, when something says. */
  error?: string;
  durationMs?: number;
}

const capitalized = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** A workflow run's status in the stream's words; the ones the stream has no state for keep their own. */
function workflowOutcome(run: NonNullable<RunTrigger['run']>): RunOutcome {
  const { status, durationMs, error } = run;
  if (status === 'success') return { state: 'done', durationMs };
  if (status === 'failed') return { state: 'failed', durationMs, error };
  if (status === 'running' || status === 'pending' || status === 'waiting') return { state: 'running' };
  return { word: capitalized(status), durationMs };
}

/**
 * How a run stands, from what its trigger and its trace record. A trigger says whether the fire started a run; for an
 * agent schedule that is all it says (`succeeded` means a run was started, not that it ended well), so how the run
 * itself went is its trace's: running, done, or failed. A workflow schedule's trigger carries its run's status. A fire
 * that failed to start a run is Failed whatever else is known. With neither a workflow run nor a trace, the outcome is
 * not known and is left out, never guessed.
 */
export function runOutcome(trigger: RunTrigger, trace?: RunTraceOutcome | null): RunOutcome {
  const { outcome } = trigger;
  if (outcome === 'failed') return { state: 'failed', error: trigger.error ?? trigger.run?.error };
  if (outcome === 'skipped' || outcome === 'discarded' || outcome === 'aborted') return { word: capitalized(outcome) };
  if (trigger.run) return workflowOutcome(trigger.run);
  if (!trace) return {};
  const durationMs = trace.endedAt !== undefined ? trace.endedAt - trace.startedAt : undefined;
  if (trace.status === 'error') return { state: 'failed', durationMs };
  if (trace.status === 'running') return { state: 'running' };
  return { state: 'done', durationMs };
}

/** The confirmation's one sentence: the schedule by its cadence and short ID, then what goes and what stays. */
export function deleteScheduleWords({
  cadence,
  id,
  hasConversation,
}: {
  cadence: string;
  id: string;
  hasConversation: boolean;
}): string {
  const stays = hasConversation ? "the conversation and the runs' traces stay" : "the runs' traces stay";
  return `This deletes the schedule that runs ${cadence} (${shortObjectId(id)}) and its run history; ${stays}.`;
}
