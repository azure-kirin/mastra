// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { foldSummary } from '../fold-words';
import { StepCode } from '../step-details';
import { stepPairs } from '../step-pairs';
import { FoldBlock, StepRow, ThinkingLine, TraceFold } from '../trace-fold';
import { describeStep } from '../trace-words';
import { TooltipProvider } from '@/ds/components/Tooltip';

describe('foldSummary', () => {
  describe('when the turn is finished', () => {
    it('names up to two actions and counts the rest', () => {
      const summary = foldSummary([
        { name: 'searched the web', tool: true },
        { name: 'started a schedule', tool: true },
        { name: 'searched the web', tool: true },
        { name: 'wrote a file', tool: true },
        { name: 'read a file', tool: true },
        { name: 'compressed memory', tool: false },
      ]);
      expect([summary.glyph, summary.lead, summary.rest]).toEqual([
        undefined,
        'Searched the web, started a schedule',
        '+2 steps',
      ]);
    });

    it('names memory only when the turn has no tool call', () => {
      expect(foldSummary([{ name: 'compressed memory', tool: false }]).lead).toBe('Compressed memory');
    });
  });

  describe('when the turn runs or waits', () => {
    it('says the current step while one runs', () => {
      const summary = foldSummary([
        { name: 'searched the web', tool: true, running: { verb: 'Searching the web', subject: 'SPCX' } },
      ]);
      expect([summary.glyph, summary.lead, summary.rest]).toEqual(['running', 'Searching the web', 'SPCX']);
    });

    it('names the other steps and adds the wait, so the waiting row does not repeat the line', () => {
      const summary = foldSummary([
        { name: 'wrote a file', tool: true },
        { name: 'deleted a file', tool: true, waiting: 'Delete notes.md' },
      ]);
      expect([summary.glyph, summary.lead, summary.rest]).toEqual(['waiting', 'Wrote a file', 'waiting for approval']);
    });

    it('keeps the count of further steps before the wait', () => {
      const summary = foldSummary([
        { name: 'searched the web', tool: true },
        { name: 'started a schedule', tool: true },
        { name: 'wrote a file', tool: true },
        { name: 'deleted a file', tool: true, waiting: 'Delete notes.md' },
      ]);
      expect([summary.lead, summary.rest]).toEqual([
        'Searched the web, started a schedule, +1 step',
        'waiting for approval',
      ]);
    });

    it('says what waits when the waiting step is the only one', () => {
      const summary = foldSummary([{ name: 'deleted a file', tool: true, waiting: 'Delete notes.md' }]);
      expect([summary.glyph, summary.lead, summary.rest]).toEqual([
        'waiting',
        'Waiting for approval',
        'Delete notes.md',
      ]);
    });
  });
});

describe('describeStep', () => {
  const call = { toolName: 'mastra_workspace_delete', input: { path: 'notes.md' }, done: true, failed: false };

  it('reads a declined delete as the request, never as done', () => {
    const words = describeStep({ ...call, output: 'Tool call was not approved by the user', decision: 'declined' });
    expect([words.verb, words.subject, words.fact]).toEqual(['Delete', 'notes.md', 'Declined']);
  });

  it('reads an approved delete as done, with the decision', () => {
    const words = describeStep({ ...call, output: 'Deleted notes.md', decision: 'approved' });
    expect([words.verb, words.subject, words.fact]).toEqual(['Deleted', 'notes.md', 'Approved']);
  });
});

describe('stepPairs', () => {
  it('lists a web search as words, without its encrypted content', () => {
    const pairs = stepPairs({
      toolName: 'web_search',
      input: { query: 'SPCX stock price today' },
      output: [
        {
          url: 'https://www.coindesk.com/price/stock/spcx',
          title: 'SPCX Stock Price Today',
          encryptedContent: '<encrypted by the provider>',
        },
      ],
    });
    expect(pairs).toEqual([
      { label: 'Query', value: { kind: 'text', text: 'SPCX stock price today' } },
      {
        label: 'Results',
        value: {
          kind: 'results',
          count: 1,
          hits: [
            {
              title: 'SPCX Stock Price Today',
              url: 'https://www.coindesk.com/price/stock/spcx',
              domain: 'coindesk.com',
            },
          ],
        },
      },
    ]);
  });

  it('gives a file the path and size', () => {
    const pairs = stepPairs({
      toolName: 'mastra_workspace_write_file',
      input: { path: 'notes.md', content: 'x' },
      output: 'Wrote 105 bytes to notes.md',
    });
    expect(pairs.map(pair => [pair.label, pair.value.kind === 'text' && pair.value.text])).toEqual([
      ['Path', 'notes.md'],
      ['Size', '105 bytes'],
    ]);
  });

  it('shows an unknown tool by the top level of its data, nested values as code', () => {
    const pairs = stepPairs({
      toolName: 'lookup_weather',
      input: { city: 'Austin', days: 3 },
      output: { forecast: [1, 2] },
    });
    expect(pairs).toEqual([
      { label: 'City', value: { kind: 'text', text: 'Austin' } },
      { label: 'Days', value: { kind: 'text', text: '3' } },
      { label: 'Forecast', value: { kind: 'code', text: '[1,2]' } },
    ]);
  });
});

