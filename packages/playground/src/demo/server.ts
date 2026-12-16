import { decided, isAgentSchedule, isRecord, rebase, sentFromPage, waitingCalls } from './scenarios/build';
import type {
  AgentSchedule,
  CostGroup,
  DemoAction,
  Scenario,
  ScenarioStep,
  Schedule,
  ScheduleTrigger,
  ServerSnapshot,
  StepRun,
  StoredMessage,
  TraceSummary,
} from './types';

/* ----------------------------------------------------------------------------------------------------------------
 * The mocked server: which scenario step it stands at, and what the page did to it since (paused a schedule, decided
 * an approval, sent a message, ran a schedule by hand). The MSW handlers read and change it; the controls step it. It
 * answers the way the real API would: pause leaves the next fire time as it was, resume counts from now, an approval
 * resumes the waiting run, a manual run leaves the next fire time and is recorded as a trigger once it has started.
 * ---------------------------------------------------------------------------------------------------------------- */

/** What the page did on top of the step it stands at. Times are wall-clock. */
export interface DemoEdits {
  /** Schedule changes by id (pause, resume). */
  schedules: Record<string, Partial<AgentSchedule>>;
  /** Approval decisions by tool call id. */
  decisions: Record<string, boolean>;
  /** Schedules deleted, by id: gone with their trigger history, as the API deletes them. */
  deleted?: string[];
  /** The id the page gave each message it sent, by stored message id: its pending bubble becomes the stored one. */
  sent: Record<string, string>;
  /** The step's run ended (an approval resumed it). */
  runEnded?: boolean;
  /** Schedules run by hand, oldest first. */
  manualRuns?: ManualRunEdit[];
}

/**
 * A schedule run by hand, simulated: it goes as a recorded run of the schedule went (that run's trigger, cost and trace,
 * under a run id of its own), or fails as the scenario scripts it. The server records it `RUN_LANDS_MS` after the
 * request, standing for the worker starting the run. Times are wall-clock.
 */
export interface ManualRunEdit {
  scheduleId: string;
  threadId?: string;
  /** When it was asked for: the fire time the API answers with. */
  firedAt: number;
  /** When the server records its trigger. */
  landsAt: number;
  runId: string;
  outcome: 'succeeded' | 'failed';
  error?: string;
  /** The recorded run's cost, under this run's id. */
  costs: CostGroup[];
  /** The recorded run's trace summary, under this run's id and times. */
  trace?: TraceSummary;
}

/** How long the mocked server takes to record a manual run's trigger: the worker starting the run. */
export const RUN_LANDS_MS = 2_000;

export interface DemoState {
  scenarioId: string;
  step: number;
  /** Added to every recorded time: the step's recorded moment is the moment the step was entered. */
  offset: number;
  edits: DemoEdits;
}

/** A frame on the thread subscription (`POST /agents/:agentId/threads/subscribe`). */
export type ThreadChunk =
  | { type: 'start'; runId: string; from: 'AGENT'; payload: Record<string, never> }
  | {
      type: 'thread-run-status';
      runId: string;
      from: 'AGENT';
      payload: { status: 'success' | 'failed' | 'aborted' | 'suspended' };
    }
  | {
      type: 'thread-history';
      runId: '';
      from: 'AGENT';
      payload: { messages: StoredMessage[]; hasMore: boolean; activeRunId?: string };
    };

/** Why the state changed: a step was entered, or the page acted on the current step. */
export type DemoChange = { kind: 'step'; step: number } | { kind: 'edit' } | { kind: 'notice'; text: string };

export interface DemoStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const STATE_KEY = 'mastra-studio:demo-state';

const MINUTE = 60_000;
const EMPTY_EDITS = (): DemoEdits => ({ schedules: {}, decisions: {}, sent: {} });

/** The first fire time after `now` for a cron the demo can count (every minute); otherwise `fallback`. */
function nextFire(cron: string | undefined, now: number, fallback?: number): number | undefined {
  if (cron === '* * * * *') return Math.floor(now / MINUTE) * MINUTE + MINUTE;
  return fallback;
}

export class DemoServer {
  readonly scenarios: Scenario[];
  scenario: Scenario;
  state: DemoState;
  private readonly storage: DemoStorage | undefined;
  private readonly now: () => number;
  private readonly listeners = new Set<(change: DemoChange) => void>();
  private readonly streams = new Set<(chunk: ThreadChunk) => void>();

