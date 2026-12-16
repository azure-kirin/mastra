import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { ChatMoment, ScheduleMoment } from './fixtures/moments';
import { RUN_FAILURE } from './fixtures/moments';
import { SCHEDULE_RUNS } from './fixtures/spcx-thread';
import { AgentChatFeaturesProvider, useAgentChatFeatures } from '@/domains/agents/chat/features';
import { Thread } from '@/domains/agents/chat/thread';
import {
  ChatMessagesContext,
  ChatRunningContext,
  useChatMessages,
  useChatRunning,
} from '@/domains/chat/context/chat-context';
import { ToolCallProvider } from '@/domains/chat/context/tool-call-context';
import { buildGlobalOmPartsByCycleId, convertOmPartsInMastraMessage } from '@/domains/chat/om/om-parts-converter';
import { cadenceWords, scheduleControl } from '@/domains/chat/stream/model';
import { StreamActionsProvider } from '@/domains/chat/stream/stream-actions';
import type { StreamPrincipleFeature, StreamSchedule } from '@/domains/chat/stream/stream-actions';
import { StreamRegister } from '@/domains/chat/stream/stream-register';
import { splitScheduledTurns } from '@/domains/chat/stream/stream-thread';
import { StreamTurn } from '@/domains/chat/stream/stream-turn';
import { buildThreadRailTurns, getClientMessageKey, groupTurns } from '@/ds/components/ThreadRail';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * The chat on fixture data: what the host hands the stream (messages, the run in flight, the thread's schedules and
 * the actions on them), held in the page's state. Every action changes the page only; nothing calls an API.
 * ---------------------------------------------------------------------------------------------------------------- */

/** Where a schedule's page would be; the case study has none, so the links go to Studio's running copy. */
const STUDIO = 'http://localhost:5173';
const scheduleHref = (id: string) => `${STUDIO}/workflows/schedules/${id}`;
const SCHEDULES_HREF = `${STUDIO}/workflows/schedules`;

const noop = () => {};

// A call's effects read the query client (`ToolCallEffects`); the page fetches nothing with it.
const queryClient = new QueryClient();

/** How long a manual run takes to start on the page, standing for the server recording its trigger. */
const RUN_START_MS = 1500;

/** A schedule as the host builds it from the API (`pg/lib/ai-ui/stream-principle.ts`), from a moment's figures. */
function streamSchedule(schedule: ScheduleMoment, nextFireAt: number | undefined, starting = false): StreamSchedule {
  const runs = schedule.runCosts.length;
  const spent = schedule.runCosts.reduce((sum, cost) => sum + cost, 0);
  return {
    id: schedule.id,
    cadence: cadenceWords(schedule.cron),
    prompt: schedule.prompt,
    state: schedule.status === 'paused' ? 'paused' : schedule.failed ? 'failed' : 'running',
    failure: schedule.failed ? RUN_FAILURE : undefined,
    runStarting: starting,
    control: scheduleControl(schedule.status),
    runs,
    cost: spent,
    nextFireAt: schedule.status === 'active' ? nextFireAt : undefined,
    href: scheduleHref(schedule.id),
  };
}

/**
 * The thread's schedules, paused, resumed and run by hand in place. A countdown that reaches its run starts the next
 * minute: the page fires no runs on its cadence, so the counts stay as the moment has them. A manual run starts for a
 * moment, then counts as a run that went well, at the first recorded run's cost.
 */
