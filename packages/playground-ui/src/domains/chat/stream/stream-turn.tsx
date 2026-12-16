import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import type { McpAppToolInfo } from '@mastra/react/hooks/mcps';
import type { DataPart } from '@mastra/react/ui';
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { useChatRunning } from '../context/chat-context';
import { AssistantMessageActions } from '../messages/assistant-message-actions';
import { MessageRow } from '../messages/message-row';
import { DataPartRenderer } from '../messages/renderers/data-part-renderer';
import { MessageText } from '../messages/renderers/message-text';
import { messageTextKind } from '../messages/renderers/message-text-kind';
import { ToolCallEffects } from '../tools/tool-call-effects';
import { ToolCard } from '../tools/tool-card';
import { badgeStatus, isSettledState } from '../tools/tool-card-kind';
import { ApprovalBlock } from './approval-block';
import { foldSummary } from './fold-words';
import type { FoldEntry } from './fold-words';
import { MESSAGE_ACTION_SIZE, formatClock, sentence } from './model';
import { Answer, UserBubble } from './read';
import { ScheduleBlock } from './schedule-block';
import { hasSomethingToShow, newPairs } from './step-content';
import { DetailPairs, DetailText, StepCode } from './step-details';
import type { CodeSection } from './step-details';
import { memoryPairs, stepPairs } from './step-pairs';
import { useStreamActions } from './stream-actions';
import { messageItems, messageMetadata } from './stream-thread';
import type { StreamItem } from './stream-thread';
import { FoldBlock, StepRow, ThinkingLine, TraceFold } from './trace-fold';
import { describeMemory, describeStep } from './trace-words';
import type { StepWords } from './trace-words';
import { MessageScrollerItem } from '@/ds/components/MessageScroller';
// The register's values, wherever the stream draws (the live chat mounts the register on its shell).
import './stream-register.css';

/* ----------------------------------------------------------------------------------------------------------------
 * A turn in three voices. Each gap has one owner, the container's `gap`: voices `block` apart, a run marker `attach`
 * from what it opens. All of the turn's steps are one fold (Trace); the trackers they made live inside their steps
 * and on the dock (Act), never as a block of their own in the stream.
 * ---------------------------------------------------------------------------------------------------------------- */

export interface StreamTurnProps {
  /** The turn's messages: a user message or a scheduled run, and what answered it. */
  messages: MastraDBMessage[];
  /** Messages the scroller parks at the top (the user's). */
  anchorIds: ReadonlySet<string>;
  /** The last turn while the agent works on it and nothing streams: "Thinking" shows unless a step says more. */
  pending?: boolean;
  hasModelList?: boolean;
  isSpeaking?: boolean;
  onReadAloud?: (text: string) => void;
  onStopSpeaking?: () => void;
  mcpAppTools?: Record<string, McpAppToolInfo>;
  /** Per-message actions the host adds beside the answer's icons. */
  footer?: (message: MastraDBMessage) => ReactNode;
  /** What the host draws after a message (a branch marker). */
  afterMessage?: (message: MastraDBMessage) => ReactNode;
  /** Leaves Observational Memory's lines out. */
  hideMemory?: boolean;
}

const isRunningMessage = (message: MastraDBMessage, running: ReturnType<typeof useChatRunning>) =>
  running.isRunning && running.activeRunId !== undefined && messageMetadata(message)?.runId === running.activeRunId;

const getTextFromParts = (message: MastraDBMessage): string =>
  message.content.parts
    .map(part => (part.type === 'text' && 'text' in part && typeof part.text === 'string' ? part.text : ''))
    .filter(Boolean)
    .join('\n');

const getModelMetadata = (message: MastraDBMessage) => {
  const modelMetadata = messageMetadata(message)?.custom?.modelMetadata;
  const { modelId, modelProvider } = modelMetadata ?? {};
  return typeof modelId === 'string' && typeof modelProvider === 'string' ? { modelId, modelProvider } : undefined;
};

type StepItem = Extract<StreamItem, { kind: 'step' }>;
type TraceItem = Extract<StreamItem, { kind: 'step' | 'memory' | 'reasoning' }>;
type Actions = ReturnType<typeof useStreamActions>;

