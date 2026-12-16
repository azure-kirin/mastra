import type { ScheduleResponse } from '@mastra/client-js';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMastraClient } from '../../mastra-client-context';

export interface DeleteScheduleVariables {
  scheduleId: string;
}

/**
 * Delete a schedule. The server removes the schedule and its trigger history; a deleted schedule is dropped from the
 * cached lists at once and its own queries are removed, so nothing reads it again, then the lists refetch.
 */
export const useDeleteSchedule = () => {
  const client = useMastraClient();
  const queryClient = useQueryClient();

  return useMutation<unknown, Error, DeleteScheduleVariables>({
    mutationFn: ({ scheduleId }) => client.deleteSchedule(scheduleId),
    onSuccess: (_answer, { scheduleId }) => {
      queryClient.setQueriesData<ScheduleResponse[]>({ queryKey: ['schedules'] }, list =>
        list?.filter(entry => entry.id !== scheduleId),
      );
      queryClient.removeQueries({ queryKey: ['schedule', scheduleId] });
      queryClient.removeQueries({ queryKey: ['schedule-triggers', scheduleId] });
      void queryClient.invalidateQueries({ queryKey: ['schedules'] });
    },
  });
};
