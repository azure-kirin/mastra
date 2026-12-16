// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shortObjectId } from '../model';
import type { AnswerObject } from '../model';
import { ObjectIdChip } from '../object-link';
import { Answer } from '../read';
import { TooltipProvider } from '@/ds/components/Tooltip';

const register = readFileSync(resolve(__dirname, '../stream-register.css'), 'utf8');

const ID = 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f';
const schedule: AnswerObject = { id: ID, kind: 'schedule', href: `/workflows/schedules/${ID}` };
const objects = new Map([[ID, schedule]]);

const renderAnswer = (text: string) =>
  render(
    <TooltipProvider>
      <Answer text={text} objects={objects} />
    </TooltipProvider>,
  );

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('shortObjectId', () => {
  it('keeps the kind prefix and 4 characters after it, an ellipsis, and the last 5', () => {
    expect(shortObjectId(ID)).toBe('agent_d1ba…6df6f');
    expect(shortObjectId('agent_4e25ac59-b258-4f37-86d9-91e0980ec56c')).toBe('agent_4e25…ec56c');
  });

  it('keeps the first 4 of an ID without an underscore', () => {
    expect(shortObjectId('d1ba7e84-fe45-40f5-8dd5-00f10756df6f')).toBe('d1ba…6df6f');
  });

  it('shows an ID the ellipsis would not shorten whole', () => {
    expect(shortObjectId('run_abcd12345')).toBe('run_abcd12345');
    expect(shortObjectId('abc')).toBe('abc');
  });
});

describe('an object link in the answer', () => {
  it('draws inline code that is exactly a known ID as the object link: the short ID links to its page', () => {
    const { container } = renderAnswer(`Its ID is \`${ID}\`.`);
    const link = screen.getByRole('link', { name: `Schedule ${ID}` });

    expect(link.textContent).toBe('agent_d1ba…6df6f');
    expect(link.getAttribute('href')).toBe(`/workflows/schedules/${ID}`);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
    // The full ID is the link's name once, not again as its description.
    expect(link.hasAttribute('title')).toBe(false);
    expect(link.querySelector('[title]')?.getAttribute('title')).toBe(`Schedule ${ID}`);
    expect(container.querySelector('[data-object-link]')?.getAttribute('data-object-link')).toBe('schedule');
    expect(container.querySelector('code')).toBeNull();
  });

  it('copies the full ID from the copy button inside the chip', async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    const { container } = renderAnswer(`Its ID is \`${ID}\`.`);
    const copy = screen.getByRole('button', { name: 'Copy schedule ID' });

    expect(copy.closest('[data-object-link]')).toBe(container.querySelector('[data-object-link]'));
    await user.click(copy);
    expect(writeText).toHaveBeenCalledWith(ID);
  });

  it('leaves every other inline code to the renderer, untouched', () => {
    const { container } = renderAnswer(
      `Created \`notes.md\`; not \`${ID.toUpperCase()}\`, not \` ${ID}x\`, not \`agent_d1ba…6df6f\`.`,
    );
    const codes = [...container.querySelectorAll('code')].map(code => code.textContent);

    expect(codes).toEqual(['notes.md', ID.toUpperCase(), ` ${ID}x`, 'agent_d1ba…6df6f']);
    expect(container.querySelector('[data-object-link]')).toBeNull();
  });

  it('does not link a fenced block that holds an ID', () => {
    const { container } = renderAnswer(`\`\`\`\n${ID}\n\`\`\``);
    expect(container.querySelector('[data-object-link]')).toBeNull();
  });

  it('links nothing without the thread’s objects', () => {
    const { container } = render(<Answer text={`Its ID is \`${ID}\`.`} />);
    expect(container.querySelector('code')?.textContent).toBe(ID);
    expect(container.querySelector('[data-object-link]')).toBeNull();
  });
});