/** Where a step stands: its approval, whether it runs, and its words. One reading for its row and the fold's line. */
function stepState(item: StepItem, actions: Actions, running: boolean) {
  const { call, message, dataParts } = item;
  const approval = actions.approvalState(call, message);
  // A call waiting for a person is not running: its line stays still until the decision.
  const status = approval === 'approval' ? 'idle' : badgeStatus(call, dataParts, running);
  const words = describeStep({
    toolName: call.toolName,
    input: call.input,
    output: call.output,
    done: isSettledState(call.state),
    failed: status === 'error',
    decision: approval,
  });
  return { approval, status, words };
}

const reasoningWords = (text: string): StepWords => ({
  icon: () => null,
  name: 'thought',
  verb: 'Thought',
  subject: text.replace(/\s+/g, ' ').slice(0, 120),
});

/** A step's entry in the fold's line. */
function foldEntry(item: TraceItem, actions: Actions, running: boolean): FoldEntry {
  switch (item.kind) {
    case 'step': {
      const { approval, status, words } = stepState(item, actions, running);
      return {
        name: words.name,
        tool: true,
        running: status === 'running' ? { verb: words.verb, subject: words.subject } : undefined,
        waiting: approval === 'approval' ? actions.approvalView(item.call, item.message).title : undefined,
      };
    }
    case 'memory': {
      const words = describeMemory(item.marker);
      return {
        name: words.name,
        tool: false,
        running: words.running ? { verb: words.verb, subject: words.subject } : undefined,
      };
    }
    case 'reasoning':
      return { name: 'thought', tool: false };
  }
}

/** What a step says on its line, and what opening it shows; `details` is null when it would show nothing new. */
interface TraceView {
  verb: string;
  subject?: string;
  fact?: string;
  numeric?: boolean;
  details: ReactNode;
}

/** A step: its words, and its tracker or its data in words (less what the words say), then `Code`. */
function stepView(item: StepItem, actions: Actions, running: boolean): TraceView {
  const { call, message } = item;
  const { approval, words } = stepState(item, actions, running);
  const result = call.output ?? call.errorText;
  const said = sentence(words.verb, words.subject, words.fact);

  const scheduleId = actions.origins.get(call.toolCallId);
  const schedule = scheduleId ? actions.schedules[scheduleId] : undefined;
  let tracker: ReactNode = null;
  if (schedule) {
    tracker = (
      <ScheduleBlock
        schedule={schedule}
        onPause={() => actions.pauseSchedule(schedule.id)}
        onResume={() => actions.resumeSchedule(schedule.id)}
        onRun={actions.runSchedule && (() => actions.runSchedule?.(schedule.id))}
      />
    );
  } else if (approval === 'approval') {
    tracker = (
      <ApprovalBlock
        approval={actions.approvalView(call, message)}
        state={approval}
        onApprove={() => actions.approve(call, message)}
        onDecline={() => actions.decline(call, message)}
        disabled={actions.approvalsBlocked}
      />
    );
  }
  const pairs = tracker
    ? []
    : stepPairs({
        toolName: call.toolName,
        input: call.input,
        output: call.output,
        error: call.errorText,
        decision: approval,
      });
  const shows = hasSomethingToShow({
    said,
    pairs,
    tracker: Boolean(tracker),
    result: result !== undefined,
    input: call.input,
  });
  const shown = newPairs(pairs, said);
  const code: CodeSection[] = [{ label: 'Arguments', value: call.input ?? {} }];
  if (result !== undefined) code.push({ label: 'Result', value: result });

  return {
    verb: words.verb,
    subject: words.subject,
    fact: words.fact,
    details: shows ? (
      <>
        {tracker}
        {shown.length > 0 && <DetailPairs pairs={shown} />}
        <StepCode sections={code} />
      </>
    ) : null,
  };
}

function traceView(item: TraceItem, actions: Actions, running: boolean): TraceView {
  switch (item.kind) {
    case 'step':
      return stepView(item, actions, running);
    case 'memory': {
      const words = describeMemory(item.marker);
      const said = sentence(words.verb, words.subject, words.fact);
      const pairs = memoryPairs(item.marker);
      const shown = newPairs(pairs, said);
      // The record is the memory step's result: it is there once the step has finished.
      const shows = hasSomethingToShow({ said, pairs, result: !words.running });
      return {
        verb: words.verb,
        subject: words.subject,
        fact: words.fact,
        numeric: true,
        details: shows ? (
          <>
            {shown.length > 0 && <DetailPairs pairs={shown} />}
            <StepCode sections={[{ label: 'Record', value: item.marker }]} />
          </>
        ) : null,
      };
    }
    case 'reasoning': {
      const words = reasoningWords(item.text);
      const shows = hasSomethingToShow({ said: sentence(words.verb, words.subject), text: item.text });
      return {
        verb: words.verb,
        subject: words.subject,
        details: shows ? <DetailText label="Thought" text={item.text} /> : null,
      };
    }
  }
}

