// @vitest-environment jsdom
import '@/test/inert-resize-observer';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { Answer } from '../read';
import { DetailPairs, StepCode } from '../step-details';
import type { DetailPair } from '../step-pairs';
import { TooltipProvider } from '@/ds/components/Tooltip';

const register = readFileSync(resolve(__dirname, '../stream-register.css'), 'utf8');

const hits = Array.from({ length: 9 }, (_, index) => ({
  title: `Result ${index + 1}`,
  domain: `site${index + 1}.com`,
  url: `https://site${index + 1}.com/spcx`,
}));

const withTooltips = (node: React.ReactNode) => render(<TooltipProvider>{node}</TooltipProvider>);

afterEach(cleanup);

describe('an opened step’s pairs', () => {
  it('stacks each label over its value in one column, a pair to a group', () => {
    const pairs: DetailPair[] = [
      { label: 'Path', value: { kind: 'text', text: '/notes.md' } },
      { label: 'Size', value: { kind: 'text', text: '42 B' } },
    ];
    const { container } = render(<DetailPairs pairs={pairs} />);
    const list = container.querySelector('[data-stream-pairs]');
    const groups = [...(list?.children ?? [])];

    expect(list?.className).not.toContain('grid');
    expect(list?.className).toContain('gap-(--stream-fold-gap)');
    expect(groups.map(group => [...group.children].map(child => child.tagName))).toEqual([
      ['DT', 'DD'],
      ['DT', 'DD'],
    ]);
    expect(groups[0]?.className).toContain('gap-(--stream-detail-label-gap)');
  });

  it('puts a search’s count on its label and lists each result as one flowing link: title, then the domain', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <DetailPairs pairs={[{ label: 'Results', value: { kind: 'results', count: 9, hits } }]} />,
    );

    expect(container.querySelector('dt')?.textContent).toBe('Results · 9');
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]?.getAttribute('href')).toBe('https://site1.com/spcx');
    expect(links[0]?.getAttribute('target')).toBe('_blank');
    expect(links[0]?.textContent).toBe('Result 1 · site1.com');
    expect(links[0]?.querySelector('[data-hit-domain]')?.textContent).toBe(' · site1.com');
    // Two lines at most, never one truncated line; in the flow until a measure says the domain would be cut.
    const words = links[0]?.firstElementChild;
    expect(words?.className).toContain('line-clamp-2');
    expect(words?.className).not.toContain('truncate');
    expect(words?.hasAttribute('data-long')).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Show 7 more' }));
    expect(screen.getAllByRole('link')).toHaveLength(9);
  });

  it('sets a code value on a plate, as `Code` does', () => {
    const { container } = render(
      <DetailPairs pairs={[{ label: 'Command', value: { kind: 'code', text: 'ls -la /workspace' } }]} />,
    );
    expect(container.querySelector('dd [data-stream-plate] pre')?.textContent).toBe('ls -la /workspace');
  });
});

describe('Code', () => {
  it('opens into one plate per section, label, copy and code all inside it, no rule between', async () => {
    const user = userEvent.setup();
    const { container } = withTooltips(
      <StepCode
        sections={[
          { label: 'Arguments', value: { query: 'SPCX' } },
          { label: 'Result', value: [{ title: 'SPCX' }] },
        ]}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Code' }));
    const plates = [...container.querySelectorAll('[data-stream-plate]')];

    expect(plates.map(plate => plate.getAttribute('aria-label'))).toEqual(['Arguments', 'Result']);
    expect(within(plates[0] as HTMLElement).getByRole('button', { name: 'Copy arguments' })).toBeTruthy();
    expect(plates[0]?.querySelector('pre')).not.toBeNull();
    expect(container.querySelector('hr')).toBeNull();
  });
});

describe('the register’s plate', () => {
  it('draws code on the lightest box: nested fill, the separator edge, the well corner and inset, no shadow', () => {
    const rule = register.slice(register.indexOf('[data-stream-register] [data-stream-plate],'));
    const body = rule.slice(0, rule.indexOf('}'));
    expect(body).toContain(".stream-answer [data-slot='code-block']");
    expect(body).toContain('border: 1px solid var(--separator)');
    expect(body).toContain('border-radius: var(--stream-well-radius)');
    expect(body).toContain('background: var(--nested)');
    expect(body).not.toContain('shadow');
  });

  it('takes the next ink up for the faint ink on a plate in the light theme, where faint falls under AA', () => {
    const rule = register.slice(register.indexOf('html.light [data-stream-register] :is([data-stream-plate],'));
    const body = rule.slice(0, rule.indexOf('}'));
    expect(body).toContain(".stream-answer [data-slot='code-block']");
    expect(body).toContain('--subtle-foreground: var(--muted-foreground)');
    expect(body).toContain('--placeholder: var(--muted-foreground)');
  });

  it('lifts an empty state’s 12 px caption to body in the register', () => {
    const rule = register.slice(register.indexOf("[data-stream-register] [data-slot='empty-state']"));
    const body = rule.slice(0, rule.indexOf('}'));
    expect(body).toContain('--text-caption: var(--text-body)');
    expect(body).toContain('--text-caption--line-height: var(--text-body--line-height)');
  });

  it('keeps no label column', () => {
    for (const gone of ['--stream-detail-label:', '--stream-detail-column-gap', '--stream-well-gap'])
      expect(register).not.toContain(gone);
    expect(register).toMatch(/--stream-detail-label-gap: 0\.25rem;/);
  });

  it('leaves an answer’s fenced block to Mastra’s CodeBlock, which the plate rule reaches', () => {
    const { container } = withTooltips(<Answer text={'```json\n{"a": 1}\n```'} />);
    expect(container.querySelector('.stream-answer [data-slot="code-block"] pre')).not.toBeNull();
  });
});