describe('TraceFold', () => {
  afterEach(cleanup);

  const renderFold = (waiting = false) =>
    render(
      <TooltipProvider>
        <TraceFold summary={{ lead: 'Searched the web', count: 1 }} waiting={waiting}>
          <StepRow verb="Searched the web" subject="SPCX stock price today" fact="9 results">
            <StepCode sections={[{ label: 'Arguments', value: { query: 'SPCX stock price today' } }]} />
          </StepRow>
        </TraceFold>
      </TooltipProvider>,
    );

  describe('when the turn is finished', () => {
    it('is closed, and opens into its rows, each a button with its own expanded state', async () => {
      renderFold();
      const fold = screen.getByRole('button', { name: /Searched the web/ });
      expect(fold.getAttribute('aria-expanded')).toBe('false');

      await userEvent.click(fold);
      const row = screen.getByRole('button', { name: /SPCX stock price today/ });
      expect(fold.getAttribute('aria-expanded')).toBe('true');
      expect(row.getAttribute('aria-expanded')).toBe('false');

      await userEvent.click(row);
      await userEvent.click(screen.getByRole('button', { name: 'Code' }));
      expect(screen.getByRole('region', { name: 'Arguments' }).textContent).toContain('SPCX stock price today');
      expect(screen.getByRole('button', { name: 'Copy arguments' })).toBeTruthy();
    });
  });

  describe('while a step runs', () => {
    it('starts with its words, the loader after them, and says it is busy when it opens', () => {
      render(
        <TraceFold summary={{ glyph: 'running', lead: 'Searching the web', rest: 'SPCX', join: 'dot', count: 1 }}>
          <StepRow verb="Searching the web" subject="SPCX" />
        </TraceFold>,
      );
      const fold = screen.getByRole('button', { name: /Searching the web/ });
      expect(fold.getAttribute('aria-busy')).toBe('true');
      const [words, ...rest] = Array.from(fold.children);
      expect(words.textContent).toContain('Searching the web');
      expect(rest.findIndex(child => child.querySelector('.spinner'))).toBe(0);
    });

    it('puts the Thinking loader after the word', () => {
      render(<ThinkingLine />);
      const line = screen.getByRole('status', { name: 'Thinking' });
      expect(line.firstElementChild?.textContent).toBe('Thinking');
      expect(line.lastElementChild?.querySelector('.spinner')).toBeTruthy();
    });
  });

  describe('when its line has nothing more to show', () => {
    it('is plain text and a status, not a button, with no chevron', () => {
      render(
        <TraceFold summary={{ glyph: 'running', lead: 'Searching the web', rest: 'SPCX', join: 'dot', count: 1 }} />,
      );
      expect(screen.queryByRole('button')).toBeNull();
      const line = screen.getByRole('status');
      expect(line.textContent).toContain('Searching the web');
      expect(line.querySelectorAll('svg:not(.spinner)')).toHaveLength(0);
    });
  });

  describe('when its one step has details', () => {
    it('opens straight onto them, with no row repeating the line', async () => {
      render(
        <TooltipProvider>
          <TraceFold summary={{ lead: 'Searched the web', rest: 'SPCX · 9 results', join: 'dot', count: 1 }}>
            <FoldBlock>
              <StepCode sections={[{ label: 'Arguments', value: { query: 'SPCX' } }]} />
            </FoldBlock>
          </TraceFold>
        </TooltipProvider>,
      );
      await userEvent.click(screen.getByRole('button', { name: /Searched the web/ }));
      const body = screen.getByRole('group', { name: 'Steps' });
      expect(body.querySelector('[data-step-row]')).toBeNull();
      expect(screen.getByRole('button', { name: 'Code' })).toBeTruthy();
    });
  });

  describe('a row with nothing to show', () => {
    it('is plain text, not a button, with no chevron', async () => {
      render(
        <TraceFold summary={{ lead: 'Searched the web, wrote a file', count: 2 }}>
          <StepRow verb="Searched the web" subject="SPCX" />
          <StepRow verb="Wrote file" subject="notes.md">
            {null}
            {false}
          </StepRow>
        </TraceFold>,
      );
      await userEvent.click(screen.getByRole('button', { name: /Searched the web, wrote a file/ }));
      expect(screen.getAllByRole('button')).toHaveLength(1);
      const rows = screen.getByRole('group', { name: 'Steps' }).querySelectorAll('[data-step-row]');
      expect(rows).toHaveLength(2);
      rows.forEach(row => expect(row.querySelectorAll('svg')).toHaveLength(0));
    });
  });

  describe('when the agent waits for a person', () => {
    it('opens by itself', () => {
      renderFold(true);
      expect(screen.getByRole('button', { name: 'Searched the web' }).getAttribute('aria-expanded')).toBe('true');
      expect(screen.getByRole('group', { name: 'Steps' })).toBeTruthy();
    });
  });
});