  constructor({
    scenarios,
    scenarioId,
    step = 0,
    resume = false,
    storage,
    now = () => Date.now(),
  }: {
    scenarios: Scenario[];
    scenarioId: string;
    step?: number;
    /** Continue from the stored state of the same scenario (a reload, another tab). */
    resume?: boolean;
    storage?: DemoStorage;
    now?: () => number;
  }) {
    const scenario = scenarios.find(candidate => candidate.id === scenarioId);
    if (!scenario) throw new Error(`Unknown demo scenario "${scenarioId}"`);
    this.scenarios = scenarios;
    this.scenario = scenario;
    this.storage = storage;
    this.now = now;
    const stored = resume ? this.readStored() : undefined;
    this.state =
      stored && stored.scenarioId === scenarioId && stored.step < scenario.steps.length
        ? stored
        : this.entered(Math.min(Math.max(step, 0), scenario.steps.length - 1));
    this.save();
  }

  /* --- reading ---------------------------------------------------------------------------------------------- */

  get step(): ScenarioStep {
    return this.scenario.steps[this.state.step];
  }

  get nextStep(): ScenarioStep | undefined {
    return this.scenario.steps[this.state.step + 1];
  }

  /** Whether doing `action` on the page now plays the next step. */
  expects(action: DemoAction): boolean {
    return this.nextStep?.via === action;
  }

  /** The server as it stands now: the step, rebased to now, with what the page did to it. */
  snapshot(): ServerSnapshot {
    const base = withManualRuns(rebase(this.step.snapshot, this.state.offset), this.state.edits.manualRuns, this.now());
    const { schedules, decisions, sent } = this.state.edits;
    const deleted = new Set(this.state.edits.deleted ?? []);
    return {
      ...base,
      schedules: base.schedules
        .filter(schedule => !deleted.has(schedule.id))
        .map(schedule => this.liveSchedule(schedule, schedules[schedule.id])),
      triggers: Object.fromEntries(Object.entries(base.triggers).filter(([scheduleId]) => !deleted.has(scheduleId))),
      messages: Object.fromEntries(
        Object.entries(base.messages).map(([threadId, messages]) => [
          threadId,
          messages.map(message => {
            let edited = message;
            const clientMessageId = sent[message.id];
            if (clientMessageId) edited = sentFromPage(edited, clientMessageId);
            for (const [toolCallId, approved] of Object.entries(decisions)) {
              if (callIn(edited, toolCallId)) {
                edited = decided(edited, toolCallId, approved, this.scenario.simulatedResults?.[toolCallId]);
              }
            }
            return edited;
          }),
        ]),
      ),
    };
  }

  /** A recorded value with its moments moved to the current step's now. */
  rebased<T>(value: T): T {
    return rebase(value, this.state.offset);
  }

  /** The run the agent is on now, if any. */
  run(): StepRun | undefined {
    return this.state.edits.runEnded ? undefined : this.step.run;
  }

  /** A schedule as the API returns it now: a running one that came due counts to its next fire. */
  private liveSchedule(schedule: Schedule, edit: Partial<AgentSchedule> | undefined): Schedule {
    const edited = edit && isAgentSchedule(schedule) ? { ...schedule, ...edit } : schedule;
    if (edited.status !== 'active' || edited.nextFireAt === undefined || edited.nextFireAt > this.now()) return edited;
    return { ...edited, nextFireAt: nextFire(edited.cron, this.now(), edited.nextFireAt) ?? edited.nextFireAt };
  }

  /* --- stepping --------------------------------------------------------------------------------------------- */

  /**
   * Enters a step. With `carry` (the page's own action led here) what the page did before stays done: a schedule paused
   * while a request waited is still paused once the request is answered. Any other way in starts the step clean.
   */
  goTo(index: number, { sentAs, carry = false }: { sentAs?: string; carry?: boolean } = {}): void {
    if (index < 0 || index >= this.scenario.steps.length) return;
    const before = this.run();
    const { schedules, decisions, deleted, manualRuns } = this.state.edits;
    this.state = this.entered(index);
    if (carry) this.state.edits = { ...this.state.edits, schedules, decisions, deleted, manualRuns };
    this.endAnsweredRun();
    const step = this.step;
    // A message sent from the page: its pending bubble turns into the stored message.
    if (sentAs && step.via === 'send') {
      const sent = this.sentMessageId(step);
      if (sent) this.state.edits.sent[sent] = sentAs;
    }
    this.save();
    this.announceRun(before, this.run(), { startedByPage: Boolean(sentAs) });
    this.emit({ kind: 'step', step: index });
  }

