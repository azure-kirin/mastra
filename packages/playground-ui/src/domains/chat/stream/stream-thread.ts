import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import type { MessageFactoryPart } from '@mastra/react/ui';
import { splitMessageAttachments } from '../attachments/split-message-attachments';
import { SPEC_PART_TYPE } from '../messages/gen-ui/gen-ui-interface';
import type { MessageMetadata, ToolApprovalMetadata } from '../messages/message-metadata';
import { isToolPart, readToolPart } from '../messages/renderers/tool-part';
import type { ToolPartFields } from '../messages/renderers/tool-part';
import { getSignalType, isRecord, isSignalData, isUserSignalType } from '../messages/signal-data';
import { parseSkillActivation } from '../messages/skill-activation';
import type { DataMessagePart } from '../tools/tool-card';
import { isSettledState, toolCardKind, toolInteraction } from '../tools/tool-card-kind';
import type { ToolCardContext } from '../tools/tool-card-kind';
import { drawsNothing } from '../tools/tool-groups';
import type { MemoryMarker } from './trace-words';
import { getClientMessageKey } from '@/ds/components/ThreadRail';

/* ----------------------------------------------------------------------------------------------------------------
 * The thread read as the stream draws it: turns, and in each turn a list of items in three voices. Pure: everything
 * here is read from the messages themselves.
 * ---------------------------------------------------------------------------------------------------------------- */

type Part = MastraDBMessage['content']['parts'][number];

const readField = (value: unknown, key: string): unknown => (isRecord(value) ? value[key] : undefined);

export const messageMetadata = (message: MastraDBMessage): MessageMetadata | undefined =>
  isRecord(message.content.metadata) ? message.content.metadata : undefined;

/* --- Scheduled runs ---------------------------------------------------------------------------------------------- */

export interface ScheduledRunMarker {
  /** The schedule that started the run, when the message names it (`providerMetadata.mastra.schedule`). */
  scheduleId?: string;
  /** What the run asked: the signal's text. */
  prompt: string;
  /** When it fired. */
  at?: string;
}

const signalText = (parts: readonly unknown[]): string =>
  parts
    .map(part => (readField(part, 'type') === 'text' ? readField(part, 'text') : undefined))
    .filter((text): text is string => typeof text === 'string')
    .join('\n');

function isScheduleNotification(type: unknown, tagName: unknown, scheduleId: string | undefined): boolean {
  return Boolean(scheduleId) || (type === 'notification' && tagName === 'schedule');
}

/** A persisted run a schedule started: a `signal` message, tagged `schedule`, naming its schedule. */
function persistedMarker(message: MastraDBMessage): ScheduledRunMarker | undefined {
  if (message.role !== 'signal') return undefined;
  const signal = readField(message.content.metadata, 'signal');
  const scheduleId = readField(
    readField(readField(readField(message.content, 'providerMetadata'), 'mastra'), 'schedule'),
    'scheduleId',
  );
  const id = typeof scheduleId === 'string' ? scheduleId : undefined;
  if (!isScheduleNotification(getSignalType(message), readField(signal, 'tagName') ?? message.type, id)) {
    return undefined;
  }
  const at = readField(signal, 'createdAt') ?? message.createdAt;
  return { scheduleId: id, prompt: signalText(message.content.parts), at: at ? String(at) : undefined };
}

/** A live run a schedule started: the reply's first part is the `schedule` notification. */
function streamedMarker(part: Part, message: MastraDBMessage): ScheduledRunMarker | undefined {
  if (part.type !== 'data-signal') return undefined;
  const data = readField(part, 'data');
  if (!isSignalData(data) || !isScheduleNotification(data.type, data.tagName, undefined)) return undefined;
  const contents = data.contents;
  const prompt = typeof contents === 'string' ? contents : Array.isArray(contents) ? signalText(contents) : '';
  const at = readField(data, 'createdAt') ?? message.createdAt;
  return { prompt, at: at ? String(at) : undefined };
}

function firstDrawnPart(message: MastraDBMessage): Part | undefined {
  return message.content.parts.find(part => part.type !== 'step-start');
}

/** Whether a message opens a run a schedule started. */
export function scheduledRunOf(message: MastraDBMessage): ScheduledRunMarker | undefined {
  const persisted = persistedMarker(message);
  if (persisted) return persisted;
  if (message.role !== 'assistant') return undefined;
  const first = firstDrawnPart(message);
  return first ? streamedMarker(first, message) : undefined;
}

