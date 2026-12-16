import { recordedStudio } from '../fixtures/recorded/studio';
import { thread4825b4dd } from '../fixtures/recorded/thread-4825b4dd';
import { threada197c4ac } from '../fixtures/recorded/thread-a197c4ac';
import { threadb4798366 } from '../fixtures/recorded/thread-b4798366';
import type {
  AgentSchedule,
  CostGroup,
  RecordedThread,
  Schedule,
  ScheduleTrigger,
  ServerSnapshot,
  StoredMessage,
  StoredThread,
  TraceSummary,
} from '../types';

/* ----------------------------------------------------------------------------------------------------------------
 * Building blocks for scenarios: the recorded threads, and the few edits that turn a finished recording into the
 * moments before it finished (a call still running, an approval still waiting).
 * ---------------------------------------------------------------------------------------------------------------- */

export const AGENT_ID = 'agent';

export const RECORDED_THREADS: RecordedThread[] = [threadb4798366, thread4825b4dd, threada197c4ac];

/** How long before a scenario's moment the other recorded threads have ended. */
const OTHERS_ENDED_BEFORE = 10 * 60_000;

/**
 * What a scenario starts from at the moment `at`: every recorded thread. The scenario's own thread (`threadId`) keeps
 * its recorded times; the scenario cuts it to `at`. The other threads were recorded at other moments, some after `at`:
 * they move back together, order kept, so the latest of them ended before `at` and none of their runs lies ahead.
 */
export function recordedSnapshot(at: number, threadId: string): ServerSnapshot {
  const others = RECORDED_THREADS.filter(thread => thread.thread.id !== threadId);
  const offset = Math.min(0, at - OTHERS_ENDED_BEFORE - Math.max(...others.map(thread => latestPast(thread))));
  const threads = RECORDED_THREADS.map(thread => (thread.thread.id === threadId ? thread : rebase(thread, offset)));
  const listed = recordedStudio.threads.threads
    .map(thread =>
      thread.id === threadId
        ? { ...thread, updatedAt: new Date(Math.min(time(thread.updatedAt), at)).toISOString() }
        : rebase(thread, offset),
    )
    .sort((a, b) => time(b.updatedAt) - time(a.updatedAt));
  return {
    threads: listed,
    messages: Object.fromEntries(threads.map(thread => [thread.thread.id, thread.messages])),
    schedules: threads.flatMap(thread => thread.schedules),
    triggers: Object.fromEntries(threads.flatMap(thread => Object.entries(thread.triggers))),
    costs: Object.fromEntries(threads.map(thread => [thread.thread.id, thread.costs])),
    traces: threads.flatMap(thread => Object.values(thread.traces)),
  };
}

/** Every recorded field that holds a moment. */
const TIME_KEYS = new Set([
  'createdAt',
  'updatedAt',
  'acceptedAt',
  'nextFireAt',
  'lastFireAt',
  'scheduledFireAt',
  'actualFireAt',
  'startedAt',
  'endedAt',
]);

/** A moment under a time key: an epoch number, a `Date` or an ISO string. */
function momentOf(value: unknown): number | undefined {
  if (typeof value === 'number' && value > 1e12) return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const at = Date.parse(value);
    return Number.isNaN(at) ? undefined : at;
  }
  return undefined;
}

/** Recorded moments moved by `offset`: every moment under the time keys, at any depth. */
export function rebase<T>(value: T, offset: number): T {
  return shift(value, offset) as T;
}

function shift(value: unknown, offset: number, key?: string): unknown {
  const at = key && TIME_KEYS.has(key) ? momentOf(value) : undefined;
  if (at !== undefined) {
    if (typeof value === 'number') return at + offset;
    if (value instanceof Date) return new Date(at + offset);
    return new Date(at + offset).toISOString();
  }
  if (Array.isArray(value)) return value.map(entry => shift(entry, offset));
  if (isRecord(value) && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([name, entry]) => [name, shift(entry, offset, name)]));
  }
  return value;
}

/** The latest moment a recording reached: every time key but `nextFireAt`, which is ahead by nature. */
function latestPast(value: unknown, key?: string): number {
  const at = key && key !== 'nextFireAt' && TIME_KEYS.has(key) ? momentOf(value) : undefined;
  if (at !== undefined) return at;
  let latest = -Infinity;
  if (Array.isArray(value)) for (const entry of value) latest = Math.max(latest, latestPast(entry));
  else if (isRecord(value) && !(value instanceof Date)) {
    for (const [name, entry] of Object.entries(value)) latest = Math.max(latest, latestPast(entry, name));
  }
  return latest;
}