  next(): void {
    this.goTo(this.state.step + 1);
  }

  previous(): void {
    this.goTo(this.state.step - 1);
  }

  restart(): void {
    this.goTo(0);
  }

  /* --- what the page does ----------------------------------------------------------------------------------- */

  /**
   * A message sent from the composer. Plays the next step when it is the scripted user turn and answers with the run
   * it starts; otherwise nothing is sent.
   */
  send(clientMessageId?: string): { runId: string } | undefined {
    if (!this.expects('send')) {
      this.notify('Nothing scripted to send at this step');
      return undefined;
    }
    this.goTo(this.state.step + 1, { sentAs: clientMessageId ?? `demo-${this.now()}`, carry: true });
    return { runId: this.run()?.id ?? `demo-run-${this.now()}` };
  }

  /**
   * An approval decision. Plays the next step when it is that decision on that call; otherwise records it on the call.
   * The waiting run goes on once none of its calls waits.
   */
  decide(toolCallId: string, approved: boolean): void {
    if (this.expects(approved ? 'approve' : 'decline') && this.nextStepAnswers(toolCallId)) {
      this.goTo(this.state.step + 1, { carry: true });
      return;
    }
    const before = this.run();
    this.state.edits.decisions[toolCallId] = approved;
    this.endAnsweredRun();
    this.save();
    this.announceRun(before, this.run());
    this.emit({ kind: 'edit' });
  }

  /** Stop the agent's run (the composer's Stop). Returns whether a run was stopped. */
  abort(): boolean {
    const before = this.run();
    if (!before) return false;
    this.state.edits.runEnded = true;
    this.save();
    this.push(status(before.id, 'aborted'));
    this.emit({ kind: 'edit' });
    return true;
  }

  /** Pause or resume a schedule, as the API does. Returns the schedule as the API would. */
  setSchedule(scheduleId: string, action: 'pause' | 'resume'): Schedule | undefined {
    if (action === 'pause' && this.expects('pause')) {
      this.goTo(this.state.step + 1);
      return this.schedule(scheduleId);
    }
    const current = this.schedule(scheduleId);
    if (!current) return undefined;
    const now = this.now();
    const change: Partial<AgentSchedule> =
      action === 'pause'
        ? // The server changes the status only: the next fire time stays where it was.
          { status: 'paused', updatedAt: now, nextFireAt: current.nextFireAt }
        : { status: 'active', updatedAt: now, nextFireAt: nextFire(current.cron, now, current.nextFireAt) ?? now };
    this.state.edits.schedules[scheduleId] = { ...this.state.edits.schedules[scheduleId], ...change };
    this.save();
    this.emit({ kind: 'edit' });
    return this.schedule(scheduleId);
  }

  /**
   * Run a schedule once by hand, as `POST /schedules/:id/run` does: the next fire time stays; the run is recorded as a
   * manual trigger once it has started (`RUN_LANDS_MS` later). It goes as the schedule's latest recorded run that went
   * well went, or fails as the scenario scripts. Returns the API's answer, or nothing for an unknown schedule.
   */
  runSchedule(scheduleId: string): { scheduleId: string; claimId: string; scheduledFireAt: number } | undefined {
    const schedule = this.schedule(scheduleId);
    if (!schedule) return undefined;
    const firedAt = this.now();
    const claimId = `manual_${scheduleId}_${firedAt}`;
    const failure = this.scenario.manualRunFailure;
    const recorded = failure ? undefined : this.recordedRunOf(scheduleId);
    const runId = recorded ? `manual-${firedAt}-${recorded.runId}` : claimId;
    const landsAt = firedAt + RUN_LANDS_MS;
    const run: ManualRunEdit = {
      scheduleId,
      threadId: 'threadId' in schedule ? schedule.threadId : undefined,
      firedAt,
      landsAt,
      runId,
      outcome: failure ? 'failed' : 'succeeded',
      error: failure,
      costs: (recorded?.costs ?? []).map(group => ({ ...group, dimensions: { ...group.dimensions, runId } })),
      trace: recorded?.trace && {
        ...recorded.trace,
        runId,
        startedAt: landsAt,
        endedAt:
          recorded.trace.endedAt !== undefined
            ? landsAt + recorded.trace.endedAt - recorded.trace.startedAt
            : undefined,
      },
    };
    this.state.edits.manualRuns = [...(this.state.edits.manualRuns ?? []), run];
    this.save();
    this.emit({ kind: 'edit' });
    return { scheduleId, claimId, scheduledFireAt: firedAt };
  }

