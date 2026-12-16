// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ScheduleBlock } from '../schedule-block';
import { deleteScheduleWords, runOutcome } from '../schedule-runs';
import { TooltipProvider } from '@/ds/components/Tooltip';

afterEach(cleanup);

const trace = { startedAt: 1_000, endedAt: 3_675, status: 'success' as const };

describe('runOutcome', () => {
  describe('for an agent schedule, whose trigger only says a run was started', () => {
    it('reads how the run went from its trace', () => {
      expect(runOutcome({ outcome: 'succeeded' }, trace)).toEqual({ state: 'done', durationMs: 2_675 });
      expect(runOutcome({ outcome: 'succeeded' }, { ...trace, status: 'error' })).toEqual({
        state: 'failed',
        durationMs: 2_675,
      });
      expect(runOutcome({ outcome: 'succeeded' }, { startedAt: 1_000, status: 'running' })).toEqual({
        state: 'running',
      });
    });

    it('says nothing while the trace is unknown, instead of "pending"', () => {
      expect(runOutcome({ outcome: 'succeeded' })).toEqual({});
      expect(runOutcome({ outcome: 'succeeded' }, null)).toEqual({});
    });
  });

  describe('when the fire itself failed', () => {
    it('is Failed with the trigger’s reason, whatever the trace says', () => {
      expect(runOutcome({ outcome: 'failed', error: 'Thread missing' }, trace)).toEqual({
        state: 'failed',
        error: 'Thread missing',
      });
    });
  });

  describe('for an outcome the stream has no word for', () => {
    it('keeps the server’s own word', () => {
      expect(runOutcome({ outcome: 'skipped' })).toEqual({ word: 'Skipped' });
    });
  });

  describe('for a workflow schedule, whose trigger carries its run', () => {
    it('reads the run’s status in the stream’s words', () => {
      expect(runOutcome({ outcome: 'published', run: { status: 'success', durationMs: 40 } })).toEqual({
        state: 'done',
        durationMs: 40,
      });
      expect(runOutcome({ outcome: 'published', run: { status: 'pending' } })).toEqual({ state: 'running' });
      expect(runOutcome({ outcome: 'published', run: { status: 'suspended' } })).toEqual({ word: 'Suspended' });
    });
  });
});

describe('deleteScheduleWords', () => {
  it('names the schedule by cadence and short ID, and what goes and stays, in one sentence', () => {
    expect(
      deleteScheduleWords({
        cadence: 'every minute',
        id: 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
        hasConversation: true,
      }),
    ).toBe(
      "This deletes the schedule that runs every minute (agent_d1ba…6df6f) and its run history; the conversation and the runs' traces stay.",
    );
  });
});

describe('a deleted schedule’s tracker', () => {
  it('says Deleted and offers nothing to do', () => {
    render(
      <TooltipProvider>
        <ScheduleBlock
          schedule={{ id: 'agent_x', cadence: 'every minute', prompt: 'Look up SPCX', state: 'deleted' }}
          onPause={() => {}}
          onResume={() => {}}
        />
      </TooltipProvider>,
    );

    expect(screen.getByText('Deleted')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