function useFixtureSchedules(moments: ScheduleMoment[]): StreamPrincipleFeature {
  const [schedules, setSchedules] = useState(moments);
  const [fireAt, setFireAt] = useState(() =>
    Object.fromEntries(moments.map(schedule => [schedule.id, Date.now() + (schedule.secondsLeft ?? 60) * 1000])),
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setFireAt(current => {
        const now = Date.now();
        const due = Object.entries(current).filter(([, at]) => at <= now);
        if (due.length === 0) return current;
        return { ...current, ...Object.fromEntries(due.map(([id]) => [id, now + 60_000])) };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const [starting, setStarting] = useState<ReadonlySet<string>>(new Set());
  const run = (id: string) => {
    setStarting(current => new Set([...current, id]));
    setTimeout(() => {
      setStarting(current => new Set([...current].filter(entry => entry !== id)));
      setSchedules(current =>
        current.map(schedule =>
          schedule.id === id
            ? { ...schedule, failed: false, runCosts: [...schedule.runCosts, SCHEDULE_RUNS[0]?.cost ?? 0] }
            : schedule,
        ),
      );
    }, RUN_START_MS);
    return Promise.resolve();
  };

  const setStatus = (id: string, status: ScheduleMoment['status']) => {
    setSchedules(current => current.map(schedule => (schedule.id === id ? { ...schedule, status } : schedule)));
    if (status === 'active') setFireAt(current => ({ ...current, [id]: Date.now() + 60_000 }));
    return Promise.resolve();
  };

  return {
    schedules: Object.fromEntries(
      schedules.map(schedule => [
        schedule.id,
        streamSchedule(schedule, fireAt[schedule.id], starting.has(schedule.id)),
      ]),
    ),
    onPauseSchedule: id => setStatus(id, 'paused'),
    onResumeSchedule: id => setStatus(id, 'active'),
    onRunSchedule: run,
    schedulesHref: SCHEDULES_HREF,
  };
}

/** The messages as the chat's provider hands them on (`ChatProvider`): memory's parts read as its marker. */
function asChat(messages: MastraDBMessage[]): MastraDBMessage[] {
  const cycles = buildGlobalOmPartsByCycleId(messages, new Map());
  return messages.map(message => convertOmPartsInMastraMessage(message, cycles));
}

/**
 * What the host gives the chat at `moment`: its messages, whether a run is in flight, the approval actions (a decision
 * swaps in what the thread holds after it) and the stream principle with the thread's schedules. `children` render
 * inside; `actions` wraps them in the stream's own provider, for parts drawn without the chat around them.
 */
export function FixtureChat({
  moment,
  actions = false,
  children,
}: {
  moment: ChatMoment;
  actions?: boolean;
  children: ReactNode;
}) {
  const [decision, setDecision] = useState<boolean>();
  const [approvals, setApprovals] = useState<Record<string, { status: 'approved' | 'declined' }>>({});
  const feature = useFixtureSchedules(moment.schedules);
  const held = decision !== undefined && moment.onDecision ? moment.onDecision(decision) : moment.messages;
  const messages = useMemo(() => asChat(held), [held]);
  const runId = decision === undefined ? moment.runId : undefined;
  const running = useMemo(
    () => ({ isRunning: Boolean(runId), activeRunId: runId, cancelRun: noop, canSendWhileStreaming: false }),
    [runId],
  );
  const decide = (approved: boolean) => (toolCallId: string) => {
    setDecision(approved);
    setApprovals(current => ({ ...current, [toolCallId]: { status: approved ? 'approved' : 'declined' } }));
  };
  const features = useMemo(() => ({ streamPrinciple: feature, readAloud: READ_ALOUD }), [feature]);

  return (
    <QueryClientProvider client={queryClient}>
      <ChatMessagesContext.Provider value={{ messages }}>
        <ChatRunningContext.Provider value={running}>
          <ToolCallProvider
            approveToolcall={decide(true)}
            declineToolcall={decide(false)}
            approveToolcallGenerate={decide(true)}
            declineToolcallGenerate={decide(false)}
            approveNetworkToolcall={decide(true)}
            declineNetworkToolcall={decide(false)}
            isRunning={false}
            toolCallApprovals={approvals}
            networkToolCallApprovals={EMPTY_APPROVALS}
          >
            <AgentChatFeaturesProvider value={features}>
              {actions ? <StreamActionsProvider feature={feature}>{children}</StreamActionsProvider> : children}
            </AgentChatFeaturesProvider>
          </ToolCallProvider>
        </ChatRunningContext.Provider>
      </ChatMessagesContext.Provider>
    </QueryClientProvider>
  );
}

const EMPTY_APPROVALS = {};

/** Read aloud, as Studio offers it under an answer; on the page it reads nothing. */
const READ_ALOUD = { isSpeaking: false, readAloud: noop, stop: noop };

/**
 * Studio's agent chat itself (`Thread`) by the stream principle, on the fixture at `moment`, in a box of `height`:
 * the transcript, the input zone, the dock and the composer exactly as the live chat draws them.
 */
export function SheetThread({ moment, height, className }: { moment: ChatMoment; height: string; className?: string }) {
  return (
    <div data-sheet-thread className={cn('relative min-w-0 overflow-hidden', className)} style={{ height }}>
      <FixtureChat moment={moment}>
        <Thread agentName="Agent" />
      </FixtureChat>
    </div>
  );
}

/**
 * The stream's turns without the chat around them, in the register's column: what `Thread` draws for its transcript
 * by the principle (turn groups at the user's messages, a scheduled run a turn of its own, turns `turn` apart), for the
 * parts the pages look at one by one.
 */
export function SheetStream({ moment, className }: { moment: ChatMoment; className?: string }) {
  return (
    <FixtureChat moment={moment} actions>
      <StreamRegister className={cn('flex w-full max-w-(--stream-column) flex-col', className)}>
        <SheetTurns />
      </StreamRegister>
    </FixtureChat>
  );
}

function SheetTurns() {
  const messages = useChatMessages();
  const { isRunning } = useChatRunning();
  const { readAloud } = useAgentChatFeatures();
  const anchors = new Set(buildThreadRailTurns(messages).map(turn => turn.messageId));
  const groups = groupTurns(messages, { key: getClientMessageKey, opensTurn: message => anchors.has(message.id) });
  const last = messages.at(-1);
  // As the chat has it: the last turn is pending while the run has nothing streaming yet.
  const pending = isRunning && last?.role !== 'assistant';
  return (
    <div data-gap="turn" className="relative flex min-w-0 flex-col gap-(--stream-gap-turn)">
      {groups.map((group, index) => (
        <div key={group.key} className="flex min-w-0 flex-col gap-(--stream-gap-turn)">
          {splitScheduledTurns(group.entries).map((turn, turnIndex, turns) => (
            <StreamTurn
              key={turn[0] ? getClientMessageKey(turn[0]) : turnIndex}
              messages={turn}
              anchorIds={anchors}
              pending={pending && index === groups.length - 1 && turnIndex === turns.length - 1}
              isSpeaking={readAloud?.isSpeaking}
              onReadAloud={readAloud?.readAloud}
              onStopSpeaking={readAloud?.stop}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
