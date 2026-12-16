import { useCallback, useEffect, useState } from 'react';
import type { DockOutcome, DockPhase } from './dock';

/** How long an outcome holds the request line, and each of the two beats it leaves in (`--duration-normal`). */
const OUTCOME_MS = 4000;
const BEAT_MS = 200;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The request line after a decision: the outcome holds it for 4 s, so a second press in the same place cannot decide
 * on the next request. Then the next request (`next`) takes its place at once; with none the line leaves, its content
 * first, then its row where a schedule line stands under it (`below`), or the dock's whole surface. With reduced
 * motion it goes at once.
 */
export function useDockOutcome({ next, below }: { next: boolean; below: boolean }) {
  const [outcome, setOutcome] = useState<DockOutcome>();
  const [phase, setPhase] = useState<DockPhase>('shown');
  const [expired, setExpired] = useState(false);

  const clear = useCallback(() => {
    setOutcome(undefined);
    setPhase('shown');
    setExpired(false);
  }, []);

  const show = useCallback((decided: DockOutcome) => {
    setOutcome(decided);
    setPhase('shown');
    setExpired(false);
  }, []);

  useEffect(() => {
    if (!outcome) return;
    const timer = setTimeout(() => setExpired(true), OUTCOME_MS);
    return () => clearTimeout(timer);
  }, [outcome]);

  useEffect(() => {
    if (!expired) return;
    const leaveAtOnce = next || prefersReducedMotion();
    const beats = leaveAtOnce
      ? [setTimeout(clear, 0)]
      : [
          setTimeout(() => setPhase('content-out'), 0),
          ...(below
            ? [setTimeout(clear, BEAT_MS)]
            : [setTimeout(() => setPhase('surface-out'), BEAT_MS), setTimeout(clear, 2 * BEAT_MS)]),
        ];
    return () => beats.forEach(clearTimeout);
  }, [expired, next, below, clear]);

  return { outcome, phase, show };
}

/** The time now, ticking once a second while `ticking`: one clock for every countdown on the page. */
export function useNow(ticking: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  return now;
}

/** Whole seconds from `now` to `at` (ms since epoch), never below zero. */
export function secondsUntil(at: number, now: number): number {
  return Math.max(0, Math.ceil((at - now) / 1000));
}
