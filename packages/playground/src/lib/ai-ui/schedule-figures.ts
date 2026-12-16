import type { ScheduleTriggerResponse } from '@mastra/client-js';
import { useEffect, useMemo, useRef, useState } from 'react';

/* ----------------------------------------------------------------------------------------------------------------
 * A schedule's run count and what its runs cost, for every place that says them: the dock's line (one schedule or
 * several), the tracker, the schedule's page. The count is read from the triggers and the cost from the metrics, two
 * requests that answer apart, and a run's cost lands after its trigger does.
 *
 * The rule: the count and the sum always describe the same runs, and change in one step. They are complete when every
 * counted run has a cost the server reported, or none by nature (its fire started no run). While a run's cost is still
 * to come, the last complete pair stays (on first load, and before a first run, no figure at all), for `COST_WAIT_MS`
 * at most; past it, and at once where no cost can come, the count stands alone until the costs are complete again. So
 * an unknown cost never reads as $0.00 and never lowers the sum, and a zero the server reported is shown as one.
 * ---------------------------------------------------------------------------------------------------------------- */

/** How long a run's cost is waited for. A run's trigger is recorded as it starts and its cost once its model calls end. */
export const COST_WAIT_MS = 30_000;

/** A count and a sum of the same runs. A figure that is not known is left out. */
export interface ScheduleFigures {
  runs?: number;
  /** There are more runs than `runs` says: the server's list was cut. */
  runsMore?: boolean;
  cost?: number;
}

/** What the two requests have answered about one schedule. */
export interface FiguresInput {
  /** Newest first; missing while the request is in flight. */
  runs: ScheduleTriggerResponse[] | undefined;
  more?: boolean;
  /** By run id; missing while the request is in flight. A run the server has no cost for is not in it. */
  costs: ReadonlyMap<string, number> | undefined;
  /** No cost can come: the request failed, or the schedule's runs have no thread to read them by. */
  unavailable?: boolean;
}

/** What is remembered of a schedule between two answers. */
export interface FiguresMemory {
  /** The last complete pair, while a newer run's cost is waited for. */
  last?: ScheduleFigures;
  /** The wait ran out: the count stands alone. */
  expired?: boolean;
}

/** The outcomes of a fire that started no run, so nothing was spent. */
const COSTLESS = new Set<string>(['failed', 'skipped', 'discarded', 'persisted']);

/** A run's cost: what the server reported, nothing for a fire that started no run, else not known. */
function costOf(run: ScheduleTriggerResponse, costs: FiguresInput['costs']): number | undefined {
  const reported = run.runId ? costs?.get(run.runId) : undefined;
  return reported ?? (COSTLESS.has(run.outcome) ? 0 : undefined);
}

/** The count and sum of the same runs, when every one of them has its cost. Fires that share a run share its cost. */
export function completeFigures({ runs, more = false, costs }: FiguresInput): ScheduleFigures | undefined {
  if (!runs) return undefined;
  let sum = 0;
  const counted = new Set<string>();
  for (const run of runs) {
    const cost = costOf(run, costs);
    if (cost === undefined) return undefined;
    if (run.runId && counted.has(run.runId)) continue;
    if (run.runId) counted.add(run.runId);
    sum += cost;
  }
  return { runs: runs.length, runsMore: more, cost: sum };
}

/** The figures to show now, and whether they wait for a cost. A failed last run has its reason in the sum's place. */
export function figuresOf(
  input: FiguresInput,
  memory: FiguresMemory = {},
): { shown: ScheduleFigures; waiting: boolean; complete: boolean } {
  const complete = completeFigures(input);
  if (complete) return { shown: complete, waiting: false, complete: true };
  const { runs, more = false, unavailable } = input;
  if (!runs) return { shown: memory.last ?? {}, waiting: false, complete: false };
  const alone = { runs: runs.length, runsMore: more };
  const given = unavailable || memory.expired;
  // The failure is news of its own, and the line says it, not the sum: its count does not wait.
  const failed = runs[0]?.outcome === 'failed';
  return { shown: given || failed ? alone : (memory.last ?? {}), waiting: !given, complete: false };
}

const same = (a: ScheduleFigures | undefined, b: ScheduleFigures) =>
  a?.runs === b.runs && a?.runsMore === b.runsMore && a?.cost === b.cost;

const NO_MEMORY: Readonly<Record<string, FiguresMemory>> = {};

/**
 * The figures of several schedules by the rule above, by schedule id. `scope` is the thread they are read for: what was
 * remembered for one thread is never shown in another.
 */
export function useScheduleFigures(
  inputs: Record<string, FiguresInput>,
  scope: string | undefined,
): Record<string, ScheduleFigures> {
  const [memory, setMemory] = useState({ scope, byId: NO_MEMORY });
  const byId = memory.scope === scope ? memory.byId : NO_MEMORY;

  const figures: Record<string, ScheduleFigures> = {};
  const waiting: string[] = [];
  const landed: Record<string, FiguresMemory> = {};
  for (const [id, input] of Object.entries(inputs)) {
    const now = figuresOf(input, byId[id]);
    figures[id] = now.shown;
    if (now.waiting) waiting.push(id);
    if (now.complete && (byId[id]?.expired || !same(byId[id]?.last, now.shown))) landed[id] = { last: now.shown };
  }
  // Remembered while rendering, so the render that meets the next run already holds the pair before it.
  if (memory.scope !== scope || Object.keys(landed).length > 0) setMemory({ scope, byId: { ...byId, ...landed } });

  // One wait per schedule, from the first run that has no cost: a later run does not prolong it.
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const waitingKey = waiting.join(' ');
  useEffect(() => {
    const running = timers.current;
    const ids = new Set(waitingKey ? waitingKey.split(' ') : []);
    for (const [id, timer] of running) {
      if (ids.has(id)) continue;
      clearTimeout(timer);
      running.delete(id);
    }
    for (const id of ids) {
      if (running.has(id)) continue;
      const expire = () => {
        running.delete(id);
        setMemory(current => ({ ...current, byId: { ...current.byId, [id]: { expired: true } } }));
      };
      running.set(id, setTimeout(expire, COST_WAIT_MS));
    }
  }, [waitingKey, scope]);
  useEffect(() => {
    const running = timers.current;
    return () => {
      for (const timer of running.values()) clearTimeout(timer);
      running.clear();
    };
  }, [scope]);

  // Stable while no figure changes: the chat's features are memoised on it.
  const shown = JSON.stringify(figures);
  return useMemo(() => JSON.parse(shown) as Record<string, ScheduleFigures>, [shown]);
}