export function recordedThread(threadId: string): RecordedThread {
  const thread = RECORDED_THREADS.find(candidate => candidate.thread.id === threadId);
  if (!thread) throw new Error(`No recorded thread ${threadId}`);
  return thread;
}

/** A recorded message by the start of its id. */
export function messageOf(thread: RecordedThread, idPrefix: string): StoredMessage {
  const message = thread.messages.find(candidate => candidate.id.startsWith(idPrefix));
  if (!message) throw new Error(`No message ${idPrefix}… in thread ${thread.thread.id}`);
  return message;
}

export function traceOf(thread: RecordedThread, message: StoredMessage): TraceSummary {
  const traceId = message.content.metadata?.traceId;
  const trace = typeof traceId === 'string' ? thread.traces[traceId] : undefined;
  if (!trace) throw new Error(`No recorded trace for message ${message.id}`);
  return trace;
}

export function scheduleOf(thread: RecordedThread, scheduleId: string): AgentSchedule {
  const schedule = thread.schedules.find(candidate => candidate.id === scheduleId);
  if (!schedule || !isAgentSchedule(schedule))
    throw new Error(`No agent schedule ${scheduleId} in thread ${thread.thread.id}`);
  return schedule;
}

export const isAgentSchedule = (schedule: Schedule): schedule is AgentSchedule => typeof schedule.agentId === 'string';

export const time = (at: string | number | Date): number => new Date(at).getTime();

type Part = StoredMessage['content']['parts'][number];
type ToolPart = Extract<Part, { type: 'tool-invocation' }>;

const isToolPart = (part: Part): part is ToolPart => part.type === 'tool-invocation';

function withParts(message: StoredMessage, parts: Part[], metadata = message.content.metadata): StoredMessage {
  return { ...message, content: { ...message.content, parts, metadata } };
}

/**
 * A reply with the steps its stored copy lost, read back from its trace: tool calls the trace has and the message
 * does not, and the whole answer when the message kept none of it. A turn that searched the web and then called a
 * tool is stored with the search only; the trace keeps the rest.
 */
export function withTracedSteps(message: StoredMessage, trace: TraceSummary): StoredMessage {
  const parts = [...message.content.parts];
  const template = parts.find(isToolPart);
  if (!template) return message;
  const stored = new Set(parts.filter(isToolPart).map(part => part.toolInvocation.toolCallId));
  for (const call of trace.toolCalls) {
    if (stored.has(call.toolCallId)) continue;
    parts.push({
      type: 'tool-invocation',
      toolInvocation: {
        state: 'result',
        toolCallId: call.toolCallId,
        toolName: call.toolName,
        args: call.args,
        result: call.result,
      },
      createdAt: call.startedAt,
    });
  }
  if (!parts.some(part => part.type === 'text') && trace.text) {
    parts.push({ type: 'text', text: trace.text, createdAt: trace.endedAt ?? trace.startedAt });
  }
  return withParts(message, parts);
}

/** A reply up to the moment `toolCallId` was called: later parts gone, that call still waiting for its result. */
export function callInProgress(message: StoredMessage, toolCallId: string, runId: string): StoredMessage {
  const index = message.content.parts.findIndex(
    part => isToolPart(part) && part.toolInvocation.toolCallId === toolCallId,
  );
  if (index < 0) throw new Error(`No call ${toolCallId} in message ${message.id}`);
  const parts = message.content.parts.slice(0, index + 1).map(part => {
    if (!isToolPart(part) || part.toolInvocation.toolCallId !== toolCallId) return part;
    const { result: _result, ...invocation } = part.toolInvocation;
    return { ...part, toolInvocation: { ...invocation, state: 'call' as const } };
  });
  // A live reply carries its run, which is how the chat knows the call is the one running now.
  return withParts(message, parts, { ...message.content.metadata, runId });
}

