import type { ScheduleResponse, ScheduleTriggerResponse } from '@mastra/client-js';
import { DataList } from '@mastra/playground-ui/components/DataList';
import { EmptyState } from '@mastra/playground-ui/components/EmptyState';
import { PageLayout } from '@mastra/playground-ui/components/PageLayout';
import { PermissionDenied } from '@mastra/playground-ui/domains/auth/components/permission-denied';
import {
  DeleteScheduleButton,
  ScheduleActs,
  ScheduleDetails,
  ScheduleHead,
  ScheduleRuns,
  ScheduleRunsSkeleton,
  runOutcome,
  secondsUntil,
  shortObjectId,
  streamRegisterProps,
  useNow,
} from '@mastra/playground-ui/domains/chat/stream';
import type { ScheduleRunRow, ScheduleView, ShownPair } from '@mastra/playground-ui/domains/chat/stream';
import { IconCalendarClock4 } from '@mastra/playground-ui/icons/central/IconCalendarClock4';
import { useLinkComponent } from '@mastra/playground-ui/lib/framework';
import { formatDate } from '@mastra/playground-ui/utils/date-format';
import { is401UnauthorizedError, is403ForbiddenError, is404NotFoundError } from '@mastra/playground-ui/utils/errors';
import { toast } from '@mastra/playground-ui/utils/toast';
import { useThread } from '@mastra/react/hooks/memory';
import { useRunCosts } from '@mastra/react/hooks/metrics';
import {
  useDeleteSchedule,
  useSchedule,
  useScheduleAction,
  useScheduleTriggers,
  useSchedulesTriggers,
} from '@mastra/react/hooks/schedules';
import { useRunTraces } from '@mastra/react/hooks/traces';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { PageBreadcrumbs } from '@/components/ui/page-breadcrumbs';
import { StudioSessionExpired } from '@/domains/auth/components/studio-session-expired';
import { decodeRouteParam, navCrumb } from '@/domains/navigation/crumbs';
import { schedulesCrumb } from '@/domains/workflows/schedules-crumb';
import { useScheduleFigures } from '@/lib/ai-ui/schedule-figures';
import { MANUAL_RUN_POLL_MS, streamScheduleOf, useManualRuns, withRunToast } from '@/lib/ai-ui/stream-principle';

/* ----------------------------------------------------------------------------------------------------------------
 * A schedule's page by the stream principle: Studio's page chrome, and inside it the schedule as the chat's dock and
 * tracker show it (one state word, the facts in one order, the same actions by the same rule: Run now, the pause /
 * resume and copy controls), then Delete, what it sends, what runs it, the conversation it came from, its ID, and its
 * runs with their outcome, duration, cost and trace.
 * ---------------------------------------------------------------------------------------------------------------- */

const POLL_MS = 5_000;
const FIGURES_POLL_MS = 10_000;
const NO_IDS: string[] = [];

const agentScheduleOf = (schedule: ScheduleResponse | undefined) =>
  schedule && 'agentId' in schedule && typeof schedule.agentId === 'string' ? schedule : undefined;

/** The ids of the runs the triggers started, once each. */
function runIdsOf(triggers: ScheduleTriggerResponse[]): string[] {
  return [...new Set(triggers.flatMap(trigger => (trigger.runId ? [trigger.runId] : [])))];
}

