import type { ListSchedulesResponse } from '@mastra/client-js';

/** A thread with no schedules: the stream principle reads the thread's schedules for its Act blocks and dock. */
export const noSchedules: ListSchedulesResponse = { schedules: [] };
