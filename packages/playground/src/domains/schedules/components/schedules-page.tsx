import { EmptyState } from '@mastra/playground-ui/components/EmptyState';
import { SearchInput, listSearchProps } from '@mastra/playground-ui/components/SearchInput';
import { streamRegisterProps } from '@mastra/playground-ui/domains/chat/stream';
import { useSchedules, useSchedulesTriggers } from '@mastra/react/hooks/schedules';
import { useMemo, useState } from 'react';
import { SchedulesList } from './schedules-list';
import type { ScheduleFigures, SchedulesSort } from './schedules-list';
import { scheduleStateOf, useStreamPrincipleSwitch } from '@/lib/ai-ui/stream-principle';

const NO_IDS: string[] = [];

export function SchedulesPage({ workflowId, agentId }: { workflowId?: string; agentId?: string } = {}) {
  const { data: schedules, isLoading, error } = useSchedules(workflowId ? { workflowId } : agentId ? { agentId } : {});
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SchedulesSort>();

  // By the stream principle each schedule reads as the chat reads it: its latest runs say whether its last run failed
  // and how many it has had (the same request per schedule as the chat's dock). Off, the list ships as is.
  const principle = useStreamPrincipleSwitch();
  const ids = useMemo(
    () => (principle && schedules ? schedules.map(schedule => schedule.id) : NO_IDS),
    [principle, schedules],
  );
  const triggers = useSchedulesTriggers({ scheduleIds: ids });
  const figures = useMemo(() => {
    const byId: Record<string, ScheduleFigures | undefined> = {};
    for (const schedule of schedules ?? []) {
      const runs = triggers.bySchedule[schedule.id];
      if (!runs) continue;
      byId[schedule.id] = {
        state: scheduleStateOf(schedule, runs[0]),
        runs: runs.length,
        runsMore: triggers.more.has(schedule.id),
      };
    }
    return byId;
  }, [schedules, triggers]);

  if (error) {
    return <EmptyState tone="error" titleSlot="Failed to load schedules" descriptionSlot={error.message} />;
  }

  return (
    <div
      {...(principle ? streamRegisterProps() : {})}
      className="grid h-full grid-rows-[auto_1fr] gap-4 overflow-hidden"
    >
      <div className="max-w-120">
        <SearchInput
          {...listSearchProps}
          onValueChange={setSearch}
          label="Search schedules"
          placeholder="Search by id or workflow"
        />
      </div>
      <div className="overflow-y-auto" {...(principle ? { 'data-stream-table': '' } : {})}>
        <SchedulesList
          schedules={schedules ?? []}
          isLoading={isLoading}
          search={search}
          sort={sort}
          onSortChange={(direction, key) => setSort({ key, direction })}
          principle={principle}
          figures={figures}
        />
      </div>
    </div>
  );
}
