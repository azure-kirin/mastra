import type { ScheduleResponse, ScheduleTriggerResponse } from '@mastra/client-js';
import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import { cadenceWords, formatClock, scheduleControl } from '@mastra/playground-ui/domains/chat/stream/model';
import type { ScheduleState } from '@mastra/playground-ui/domains/chat/stream/model';
import type { StreamPrincipleFeature, StreamSchedule } from '@mastra/playground-ui/domains/chat/stream/stream-actions';
import { mentionedScheduleIds, recordedSchedules } from '@mastra/playground-ui/domains/chat/stream/stream-thread';
import type { RecordedSchedule } from '@mastra/playground-ui/domains/chat/stream/stream-thread';
import { useLinkComponent } from '@mastra/playground-ui/lib/framework';
import { toast } from '@mastra/playground-ui/utils/toast';
import { useRunCosts } from '@mastra/react/hooks/metrics';
import { useRunSchedule, useScheduleAction, useSchedules, useSchedulesTriggers } from '@mastra/react/hooks/schedules';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useScheduleFigures } from './schedule-figures';
import type { ScheduleFigures } from './schedule-figures';

/* ----------------------------------------------------------------------------------------------------------------
 * The stream principle in Studio's chat: on by default, off with `?stream=today`, back on with `?stream=principle`.
 * The choice is kept in this browser, so a reload stays in the mode last asked for. No control is drawn for it.
 * ---------------------------------------------------------------------------------------------------------------- */

const STORAGE_KEY = 'mastra-studio:stream-principle';
const ON = 'principle';
const OFF = 'today';

function readSwitch(): boolean {
  if (typeof window === 'undefined') return true;
  const asked = new URLSearchParams(window.location.search).get('stream');
  try {
    if (asked === ON || asked === OFF) window.localStorage.setItem(STORAGE_KEY, asked);
    return (asked ?? window.localStorage.getItem(STORAGE_KEY)) !== OFF;
  } catch {
    return asked !== OFF;
  }
}

/** Whether the chat draws the stream principle. Read once per mount, from the address and then this browser. */
export function useStreamPrincipleSwitch(): boolean {
  const [on] = useState(readSwitch);
  return on;
}

const POLL_MS = 5_000;
const NO_IDS: string[] = [];
const NO_SCHEDULES: ScheduleResponse[] = [];
const NO_DELETED: ReadonlySet<string> = new Set();
const FIGURES_POLL_MS = 10_000;
const SETTLE_MS = 60_000;
/** How often a schedule's triggers are read while a manual run starts, so the line moves on as soon as it is recorded. */
export const MANUAL_RUN_POLL_MS = 2_000;
/** How long a manual run is shown as starting at most, when the server never records it (no worker picks it up). */
const MANUAL_RUN_WAIT_MS = 60_000;

/**
 * The server has no failed status for a schedule: a run that fails is recorded on its trigger. A schedule that still
 * fires and whose latest run failed is shown as Failed until a later run succeeds; paused, it reads Paused (its facts
 * still say why the last run failed). The one reading of a schedule's state word, for the chat and the schedule's own
 * page alike. Its action is a separate question (`scheduleControl`).
 */
export function scheduleStateOf(
  schedule: ScheduleResponse,
  latestRun: ScheduleTriggerResponse | undefined,
): ScheduleState {
  if (schedule.status === 'paused') return 'paused';
  if (schedule.status === 'completed') return 'done';
  return latestRun?.outcome === 'failed' ? 'failed' : 'running';
}

/**
 * A schedule in the stream's terms, from the API: its state, cadence and prompt, how its latest run went (`runs`,
 * newest first), its run count and cost (`figures`, by the one rule in `schedule-figures.ts`) and when it runs next. A
 * figure the host does not have yet is left out.
 */
export function streamScheduleOf({
  schedule,
  runs,
  figures,
  href,
  runStarting,
}: {
  schedule: ScheduleResponse;
  runs: ScheduleTriggerResponse[] | undefined;
  figures: ScheduleFigures | undefined;
  href?: string;
  /** A manual run was asked for and the server has not recorded it yet. */
  runStarting?: boolean;
}): StreamSchedule {
  const prompt = 'prompt' in schedule && typeof schedule.prompt === 'string' ? schedule.prompt : undefined;
  const target = 'workflowId' in schedule ? schedule.workflowId : undefined;
  return {
    id: schedule.id,
    cadence: schedule.cron ? cadenceWords(schedule.cron) : 'once',
    prompt: prompt ?? target ?? '',
    state: scheduleStateOf(schedule, runs?.[0]),
    failure: runs?.[0]?.outcome === 'failed' ? runs[0].error : undefined,
    runStarting: runStarting || undefined,
    control: scheduleControl(schedule.status),
    runs: figures?.runs,
    runsMore: figures?.runsMore,
    nextFireAt: schedule.status === 'active' ? schedule.nextFireAt : undefined,
    cost: figures?.cost,
    lastRunAt: schedule.lastFireAt ? formatClock(schedule.lastFireAt) : undefined,
    href,
  };
}

