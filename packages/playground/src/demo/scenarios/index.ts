import type { AgentSchedule, Scenario, ScenarioStep, ServerSnapshot, StoredMessage } from '../types';
import {
  AGENT_ID,
  awaitingApproval,
  callInProgress,
  costsOf,
  decided,
  isRecord,
  messageOf,
  recordedSnapshot,
  recordedThread,
  scheduleAt,
  scheduleOf,
  threadListWith,
  time,
  traceOf,
  triggersUntil,
  withTracedSteps,
} from './build';

/* ----------------------------------------------------------------------------------------------------------------
 * The scenarios. Each is a thread stepped through the moments of a real conversation; every step is the server's
 * state at that moment. Main source: thread `b4798366-…` ("SPCX stock price now and recurring every-minute updates").
 * ---------------------------------------------------------------------------------------------------------------- */

const SPCX_THREAD_ID = 'b4798366-ddaf-4e34-af5c-dfeb55581bf6';
const spcx = recordedThread(SPCX_THREAD_ID);

// The recorded conversation, in order. The thread also holds a "Stop the schedule" turn before the notes.md turn;
// the scenarios leave it out so the approval meets a running schedule, which is then paused with the button.
const askPrice = messageOf(spcx, 'b15124ea');
const firstReply = withTracedSteps(messageOf(spcx, '30d00ba2'), traceOf(spcx, messageOf(spcx, '30d00ba2')));
const firstRunSignal = messageOf(spcx, '6e196a70');
const firstRunReply = messageOf(spcx, 'fd735b06');
const secondRunSignal = messageOf(spcx, '8630d3d0');
const secondRunReply = messageOf(spcx, '1fc862ef');
const askNotes = messageOf(spcx, '87589365');
const notesSteps = messageOf(spcx, '94acace3');
const notesAnswer = messageOf(spcx, '38afe160');

const firstTurn = traceOf(spcx, messageOf(spcx, '30d00ba2'));
const notesTurn = traceOf(spcx, notesSteps);
const searchCallId = toolCallIdOf(firstReply, 'web_search');
const deleteCallId = toolCallIdOf(notesSteps, 'mastra_workspace_delete');

