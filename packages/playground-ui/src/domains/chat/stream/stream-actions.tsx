/* oxlint-disable react/only-export-components -- the provider and its hook share this module */
import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import { createContext, useCallback, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useChatMessages } from '../context/chat-context';
import { useOptionalToolCall } from '../context/tool-call-context';
import { isRecord } from '../messages/signal-data';
import { WORKSPACE_TOOLS_PREFIX } from '../tools/workspace-tool-constants';
import type { ApprovalView } from './approval-block';
import type { DockLines, DockRequest } from './dock';
import { dockSchedule, requestCount } from './dock-lines';
import { secondsUntil, useDockOutcome, useNow } from './dock-outcome';
import { formatClock, sentence } from './model';
import type { AnswerObject, ApprovalState, ScheduleControl } from './model';
import type { ScheduleView } from './schedule-block';
import { approvalOf, messageMetadata, pendingApprovals, recordedDecision, scheduleOrigins } from './stream-thread';
import type { PendingApproval } from './stream-thread';
import { presentTool } from '@/ds/components/ai/tool-call/tool-presentation';
import { toast } from '@/utils/toast';

/* ----------------------------------------------------------------------------------------------------------------
 * What the host hands the stream, and the thread-wide state the stream's Act blocks and its dock share.
 * ---------------------------------------------------------------------------------------------------------------- */

/** A schedule as the host reads it from the API; the stream counts down to `nextFireAt` itself. */
export interface StreamSchedule extends Omit<ScheduleView, 'secondsLeft'> {
  /** When it runs next (ms since epoch), while it runs. */
  nextFireAt?: number;
}

/**
 * The stream principle, switched on by the host. Its presence draws the chat in three voices; the host passes the
 * thread's schedules (read from the API) and the actions on them.
 */
export interface StreamPrincipleFeature {
  /** The thread's schedules, by id. */
  schedules: Record<string, StreamSchedule>;
  /** Resolves once the schedule is paused. */
  onPauseSchedule: (scheduleId: string) => Promise<unknown>;
  /** Resolves once the schedule runs again. */
  onResumeSchedule: (scheduleId: string) => Promise<unknown>;
  /**
   * Runs the schedule once by hand, out of its cadence; resolves once the server took the request. While the run starts
   * the host marks the schedule `runStarting`. Without it no manual run is offered.
   */
  onRunSchedule?: (scheduleId: string) => Promise<unknown>;
  /** The page of all schedules, for "2 schedules running". */
  schedulesHref?: string;
}

interface CallRef {
  toolName: string;
  toolCallId: string;
  input: unknown;
  state?: string;
}

interface StreamActions {
  schedules: Record<string, ScheduleView>;
  /** The objects an answer can name by ID and link to: the thread's schedules that have a page. */
  objects: ReadonlyMap<string, AnswerObject>;
  /** The schedule each step made, by the step's call id. */
  origins: Map<string, string>;
  pauseSchedule: (scheduleId: string) => Promise<unknown>;
  resumeSchedule: (scheduleId: string) => Promise<unknown>;
  /** Runs a schedule once by hand; absent when the host cannot. */
  runSchedule?: (scheduleId: string) => Promise<unknown>;
  /** Where a call stands with its approval, if it asked for one: waiting, or what was decided here. */
  approvalState: (call: CallRef, message: MastraDBMessage) => ApprovalState | undefined;
  approvalView: (call: CallRef, message: MastraDBMessage) => ApprovalView;
  approve: (call: CallRef, message: MastraDBMessage) => unknown;
  decline: (call: CallRef, message: MastraDBMessage) => unknown;
  /** The chat is running and cannot take a decision yet. */
  approvalsBlocked: boolean;
  dock: DockLines;
}

const StreamActionsContext = createContext<StreamActions | undefined>(undefined);

export function useStreamActions(): StreamActions {
  const actions = useContext(StreamActionsContext);
  if (!actions) throw new Error('useStreamActions must be used within StreamActionsProvider');
  return actions;
}

const readField = (value: unknown, key: string): unknown => (isRecord(value) ? value[key] : undefined);