/**
 * The stream's turns inside one of the chat's turn groups: a group opens at a user message, and a run a schedule
 * started opens a turn of its own inside it.
 */
export function splitScheduledTurns(messages: MastraDBMessage[]): MastraDBMessage[][] {
  const turns: MastraDBMessage[][] = [];
  for (const message of messages) {
    const current = turns.at(-1);
    if (!current || scheduledRunOf(message)) turns.push([message]);
    else current.push(message);
  }
  return turns;
}

/* --- Schedules made by steps ------------------------------------------------------------------------------------- */

function eachToolCall(messages: MastraDBMessage[], visit: (call: ToolPartFields, message: MastraDBMessage) => void) {
  for (const message of messages) {
    for (const part of message.content.parts as MessageFactoryPart[]) {
      if (isToolPart(part)) visit(readToolPart(part), message);
    }
  }
}

/**
 * Which step made each schedule: the first call in the thread whose result is a record carrying the id of a schedule
 * the host knows from the API. Read from data, not tool names: any tool that returns the schedule it made counts, and
 * later calls that return the same schedule (pausing it, say) are changes, not its origin.
 */
export function scheduleOrigins(
  messages: MastraDBMessage[],
  knownScheduleIds: ReadonlySet<string>,
): Map<string, string> {
  const byCall = new Map<string, string>();
  const seen = new Set<string>();
  eachToolCall(messages, call => {
    const id = readField(call.output, 'id');
    if (typeof id !== 'string' || seen.has(id) || !knownScheduleIds.has(id)) return;
    seen.add(id);
    byCall.set(call.toolCallId, id);
  });
  return byCall;
}

/** A schedule as a step's result recorded it: enough to name it once the API no longer has it. */
export interface RecordedSchedule {
  id: string;
  cron: string;
  prompt?: string;
}

/** The schedules the thread's steps returned (schedule-shaped results: an id and a cron), by id, as first recorded. */
export function recordedSchedules(messages: MastraDBMessage[]): Map<string, RecordedSchedule> {
  const schedules = new Map<string, RecordedSchedule>();
  eachToolCall(messages, call => {
    const id = readField(call.output, 'id');
    const cron = readField(call.output, 'cron');
    if (typeof id !== 'string' || typeof cron !== 'string' || schedules.has(id)) return;
    const prompt = readField(call.output, 'prompt');
    schedules.set(id, { id, cron, prompt: typeof prompt === 'string' ? prompt : undefined });
  });
  return schedules;
}

/** Schedule ids the thread mentions: schedule-shaped results (an id and a cron) and the runs schedules started. */
export function mentionedScheduleIds(messages: MastraDBMessage[]): string[] {
  const ids = new Set<string>(recordedSchedules(messages).keys());
  for (const message of messages) {
    const scheduleId = persistedMarker(message)?.scheduleId;
    if (scheduleId) ids.add(scheduleId);
  }
  return [...ids];
}

/* --- Approvals --------------------------------------------------------------------------------------------------- */

export interface PendingApproval {
  toolCallId: string;
  toolName: string;
  args: Record<string, unknown>;
  runId?: string;
  mode?: MessageMetadata['mode'];
  message: MastraDBMessage;
}

/** The approval a call waits on, from its message's metadata (live `requireApprovalMetadata`, stored `pendingToolApprovals`). */
export function approvalOf(metadata: MessageMetadata | undefined, toolName: string, toolCallId: string) {
  const live = toolInteraction(metadata, toolName, toolCallId).approval;
  if (live) return live;
  const stored = metadata?.pendingToolApprovals;
  return (
    stored?.[toolCallId] ??
    Object.values(stored ?? {}).find((approval: ToolApprovalMetadata) => approval.toolCallId === toolCallId)
  );
}

/**
 * A decision the message itself records for a call: core keeps an approval answer on the stored call
 * (`toolInvocation.approval`), so the record of the decision outlives the page that made it.
 */
export function recordedDecision(message: MastraDBMessage, toolCallId: string): 'approved' | 'declined' | undefined {
  for (const part of message.content.parts) {
    const invocation = readField(part, 'toolInvocation');
    if (readField(invocation, 'toolCallId') !== toolCallId) continue;
    const approved = readField(readField(invocation, 'approval'), 'approved');
    return approved === true ? 'approved' : approved === false ? 'declined' : undefined;
  }
  return undefined;
}

