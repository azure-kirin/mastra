import type { RunScheduleResponse } from '@mastra/client-js';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMastraClient } from '../../mastra-client-context';

export interface RunScheduleVariables {
  scheduleId: string;
}

/**
 * Fire any schedule once by hand, out of its cadence (named per call, for a surface that shows several). The server
 * accepts it in any status and does not move `nextFireAt`; it records the run as a trigger (`triggerKind: "manual"`)
 * once it has started, so the schedule's triggers are read again.
 */
export const useRunSchedule = () => {
  const client = useMastraClient();
  const queryClient = useQueryClient();

  return useMutation<RunScheduleResponse, Error, RunScheduleVariables>({
    mutationFn: ({ scheduleId }) => client.runSchedule(scheduleId),
    onSuccess: (_answer, { scheduleId }) => {
      void queryClient.invalidateQueries({ queryKey: ['schedule-triggers', scheduleId] });
    },
  });
};