/** When the step that asked began: its `step-start`, or the reply itself. */
function askedAt(message: MastraDBMessage, toolCallId: string): string | undefined {
  let started: unknown = message.createdAt;
  for (const part of message.content.parts) {
    if (part.type === 'step-start' && readField(part, 'createdAt')) started = readField(part, 'createdAt');
    const invocation = readField(part, 'toolInvocation');
    const callId = readField(invocation, 'toolCallId') ?? readField(part, 'toolCallId');
    if (callId === toolCallId) break;
  }
  if (started === undefined || started === null) return undefined;
  const clock = formatClock(
    started instanceof Date ? started : String(started).match(/^\d+$/) ? Number(started) : String(started),
  );
  return clock || undefined;
}

/**
 * The workspace a call acts in, from the `workspace-metadata` part the call wrote; before it has written one (while it
 * waits for approval), the one the reply's other workspace calls wrote: an agent has one workspace.
 */
function workspaceName(message: MastraDBMessage, toolCallId: string, toolName: string): string | undefined {
  const workspaceTool = toolName.startsWith(WORKSPACE_TOOLS_PREFIX);
  let other: string | undefined;
  for (const part of message.content.parts) {
    if (part.type !== 'data-workspace-metadata') continue;
    const data = readField(part, 'data');
    const name = readField(data, 'name');
    if (typeof name !== 'string') continue;
    if (readField(data, 'toolCallId') === toolCallId) return name;
    if (workspaceTool) other ??= name;
  }
  return other;
}

function viewOf(
  call: { toolName: string; toolCallId: string; input: unknown },
  message: MastraDBMessage,
): ApprovalView {
  const presentation = presentTool(call.toolName, call.input);
  return {
    toolCallId: call.toolCallId,
    title: presentation.detail ? `${presentation.label} ${presentation.detail}` : presentation.label,
    description: sentence(workspaceName(message, call.toolCallId, call.toolName), call.toolName),
    askedAt: askedAt(message, call.toolCallId),
  };
}

/**
 * Pauses or resumes schedules, each through the host's own action. What the server refused stays as it was, which the
 * lines show by themselves; one toast says how many and why.
 */
async function actOnSchedules(
  action: ScheduleControl,
  scheduleIds: string[],
  act: (scheduleId: string) => Promise<unknown>,
): Promise<void> {
  const results = await Promise.allSettled(scheduleIds.map(id => act(id)));
  const refused = results.filter(result => result.status === 'rejected');
  const [first] = refused;
  if (!first) return;
  const what = scheduleIds.length === 1 ? 'schedule' : `${refused.length} of ${scheduleIds.length} schedules`;
  const why = first.reason instanceof Error ? first.reason.message : 'Unknown error';
  toast.error(`Failed to ${action} ${what}: ${why}`);
}

