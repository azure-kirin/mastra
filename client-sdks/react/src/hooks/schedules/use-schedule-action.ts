import type { ScheduleResponse } from '@mastra/client-js';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMastraClient } from '../../mastra-client-context';

export interface ScheduleActionVariables {
  scheduleId: string;
  action: 'pause' | 'resume';
}

/**
 * Pause or resume any schedule, named per call (for a surface that shows several, such as a chat). The answer is the
 * schedule as the server now holds it; it is written into the cached schedule and lists at once, then both refetch.
 */
export const useScheduleAction = () => {
  const client = useMastraClient();
  const queryClient = useQueryClient();

  return useMutation<ScheduleResponse, Error, ScheduleActionVariables>({
    mutationFn: ({ scheduleId, action }) =>
      action === 'pause' ? client.pauseSchedule(scheduleId) : client.resumeSchedule(scheduleId),
    onSuccess: (schedule, { scheduleId }) => {
      queryClient.setQueryData(['schedule', scheduleId], schedule);
      queryClient.setQueriesData<ScheduleResponse[]>({ queryKey: ['schedules'] }, list =>
        list?.map(entry => (entry.id === scheduleId ? schedule : entry)),
      );
      void queryClient.invalidateQueries({ queryKey: ['schedule', scheduleId] });
      void queryClient.invalidateQueries({ queryKey: ['schedules'] });
    },
  });
};