/** Calls that still wait for a person: asked, not yet decided here, not yet run. Oldest first. */
export function pendingApprovals(
  messages: MastraDBMessage[],
  decided: (toolCallId: string) => boolean,
): PendingApproval[] {
  const pending: PendingApproval[] = [];
  for (const message of messages) {
    const metadata = messageMetadata(message);
    for (const part of message.content.parts as MessageFactoryPart[]) {
      if (!isToolPart(part)) continue;
      const call = readToolPart(part);
      const approval = approvalOf(metadata, call.toolName, call.toolCallId);
      if (!approval || decided(call.toolCallId) || isSettledState(call.state) || call.state === 'output-error')
        continue;
      pending.push({
        toolCallId: call.toolCallId,
        toolName: call.toolName,
        args: isRecord(call.input) ? call.input : (approval.args ?? {}),
        runId: approval.runId,
        mode: metadata?.mode,
        message,
      });
    }
  }
  return pending;
}

/* --- Text -------------------------------------------------------------------------------------------------------- */

const LIST_MARKER_END = /(^|\n)[ \t]*([-*+]|\d+[.)])$/;
const LIST_MARKER_START = /^([-*+]|\d+[.)])(\s|$)/;
const CLOSING_PUNCTUATION = /^[,.;:!?)\]]/;

/**
 * One answer from the text parts a reply was stored in. A reply with citations comes back as several parts, cut at
 * each cited span and trimmed, so a list marker can stand alone in a part ("-") and the spaces between the parts are
 * gone. Joining them as Markdown again: a part that is only a marker starts a list item, a part that starts with one
 * starts a new line, punctuation closes up, an empty part was a space, anything else is the same sentence going on.
 */
export function joinTextParts(texts: readonly string[]): string {
  let joined = '';
  for (const raw of texts) {
    if (joined === '') {
      joined = raw;
      continue;
    }
    if (raw === '') {
      if (!/\s$/.test(joined)) joined += ' ';
      continue;
    }
    if (/\s$/.test(joined) || /^\s/.test(raw)) joined += raw;
    else if (LIST_MARKER_END.test(joined)) joined += ` ${raw}`;
    else if (LIST_MARKER_START.test(raw)) joined += `\n${raw}`;
    else if (CLOSING_PUNCTUATION.test(raw)) joined += raw;
    else joined += ` ${raw}`;
  }
  return joined;
}

/* --- Items ------------------------------------------------------------------------------------------------------- */

export type StreamItem =
  | { kind: 'bubble'; key: string; message: MastraDBMessage; text: string; pending: boolean }
  | { kind: 'marker'; key: string; message: MastraDBMessage; marker: ScheduledRunMarker }
  | { kind: 'step'; key: string; message: MastraDBMessage; call: ToolPartFields; dataParts: DataMessagePart[] }
  | { kind: 'memory'; key: string; message: MastraDBMessage; marker: MemoryMarker }
  | { kind: 'reasoning'; key: string; message: MastraDBMessage; text: string }
  | { kind: 'answer'; key: string; message: MastraDBMessage; text: string; streaming: boolean; last: boolean }
  /** A call whose card is interactive in its own way (a question, a plan, a workflow): drawn as Studio draws it. */
  | { kind: 'tool-card'; key: string; message: MastraDBMessage; call: ToolPartFields; dataParts: DataMessagePart[] }
  /** A part the stream has no voice for, drawn as Studio draws it. */
  | { kind: 'part'; key: string; message: MastraDBMessage; part: Part }
  /** A whole message the stream has no voice for (attachments, a skill, a signal), drawn as Studio draws it. */
  | { kind: 'message'; key: string; message: MastraDBMessage };

/** The kinds of tool card the stream draws as a Trace line; every other kind keeps Studio's card. */
const TRACE_KINDS = new Set(['plain', 'background', 'file_tree', 'sandbox', 'knowledge']);

const dataPartsOf = (message: MastraDBMessage): DataMessagePart[] =>
  message.content.parts
    .filter(part => typeof part.type === 'string' && part.type.startsWith('data-'))
    .map(part => ({ type: 'data', name: part.type.slice('data-'.length), data: readField(part, 'data') }));

