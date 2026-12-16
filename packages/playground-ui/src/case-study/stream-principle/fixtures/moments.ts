import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import {
  ASK_NOTES,
  ASK_PRICE,
  FIRST_REPLY,
  FIRST_RUN_REPLY,
  FIRST_RUN_SIGNAL,
  NOTES_ANSWER,
  NOTES_STEPS,
  SCHEDULE,
  SCHEDULE_RUNS,
  SECOND_RUN_REPLY,
  SECOND_RUN_SIGNAL,
} from './spcx-thread';

/* ----------------------------------------------------------------------------------------------------------------
 * The thread's moments: the recorded messages cut back to an instant (a call still running, an approval still
 * waiting) or carried past it (a decision recorded on its call), the way the server stores each of those moments.
 * ---------------------------------------------------------------------------------------------------------------- */

type Part = MastraDBMessage['content']['parts'][number];
type ToolPart = Extract<Part, { type: 'tool-invocation' }>;

const isToolPart = (part: Part): part is ToolPart => part.type === 'tool-invocation';

function withParts(message: MastraDBMessage, parts: Part[], metadata = message.content.metadata): MastraDBMessage {
  return { ...message, content: { ...message.content, parts, metadata } };
}

export function toolCallIdOf(message: MastraDBMessage, toolName: string): string {
  const part = message.content.parts.find(
    (candidate): candidate is ToolPart => isToolPart(candidate) && candidate.toolInvocation.toolName === toolName,
  );
  if (!part) throw new Error(`No ${toolName} call in message ${message.id}`);
  return part.toolInvocation.toolCallId;
}

/** A reply up to the moment `toolCallId` was called: later parts gone, that call still waiting for its result. */
export function callInProgress(message: MastraDBMessage, toolCallId: string, runId: string): MastraDBMessage {
  const index = message.content.parts.findIndex(
    part => isToolPart(part) && part.toolInvocation.toolCallId === toolCallId,
  );
  const parts = message.content.parts.slice(0, index + 1).map(part => {
    if (!isToolPart(part) || part.toolInvocation.toolCallId !== toolCallId) return part;
    const { toolCallId: id, toolName, args } = part.toolInvocation;
    return { ...part, toolInvocation: { state: 'call' as const, toolCallId: id, toolName, args } };
  });
  // A live reply carries its run: that is how the chat knows the call is the one running now.
  return withParts(message, parts, { ...message.content.metadata, runId });
}

/** A reply stopped at a call that waits for a person's approval, as the server stores it while it waits. */
export function awaitingApproval(message: MastraDBMessage, toolCallId: string, runId: string): MastraDBMessage {
  const pending = callInProgress(message, toolCallId, runId);
  const call = pending.content.parts.find(
    (part): part is ToolPart => isToolPart(part) && part.toolInvocation.toolCallId === toolCallId,
  );
  if (!call) return pending;
  const { toolName, args } = call.toolInvocation;
  return withParts(pending, pending.content.parts, {
    ...pending.content.metadata,
    pendingToolApprovals: { [toolCallId]: { toolCallId, toolName, args, runId } },
  });
}

/** The recorded delete call once for each file, all waiting at once: the agent asked for them together. */
export function awaitingDeletes(files: string[], runId: string): MastraDBMessage {
  const calls = files.map(path => ({
    toolCallId: `delete-${path}`,
    toolName: 'mastra_workspace_delete',
    args: { path },
  }));
  return withParts(
    NOTES_STEPS,
    calls.map(call => ({ type: 'tool-invocation', toolInvocation: { state: 'call', ...call } })),
    {
      ...NOTES_STEPS.content.metadata,
      runId,
      pendingToolApprovals: Object.fromEntries(calls.map(call => [call.toolCallId, { ...call, runId }])),
    },
  );
}

/** Core's reason for a declined call (`DEFAULT_TOOL_DECLINE_REASON`). */
const DECLINE_REASON = 'Tool call was not approved by the user';

/**
 * The decision on a call, recorded on the call as core keeps it (`toolInvocation.approval`), with what the call
 * returned: its recorded result when approved, core's decline reason when declined.
 */
