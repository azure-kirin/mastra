import type { ScheduleResponse } from '@mastra/client-js';
import { DataList, DataListSkeleton, useDataListKeyboard } from '@mastra/playground-ui/components/DataList';
import type { DataListSort } from '@mastra/playground-ui/components/DataList';
import { RelativeTimestamp } from '@mastra/playground-ui/components/RelativeTimestamp';
import { Txt } from '@mastra/playground-ui/components/Txt';
import { StateMark, cadenceWords } from '@mastra/playground-ui/domains/chat/stream';
import type { ScheduleState } from '@mastra/playground-ui/domains/chat/stream';
import { useLinkComponent } from '@mastra/playground-ui/lib/framework';
import { sortBy } from '@mastra/playground-ui/sort/sort-by';
import type { ListSort } from '@mastra/playground-ui/sort/sort-by';
import { useMemo } from 'react';
import { ScheduleStatusText } from './schedule-status-badge';
import { WorkflowRunStatusInline } from './workflow-run-status-inline';

export type SchedulesSortKey = 'target' | 'status' | 'nextFireAt' | 'lastFireAt';
export type SchedulesSort = ListSort<SchedulesSortKey>;

/** What the chat knows of a schedule beyond its record: its state in the chat's words and how many runs it has had. */
export interface ScheduleFigures {
  state: ScheduleState;
  runs?: number;
  runsMore?: boolean;
}

export interface SchedulesListProps {
  schedules: ScheduleResponse[];
  isLoading: boolean;
  search?: string;
  sort?: SchedulesSort;
  onSortChange?: (direction: DataListSort, key: SchedulesSortKey) => void;
  /**
   * By the stream principle: the chat's state words, the cadence in words, the next run as the dock says it and each
   * schedule's run count, in the facts' order (cadence · next run · runs). Off, the list ships as is.
   */
  principle?: boolean;
  /** Each schedule's figures, by id, for `principle`. */
  figures?: Record<string, ScheduleFigures | undefined>;
}

const sortAccessors = {
  target: (s: ScheduleResponse) => s.workflowId ?? s.agentId ?? '',
  status: (s: ScheduleResponse) => s.status,
  nextFireAt: (s: ScheduleResponse) => s.nextFireAt,
  lastFireAt: (s: ScheduleResponse) => s.lastFireAt,
};

const COLUMNS = 'minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 1fr) auto auto auto';
const PRINCIPLE_COLUMNS = 'minmax(0, 1.2fr) minmax(0, 1.4fr) minmax(0, 1fr) auto auto auto auto';

/** A schedule's state when its runs are not read yet: what the server holds, in the chat's words. */
const stateOfStatus = (status: ScheduleResponse['status']): ScheduleState =>
  status === 'active' ? 'running' : status === 'completed' ? 'done' : 'paused';