  /**
   * The schedule's latest recorded run that went well, with its cost and trace: in the server as it stands, else in
   * the scenario's later steps (a schedule that has not run yet at this step).
   */
  private recordedRunOf(scheduleId: string): { runId: string; costs: CostGroup[]; trace?: TraceSummary } | undefined {
    const pools = [this.snapshot(), ...[...this.scenario.steps].reverse().map(step => step.snapshot)];
    const trigger = pools
      .flatMap(pool => pool.triggers[scheduleId] ?? [])
      .find((candidate): candidate is ScheduleTrigger & { runId: string } =>
        Boolean(candidate.runId && candidate.outcome !== 'failed' && candidate.triggerKind !== 'manual'),
      );
    if (!trigger) return undefined;
    const costs =
      pools
        .map(pool =>
          Object.values(pool.costs)
            .flat()
            .filter(group => group.dimensions.runId === trigger.runId),
        )
        .find(groups => groups.length > 0) ?? [];
    const trace = pools.flatMap(pool => pool.traces).find(candidate => candidate.runId === trigger.runId);
    return { runId: trigger.runId, costs, trace };
  }

  /**
   * Delete a schedule, as the API does: the schedule and its trigger history go; the thread, the costs and the traces
   * stay. Plays the next step when it is that deletion. Returns whether there was such a schedule.
   */
  deleteSchedule(scheduleId: string): boolean {
    if (!this.schedule(scheduleId)) return false;
    if (this.expects('delete')) {
      this.goTo(this.state.step + 1);
      return true;
    }
    this.state.edits.deleted = [...(this.state.edits.deleted ?? []), scheduleId];
    this.save();
    this.emit({ kind: 'edit' });
    return true;
  }

  /**
   * Another tab of the same demo changed the stored state (a schedule page opened from the chat paused or deleted
   * the schedule): take it, and tell this page, as a live server's push would.
   */
  sync(raw: string | null): void {
    let stored: unknown;
    try {
      stored = raw ? JSON.parse(raw) : undefined;
    } catch {
      return;
    }
    if (!isDemoState(stored) || stored.scenarioId !== this.scenario.id) return;
    if (stored.step >= this.scenario.steps.length) return;
    const stepped = stored.step !== this.state.step;
    this.state = stored;
    this.emit(stepped ? { kind: 'step', step: stored.step } : { kind: 'edit' });
  }

  schedule(scheduleId: string): Schedule | undefined {
    return this.snapshot().schedules.find(schedule => schedule.id === scheduleId);
  }

  /* --- the thread subscription ------------------------------------------------------------------------------ */

  /** A page opened the thread stream. Returns how to close it. */
  openStream(push: (chunk: ThreadChunk) => void): () => void {
    this.streams.add(push);
    // A page that opens the stream mid-run (a reload, a step entered from the address) learns the run is on.
    // (A run waiting on an approval needs no word: the stored message names the approval and its run.)
    const run = this.run();
    if (run?.status === 'running') push({ type: 'start', runId: run.id, from: 'AGENT', payload: {} });
    return () => this.streams.delete(push);
  }

  /** History, as the stream sends it first when a page asks for it (a reopened stream). */
  history(threadId: string): ThreadChunk {
    return {
      type: 'thread-history',
      runId: '',
      from: 'AGENT',
      payload: { messages: this.snapshot().messages[threadId] ?? [], hasMore: false, activeRunId: this.run()?.id },
    };
  }

  /** A quiet word for whoever shows the demo's state. */
  notify(text: string): void {
    this.emit({ kind: 'notice', text });
  }