/** A manual run asked of the server: when it was asked, then what the server answered (`POST /schedules/:id/run`). */
export interface ManualRun {
  askedAt: number;
  /** The server's time of the fire; the trigger it records is at or after it. */
  firedAt?: number;
  /** The run's claim id: a workflow schedule's trigger carries it as its `runId`. */
  claimId?: string;
}

/**
 * Whether the server has recorded a manual run: a trigger with its claim id, or a manual trigger fired at or after it
 * (an agent schedule's trigger carries the agent run's id, not the claim id). Until then the run is starting.
 */
export function manualRunRecorded(run: ManualRun, triggers: ScheduleTriggerResponse[] | undefined): boolean {
  if (run.firedAt === undefined || !triggers) return false;
  const firedAt = run.firedAt;
  return triggers.some(
    trigger =>
      (run.claimId !== undefined && trigger.runId === run.claimId) ||
      (trigger.triggerKind === 'manual' && trigger.actualFireAt >= firedAt),
  );
}

/**
 * Manual runs, by schedule: `run(id)` fires one (`useRunSchedule`), and the schedule reads as starting (`starting`)
 * from the click until its trigger is in `triggers` (or the wait runs out); a request the server refuses ends it and
 * rejects. `waiting` says some run is starting, so the host reads the triggers often meanwhile.
 */
export function useManualRuns(triggers: Record<string, ScheduleTriggerResponse[] | undefined>) {
  const queryClient = useQueryClient();
  const { mutateAsync } = useRunSchedule();
  const [runs, setRuns] = useState<Readonly<Record<string, ManualRun>>>({});

  const end = useCallback((scheduleId: string) => {
    setRuns(current => {
      if (!(scheduleId in current)) return current;
      const { [scheduleId]: _ended, ...rest } = current;
      return rest;
    });
  }, []);

  const run = useCallback(
    async (scheduleId: string) => {
      setRuns(current => ({ ...current, [scheduleId]: { askedAt: Date.now() } }));
      try {
        const answer = await mutateAsync({ scheduleId });
        setRuns(current => ({
          ...current,
          [scheduleId]: {
            askedAt: current[scheduleId]?.askedAt ?? Date.now(),
            firedAt: answer.scheduledFireAt,
            claimId: answer.claimId,
          },
        }));
        return answer;
      } catch (cause) {
        end(scheduleId);
        throw cause;
      }
    },
    [mutateAsync, end],
  );

  // A run the server has recorded is a run like any other: its cost lands with the thread's metrics.
  useEffect(() => {
    for (const [scheduleId, manual] of Object.entries(runs)) {
      if (!manualRunRecorded(manual, triggers[scheduleId])) continue;
      end(scheduleId);
      void queryClient.invalidateQueries({ queryKey: ['schedule-triggers', scheduleId] });
      void queryClient.invalidateQueries({ queryKey: ['run-costs'] });
    }
  }, [runs, triggers, end, queryClient]);

  useEffect(() => {
    const timers = Object.entries(runs).map(([scheduleId, manual]) =>
      setTimeout(() => end(scheduleId), Math.max(0, manual.askedAt + MANUAL_RUN_WAIT_MS - Date.now())),
    );
    return () => timers.forEach(clearTimeout);
  }, [runs, end]);

  const starting = useCallback((scheduleId: string) => scheduleId in runs, [runs]);
  const waiting = Object.keys(runs).length > 0;
  return useMemo(() => ({ run, starting, waiting }), [run, starting, waiting]);
}

/** Runs `run`, saying in a toast why the server refused it; the rejection still reaches the caller. */
export function withRunToast(run: (scheduleId: string) => Promise<unknown>) {
  return (scheduleId: string) =>
    run(scheduleId).catch((cause: unknown) => {
      toast.error(`Failed to run schedule: ${cause instanceof Error ? cause.message : 'Unknown error'}`);
      throw cause;
    });
}

/** A schedule the thread made that the API no longer has: its record, Deleted, with nothing to open or count. */
function deletedScheduleOf({ id, cron, prompt }: RecordedSchedule): StreamSchedule {
  return { id, cadence: cadenceWords(cron), prompt: prompt ?? '', state: 'deleted' };
}

/**
 * The thread's schedules for the stream: each one's live status, next run, run count and cost so far, all read from
 * the API (schedules by thread, each schedule's triggers, one metrics breakdown of the thread's runs by run id), and
 * Pause / Resume and a manual run through the schedules API.
 */