export function StreamActionsProvider({ feature, children }: { feature: StreamPrincipleFeature; children: ReactNode }) {
  const messages = useChatMessages();
  const toolCall = useOptionalToolCall();
  const { onPauseSchedule, onResumeSchedule, onRunSchedule, schedulesHref } = feature;
  // A manual run changes the schedule's line: the host marks it starting, then its facts take the run in.
  const runSchedule = onRunSchedule && ((scheduleId: string) => onRunSchedule(scheduleId));

  const ticking = Object.values(feature.schedules).some(schedule => schedule.state === 'running');
  const now = useNow(ticking);
  const schedules = useMemo(() => {
    const views: Record<string, ScheduleView> = {};
    for (const [id, { nextFireAt, ...schedule }] of Object.entries(feature.schedules)) {
      const running = schedule.state === 'running' && nextFireAt !== undefined;
      views[id] = { ...schedule, secondsLeft: running ? secondsUntil(nextFireAt, now) : undefined };
    }
    return views;
  }, [feature.schedules, now]);

  const knownIds = useMemo(() => new Set(Object.keys(feature.schedules)), [feature.schedules]);
  // Keyed by what a link shows (ID and page), not by the schedules' identity, which changes with every poll of their
  // figures: a new map would re-draw every answer.
  const linkable = JSON.stringify(
    Object.values(feature.schedules).flatMap(schedule => (schedule.href ? [[schedule.id, schedule.href]] : [])),
  );
  const objects = useMemo(
    () =>
      new Map(
        (JSON.parse(linkable) as Array<[string, string]>).map(([id, href]): [string, AnswerObject] => [
          id,
          { id, kind: 'schedule', href },
        ]),
      ),
    [linkable],
  );
  const origins = useMemo(() => scheduleOrigins(messages, knownIds), [messages, knownIds]);

  const decisions = toolCall?.toolCallApprovals;
  const decided = useCallback((toolCallId: string) => decisions?.[toolCallId]?.status, [decisions]);
  const pending = useMemo(() => pendingApprovals(messages, id => Boolean(decided(id))), [messages, decided]);

  const decide = (approved: boolean, call: PendingApproval) => {
    if (!toolCall) return undefined;
    if (call.mode === 'network') {
      return approved
        ? toolCall.approveNetworkToolcall(call.toolName, call.runId)
        : toolCall.declineNetworkToolcall(call.toolName, call.runId);
    }
    if (call.mode === 'generate') {
      return approved
        ? toolCall.approveToolcallGenerate(call.toolCallId)
        : toolCall.declineToolcallGenerate(call.toolCallId);
    }
    return approved ? toolCall.approveToolcall(call.toolCallId) : toolCall.declineToolcall(call.toolCallId);
  };

  // Pausing and resuming change the schedule's own line: the dock shows the schedules as the server has them.
  const pauseSchedules = (ids: string[]) => actOnSchedules('pause', ids, onPauseSchedule);
  const resumeSchedules = (ids: string[]) => actOnSchedules('resume', ids, onResumeSchedule);
  const schedule = dockSchedule(schedules, {
    pause: pauseSchedules,
    resume: resumeSchedules,
    run: runSchedule,
    schedulesHref,
  });

  const first = pending[0];
  const { outcome, phase, show } = useDockOutcome({ next: Boolean(first), below: Boolean(schedule) });
  const requestOf = (call: PendingApproval): DockRequest => {
    const { title } = viewOf({ ...call, input: call.args }, call.message);
    return {
      title,
      count: requestCount(pending.length),
      onApprove: () => decideAndShow(true, call, title),
      onDecline: () => decideAndShow(false, call, title),
      disabled: toolCall?.isRunning,
    };
  };

  function decideAndShow(approved: boolean, call: PendingApproval, title: string) {
    show({ kind: approved ? 'approved' : 'declined', title });
    const result = decide(approved, call);
    // The approval resolves when the resumed run ends; the outcome is shown now, failures roll the status back.
    if (result instanceof Promise) result.catch(() => {});
  }

  const toPending = (call: CallRef, message: MastraDBMessage): PendingApproval => {
    const approval = approvalOf(messageMetadata(message), call.toolName, call.toolCallId);
    return {
      toolCallId: call.toolCallId,
      toolName: call.toolName,
      args: isRecord(call.input) ? call.input : {},
      runId: approval?.runId,
      mode: messageMetadata(message)?.mode,
      message,
    };
  };

  const value: StreamActions = {
    schedules,
    objects,
    origins,
    pauseSchedule: id => pauseSchedules([id]),
    resumeSchedule: id => resumeSchedules([id]),
    runSchedule,
    approvalState: (call, message) => {
      const decision = decided(call.toolCallId) ?? recordedDecision(message, call.toolCallId);
      if (decision) return decision;
      const asked = approvalOf(messageMetadata(message), call.toolName, call.toolCallId);
      const settled = call.state === 'result' || call.state === 'output-available' || call.state === 'output-error';
      return asked && !settled ? 'approval' : undefined;
    },
    approvalView: viewOf,
    approve: (call, message) => decideAndShow(true, toPending(call, message), viewOf(call, message).title),
    decline: (call, message) => decideAndShow(false, toPending(call, message), viewOf(call, message).title),
    approvalsBlocked: Boolean(toolCall?.isRunning),
    dock: { request: first && requestOf(first), outcome, phase, schedule },
  };

  return <StreamActionsContext.Provider value={value}>{children}</StreamActionsContext.Provider>;
}
