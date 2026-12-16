import { describe, expect, it } from 'vitest';
import { argumentsSayMore, hasSomethingToShow, isSaid, newPairs } from '../step-content';
import type { DetailPair } from '../step-pairs';

const query: DetailPair = { label: 'Query', value: { kind: 'text', text: 'SPCX stock price today' } };
const results: DetailPair = { label: 'Results', value: { kind: 'results', count: 9, hits: [] } };
const line = 'Searching the web · SPCX stock price today';

describe('isSaid', () => {
  it('finds a value said whole in the line, in any case', () => {
    expect(isSaid(line, 'SPCX stock price today')).toBe(true);
    expect(isSaid('Stopped a schedule · every minute · paused', 'Paused')).toBe(true);
  });

  it('does not take part of a word for the value', () => {
    expect(isSaid(line, 'SPC')).toBe(false);
  });
});

describe('newPairs', () => {
  it('leaves out a pair in words the line already says, and keeps the rest', () => {
    expect(newPairs([query, results], line)).toEqual([results]);
  });
});

describe('argumentsSayMore', () => {
  it('is false when every argument is in the line', () => {
    expect(argumentsSayMore({ query: 'SPCX stock price today' }, line)).toBe(false);
  });

  it('is true for an argument the line does not name, or a nested one', () => {
    expect(argumentsSayMore({ query: 'SPCX stock price today', limit: 5 }, line)).toBe(true);
    expect(argumentsSayMore({ query: 'SPCX stock price today', filter: { site: 'x' } }, line)).toBe(true);
  });
});

describe('hasSomethingToShow', () => {
  it('has nothing while a search runs with only the query its line names', () => {
    expect(hasSomethingToShow({ said: line, pairs: [query], input: { query: 'SPCX stock price today' } })).toBe(false);
  });

  it('has something once there is a result, a tracker or a pair the line does not say', () => {
    expect(hasSomethingToShow({ said: line, result: true })).toBe(true);
    expect(hasSomethingToShow({ said: line, tracker: true })).toBe(true);
    expect(hasSomethingToShow({ said: line, pairs: [results] })).toBe(true);
  });

  it('has a thought only when it is longer than the line', () => {
    expect(hasSomethingToShow({ said: 'Thought · Short.', text: 'Short.' })).toBe(false);
    expect(hasSomethingToShow({ said: 'Thought · Short.', text: 'Short. And then more.' })).toBe(true);
  });
});