export function useStreamPrincipleFeature({
  threadId,
  messages,
  enabled,
}: {
  threadId?: string;
  messages: MastraDBMessage[];
  enabled: boolean;
}): StreamPrincipleFeature | undefined {
  const { paths } = useLinkComponent();
  const queryClient = useQueryClient();
  const active = enabled && Boolean(threadId) && threadId !== 'new';

  const { data: listed, refetch } = useSchedules({
    threadId,
    queryOptions: {
      enabled: active,
      refetchInterval: query => (query.state.data?.some(schedule => schedule.status === 'active') ? POLL_MS : false),
    },
  });
  const schedules = listed ?? NO_SCHEDULES;
  const anyRunning = schedules.some(schedule => schedule.status === 'active');
  const scheduleIds = useMemo(() => schedules.map(schedule => schedule.id), [schedules]);

  // A step that just made a schedule names it before the list has it: read the list again. A schedule the thread made
  // that a list read after that still lacks was deleted: the server creates a schedule before the step returns it, so
  // only a deletion takes it out. The thread keeps it as Deleted, from its step's record.
  const mentioned = mentionedScheduleIds(messages).join(' ');
  const recorded = useMemo(() => recordedSchedules(messages), [messages]);
  const [deletedIds, setDeletedIds] = useState<ReadonlySet<string>>(NO_DELETED);
  useEffect(() => {
    if (!active || !mentioned) return;
    const known = new Set(scheduleIds);
    const unknown = mentioned.split(' ').filter(id => !known.has(id));
    if (unknown.length === 0) return;
    let current = true;
    void refetch().then(({ data }) => {
      if (!current || !data) return;
      const listed = new Set(data.map(schedule => schedule.id));
      const gone = unknown.filter(id => !listed.has(id));
      setDeletedIds(previous => (gone.every(id => previous.has(id)) ? previous : new Set([...previous, ...gone])));
    });
    return () => {
      current = false;
    };
  }, [active, mentioned, scheduleIds, refetch]);
  const deleted = useMemo(
    () =>
      [...deletedIds].flatMap(id => {
        const schedule = recorded.get(id);
        return schedule && !scheduleIds.includes(id) ? [schedule] : [];
      }),
    [deletedIds, recorded, scheduleIds],
  );

  // Run counts and costs land a little after a run: they are read again while a schedule runs or a manual run starts,
  // and for a minute after, so the run that was under way when it was paused is counted too. While a manual run
  // starts, the triggers are read every 2 s, so the line moves on as soon as the server records it.
  const [manualWaiting, setManualWaiting] = useState(false);
  const busy = anyRunning || manualWaiting;
  const [settling, setSettling] = useState(false);
  useEffect(() => {
    if (busy) {
      setSettling(true);
      return;
    }
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [busy]);
  const figuresPoll = busy || settling ? FIGURES_POLL_MS : false;

  const triggers = useSchedulesTriggers({
    scheduleIds: active ? scheduleIds : NO_IDS,
    refetchInterval: manualWaiting ? MANUAL_RUN_POLL_MS : figuresPoll,
  });
  const manual = useManualRuns(triggers.bySchedule);
  useEffect(() => setManualWaiting(manual.waiting), [manual.waiting]);
  const { data: runCosts, isError: costsFailed } = useRunCosts({
    threadId,
    enabled: active && scheduleIds.length > 0,
    refetchInterval: figuresPoll,
  });
  const figures = useScheduleFigures(
    Object.fromEntries(
      scheduleIds.map(id => [
        id,
        { runs: triggers.bySchedule[id], more: triggers.more.has(id), costs: runCosts, unavailable: costsFailed },
      ]),
    ),
    threadId,
  );

  // A run the thread just received has its cost and trigger now: read both again.
  const messageCount = messages.length;
  useEffect(() => {
    if (!active || scheduleIds.length === 0) return;
    void queryClient.invalidateQueries({ queryKey: ['run-costs', threadId] });
    void queryClient.invalidateQueries({ queryKey: ['schedule-triggers'] });
  }, [active, messageCount, scheduleIds.length, queryClient, threadId]);

  const { mutateAsync } = useScheduleAction();

  return useMemo(() => {
    if (!enabled) return undefined;
    const views: Record<string, StreamSchedule> = {};
    for (const recorded of deleted) views[recorded.id] = deletedScheduleOf(recorded);
    for (const schedule of schedules) {
      views[schedule.id] = streamScheduleOf({
        schedule,
        runs: triggers.bySchedule[schedule.id],
        figures: figures[schedule.id],
        href: paths.scheduleLink(schedule.id),
        runStarting: manual.starting(schedule.id),
      });
    }
    return {
      schedules: views,
      onPauseSchedule: scheduleId => mutateAsync({ scheduleId, action: 'pause' }),
      onResumeSchedule: scheduleId => mutateAsync({ scheduleId, action: 'resume' }),
      onRunSchedule: withRunToast(manual.run),
      schedulesHref: paths.schedulesLink(),
    };
  }, [enabled, schedules, deleted, triggers, figures, paths, mutateAsync, manual]);
}
