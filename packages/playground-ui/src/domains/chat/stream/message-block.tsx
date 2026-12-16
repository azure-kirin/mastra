import type { ComponentProps, HTMLAttributes, ReactNode } from 'react';
import { messageBlockProps, messageBlockSlot } from './model';
import { messageSurfaceStyle } from '@/ds/primitives/message-surface';
import { cn } from '@/lib/utils';
// The block's metrics live in the register (`stream-register.css`, "The message block").
import './stream-register.css';

/* ----------------------------------------------------------------------------------------------------------------
 * The message block: what carries a message in the stream, on one of three surfaces. The text always takes `read`;
 * it sits one corner radius in from its surface's side (0 with no surface); an optional action row under it has a
 * start and an end group whose outer glyphs stand on the text's edges by their ink. Every number is the register's:
 * this module only stamps the block's attributes, which the register's rules read.
 *
 * - `none`: the agent's answer, on the column.
 * - `fill`: the user's message, in the bubble (`fill-subtle`, radius 16).
 * - `raised`: the composer. Mastra's composer parts keep their own surface and take the block's attributes
 *   (`messageBlockProps('raised')` on `Composer`, `messageBlockSlot` on its input and action row; both in `model.ts`).
 * ---------------------------------------------------------------------------------------------------------------- */

const surfaceStyle = {
  none: '',
  fill: cn(messageSurfaceStyle, 'rounded-(--stream-bubble-radius)'),
} as const;

export interface MessageBlockProps extends ComponentProps<'div'> {
  /** `none` (an answer) or `fill` (the user's bubble). The `raised` block is the composer, which draws its own box. */
  surface?: keyof typeof surfaceStyle;
}

/** The block: its text, then its action row `attach` apart. */
export function MessageBlock({ surface = 'none', className, ...props }: MessageBlockProps) {
  return (
    <div
      {...messageBlockProps(surface)}
      data-gap="attach"
      className={cn('flex min-w-0 flex-col gap-(--stream-gap-attach)', surfaceStyle[surface], className)}
      {...props}
    />
  );
}

/** The block's text, on the `read` role, inset by the surface. */
export function MessageBlockText({
  as: Tag = 'div',
  className,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: 'div' | 'p' }) {
  return <Tag {...messageBlockSlot.text} className={cn('min-w-0', className)} {...props} />;
}

export interface MessageBlockActionsProps extends Omit<ComponentProps<'div'>, 'children'> {
  /** Leading controls; the first one's glyph stands on the text's start edge. */
  start?: ReactNode;
  /** Trailing controls; the last one stands on the text's end edge. */
  end?: ReactNode;
}

/** The block's action row: icon buttons of `MESSAGE_ACTION_SIZE` (`model.ts`), `--stream-action-gap` apart. */
export function MessageBlockActions({ start, end, className, ...props }: MessageBlockActionsProps) {
  return (
    <div {...messageBlockSlot.actions} className={cn('flex min-w-0 items-center', className)} {...props}>
      {start && (
        <div {...messageBlockSlot.start} className="flex min-w-0 flex-wrap items-center">
          {start}
        </div>
      )}
      {end && (
        <div {...messageBlockSlot.end} className="ms-auto flex min-w-0 shrink-0 items-center justify-end">
          {end}
        </div>
      )}
    </div>
  );
}