// The schedule the first turn started, as `start_schedule` returned it, and its two recorded runs.
const startCall = firstTurn.toolCalls.find(call => call.toolName === 'start_schedule');
const recordedSchedule = scheduleOf(spcx, 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f');
const startedAt = isRecord(startCall?.result) ? startCall.result.createdAt : undefined;
const createdAt = typeof startedAt === 'number' ? startedAt : recordedSchedule.createdAt;
const runs = spcx.triggers[recordedSchedule.id] ?? [];

const MINUTE = 60_000;
const nextMinute = (at: number) => Math.floor(at / MINUTE) * MINUTE + MINUTE;

/** The schedule as it stood at `at`: running since the first turn, the runs fired by then counted. */
function scheduleAtMoment(at: number, status: AgentSchedule['status'] = 'active'): AgentSchedule {
  const fired = triggersUntil(runs, at);
  const last = fired[0];
  return scheduleAt(recordedSchedule, {
    status,
    createdAt,
    updatedAt: at,
    nextFireAt: nextMinute(at),
    lastFireAt: last?.actualFireAt ?? undefined,
    lastRunId: last ? `sched_${recordedSchedule.id}_${last.scheduledFireAt}` : undefined,
  });
}

/** The server with the SPCX thread as it stood at `at`, holding `messages`. */
function spcxAt(at: number, messages: StoredMessage[], schedule?: AgentSchedule): ServerSnapshot {
  const base = recordedSnapshot(at, SPCX_THREAD_ID);
  const runIds = new Set<string>([firstTurn.runId]);
  for (const run of triggersUntil(runs, at)) if (run.runId) runIds.add(run.runId);
  if (at >= notesTurn.startedAt) runIds.add(notesTurn.runId);
  return {
    threads: threadListWith(base.threads, SPCX_THREAD_ID, messages.length > 0),
    messages: { ...base.messages, [SPCX_THREAD_ID]: messages },
    schedules: [
      ...base.schedules.filter(candidate => candidate.id !== recordedSchedule.id),
      ...(schedule ? [schedule] : []),
    ],
    triggers: { ...base.triggers, [recordedSchedule.id]: schedule ? triggersUntil(runs, at) : [] },
    costs: { ...base.costs, [SPCX_THREAD_ID]: costsOf(spcx.costs, runIds) },
    // The thread's runs that happened by then left their traces; other threads' stay as recorded.
    traces: base.traces.filter(trace => !spcxRunIds.has(trace.runId) || runIds.has(trace.runId)),
  };
}

/** Every run the SPCX thread recorded. */
const spcxRunIds = new Set(Object.values(spcx.traces).map(trace => trace.runId));

/* --- schedule-and-approval -------------------------------------------------------------------------------------- */

const T = {
  ask: time(askPrice.createdAt),
  answered: (firstTurn.endedAt ?? firstTurn.startedAt) + 2_000,
  firstRun: time(firstRunReply.createdAt) + 3_000,
  secondRun: time(secondRunReply.createdAt) + 3_000,
  approval:
    (notesTurn.toolCalls.find(call => call.toolCallId === deleteCallId)?.startedAt ?? notesTurn.startedAt) + 1_000,
  approved: time(notesAnswer.createdAt) + 1_000,
};

const answeredThread = [askPrice, firstReply];
const afterTwoRuns = [...answeredThread, firstRunSignal, firstRunReply, secondRunSignal, secondRunReply];
const waitingOnApproval = [...afterTwoRuns, askNotes, awaitingApproval(notesSteps, deleteCallId, notesTurn.runId)];

const STEP_APPROVAL: ScenarioStep = {
  title: 'Delete waits for approval',
  via: 'send',
  message: textOf(askNotes),
  at: T.approval,
  run: { id: notesTurn.runId, status: 'suspended' },
  snapshot: spcxAt(T.approval, waitingOnApproval, scheduleAtMoment(T.approval)),
};

const STEP_TWO_RUNS: ScenarioStep = {
  title: 'Second scheduled run',
  at: T.secondRun,
  snapshot: spcxAt(T.secondRun, afterTwoRuns, scheduleAtMoment(T.secondRun)),
};

const scheduleAndApproval: Scenario = {
  id: 'schedule-and-approval',
  title: 'Schedule and approval',
  agentId: AGENT_ID,
  threadId: SPCX_THREAD_ID,
  steps: [
    { title: 'New thread', at: T.ask - 5_000, snapshot: spcxAt(T.ask - 5_000, []) },
    {
      title: 'Searching the web',
      via: 'send',
      message: textOf(askPrice),
      at: T.ask + 2_000,
      run: { id: firstTurn.runId, status: 'running' },
      snapshot: spcxAt(T.ask + 2_000, [askPrice, callInProgress(firstReply, searchCallId, firstTurn.runId)]),
    },
    {
      title: 'Schedule running',
      at: T.answered,
      snapshot: spcxAt(T.answered, answeredThread, scheduleAtMoment(T.answered)),
    },
    {
      title: 'First scheduled run',
      at: T.firstRun,
      snapshot: spcxAt(T.firstRun, [...answeredThread, firstRunSignal, firstRunReply], scheduleAtMoment(T.firstRun)),
    },
    STEP_TWO_RUNS,
    STEP_APPROVAL,
    {
      title: 'Approved',
      via: 'approve',
      at: T.approved,
      snapshot: spcxAt(
        T.approved,
        [...afterTwoRuns, askNotes, decided(notesSteps, deleteCallId, true), notesAnswer],
        scheduleAtMoment(T.approved),
      ),
    },
    {
      title: 'Schedule paused',
      via: 'pause',
      at: T.approved + 3_000,
      snapshot: spcxAt(
        T.approved + 3_000,
        [...afterTwoRuns, askNotes, decided(notesSteps, deleteCallId, true), notesAnswer],
        scheduleAtMoment(T.approved + 3_000, 'paused'),
      ),
    },
  ],
};

/* --- thinking -------------------------------------------------------------------------------------------------- */

// The moment between the message and the first step: the run has started and nothing has come back yet.
const thinking: Scenario = {
  id: 'thinking',
  title: 'Agent thinking',
  agentId: AGENT_ID,
  threadId: SPCX_THREAD_ID,
  steps: [
    {
      title: 'Message sent, no step yet',
      at: T.ask + 1_000,
      run: { id: firstTurn.runId, status: 'running' },
      snapshot: spcxAt(T.ask + 1_000, [askPrice]),
    },
  ],
};

/* --- approval-declined ------------------------------------------------------------------------------------------ */

const approvalDeclined: Scenario = {
  id: 'approval-declined',
  title: 'Approval declined',
  agentId: AGENT_ID,
  threadId: SPCX_THREAD_ID,
  simulated:
    'The decline: the recorded run was approved. The declined call carries core’s decline reason as its result; no closing answer was recorded for it, so none is shown.',
  steps: [
    { ...STEP_APPROVAL, via: undefined },
    {
      title: 'Declined',
      via: 'decline',
      at: T.approval + 3_000,
      snapshot: spcxAt(
        T.approval + 3_000,
        [...afterTwoRuns, askNotes, decided(notesSteps, deleteCallId, false)],
        scheduleAtMoment(T.approval + 3_000),
      ),
    },
  ],
};

/* --- schedule-failed -------------------------------------------------------------------------------------------- */

const FAILED_AT = time(secondRunSignal.createdAt) + 6_000;
const FAILURE = 'The run failed: the model provider is overloaded. Try again later.';

const scheduleFailed: Scenario = {
  id: 'schedule-failed',
  title: 'Schedule failed',
  agentId: AGENT_ID,
  threadId: SPCX_THREAD_ID,
  simulated:
    'The failure. The server has no failed schedule status; a run that fails is recorded on its trigger (`outcome: "failed"` with an `error`). This scenario fails the second run that way, with an invented error, and gives it no reply. Studio shows a schedule whose latest run failed as Failed. Run again starts a manual run that goes as the first recorded run went (its trigger, cost and trace under a run id of its own); its turn is not added to the thread.',
  steps: [
    {
      title: 'First scheduled run',
      at: T.firstRun,
      snapshot: spcxAt(T.firstRun, [...answeredThread, firstRunSignal, firstRunReply], scheduleAtMoment(T.firstRun)),
    },
    {
      title: 'Second run failed',
      at: FAILED_AT,
      snapshot: withFailedRun(
        spcxAt(
          FAILED_AT,
          [...answeredThread, firstRunSignal, firstRunReply, secondRunSignal],
          scheduleAtMoment(FAILED_AT),
        ),
      ),
    },
  ],
};

/** The same failure, and a manual run that fails again, with the same error: a scripted outcome, not a recorded one. */
const scheduleFailedAgain: Scenario = {
  ...scheduleFailed,
  id: 'schedule-failed-again',
  title: 'Schedule failed, run again fails',
  simulated:
    'As `schedule-failed`, and Run again fails too: the manual run is recorded as a failed manual trigger with the same invented error, no cost and no trace.',
  manualRunFailure: FAILURE,
};

/** The schedule's latest run, failed. */
function withFailedRun(snapshot: ServerSnapshot): ServerSnapshot {
  const [latest, ...earlier] = snapshot.triggers[recordedSchedule.id] ?? [];
  if (!latest) return snapshot;
  return {
    ...snapshot,
    triggers: {
      ...snapshot.triggers,
      [recordedSchedule.id]: [{ ...latest, outcome: 'failed', error: FAILURE }, ...earlier],
    },
    costs: {
      ...snapshot.costs,
      [SPCX_THREAD_ID]: (snapshot.costs[SPCX_THREAD_ID] ?? []).filter(group => group.dimensions.runId !== latest.runId),
    },
    // A fire that failed started no run: nothing ran, so nothing was traced.
    traces: snapshot.traces.filter(trace => trace.runId !== latest.runId),
  };
}

/* --- schedule-deleted ------------------------------------------------------------------------------------------ */

const STEP_PAUSED = scheduleAndApproval.steps[scheduleAndApproval.steps.length - 1];

/** The server after the schedule was deleted: the API drops the schedule and its trigger history, nothing else. */
function withoutSchedule(snapshot: ServerSnapshot): ServerSnapshot {
  const { [recordedSchedule.id]: _deleted, ...triggers } = snapshot.triggers;
  return {
    ...snapshot,
    schedules: snapshot.schedules.filter(schedule => schedule.id !== recordedSchedule.id),
    triggers,
  };
}

const scheduleDeleted: Scenario = {
  id: 'schedule-deleted',
  title: 'Schedule deleted',
  agentId: AGENT_ID,
  threadId: SPCX_THREAD_ID,
  simulated:
    'The deletion: the recorded schedule was never deleted. The step removes it and its trigger history as `DELETE /schedules/:id` does; the thread, the costs and the traces stay.',
  steps: [
    { ...STEP_PAUSED, via: undefined },
    {
      title: 'Schedule deleted',
      via: 'delete',
      at: STEP_PAUSED.at + 3_000,
      snapshot: withoutSchedule(STEP_PAUSED.snapshot),
    },
  ],
};

/* --- two-schedules ---------------------------------------------------------------------------------------------- */

const other = recordedThread('4825b4dd-fc3f-4dc6-9ddc-579d1510170f');
const otherSchedule = scheduleOf(other, 'agent_81bf29de-26f1-408b-afc4-8cdee0472619');

function withSecondSchedule(snapshot: ServerSnapshot, at: number): ServerSnapshot {
  const moved = scheduleAt(otherSchedule, {
    threadId: SPCX_THREAD_ID,
    status: 'active',
    createdAt: at - 20_000,
    updatedAt: at - 20_000,
    nextFireAt: nextMinute(at),
    // Started moments ago: it has not fired yet.
    lastFireAt: undefined,
    lastRunId: undefined,
  });
  return {
    ...snapshot,
    schedules: [...snapshot.schedules.filter(schedule => schedule.id !== otherSchedule.id), moved],
    triggers: { ...snapshot.triggers, [otherSchedule.id]: [] },
    costs: { ...snapshot.costs, [SPCX_THREAD_ID]: [...(snapshot.costs[SPCX_THREAD_ID] ?? []), ...other.costs] },
  };
}

const twoSchedules: Scenario = {
  id: 'two-schedules',
  title: 'Two schedules',
  agentId: AGENT_ID,
  threadId: SPCX_THREAD_ID,
  simulated:
    'The second schedule: it is the schedule recorded in thread `4825b4dd-…`, moved into this thread and running. No recorded thread ran two schedules at once.',
  steps: [
    STEP_TWO_RUNS,
    {
      title: 'Two schedules running',
      at: T.secondRun + 2_000,
      snapshot: withSecondSchedule(STEP_TWO_RUNS.snapshot, T.secondRun),
    },
  ],
};

/* --- requests-and-schedules ------------------------------------------------------------------------------------- */

const DELETED_FILES = ['notes.md', 'prices.md', 'summary.md'];
const deleteIdOf = (file: string) => `simulated-delete-${file}`;

/** The recorded request with other words: three files to delete. */
const askDeletes = withText(askNotes, 'Delete notes.md, prices.md and summary.md.');

/** The recorded reply's delete call, once for each file, all waiting: the agent asked for the three at once. */
const deletesWaiting = (() => {
  const call = notesSteps.content.parts.find(
    part => part.type === 'tool-invocation' && part.toolInvocation.toolCallId === deleteCallId,
  );
  if (call?.type !== 'tool-invocation') throw new Error('No recorded delete call');
  const { toolName } = call.toolInvocation;
  const calls = DELETED_FILES.map(file => ({ toolCallId: deleteIdOf(file), toolName, args: { path: file } }));
  return {
    ...notesSteps,
    content: {
      ...notesSteps.content,
      parts: calls.map(invocation => ({
        type: 'tool-invocation' as const,
        toolInvocation: { state: 'call' as const, ...invocation },
        createdAt: call.createdAt,
      })),
      metadata: {
        ...notesSteps.content.metadata,
        runId: notesTurn.runId,
        pendingToolApprovals: Object.fromEntries(
          calls.map(invocation => [invocation.toolCallId, { ...invocation, runId: notesTurn.runId }]),
        ),
      },
    },
  };
})();

/** The thread with the second schedule, its one run failed a minute before `at`. */
function withFailedSecondSchedule(snapshot: ServerSnapshot, at: number): ServerSnapshot {
  const [recorded] = other.triggers[otherSchedule.id] ?? [];
  if (!recorded) throw new Error('No recorded run of the second schedule');
  const firedAt = nextMinute(at) - 2 * MINUTE;
  return {
    ...snapshot,
    schedules: [
      ...snapshot.schedules.filter(schedule => schedule.id !== otherSchedule.id),
      scheduleAt(otherSchedule, {
        threadId: SPCX_THREAD_ID,
        status: 'active',
        createdAt: firedAt - 20_000,
        updatedAt: firedAt,
        nextFireAt: nextMinute(at),
        lastFireAt: firedAt,
        lastRunId: undefined,
      }),
    ],
    triggers: {
      ...snapshot.triggers,
      [otherSchedule.id]: [
        { ...recorded, scheduledFireAt: firedAt, actualFireAt: firedAt, outcome: 'failed', error: FAILURE },
      ],
    },
  };
}

const requestsAt = (at: number, reply: StoredMessage) =>
  withFailedSecondSchedule(spcxAt(at, [...afterTwoRuns, askDeletes, reply], scheduleAtMoment(at)), at);

const requestsAndSchedules: Scenario = {
  id: 'requests-and-schedules',
  title: 'Several requests and schedules',
  agentId: AGENT_ID,
  threadId: SPCX_THREAD_ID,
  simulated:
    'The second schedule and the three requests. The schedule is the one recorded in thread `4825b4dd-…`, moved into this thread; its one run is made to fail, with the invented error of `schedule-failed`. The request is the recorded notes.md one reworded for three files, and the reply asks for three deletes at once: the recorded delete call, once per file, with results worded as the recorded one. No closing answer exists, so none is shown.',
  simulatedResults: Object.fromEntries(DELETED_FILES.map(file => [deleteIdOf(file), `Deleted ${file}`])),
  steps: [
    {
      title: 'Two schedules, one failed',
      at: T.secondRun,
      snapshot: withFailedSecondSchedule(STEP_TWO_RUNS.snapshot, T.secondRun),
    },
    {
      title: 'Three deletes wait for approval',
      via: 'send',
      message: textOf(askDeletes),
      at: T.approval,
      run: { id: notesTurn.runId, status: 'suspended' },
      snapshot: requestsAt(T.approval, deletesWaiting),
    },
    {
      title: 'One approved, two wait',
      via: 'approve',
      at: T.approval + 3_000,
      run: { id: notesTurn.runId, status: 'suspended' },
      snapshot: requestsAt(
        T.approval + 3_000,
        decided(deletesWaiting, deleteIdOf('notes.md'), true, 'Deleted notes.md'),
      ),
    },
  ],
};

/* --- long-thread ------------------------------------------------------------------------------------------------ */

const long = recordedThread('a197c4ac-2bb7-49bc-bd4f-fc733451360c');
const LONG_AT = time(long.messages.at(-1)?.createdAt ?? 0) + 30_000;

const longThread: Scenario = {
  id: 'long-thread',
  title: 'Long thread',
  agentId: AGENT_ID,
  threadId: long.thread.id,
  steps: [
    { title: 'Ten scheduled runs, as recorded', at: LONG_AT, snapshot: recordedSnapshot(LONG_AT, long.thread.id) },
  ],
};

export const SCENARIOS: Scenario[] = [
  scheduleAndApproval,
  approvalDeclined,
  scheduleFailed,
  scheduleFailedAgain,
  twoSchedules,
  requestsAndSchedules,
  longThread,
  thinking,
  scheduleDeleted,
];

export function scenarioById(id: string): Scenario | undefined {
  return SCENARIOS.find(scenario => scenario.id === id);
}

/* --- helpers ---------------------------------------------------------------------------------------------------- */

function toolCallIdOf(message: StoredMessage, toolName: string): string {
  for (const part of message.content.parts) {
    if (part.type === 'tool-invocation' && part.toolInvocation.toolName === toolName)
      return part.toolInvocation.toolCallId;
  }
  throw new Error(`No ${toolName} call in message ${message.id}`);
}

/** A message with its text replaced. */
function withText(message: StoredMessage, text: string): StoredMessage {
  return {
    ...message,
    content: {
      ...message.content,
      parts: message.content.parts.map(part => (part.type === 'text' ? { ...part, text } : part)),
    },
  };
}

function textOf(message: StoredMessage): string {
  return message.content.parts
    .map(part => (part.type === 'text' ? part.text : ''))
    .join('')
    .trim();
}