export function decided(message: MastraDBMessage, toolCallId: string, approved: boolean): MastraDBMessage {
  const { pendingToolApprovals: _pending, ...metadata } = message.content.metadata ?? {};
  const recorded = NOTES_STEPS.content.parts.find(
    (part): part is ToolPart => isToolPart(part) && part.toolInvocation.toolCallId === toolCallId,
  );
  const result =
    approved && recorded?.toolInvocation.state === 'result' ? recorded.toolInvocation.result : DECLINE_REASON;
  const parts = message.content.parts.map(part => {
    if (!isToolPart(part) || part.toolInvocation.toolCallId !== toolCallId) return part;
    const { toolName, args } = part.toolInvocation;
    return {
      ...part,
      toolInvocation: {
        state: 'result' as const,
        toolCallId,
        toolName,
        args,
        result,
        approval: { id: toolCallId, approved, ...(approved ? {} : { reason: DECLINE_REASON }) },
      },
    };
  });
  return withParts(message, parts, metadata);
}

/** A reply with only its steps: the turn's fold, without its answer. */
export function stepsOnly(message: MastraDBMessage): MastraDBMessage {
  return withParts(
    message,
    message.content.parts.filter(part => part.type !== 'text'),
  );
}

/** A reply with one call of its own: that call and what it wrote, the rest of its steps gone. */
export function onlyCall(message: MastraDBMessage, toolCallId: string): MastraDBMessage {
  const ofCall = (part: Part) => {
    if (isToolPart(part)) return part.toolInvocation.toolCallId === toolCallId;
    const data = 'data' in part && typeof part.data === 'object' && part.data ? part.data : undefined;
    return data !== undefined && 'toolCallId' in data ? data.toolCallId === toolCallId : part.type === 'step-start';
  };
  return withParts(message, message.content.parts.filter(ofCall));
}

/**
 * A reply whose answer is cut to the one paragraph that holds `words`: its steps kept before it, or (`steps: false`)
 * the paragraph alone.
 */
export function answerParagraph(message: MastraDBMessage, words: string, { steps = false } = {}): MastraDBMessage {
  const paragraph = message.content.parts
    .flatMap(part => (part.type === 'text' ? part.text.split('\n\n') : []))
    .find(text => text.includes(words));
  const first = message.content.parts.find(part => part.type === 'text');
  if (!paragraph || !first) throw new Error(`No paragraph with ${words} in message ${message.id}`);
  const kept = steps ? message.content.parts.filter(part => part.type !== 'text') : [];
  return withParts(message, [...kept, { ...first, text: paragraph }]);
}

/* --- The moments ----------------------------------------------------------------------------------------------- */

export const SEARCH_CALL_ID = toolCallIdOf(FIRST_REPLY, 'web_search');
export const DELETE_CALL_ID = toolCallIdOf(NOTES_STEPS, 'mastra_workspace_delete');
export const FIRST_TURN_RUN = 'spcx-first-turn';
export const NOTES_TURN_RUN = 'spcx-notes-turn';

/** Why a run failed, as the demo's `schedule-failed` scenario has it (the server has no failed status). */
export const RUN_FAILURE = 'The run failed: the model provider is overloaded. Try again later.';

/** A schedule as the host reads it at a moment: its status on the server, its runs so far, its last run's outcome. */
export interface ScheduleMoment {
  id: string;
  cron: string;
  prompt: string;
  status: 'active' | 'paused';
  /** What each run so far cost, oldest first. */
  runCosts: number[];
  /** The latest run failed: it counts, it cost nothing, and its error stands in the cost's place. */
  failed?: boolean;
  /** Seconds to the next run while it is active. */
  secondsLeft?: number;
}

export const spcxSchedule = (changes: Partial<ScheduleMoment> = {}): ScheduleMoment => ({
  id: SCHEDULE.id,
  cron: SCHEDULE.cron,
  prompt: SCHEDULE.prompt,
  status: 'active',
  runCosts: SCHEDULE_RUNS.map(run => run.cost),
  secondsLeft: 48,
  ...changes,
});

/**
 * The SPCX schedule of the other recorded thread (`4825b4dd-…`), for the dock's "two schedules": one run, $0.11. The
 * demo's `two-schedules` scenario moves it into this thread the same way.
 */