  subscribe(listener: (change: DemoChange) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /* --- internals -------------------------------------------------------------------------------------------- */

  private entered(index: number): DemoState {
    const step = this.scenario.steps[index];
    return { scenarioId: this.scenario.id, step: index, offset: this.now() - step.at, edits: EMPTY_EDITS() };
  }

  /** Whether the next step no longer holds this call as waiting: the decision it scripts is on this call. */
  private nextStepAnswers(toolCallId: string): boolean {
    const messages = this.nextStep?.snapshot.messages[this.scenario.threadId] ?? [];
    return !waitingCalls(messages).includes(toolCallId);
  }

  /** A run that waits on approvals goes on, and here ends, once none of its calls waits. */
  private endAnsweredRun(): void {
    if (this.run()?.status !== 'suspended') return;
    const waiting = waitingCalls(this.snapshot().messages[this.scenario.threadId] ?? []);
    if (waiting.length === 0) this.state.edits.runEnded = true;
  }

  /** The user message a send step adds to the scenario's thread. */
  private sentMessageId(step: ScenarioStep): string | undefined {
    const previous = new Set(
      (this.scenario.steps[this.state.step - 1]?.snapshot.messages[this.scenario.threadId] ?? []).map(
        message => message.id,
      ),
    );
    return step.snapshot.messages[this.scenario.threadId]?.find(
      message => !previous.has(message.id) && (message.role === 'user' || message.type === 'user'),
    )?.id;
  }

  /**
   * Tells open pages how the agent's run changed between two moments, as the real stream does: the run that ended
   * reports its outcome, a run that began reports its start (unless the page started it itself), and a run the page
   * follows that stops to wait on an approval reports `suspended`.
   */
  private announceRun(before: StepRun | undefined, after: StepRun | undefined, { startedByPage = false } = {}) {
    if (before && before.id !== after?.id) this.push(status(before.id, 'success'));
    if (!after) return;
    const isNew = after.id !== before?.id;
    if (after.status === 'running') {
      if (isNew && !startedByPage) this.push({ type: 'start', runId: after.id, from: 'AGENT', payload: {} });
      return;
    }
    // Waiting on an approval: a run the page follows (it sent the message, or saw it running) hears it stopped to
    // wait; one it never followed needs no word, the stored message names the approval and its run.
    if (startedByPage || (!isNew && before?.status === 'running')) this.push(status(after.id, 'suspended'));
  }

  private push(chunk: ThreadChunk) {
    for (const stream of this.streams) stream(chunk);
  }

  private emit(change: DemoChange) {
    for (const listener of this.listeners) listener(change);
  }

  private readStored(): DemoState | undefined {
    try {
      const raw = this.storage?.getItem(STATE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : undefined;
      return isDemoState(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private save() {
    try {
      this.storage?.setItem(STATE_KEY, JSON.stringify(this.state));
    } catch {
      // Storage full or blocked: the demo still runs, it just starts over on reload.
    }
  }
}

/** The server with the manual runs it has recorded by `now`: each one's trigger, newest first, its cost and trace. */
function withManualRuns(snapshot: ServerSnapshot, runs: ManualRunEdit[] | undefined, now: number): ServerSnapshot {
  const landed = (runs ?? []).filter(run => run.landsAt <= now);
  if (landed.length === 0) return snapshot;
  const triggers = { ...snapshot.triggers };
  const costs = { ...snapshot.costs };
  for (const run of landed) {
    const trigger: ScheduleTrigger = {
      id: `manual-${run.firedAt}`,
      scheduleId: run.scheduleId,
      runId: run.runId,
      scheduledFireAt: run.firedAt,
      actualFireAt: run.landsAt,
      outcome: run.outcome,
      ...(run.error ? { error: run.error } : {}),
      triggerKind: 'manual',
    };
    triggers[run.scheduleId] = [trigger, ...(triggers[run.scheduleId] ?? [])];
    if (run.threadId && run.costs.length > 0) costs[run.threadId] = [...(costs[run.threadId] ?? []), ...run.costs];
  }
  const traces = landed.flatMap(run => (run.trace ? [run.trace] : []));
  return { ...snapshot, triggers, costs, traces: [...snapshot.traces, ...traces] };
}

function status(runId: string, outcome: 'success' | 'suspended' | 'aborted'): ThreadChunk {
  return { type: 'thread-run-status', runId, from: 'AGENT', payload: { status: outcome } };
}

function callIn(message: StoredMessage, toolCallId: string): boolean {
  return message.content.parts.some(
    part => part.type === 'tool-invocation' && part.toolInvocation.toolCallId === toolCallId,
  );
}

function isDemoState(value: unknown): value is DemoState {
  return (
    isRecord(value) &&
    typeof value.scenarioId === 'string' &&
    typeof value.step === 'number' &&
    typeof value.offset === 'number' &&
    isRecord(value.edits)
  );
}