function userItems(message: MastraDBMessage): StreamItem[] {
  const parts = message.content.parts;
  // Attachments ride in text parts too; a message with any is drawn as Studio draws it, previews and all.
  const onlyText = parts.every(part => part.type === 'text') && splitMessageAttachments(parts).attachments.length === 0;
  const text = signalText(parts);
  if (!onlyText || !text.trim() || parseSkillActivation(text))
    return [{ kind: 'message', key: getClientMessageKey(message), message }];
  const pending =
    readField(message.content.metadata, 'status') === 'pending' ||
    parts.some(part => readField(readField(part, 'metadata'), 'status') === 'pending');
  return [{ kind: 'bubble', key: getClientMessageKey(message), message, text, pending }];
}

/** A reply's parts in order: runs of text join into one answer; calls, memory and thinking become Trace lines. */
function assistantItems(message: MastraDBMessage, context: ToolCardContext, hideMemory: boolean): StreamItem[] {
  const parts = message.content.parts as MessageFactoryPart[];
  if (parts.some(part => part.type === SPEC_PART_TYPE || part.type === 'file')) {
    return [{ kind: 'message', key: getClientMessageKey(message), message }];
  }
  const dataParts = dataPartsOf(message);
  const items: StreamItem[] = [];
  let texts: string[] = [];
  let textKey = '';
  let streaming = false;

  const flush = () => {
    const text = joinTextParts(texts);
    if (text.trim()) items.push({ kind: 'answer', key: textKey, message, text, streaming, last: false });
    texts = [];
    streaming = false;
  };

  parts.forEach((part, index) => {
    if (part.type === 'text') {
      if (texts.length === 0) textKey = `${getClientMessageKey(message)}:text:${index}`;
      texts.push(String(readField(part, 'text') ?? ''));
      streaming ||= readField(part, 'state') === 'streaming';
      return;
    }
    if (part.type === 'step-start' || part.type === 'source' || part.type === 'source-url') return;
    if (part.type === 'reasoning') {
      const text = String(readField(part, 'reasoning') ?? readField(part, 'text') ?? '').trim();
      if (!text) return;
      flush();
      items.push({ kind: 'reasoning', key: `${getClientMessageKey(message)}:reasoning:${index}`, message, text });
      return;
    }
    if (isToolPart(part)) {
      const call = readToolPart(part);
      const kind = toolCardKind(call, context);
      if (kind === 'hidden') return;
      flush();
      if (kind === 'observation') {
        if (hideMemory) return;
        const marker = (readField(call.output, 'omData') ?? call.input ?? {}) as MemoryMarker;
        items.push({ kind: 'memory', key: call.toolCallId, message, marker });
        return;
      }
      const itemKind = TRACE_KINDS.has(kind) ? 'step' : 'tool-card';
      items.push({ kind: itemKind, key: call.toolCallId, message, call, dataParts });
      return;
    }
    if (part.type === 'data-signal' && index === parts.indexOf(firstDrawnPart(message) as MessageFactoryPart)) {
      const marker = streamedMarker(part, message);
      if (marker) {
        flush();
        items.push({ kind: 'marker', key: `${getClientMessageKey(message)}:marker`, message, marker });
        return;
      }
    }
    if (drawsNothing(part, context)) return;
    flush();
    items.push({ kind: 'part', key: `${getClientMessageKey(message)}:part:${index}`, message, part: part as Part });
  });
  flush();

  const lastAnswer = items.findLastIndex(item => item.kind === 'answer');
  const answer = items[lastAnswer];
  if (answer?.kind === 'answer') items[lastAnswer] = { ...answer, last: true };
  return items;
}

/** A message's items in the stream's voices. */
export function messageItems(
  message: MastraDBMessage,
  context: ToolCardContext,
  { hideMemory = false }: { hideMemory?: boolean } = {},
): StreamItem[] {
  const marker = persistedMarker(message);
  if (marker) return [{ kind: 'marker', key: getClientMessageKey(message), message, marker }];
  if (message.role === 'user') return userItems(message);
  if (message.role === 'signal') {
    return isUserSignalType(getSignalType(message))
      ? userItems(message)
      : [{ kind: 'message', key: getClientMessageKey(message), message }];
  }
  if (message.role === 'assistant') return assistantItems(message, context, hideMemory);
  return [{ kind: 'message', key: getClientMessageKey(message), message }];
}