/** A reply stopped at a call that waits for a person's approval, as the server stores it while it waits. */
export function awaitingApproval(message: StoredMessage, toolCallId: string, runId: string): StoredMessage {
  const pending = callInProgress(message, toolCallId, runId);
  const call = pending.content.parts.find(
    (part): part is ToolPart => isToolPart(part) && part.toolInvocation.toolCallId === toolCallId,
  );
  if (!call) return pending;
  const { toolName, args } = call.toolInvocation;
  return withParts(pending, pending.content.parts, {
    ...pending.content.metadata,
    pendingToolApprovals: {
      [toolCallId]: { toolCallId, toolName, args: isRecord(args) ? args : {}, runId },
    },
  });
}

/**
 * The decision a person made on a call, recorded on the call the way core's message format keeps it
 * (`toolInvocation.approval`), with what the call returned: its recorded result when approved (`simulated` for a call
 * no recording holds), core's decline reason when declined.
 */
export function decided(
  message: StoredMessage,
  toolCallId: string,
  approved: boolean,
  simulated?: unknown,
): StoredMessage {
  const metadata = { ...message.content.metadata };
  if (isRecord(metadata.pendingToolApprovals)) {
    const { [toolCallId]: _decided, ...rest } = metadata.pendingToolApprovals;
    if (Object.keys(rest).length) metadata.pendingToolApprovals = rest;
    else delete metadata.pendingToolApprovals;
  }
  const parts = message.content.parts.map(part => {
    if (!isToolPart(part) || part.toolInvocation.toolCallId !== toolCallId) return part;
    const result = approved ? (recordedResult(toolCallId) ?? simulated) : TOOL_DECLINE_REASON;
    return {
      ...part,
      toolInvocation: {
        ...part.toolInvocation,
        state: 'result' as const,
        result,
        approval: { id: toolCallId, approved, ...(approved ? {} : { reason: TOOL_DECLINE_REASON }) },
      },
    };
  });
  return withParts(message, parts, metadata);
}

/** The calls of these messages that wait for a person, by tool call id. */
export function waitingCalls(messages: readonly StoredMessage[]): string[] {
  return messages.flatMap(({ content: { metadata } }) =>
    isRecord(metadata?.pendingToolApprovals) ? Object.keys(metadata.pendingToolApprovals) : [],
  );
}

/** Core's reason for a declined call (`DEFAULT_TOOL_DECLINE_REASON`). */
const TOOL_DECLINE_REASON = 'Tool call was not approved by the user';

/** What a call returned in the recordings. */
function recordedResult(toolCallId: string): unknown {
  for (const thread of RECORDED_THREADS) {
    for (const message of thread.messages) {
      for (const part of message.content.parts) {
        if (isToolPart(part) && part.toolInvocation.toolCallId === toolCallId && 'result' in part.toolInvocation) {
          return part.toolInvocation.result;
        }
      }
    }
  }
  return undefined;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A user message as sent from this page: the stored message carries the id the page gave its pending bubble. */
export function sentFromPage(message: StoredMessage, clientMessageId: string): StoredMessage {
  const signal = message.content.metadata?.signal;
  if (!isRecord(signal)) return message;
  const signalMetadata = isRecord(signal.metadata) ? signal.metadata : {};
  return withParts(message, message.content.parts, {
    ...message.content.metadata,
    signal: { ...signal, metadata: { ...signalMetadata, clientMessageId } },
  });
}

/** A schedule as it stood at a moment of its life. */
export function scheduleAt(schedule: AgentSchedule, changes: Partial<AgentSchedule>): AgentSchedule {
  return { ...schedule, ...changes };
}

/** The runs of a schedule up to a moment, newest first. */
export function triggersUntil(triggers: ScheduleTrigger[], at: number): ScheduleTrigger[] {
  return triggers
    .filter(trigger => (trigger.actualFireAt ?? trigger.scheduledFireAt) <= at)
    .sort((a, b) => b.scheduledFireAt - a.scheduledFireAt);
}

/** The cost rows of the runs that happened. */
export function costsOf(costs: CostGroup[], runIds: ReadonlySet<string>): CostGroup[] {
  return costs.filter(group => runIds.has(String(group.dimensions.runId)));
}

/** The thread list with a thread in it or not; a thread nobody has written in is not listed yet. */
export function threadListWith(threads: StoredThread[], threadId: string, listed: boolean): StoredThread[] {
  return listed ? threads : threads.filter(thread => thread.id !== threadId);
}