export function SchedulesList({
  schedules,
  isLoading,
  search = '',
  sort,
  onSortChange,
  principle = false,
  figures = {},
}: SchedulesListProps) {
  const { paths, Link } = useLinkComponent();

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    const matching = term
      ? schedules.filter(
          s => s.id.toLowerCase().includes(term) || (s.workflowId ?? s.agentId ?? '').toLowerCase().includes(term),
        )
      : schedules;
    return sortBy(matching, sort, sortAccessors);
  }, [schedules, search, sort]);

  const { containerRef, getRowProps } = useDataListKeyboard({ count: filtered.length, global: true });

  const columns = principle ? PRINCIPLE_COLUMNS : COLUMNS;
  if (isLoading) {
    return <DataListSkeleton columns={columns} />;
  }

  const header = (key: SchedulesSortKey, label: string) =>
    onSortChange ? (
      <DataList.SortableTopCell
        sortKey={key}
        sort={sort?.key === key ? sort.direction : undefined}
        onSortChange={onSortChange}
      >
        {label}
      </DataList.SortableTopCell>
    ) : (
      <DataList.TopCell>{label}</DataList.TopCell>
    );

  return (
    <DataList columns={columns} className="min-w-0" scrollRef={containerRef}>
      <DataList.Top>
        {header('target', 'Target')}
        <DataList.TopCell>Schedule ID</DataList.TopCell>
        <DataList.TopCell>{principle ? 'Cadence' : 'Cron'}</DataList.TopCell>
        {header('status', 'Status')}
        {header('nextFireAt', principle ? 'Next run' : 'Next fire')}
        {principle && <DataList.TopCell align="end">Runs</DataList.TopCell>}
        {header('lastFireAt', 'Last run')}
      </DataList.Top>

      {filtered.length === 0 && search ? <DataList.NoMatch message="No schedules match your search" /> : null}
      {filtered.length === 0 && !search ? <DataList.NoMatch message="No schedules configured" /> : null}

      {filtered.map((s, index) => (
        <DataList.RowLink key={s.id} to={paths.scheduleLink(s.id)} LinkComponent={Link} {...getRowProps(index)}>
          <DataList.NameCell>{s.workflowId ?? s.agentId}</DataList.NameCell>
          <DataList.Cell className="min-w-0">
            <Txt as="span" variant="body-sm" tone="muted" font="mono" truncate className="block" title={s.id}>
              {s.id}
            </Txt>
          </DataList.Cell>
          {principle ? (
            <PrincipleCells schedule={s} figures={figures[s.id]} />
          ) : (
            <>
              <DataList.Cell>
                <span className="inline-flex items-center gap-2 whitespace-nowrap">
                  <Txt as="span" variant="caption" font="mono">
                    {s.cron ?? (s.runAt ? `once @ ${new Date(s.runAt).toLocaleString()}` : '—')}
                  </Txt>
                  {s.timezone ? (
                    <Txt as="span" variant="meta" tone="muted">
                      {s.timezone}
                    </Txt>
                  ) : null}
                </span>
              </DataList.Cell>
              <DataList.Cell>
                <ScheduleStatusText status={s.status} />
              </DataList.Cell>
              <DataList.Cell>{s.nextFireAt ? <RelativeTimestamp value={s.nextFireAt} /> : '—'}</DataList.Cell>
            </>
          )}
          <DataList.Cell>
            {s.lastRun ? (
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <WorkflowRunStatusInline status={s.lastRun.status} />
                {s.lastFireAt ? (
                  <Txt as="span" variant="caption" tone="muted">
                    <RelativeTimestamp value={s.lastFireAt} />
                  </Txt>
                ) : null}
              </span>
            ) : s.lastFireAt ? (
              <RelativeTimestamp value={s.lastFireAt} />
            ) : (
              <span className="text-muted-foreground">Never</span>
            )}
          </DataList.Cell>
        </DataList.RowLink>
      ))}
    </DataList>
  );
}

/**
 * A schedule's cadence, state, next run and run count as the chat says them: "every minute", Running, the next run
 * only while it runs ("on resume" while paused), the count once it has run.
 */
function PrincipleCells({ schedule, figures }: { schedule: ScheduleResponse; figures?: ScheduleFigures }) {
  const state = figures?.state ?? stateOfStatus(schedule.status);
  const runs = figures?.runs;
  return (
    <>
      <DataList.Cell tone="ink">{schedule.cron ? cadenceWords(schedule.cron) : 'once'}</DataList.Cell>
      <DataList.Cell>
        <StateMark state={state} />
      </DataList.Cell>
      <DataList.Cell numeric>
        {schedule.status === 'paused' ? (
          'on resume'
        ) : schedule.status === 'active' && schedule.nextFireAt ? (
          <RelativeTimestamp value={schedule.nextFireAt} />
        ) : null}
      </DataList.Cell>
      <DataList.Cell align="end" numeric>
        {runs ? `${runs}${figures?.runsMore ? '+' : ''}` : null}
      </DataList.Cell>
    </>
  );
}
