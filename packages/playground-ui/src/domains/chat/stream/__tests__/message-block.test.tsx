// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AssistantMessageActions } from '../../messages/assistant-message-actions';
import { MessageBlock, MessageBlockActions, MessageBlockText } from '../message-block';
import { MESSAGE_ACTION_SIZE, messageBlockProps, messageBlockSlot } from '../model';
import { Answer, UserBubble } from '../read';
import { TooltipProvider } from '@/ds/components/Tooltip';
import { IconPlusMedium } from '@/ds/icons/central/IconPlusMedium';
import { IconVoiceSimple } from '@/ds/icons/central/IconVoiceSimple';

const register = readFileSync(resolve(__dirname, '../stream-register.css'), 'utf8');

/** A register variable's declared value, as written. */
const declared = (name: string) => register.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1]?.trim();

/**
 * The left end of a glyph's ink in its 24-unit grid: the smallest x its absolute `M`/`L`/`H` commands reach, less half
 * the stroke. Enough for the straight-stroke glyphs the register names.
 */
function inkStart(svg: Element): number {
  let start = Infinity;
  for (const path of svg.querySelectorAll('mask g path')) {
    const half = Number(path.getAttribute('stroke-width') ?? 0) / 2;
    for (const [, command, args] of (path.getAttribute('d') ?? '').matchAll(/([MLHV])([^MLHVZ]*)/g)) {
      const numbers = (args ?? '')
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .map(Number);
      const xs = command === 'H' ? numbers : command === 'V' ? [] : numbers.filter((_, index) => index % 2 === 0);
      for (const x of xs) start = Math.min(start, x - half);
    }
  }
  return start;
}

afterEach(cleanup);

describe('MessageBlock', () => {
  it('marks its surface, so the register gives the text that surface’s inset', () => {
    const { container } = render(
      <>
        <MessageBlock surface="none">
          <MessageBlockText>Answer</MessageBlockText>
        </MessageBlock>
        <MessageBlock surface="fill">
          <MessageBlockText as="p">Question</MessageBlockText>
        </MessageBlock>
      </>,
    );
    const [none, fill] = [...container.querySelectorAll('[data-message-block]')];

    expect(none?.getAttribute('data-message-block')).toBe('none');
    expect(fill?.getAttribute('data-message-block')).toBe('fill');
    expect(fill?.className).toContain('bg-fill-subtle');
    expect(fill?.className).toContain('rounded-(--stream-bubble-radius)');
    expect(none?.className).not.toContain('bg-fill-subtle');
    expect(screen.getByText('Question').tagName).toBe('P');
    expect(screen.getByText('Question').hasAttribute('data-message-block-text')).toBe(true);
  });

  it('draws an action row only with actions, its groups only when they hold something', () => {
    const { container } = render(
      <MessageBlock>
        <MessageBlockText>Answer</MessageBlockText>
        <MessageBlockActions start={<button type="button">Copy</button>} />
      </MessageBlock>,
    );

    expect(container.querySelectorAll('[data-message-block-actions]')).toHaveLength(1);
    expect(container.querySelector('[data-message-block-actions-start] > button')?.textContent).toBe('Copy');
    expect(container.querySelector('[data-message-block-actions-end]')).toBeNull();
  });

  it('stamps the same attributes on parts it does not render, such as the composer’s', () => {
    expect(messageBlockProps('raised')).toEqual({ 'data-message-block': 'raised' });
    expect(Object.keys(messageBlockSlot.text)).toEqual(['data-message-block-text']);
    expect(Object.keys(messageBlockSlot.start)).toEqual(['data-message-block-actions-start']);
    expect(Object.keys(messageBlockSlot.end)).toEqual(['data-message-block-actions-end']);
  });
});

describe('the read blocks', () => {
  it('draws the answer with no surface and its icons in the block’s action row, at the block’s size', () => {
    const { container } = render(
      <TooltipProvider>
        <Answer
          text="SPCX is at 412."
          actions={<AssistantMessageActions text="SPCX is at 412." onReadAloud={() => {}} size={MESSAGE_ACTION_SIZE} />}
        />
      </TooltipProvider>,
    );

    expect(container.querySelector('[data-message-block]')?.getAttribute('data-message-block')).toBe('none');
    const start = container.querySelector('[data-message-block-actions-start]');
    const buttons = [...(start?.querySelectorAll(':scope > button') ?? [])];
    expect(buttons.map(button => button.getAttribute('aria-label'))).toEqual(['Read aloud', 'Copy message']);
    for (const button of buttons) expect(button.className).toContain('h-control-md');
  });

  it('draws the answer the reply goes on from as text alone', () => {
    const { container } = render(<Answer text="Searching." />);
    expect(container.querySelector('[data-message-block-actions]')).toBeNull();
  });

  it('draws the user’s message on the fill surface, with no actions', () => {
    const { container } = render(<UserBubble pending>Tell me the SPCX stock price now.</UserBubble>);
    const block = container.querySelector('[data-message-block]');

    expect(block?.getAttribute('data-message-block')).toBe('fill');
    expect(container.querySelector('[data-message-pending]')).not.toBeNull();
    expect(screen.getByText('Tell me the SPCX stock price now.').getAttribute('data-slot')).toBe('message-content');
    expect(container.querySelector('[data-message-block-actions]')).toBeNull();
  });
});

describe('the register’s block metrics', () => {
  it('names the rung the block’s buttons take: Mastra’s 18 px glyph in its 30 px icon button', () => {
    expect(MESSAGE_ACTION_SIZE).toBe('icon-md');
    expect(declared('--stream-action-icon')).toBe('var(--spacing-icon-md)');
    expect(declared('--stream-action-control')).toBe('var(--spacing-control-md)');
  });

  it('derives each surface’s text inset from its corner, so text never stands on a curve', () => {
    expect(declared('--stream-block-inset-none')).toBe('0px');
    expect(declared('--stream-block-inset-fill')).toBe('var(--stream-bubble-radius)');
    expect(declared('--stream-block-inset-raised')).toBe('var(--stream-composer-radius)');
  });

  it('puts the suggested prompts’ glyph on the vertical the "+" glyph stands on', () => {
    expect(declared('--stream-prompt-icon')).toBe('var(--stream-action-icon)');
    expect(declared('--stream-prompt-inset-inline')).toBe(
      'calc(var(--stream-block-inset-raised) - var(--stream-glyph-keyline))',
    );
  });

  it('declares the side bearings the glyphs’ own paths draw', () => {
    const { container } = render(
      <>
        <IconPlusMedium />
        <IconVoiceSimple />
      </>,
    );
    const [plus, voice] = [...container.querySelectorAll('svg')];
    if (!plus || !voice) throw new Error('the glyphs did not render');

    expect(declared('--stream-bearing-plus')).toBe(`calc(var(--stream-action-icon) * ${inkStart(plus)} / 24)`);
    expect(declared('--stream-bearing-voice')).toBe(`calc(var(--stream-action-icon) * ${inkStart(voice)} / 24)`);
  });

  it('keeps no per-part number the block replaced', () => {
    for (const gone of ['--stream-icon-overhang', '--stream-composer-inset-inline'])
      expect(register).not.toContain(gone);
  });
});