/** A step in the opened fold: its line, and opened, what it shows beyond its words. */
function TraceItemRow({ item, running }: { item: TraceItem; running: boolean }) {
  const actions = useStreamActions();
  const { details, ...words } = traceView(item, actions, running);
  return <StepRow {...words}>{details}</StepRow>;
}

/** Who started a run a schedule fired: "Scheduled run · every minute · 11:31", opening into the prompt it ran. */
function RunMarker({ item }: { item: Extract<StreamItem, { kind: 'marker' }> }) {
  const { schedules } = useStreamActions();
  const { marker } = item;
  const schedule =
    (marker.scheduleId ? schedules[marker.scheduleId] : undefined) ??
    Object.values(schedules).find(candidate => candidate.prompt === marker.prompt);
  return (
    <TraceFold
      label="Scheduled run"
      summary={{
        lead: 'Scheduled run',
        rest: sentence(schedule?.cadence, marker.at ? formatClock(marker.at) : undefined) || undefined,
        join: 'dot',
        count: 0,
      }}
    >
      <FoldBlock>
        <DetailText label="Prompt" text={marker.prompt} />
      </FoldBlock>
    </TraceFold>
  );
}

const TRACE_KINDS = new Set<StreamItem['kind']>(['step', 'memory', 'reasoning']);
const isTraceItem = (item: StreamItem): item is TraceItem => TRACE_KINDS.has(item.kind);

