// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { PropsWithChildren } from 'react';
import { describe, expect, it } from 'vitest';
import { MastraReactProvider } from '../../../mastra-react-provider';
import { server } from '../../../test/msw-server';
import { useRunSchedule } from '../use-run-schedule';

const BASE_URL = 'http://localhost:4111';
const SCHEDULE_ID = 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f';

function harness() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: PropsWithChildren) => (
    <MastraReactProvider baseUrl={BASE_URL}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </MastraReactProvider>
  );
  return { queryClient, wrapper };
}

describe('useRunSchedule', () => {
  describe('when the server takes the manual run', () => {
    it('fires the schedule by hand and reads its triggers again', async () => {
      let fired = 0;
      server.use(
        http.post(`${BASE_URL}/api/schedules/${SCHEDULE_ID}/run`, () => {
          fired += 1;
          return HttpResponse.json({ scheduleId: SCHEDULE_ID, claimId: `manual_${SCHEDULE_ID}_1`, scheduledFireAt: 1 });
        }),
      );
      const { queryClient, wrapper } = harness();
      queryClient.setQueryData(['schedule-triggers', SCHEDULE_ID, { limit: 100 }], []);
      queryClient.setQueryData(['schedule-triggers', 'another'], []);

      const { result } = renderHook(() => useRunSchedule(), { wrapper });
      const answer = await result.current.mutateAsync({ scheduleId: SCHEDULE_ID });

      expect(fired).toBe(1);
      expect(answer.scheduledFireAt).toBe(1);
      await waitFor(() => {
        expect(queryClient.getQueryState(['schedule-triggers', SCHEDULE_ID, { limit: 100 }])?.isInvalidated).toBe(true);
      });
      expect(queryClient.getQueryState(['schedule-triggers', 'another'])?.isInvalidated).toBe(false);
    });
  });
});
