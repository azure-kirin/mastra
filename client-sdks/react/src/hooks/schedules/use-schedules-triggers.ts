import type { ScheduleTriggerResponse } from '@mastra/client-js';
import { useQueries } from '@tanstack/react-query';
import type { UseQueryResult } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useMastraClient } from '../../mastra-client-context';

/** The most runs read per schedule; a schedule with more reports `more`. */
const TRIGGER_LIMIT = 100;

// Stable, so the combined result keeps its identity until a request's data changes.
const dataOf = (results: Array<UseQueryResult<ScheduleTriggerResponse[]>>) => results.map(result => result.data);

export interface SchedulesTriggers {
  /** Each schedule's latest runs, newest first; missing while its request is in flight. */
  bySchedule: Record<string, ScheduleTriggerResponse[] | undefined>;
  /** Schedules with more runs than were read. */
  more: ReadonlySet<string>;
}

/**
 * The latest runs of several schedules at once, one request per schedule. `refetchInterval` keeps the counts current
 * while a schedule is running.
 */
export const useSchedulesTriggers = ({
  scheduleIds,
  refetchInterval = false,
}: {
  scheduleIds: readonly string[];
  refetchInterval?: number | false;
}): SchedulesTriggers => {
  const client = useMastraClient();
  const data = useQueries({
    queries: scheduleIds.map(scheduleId => ({
      queryKey: ['schedule-triggers', scheduleId, { limit: TRIGGER_LIMIT }],
      queryFn: async () => (await client.listScheduleTriggers(scheduleId, { limit: TRIGGER_LIMIT })).triggers,
      refetchInterval,
    })),
    combine: dataOf,
  });
  return useMemo(() => {
    const bySchedule: Record<string, ScheduleTriggerResponse[] | undefined> = {};
    const more = new Set<string>();
    scheduleIds.forEach((scheduleId, index) => {
      const triggers = data[index];
      bySchedule[scheduleId] = triggers;
      if (triggers && triggers.length >= TRIGGER_LIMIT) more.add(scheduleId);
    });
    return { bySchedule, more };
  }, [scheduleIds, data]);
};