export const otherSchedule = (changes: Partial<ScheduleMoment> = {}): ScheduleMoment => ({
  id: 'agent_81bf29de-26f1-408b-afc4-8cdee0472619',
  cron: '* * * * *',
  prompt:
    "Look up the latest SPCX (Space Exploration Technologies, NASDAQ: SPCX) stock price and report it briefly: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
  status: 'active',
  runCosts: [0.110178],
  secondsLeft: 21,
  ...changes,
});

/** The chat at a moment: the messages the server holds, the run in flight, the thread's schedules. */
export interface ChatMoment {
  key: string;
  /** What the moment is, in a few words. */
  title: string;
  messages: MastraDBMessage[];
  /** The run in flight, if any: the chat is running. */
  runId?: string;
  schedules: ScheduleMoment[];
  /**
   * What the thread holds once a waiting call is decided here: the decision recorded, the answer that followed. Without
   * it the messages stay and the decision is the page's own, as in the live chat before the server answers.
   */
  onDecision?: (approved: boolean) => MastraDBMessage[];
}

const answered = [ASK_PRICE, FIRST_REPLY];
const twoRuns = [...answered, FIRST_RUN_SIGNAL, FIRST_RUN_REPLY, SECOND_RUN_SIGNAL, SECOND_RUN_REPLY];
const afterDecision = (approved: boolean) => [
  ...twoRuns,
  ASK_NOTES,
  decided(NOTES_STEPS, DELETE_CALL_ID, approved),
  ...(approved ? [NOTES_ANSWER] : []),
];

/** A run that failed after the recorded two: it counts, and it cost nothing. */
const failedAfterTwo = [...SCHEDULE_RUNS.map(run => run.cost), 0];

/**
 * The schedule-and-approval scenario, moment by moment, as the demo steps through it, then the schedule's run failing
 * as the demo's `schedule-failed` scenario has it.
 */
export const THREAD_MOMENTS: ChatMoment[] = [
  { key: 'thinking', title: 'Thinking', messages: [ASK_PRICE], runId: FIRST_TURN_RUN, schedules: [] },
  {
    key: 'searching',
    title: 'Searching',
    messages: [ASK_PRICE, callInProgress(FIRST_REPLY, SEARCH_CALL_ID, FIRST_TURN_RUN)],
    runId: FIRST_TURN_RUN,
    schedules: [],
  },
  {
    key: 'started',
    title: 'Running',
    messages: answered,
    schedules: [spcxSchedule({ runCosts: [], secondsLeft: 30 })],
  },
  {
    key: 'first-run',
    title: 'First run',
    messages: [...answered, FIRST_RUN_SIGNAL, FIRST_RUN_REPLY],
    schedules: [spcxSchedule({ runCosts: SCHEDULE_RUNS.slice(0, 1).map(run => run.cost), secondsLeft: 50 })],
  },
  { key: 'second-run', title: 'Second run', messages: twoRuns, schedules: [spcxSchedule()] },
  {
    key: 'waiting',
    title: 'Waiting for approval',
    messages: [...twoRuns, ASK_NOTES, awaitingApproval(NOTES_STEPS, DELETE_CALL_ID, NOTES_TURN_RUN)],
    schedules: [spcxSchedule()],
    onDecision: afterDecision,
  },
  { key: 'approved', title: 'Approved', messages: afterDecision(true), schedules: [spcxSchedule()] },
  {
    key: 'paused',
    title: 'Paused',
    messages: afterDecision(true),
    schedules: [spcxSchedule({ status: 'paused' })],
  },
  {
    key: 'failed',
    title: 'Failed',
    messages: afterDecision(true),
    schedules: [spcxSchedule({ failed: true, runCosts: failedAfterTwo })],
  },
];

/* --- Specimens -------------------------------------------------------------------------------------------------- */

/** A moment of the thread for one specimen: its messages, the thread's schedule running unless said otherwise. */
export const moment = (
  key: string,
  messages: ChatMoment['messages'],
  changes: Partial<ChatMoment> = {},
): ChatMoment => ({
  key,
  title: key,
  messages,
  schedules: [spcxSchedule()],
  ...changes,
});

/** The first turn: the bubble, the fold (the search, the schedule it started), the answer. */
export const FIRST_TURN = moment('first-turn', [ASK_PRICE, FIRST_REPLY]);
