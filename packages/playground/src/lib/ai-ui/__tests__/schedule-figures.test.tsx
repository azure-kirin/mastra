import type { ScheduleTriggerResponse } from '@mastra/client-js';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COST_WAIT_MS, completeFigures, useScheduleFigures } from '../schedule-figures';
import type { FiguresInput } from '../schedule-figures';

const ID = 'schedule';

/** A fire of the schedule, by its run: `r1` the first. */
const fire = (runId: string, outcome: ScheduleTriggerResponse['outcome'] = 'succeeded'): ScheduleTriggerResponse => ({
  scheduleId: ID,
  runId,
  scheduledFireAt: 0,
  actualFireAt: 0,
  outcome,
  triggerKind: 'schedule-fire',
});

const R1 = fire('r1');
const R2 = fire('r2');
const costs = (entries: Record<string, number>) => new Map(Object.entries(entries));

interface Props extends FiguresInput {
  scope?: string;
  id?: string;
}

function figures(initial: Props) {
  const seen: Array<{ runs?: number; cost?: number }> = [];
  const view = renderHook(
    ({ scope = 'thread', id = ID, ...input }: Props) => {
      const shown = useScheduleFigures({ [id]: input }, scope)[id];
      seen.push({ runs: shown.runs, cost: shown.cost });
      return shown;
    },
    { initialProps: initial },
  );
  return { ...view, seen, now: () => view.result.current };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('completeFigures', () => {
  it('counts and sums the same runs', () => {
    expect(completeFigures({ runs: [R2, R1], costs: costs({ r1: 0.11, r2: 0.14, other: 9 }) })).toEqual({
      runs: 2,
      runsMore: false,
      cost: 0.25,
    });
  });

  it('is not complete while a run’s cost is not known', () => {
    expect(completeFigures({ runs: [R2, R1], costs: costs({ r1: 0.11 }) })).toBeUndefined();
    expect(completeFigures({ runs: [R1], costs: undefined })).toBeUndefined();
    // An aborted run did run: what it spent is not known.
    expect(completeFigures({ runs: [fire('r1', 'aborted')], costs: costs({}) })).toBeUndefined();
  });

  it.each(['failed', 'skipped', 'discarded', 'persisted'] as const)(
    'takes a %s fire as one that started no run and cost nothing',
    outcome => {
      expect(completeFigures({ runs: [fire('r2', outcome), R1], costs: costs({ r1: 0.11 }) })).toMatchObject({
        runs: 2,
        cost: 0.11,
      });
    },
  );

  it('keeps a zero the server reported, and needs no cost for no runs', () => {
    expect(completeFigures({ runs: [R1], costs: costs({ r1: 0 }) })?.cost).toBe(0);
    expect(completeFigures({ runs: [], costs: undefined })).toMatchObject({ runs: 0, cost: 0 });
  });

  it('counts the cost of a run two fires share once', () => {
    expect(completeFigures({ runs: [fire('r1', 'delivered'), R1], costs: costs({ r1: 0.11 }) })?.cost).toBe(0.11);
  });
});

describe('useScheduleFigures', () => {
  it('holds the last pair until the new run’s cost is in, then moves both at once: the trigger first', () => {
    const { rerender, now, seen } = figures({ runs: [R1], costs: costs({ r1: 0.11 }) });
    rerender({ runs: [R2, R1], costs: costs({ r1: 0.11 }) });
    expect(now()).toMatchObject({ runs: 1, cost: 0.11 });
    rerender({ runs: [R2, R1], costs: costs({ r1: 0.11, r2: 0.14 }) });
    expect(now()).toMatchObject({ runs: 2, cost: 0.25 });
    expect(new Set(seen.map(pair => JSON.stringify(pair)))).toEqual(
      new Set(['{"runs":1,"cost":0.11}', '{"runs":2,"cost":0.25}']),
    );
  });

  it('does the same when the cost is in first', () => {
    const { rerender, now } = figures({ runs: [R1], costs: costs({ r1: 0.11 }) });
    rerender({ runs: [R1], costs: costs({ r1: 0.11, r2: 0.14 }) });
    expect(now()).toMatchObject({ runs: 1, cost: 0.11 });
    rerender({ runs: [R2, R1], costs: costs({ r1: 0.11, r2: 0.14 }) });
    expect(now()).toMatchObject({ runs: 2, cost: 0.25 });
  });

  it('goes from no run straight to the first run with its cost', () => {
    const { rerender, seen } = figures({ runs: [], costs: costs({}) });
    rerender({ runs: [R1], costs: costs({}) });
    rerender({ runs: [R1], costs: costs({ r1: 0.11 }) });
    expect(seen.filter(pair => pair.runs === 1).every(pair => pair.cost === 0.11)).toBe(true);
    expect(seen.at(-1)).toEqual({ runs: 1, cost: 0.11 });
  });

  it('shows neither figure on first load until both are in, in either order', () => {
    const triggersFirst = figures({ runs: undefined, costs: undefined });
    triggersFirst.rerender({ runs: [R2, R1], costs: undefined });
    triggersFirst.rerender({ runs: [R2, R1], costs: costs({ r1: 0.11, r2: 0.14 }) });
    const costsFirst = figures({ runs: undefined, costs: undefined });
    costsFirst.rerender({ runs: undefined, costs: costs({ r1: 0.11, r2: 0.14 }) });
    costsFirst.rerender({ runs: [R2, R1], costs: costs({ r1: 0.11, r2: 0.14 }) });
    for (const { seen } of [triggersFirst, costsFirst]) {
      expect(new Set(seen.map(pair => JSON.stringify(pair)))).toEqual(new Set(['{}', '{"runs":2,"cost":0.25}']));
    }
  });

  it('lets the count stand alone once the wait runs out, and takes the sum back when the costs are complete', () => {
    const { rerender, now } = figures({ runs: [R1], costs: costs({ r1: 0.11 }) });
    rerender({ runs: [R2, R1], costs: costs({ r1: 0.11 }) });
    wait(COST_WAIT_MS - 1);
    expect(now()).toMatchObject({ runs: 1, cost: 0.11 });
    wait(1);
    expect(now()).toMatchObject({ runs: 2 });
    expect(now().cost).toBeUndefined();
    // A run that never gets its cost does not hold the next one back.
    rerender({ runs: [fire('r3'), R2, R1], costs: costs({ r1: 0.11, r3: 0.1 }) });
    expect(now().runs).toBe(3);
    expect(now().cost).toBeUndefined();
    rerender({ runs: [fire('r3'), R2, R1], costs: costs({ r1: 0.11, r2: 0.14, r3: 0.1 }) });
    expect(now().cost).toBeCloseTo(0.35);
  });

  it('is not held longer by a run that comes while another waits', () => {
    const { rerender, now } = figures({ runs: [R1], costs: costs({ r1: 0.11 }) });
    rerender({ runs: [R2, R1], costs: costs({ r1: 0.11 }) });
    wait(COST_WAIT_MS - 5_000);
    rerender({ runs: [fire('r3'), R2, R1], costs: costs({ r1: 0.11 }) });
    wait(5_000);
    expect(now().runs).toBe(3);
  });

  it('does not wait where no cost can come', () => {
    const { now } = figures({ runs: [R2, R1], costs: undefined, unavailable: true });
    expect(now().runs).toBe(2);
    expect(now().cost).toBeUndefined();
  });

  it('counts a failed fire at once, and keeps the sum', () => {
    const { rerender, now } = figures({ runs: [R1], costs: costs({ r1: 0.11 }) });
    rerender({ runs: [fire('r2', 'failed'), R1], costs: costs({ r1: 0.11 }) });
    expect(now()).toMatchObject({ runs: 2, cost: 0.11 });
  });

  it('counts a failed fire at once even while an earlier run’s cost is not in', () => {
    const { rerender, now } = figures({ runs: [R1], costs: costs({ r1: 0.11 }) });
    rerender({ runs: [fire('r3', 'failed'), R2, R1], costs: costs({ r1: 0.11 }) });
    expect(now().runs).toBe(3);
    expect(now().cost).toBeUndefined();
  });

  it('follows the cost of a run still in progress as it grows', () => {
    const { rerender, now } = figures({ runs: [R1], costs: costs({ r1: 0.02 }) });
    expect(now()).toMatchObject({ runs: 1, cost: 0.02 });
    rerender({ runs: [R1], costs: costs({ r1: 0.11 }) });
    expect(now()).toMatchObject({ runs: 1, cost: 0.11 });
  });

  it('carries nothing over to another thread', () => {
    const { rerender, now } = figures({ scope: 'a', runs: [R1], costs: costs({ r1: 0.11 }) });
    rerender({ scope: 'b', runs: [R2, R1], costs: undefined });
    expect(now()).toEqual({});
    wait(COST_WAIT_MS);
    expect(now().runs).toBe(2);
    rerender({ scope: 'c', runs: [R2, R1], costs: undefined });
    expect(now()).toEqual({});
  });
});