describe('the chip on the object’s own page', () => {
  it('holds the shortened ID as text, names the whole ID once, and copies it', () => {
    const { container } = render(
      <TooltipProvider>
        <ObjectIdChip id={ID} kind="schedule" />
      </TooltipProvider>,
    );

    expect(container.querySelector('a')).toBeNull();
    expect(screen.getByRole('group', { name: `Schedule ${ID}` }).textContent).toContain('agent_d1ba…6df6f');
    expect(screen.getByRole('button', { name: 'Copy schedule ID' })).toBeTruthy();
  });
});

describe('the register’s chip', () => {
  it('gives inline code and the object link one chip, inside the read line', () => {
    expect(register).toMatch(/--stream-chip-height: 1\.5rem;/);
    expect(register).toMatch(/--stream-chip-radius: var\(--stream-link-ring-radius\);/);
    for (const part of [
      '.stream-answer :not(pre) > code {',
      '[data-stream-register] [data-object-link] {\n  display',
    ]) {
      const rule = register.slice(register.indexOf(part), register.indexOf('}', register.indexOf(part)));
      expect(rule).toContain('border-radius: var(--stream-chip-radius)');
      expect(rule).toContain('background: var(--fill)');
      expect(rule).toContain('line-height: var(--stream-mono-content)');
    }
    // Plain inline code keeps `read`'s size; the object chip reads its size from its context.
    const code = register.slice(register.indexOf('.stream-answer :not(pre) > code {'));
    expect(code.slice(0, code.indexOf('}'))).toContain('font-size: var(--stream-read-size)');
    expect(register).toMatch(/--stream-chip-size: var\(--stream-read-size\);/);
  });

  it('steps `read` down to 14/24 on a phone, the chip with it, and keeps the gaps', () => {
    const phone = register.slice(register.indexOf('@media (width < 40rem)'));
    const body = phone.slice(0, phone.indexOf('}'));
    expect(body).toContain('--stream-read-size: 0.875rem;');
    expect(body).toContain('--stream-read-leading: 1.5rem;');
    expect(body).toContain('--stream-chip-height: var(--text-body--line-height);');
    expect(body).toContain('--stream-chip-glyph: var(--spacing-icon-xs);');
    expect(body).not.toContain('--stream-gap');
  });

  it('gives the object chip the size and ink of the text it sits in: read in an answer, body in a tracker or a pair', () => {
    const chip = register.slice(register.indexOf('[data-stream-register] [data-object-link] {\n  display'));
    const rule = chip.slice(0, chip.indexOf('}'));
    expect(rule).toContain('font-size: var(--stream-chip-size)');
    expect(rule).toContain('height: var(--stream-chip-height)');
    expect(rule).toContain('color: var(--stream-chip-ink)');
    const context = register.slice(
      register.indexOf('[data-stream-register] :is([data-act-meta], [data-stream-pairs] dd) {'),
    );
    const body = context.slice(0, context.indexOf('}'));
    expect(body).toContain('--stream-chip-size: var(--text-body);');
    expect(body).toContain('--stream-chip-height: var(--text-body--line-height);');
    expect(body).toContain('--stream-chip-glyph: var(--spacing-icon-xs);');
    expect(body).toContain('--stream-chip-ink: currentColor;');
  });

  it('gives the chip’s copy button the touch target too', () => {
    const touch = register.slice(register.indexOf('@media (pointer: coarse)'));
    expect(touch).toContain('[data-stream-register] [data-object-link] > button::before');
  });

  it('gives every action-row control a 44 px hit area on a coarse pointer, without moving it', () => {
    expect(register).toMatch(/--stream-touch-target: calc\(var\(--spacing\) \* 11\);/);
    const touch = register.slice(register.indexOf('@media (pointer: coarse)'));
    expect(touch).toContain('width: max(100%, var(--stream-touch-target))');
    expect(touch).toContain('height: max(100%, var(--stream-touch-target))');
    expect(touch).not.toMatch(/min-(width|height)/);
  });
});
