import type { MastraDBMessage } from '@mastra/core/agent/message-list';
import { describe, expect, it } from 'vitest';
import { cadenceWords } from '../model';
import { joinTextParts, recordedDecision, scheduleOrigins, splitScheduledTurns } from '../stream-thread';
import { describeStep } from '../trace-words';

const message = (fields: Partial<MastraDBMessage> & Pick<MastraDBMessage, 'id' | 'role'>): MastraDBMessage => ({
  createdAt: new Date(0),
  content: { format: 2, parts: [] },
  ...fields,
});

const toolCall = (toolCallId: string, toolName: string, result: unknown) => ({
  type: 'tool-invocation' as const,
  toolInvocation: { state: 'result' as const, toolCallId, toolName, args: {}, result },
});

describe('joinTextParts', () => {
  describe('when a reply with citations was stored as trimmed parts', () => {
    it('joins a lone list marker to the item after it', () => {
      expect(joinTextParts(['Price now.\n\n-', 'Up 1.72%.', '-', 'Range $104 to $225.'])).toBe(
        'Price now.\n\n- Up 1.72%.\n- Range $104 to $225.',
      );
    });

    it('reads an empty part as the space it was', () => {
      expect(joinTextParts(['Quote $140.04.', '', 'The range is wide.'])).toBe('Quote $140.04. The range is wide.');
    });

    it('closes up punctuation that follows a cited span', () => {
      expect(joinTextParts(['Motley Fool shows $138.23', ', an intraday price.'])).toBe(
        'Motley Fool shows $138.23, an intraday price.',
      );
    });
  });
});

describe('cadenceWords', () => {
  describe('when the cron fires every minute', () => {
    it('says so', () => {
      expect(cadenceWords('* * * * *')).toBe('every minute');
    });
  });

  describe('when the cron has no common shape', () => {
    it('shows the cron as written', () => {
      expect(cadenceWords('5 4 1 * 2')).toBe('5 4 1 * 2');
    });
  });
});

describe('describeStep', () => {
  describe('when a web search is done', () => {
    it('reads as one sentence with the result count', () => {
      const words = describeStep({
        toolName: 'web_search',
        input: { query: 'SPCX stock price today' },
        output: [{}, {}, {}],
        done: true,
        failed: false,
      });
      expect([words.verb, words.subject, words.fact]).toEqual([
        'Searched the web',
        'SPCX stock price today',
        '3 results',
      ]);
    });
  });

  describe('when the tool is not in the table', () => {
    it('names the tool and its first argument', () => {
      const words = describeStep({
        toolName: 'lookup_weather',
        input: { city: 'Austin' },
        output: undefined,
        done: false,
        failed: false,
      });
      expect([words.verb, words.subject]).toEqual(['Lookup weather', 'Austin']);
    });
  });
});

describe('scheduleOrigins', () => {
  describe('when two steps return the same schedule', () => {
    it('credits the schedule to the first step only', () => {
      const schedule = { id: 'agent_1', cron: '* * * * *', status: 'active' };
      const messages = [
        message({
          id: 'a',
          role: 'assistant',
          content: { format: 2, parts: [toolCall('start', 'start_schedule', schedule)] },
        }),
        message({
          id: 'b',
          role: 'assistant',
          content: { format: 2, parts: [toolCall('stop', 'stop_schedule', { ...schedule, status: 'paused' })] },
        }),
      ];
      expect([...scheduleOrigins(messages, new Set(['agent_1']))]).toEqual([['start', 'agent_1']]);
    });
  });
});

describe('splitScheduledTurns', () => {
  describe('when a schedule starts a run inside a user turn', () => {
    it('opens a turn of its own at the run', () => {
      const user = message({ id: 'u', role: 'user', content: { format: 2, parts: [{ type: 'text', text: 'Hi' }] } });
      const reply = message({ id: 'r', role: 'assistant' });
      const run = message({
        id: 's',
        role: 'signal',
        content: {
          format: 2,
          parts: [{ type: 'text', text: 'Look up SPCX' }],
          metadata: { signal: { type: 'notification', tagName: 'schedule' } },
        },
      });
      const runReply = message({ id: 'rr', role: 'assistant' });
      expect(splitScheduledTurns([user, reply, run, runReply]).map(turn => turn.map(entry => entry.id))).toEqual([
        ['u', 'r'],
        ['s', 'rr'],
      ]);
    });
  });
});

describe('recordedDecision', () => {
  const decidedCall = (approved: boolean) => ({
    type: 'tool-invocation' as const,
    toolInvocation: {
      state: 'result' as const,
      toolCallId: 'delete-1',
      toolName: 'mastra_workspace_delete',
      args: { path: 'notes.md' },
      result: approved ? 'Deleted notes.md' : 'Tool call was not approved by the user',
      approval: { id: 'delete-1', approved },
    },
  });

  describe('when the stored call keeps an approval answer', () => {
    it('reads an approval as approved', () => {
      const reply = message({ id: 'a', role: 'assistant', content: { format: 2, parts: [decidedCall(true)] } });
      expect(recordedDecision(reply, 'delete-1')).toBe('approved');
    });

    it('reads a refusal as declined', () => {
      const reply = message({ id: 'a', role: 'assistant', content: { format: 2, parts: [decidedCall(false)] } });
      expect(recordedDecision(reply, 'delete-1')).toBe('declined');
    });
  });

  describe('when the stored call has no approval answer', () => {
    it('records no decision', () => {
      const reply = message({
        id: 'a',
        role: 'assistant',
        content: { format: 2, parts: [toolCall('delete-1', 'mastra_workspace_delete', 'Deleted notes.md')] },
      });
      expect(recordedDecision(reply, 'delete-1')).toBeUndefined();
    });
  });
});
