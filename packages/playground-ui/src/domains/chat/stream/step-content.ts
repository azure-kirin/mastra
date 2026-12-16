import type { DetailPair } from './step-pairs';

/* ----------------------------------------------------------------------------------------------------------------
 * Whether opening a step shows anything its line does not already say. A line or row that would open onto its own
 * words again is plain text: no chevron, no button. Pure.
 * ---------------------------------------------------------------------------------------------------------------- */

// Case is not news: "Paused" says nothing a line ending in "paused" did not.
const collapse = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The text stands whole in what the line says, in any case: "SPCX" is said by "SPCX stock price", "SPC" is not. */
export function isSaid(said: string, text: string): boolean {
  const needle = collapse(text);
  if (!needle) return true;
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escape(needle)}($|[^\\p{L}\\p{N}])`, 'u').test(collapse(said));
}

/** The pairs that say something new: a pair in words whose value the line already says is left out. */
export function newPairs(pairs: readonly DetailPair[], said: string): DetailPair[] {
  return pairs.filter(pair => pair.value.kind !== 'text' || !isSaid(said, pair.value.text));
}

/** The call's arguments hold a value the line does not say, so `Code` would show more than the line. */
export function argumentsSayMore(input: unknown, said: string): boolean {
  if (input === undefined || input === null) return false;
  if (typeof input === 'string') return !isSaid(said, input);
  if (typeof input !== 'object') return !isSaid(said, String(input));
  const values = Array.isArray(input) ? input : Object.values(input);
  return values.some(value => {
    if (value === undefined || value === null || value === '') return false;
    if (typeof value === 'object') return true;
    return !isSaid(said, String(value));
  });
}

export interface StepShowInput {
  /** What the line or row says: its verb, subject and fact as one sentence. */
  said: string;
  /** The step's pairs in words, before the ones the line says are left out. */
  pairs?: readonly DetailPair[];
  /** A tracker (a schedule, a request waiting for a person) stands in the opened step. */
  tracker?: boolean;
  /** The step has a result or an error: `Code` shows it. */
  result?: boolean;
  /** The call's arguments, shown under `Code`. */
  input?: unknown;
  /** A whole text the opened step shows (a thought, a prompt). */
  text?: string;
}

/**
 * Whether opening the step shows something new: a tracker, a result, a pair the line does not say, an argument the
 * line does not say, or a text longer than the line's words. While a step runs with nothing but the arguments its
 * line already names, there is nothing to open.
 */
export function hasSomethingToShow({ said, pairs = [], tracker, result, input, text }: StepShowInput): boolean {
  if (tracker || result) return true;
  if (newPairs(pairs, said).length > 0) return true;
  if (argumentsSayMore(input, said)) return true;
  return text !== undefined && !isSaid(said, text);
}