export function StreamTurn({
  messages,
  anchorIds,
  pending = false,
  hasModelList,
  isSpeaking,
  onReadAloud,
  onStopSpeaking,
  mcpAppTools,
  footer,
  afterMessage,
  hideMemory = false,
}: StreamTurnProps) {
  const running = useChatRunning();
  const actions = useStreamActions();

  const items = messages.flatMap(message =>
    messageItems(message, { metadata: messageMetadata(message), mcpAppTools }, { hideMemory }),
  );
  // The first item of each message carries it in the scroller, which parks the user's message and tracks what shows.
  const firstOf = new Map<string, string>();
  for (const item of items) if (!firstOf.has(item.message.id)) firstOf.set(item.message.id, item.key);

  const draw = (item: Exclude<StreamItem, TraceItem>): ReactNode => {
    switch (item.kind) {
      case 'bubble':
        return (
          <UserBubble pending={item.pending} messageId={item.message.id}>
            {item.text}
          </UserBubble>
        );
      case 'marker':
        return <RunMarker item={item} />;
      case 'answer': {
        const metadata = messageMetadata(item.message);
        if (messageTextKind(item.text, metadata) !== 'prose') {
          return <MessageText text={item.text} metadata={metadata} />;
        }
        const extra = item.last ? footer?.(item.message) : undefined;
        const icons = item.last ? (
          <>
            <AssistantMessageActions
              text={getTextFromParts(item.message)}
              modelMetadata={hasModelList ? getModelMetadata(item.message) : undefined}
              isSpeaking={isSpeaking}
              onReadAloud={onReadAloud}
              onStopSpeaking={onStopSpeaking}
              size={MESSAGE_ACTION_SIZE}
            />
            {extra}
          </>
        ) : undefined;
        return <Answer text={item.text} streaming={item.streaming} actions={icons} objects={actions.objects} />;
      }
      case 'tool-card':
        return <ToolCard {...item.call} metadata={messageMetadata(item.message)} dataParts={item.dataParts} />;
      case 'part':
        return <DataPartRenderer part={item.part as DataPart} />;
      case 'message':
        return (
          <MessageRow
            message={item.message}
            hasModelList={hasModelList}
            isSpeaking={isSpeaking}
            onReadAloud={onReadAloud}
            onStopSpeaking={onStopSpeaking}
            mcpAppTools={mcpAppTools}
            footer={footer?.(item.message)}
          />
        );
    }
  };

  // The turn's blocks in order. Every step, memory line and thought of the turn joins one fold, which stands where
  // the first of them did; everything else is a block of its own.
  type Block = { key: string; items: StreamItem[]; fold: boolean };
  const blocks: Block[] = [];
  let fold: Block | undefined;
  for (const item of items) {
    if (isTraceItem(item)) {
      if (fold) fold.items.push(item);
      else {
        fold = { key: `fold:${item.key}`, items: [item], fold: true };
        blocks.push(fold);
      }
    } else blocks.push({ key: item.key, items: [item], fold: false });
  }
  const traceItems = fold?.items.filter(isTraceItem) ?? [];
  const entries = traceItems.map(item => foldEntry(item, actions, isRunningMessage(item.message, running)));
  const waiting = entries.some(entry => entry.waiting);

  // "Thinking" says the agent works while nothing else shows it. A running step already says so in the fold's line,
  // and a call waiting for a person is no work at all (the fold and the dock say what waits).
  const signalled = entries.some(entry => entry.running || entry.waiting);
  const thinking = pending && !signalled;
  const foldIsLast = Boolean(fold) && blocks.at(-1) === fold;

  const drawBlock = (block: Block): ReactNode => {
    if (!block.fold) {
      const [item] = block.items;
      return item && !isTraceItem(item) ? draw(item) : null;
    }
    const summary = foldSummary(entries, { thinking: thinking && foldIsLast });
    const [only] = traceItems;
    // One step, and the line says that step: the line is the step, and opens straight onto what it shows beyond its
    // words. A row under it would only say the line again.
    if (only && traceItems.length === 1 && !(thinking && foldIsLast)) {
      const view = traceView(only, actions, isRunningMessage(only.message, running));
      const waitingFor = entries[0]?.waiting;
      const line = waitingFor
        ? summary
        : { ...summary, lead: view.verb, rest: sentence(view.subject, view.fact) || undefined, join: 'dot' as const };
      return (
        <TraceFold summary={line} waiting={waiting}>
          {view.details && <FoldBlock>{view.details}</FoldBlock>}
        </TraceFold>
      );
    }
    return (
      <TraceFold summary={summary} waiting={waiting}>
        {traceItems.map(item => (
          <TraceItemRow key={item.key} item={item} running={isRunningMessage(item.message, running)} />
        ))}
      </TraceFold>
    );
  };

  // The first item of each message carries it in the scroller, which parks the user's message and tracks what shows;
  // a block carries the first message that starts in it.
  const startsIn = (block: Block) => block.items.find(item => firstOf.get(item.message.id) === item.key);

  const place = (block: Block): ReactNode => {
    const node = drawBlock(block);
    const first = startsIn(block);
    if (!first) return <Fragment key={block.key}>{node}</Fragment>;
    return (
      <MessageScrollerItem
        key={block.key}
        messageId={first.message.id}
        scrollAnchor={anchorIds.has(first.message.id)}
        // Painted in full even off screen: a contained paint would clip a keyboard ring that reaches 8 px past the
        // column.
        renderOffscreen
      >
        {node}
      </MessageScrollerItem>
    );
  };

  // A run marker holds on to what it opens (`attach`); everything else is `block` apart.
  const groups: ReactNode[] = [];
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index];
    if (!block) continue;
    const next = blocks[index + 1];
    if (block.items[0]?.kind === 'marker' && next) {
      groups.push(
        <div
          key={`marker:${block.key}`}
          data-gap="attach"
          data-marker-group
          className="flex min-w-0 flex-col gap-(--stream-gap-attach)"
        >
          {place(block)}
          {place(next)}
        </div>,
      );
      index++;
      continue;
    }
    groups.push(place(block));
  }

  const effects = items.flatMap(item =>
    item.kind === 'step' || item.kind === 'tool-card'
      ? [<ToolCallEffects key={`effects:${item.key}`} {...item.call} />]
      : [],
  );
  const after = messages.flatMap(message => {
    const node = afterMessage?.(message);
    return node ? [<Fragment key={`after:${message.id}`}>{node}</Fragment>] : [];
  });

  return (
    <div data-gap="block" className="flex min-w-0 flex-col gap-(--stream-gap-block)">
      {effects}
      {groups}
      {after}
      {thinking && !foldIsLast && <ThinkingLine />}
    </div>
  );
}