export function ScheduleObjectPage() {
  const { scheduleId } = useParams<{ scheduleId: string }>();
  const { paths, navigate } = useLinkComponent();
  const crumbs = [
    navCrumb('/workflows'),
    schedulesCrumb,
    { id: 'schedule', label: shortObjectId(decodeRouteParam(scheduleId)), icon: IconCalendarClock4 },
  ];

  const { data: schedule, error } = useSchedule({
    scheduleId,
    queryOptions: {
      enabled: Boolean(scheduleId),
      // A running schedule's next run moves on as it fires.
      refetchInterval: query => (query.state.data?.status === 'active' ? POLL_MS : false),
    },
  });
  const active = schedule?.status === 'active';
  const agentSchedule = agentScheduleOf(schedule);
  const threadId = agentSchedule?.threadId;
  const workflowId = schedule && 'workflowId' in schedule ? schedule.workflowId : undefined;

  // The header's figures read the same as the chat's dock: the latest 100 runs, and their cost by run in the thread.
  // While a manual run starts they are read every 2 s, so the head moves on as soon as the server records it.
  const figureIds = useMemo(() => (scheduleId && schedule ? [scheduleId] : NO_IDS), [scheduleId, schedule]);
  const [manualWaiting, setManualWaiting] = useState(false);
  const latest = useSchedulesTriggers({
    scheduleIds: figureIds,
    refetchInterval: manualWaiting ? MANUAL_RUN_POLL_MS : active ? FIGURES_POLL_MS : false,
  });
  const manual = useManualRuns(latest.bySchedule);
  useEffect(() => setManualWaiting(manual.waiting), [manual.waiting]);
  const { data: runCosts, isError: costsFailed } = useRunCosts({
    threadId,
    enabled: Boolean(threadId),
    refetchInterval: active ? FIGURES_POLL_MS : false,
  });
  const figures = useScheduleFigures(
    Object.fromEntries(
      figureIds.map(id => [
        id,
        {
          runs: latest.bySchedule[id],
          more: latest.more.has(id),
          costs: runCosts,
          unavailable: costsFailed || !threadId,
        },
      ]),
    ),
    threadId,
  );
  const runs = useScheduleTriggers({ scheduleId, queryOptions: { enabled: Boolean(schedule) } });
  const runIds = useMemo(() => runIdsOf(runs.data), [runs.data]);
  // A workflow schedule's trigger carries its run; an agent schedule's run is read from its trace.
  const traces = useRunTraces({ runIds: workflowId ? NO_IDS : runIds, enabled: Boolean(agentSchedule) });
  const { data: thread } = useThread({
    threadId,
    agentId: agentSchedule?.agentId,
    queryOptions: { enabled: Boolean(threadId) },
  });

  const { mutateAsync: act } = useScheduleAction();
  const { mutateAsync: remove } = useDeleteSchedule();

  const stream =
    schedule && scheduleId
      ? streamScheduleOf({
          schedule,
          runs: latest.bySchedule[scheduleId],
          figures: figures[scheduleId],
          runStarting: manual.starting(scheduleId),
        })
      : undefined;
  const now = useNow(stream?.state === 'running');

  if (error && is401UnauthorizedError(error)) {
    return (
      <PageLayout variant="page" breadcrumbs={<PageBreadcrumbs crumbs={crumbs} />}>
        <h1 className="sr-only">{scheduleId}</h1>
        <StudioSessionExpired variant="fill" />
      </PageLayout>
    );
  }
  if (error && is403ForbiddenError(error)) {
    return (
      <PageLayout variant="page" breadcrumbs={<PageBreadcrumbs crumbs={crumbs} />}>
        <h1 className="sr-only">{scheduleId}</h1>
        <PermissionDenied variant="fill" resource="schedules" />
      </PageLayout>
    );
  }
  if (error) {
    const missing = is404NotFoundError(error);
    return (
      <PageLayout variant="page" breadcrumbs={<PageBreadcrumbs crumbs={crumbs} />}>
        <h1 className="sr-only">{scheduleId}</h1>
        {/* In the register, as the found page is: its description takes the stream's floor, 14. */}
        <div {...streamRegisterProps()} className="h-full">
          <EmptyState
            tone={missing ? undefined : 'error'}
            variant="fill"
            titleSlot={missing ? 'Schedule not found' : 'Failed to load schedule'}
            descriptionSlot={missing ? 'It was deleted, or the address is wrong.' : error.message}
          />
        </div>
      </PageLayout>
    );
  }

  if (!schedule || !stream || !scheduleId) {
    return (
      <PageLayout variant="page" breadcrumbs={<PageBreadcrumbs crumbs={crumbs} />}>
        <h1 className="sr-only">{scheduleId}</h1>
      </PageLayout>
    );
  }

  const { nextFireAt, ...shown } = stream;
  const view: ScheduleView = {
    ...shown,
    secondsLeft: shown.state === 'running' && nextFireAt !== undefined ? secondsUntil(nextFireAt, now) : undefined,
  };

  const actions = (
    <ScheduleActs
      schedule={view}
      place="page"
      onPause={() =>
        act({ scheduleId, action: 'pause' }).catch((cause: Error) => {
          toast.error(cause.message);
        })
      }
      onResume={() =>
        act({ scheduleId, action: 'resume' }).catch((cause: Error) => {
          toast.error(cause.message);
        })
      }
      onRun={() => withRunToast(manual.run)(scheduleId).catch(() => {})}
    />
  );

  // The agent's own page: its index only redirects to a new, empty chat, so the pair leads to the agent's Schedules
  // tab, the page about this agent that keeps the person among its schedules (the conversation has its own pair).
  const target = agentSchedule
    ? { label: 'Agent' as const, name: agentSchedule.agentId, href: `/agents/${agentSchedule.agentId}/schedules` }
    : workflowId
      ? { label: 'Workflow' as const, name: workflowId, href: paths.workflowLink(workflowId) }
      : undefined;
  const origin =
    agentSchedule && threadId
      ? {
          title: thread?.title || shortObjectId(threadId),
          href: paths.agentThreadLink(agentSchedule.agentId, threadId),
        }
      : undefined;
  const more: ShownPair[] = [
    ...(schedule.runAt && !schedule.cron
      ? [{ label: 'Runs at', value: formatDate(new Date(schedule.runAt), 'date-time') }]
      : []),
    ...(schedule.endAt ? [{ label: 'Ends', value: formatDate(new Date(schedule.endAt), 'date-time') }] : []),
    ...(schedule.timezone ? [{ label: 'Time zone', value: schedule.timezone }] : []),
  ];

  const rows: ScheduleRunRow[] = runs.data.map(trigger => {
    const trace = trigger.runId ? traces.byRun[trigger.runId] : undefined;
    return {
      key: `${trigger.scheduleId}-${trigger.runId}-${trigger.actualFireAt}`,
      at: trigger.actualFireAt,
      ...runOutcome(trigger, trace),
      cost: trigger.runId && threadId ? runCosts?.get(trigger.runId) : undefined,
      traceHref: trace
        ? paths.traceLink(trace.traceId)
        : workflowId && trigger.runId && trigger.outcome !== 'failed'
          ? paths.workflowRunLink(workflowId, trigger.runId)
          : undefined,
    };
  });

  return (
    <PageLayout variant="page" breadcrumbs={<PageBreadcrumbs crumbs={crumbs} />}>
      <div {...streamRegisterProps()} className="flex max-w-(--stream-column) min-w-0 flex-col gap-6">
        <ScheduleHead
          schedule={view}
          actions={actions}
          remove={
            <DeleteScheduleButton
              id={scheduleId}
              cadence={view.cadence}
              hasConversation={Boolean(origin)}
              onDelete={() => remove({ scheduleId })}
              onSuccess={() => navigate(paths.schedulesLink())}
            />
          }
        />
        <ScheduleDetails prompt={agentSchedule?.prompt} target={target} origin={origin} id={scheduleId} more={more} />
        {runs.error ? (
          <EmptyState tone="error" titleSlot="Failed to load the runs" descriptionSlot={runs.error.message} />
        ) : runs.isLoading ? (
          <ScheduleRunsSkeleton />
        ) : (
          <ScheduleRuns
            runs={rows}
            more={
              <DataList.NextPageLoading
                isLoading={runs.isFetchingNextPage}
                hasMore={runs.hasNextPage}
                setEndOfListElement={runs.setEndOfListElement}
              />
            }
          />
        )}
      </div>
    </PageLayout>
  );
}
