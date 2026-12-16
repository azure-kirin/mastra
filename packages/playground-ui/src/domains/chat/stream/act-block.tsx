import type { ReactNode } from 'react';
import { MESSAGE_ACTION_SIZE, STATE_WORDS } from './model';
import type { ActState } from './model';
import { usePendingClick } from './use-pending-click';
import { Button } from '@/ds/components/Button/Button';
import type { IconButtonSize } from '@/ds/components/Button/Button';
import { statusDotClass } from '@/ds/components/StatusIndicators/status-dot-styles';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ds/components/Tooltip/tooltip';
import type { TooltipContentProps } from '@/ds/components/Tooltip/tooltip';
import { Txt } from '@/ds/components/Txt/Txt';
import { IconArrowUpRight } from '@/ds/icons/central/IconArrowUpRight';
import { IconCheckmark2Medium } from '@/ds/icons/central/IconCheckmark2Medium';
import { IconCrossMedium } from '@/ds/icons/central/IconCrossMedium';
import { IconSquareBehindSquare1 } from '@/ds/icons/central/IconSquareBehindSquare1';
import { Icon } from '@/ds/icons/Icon';
import { raisedSurfaceStyle } from '@/ds/primitives/raised-surface';
import { textStyle } from '@/ds/primitives/text';
import { controlStateColorTransition, focusRing } from '@/ds/primitives/transitions';
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * Act: what lives on or waits for you. Two places, one line: the dock over the composer, always, and the opened
 * step that made it, as its record (the tracker, whose header is the same line). Inside, nothing is framed again:
 * the actions are buttons, the rest is text.
 * ---------------------------------------------------------------------------------------------------------------- */

/**
 * The state's mark: the dot's shape carries it as well as its colour (filled, ring, tick, cross), and the word
 * beside it says it. Status colour lives on the dot only, from Mastra's status indicators. What no longer stands (a
 * declined call, a deleted schedule) is a cross.
 */
function StateGlyph({ state }: { state: ActState }) {
  switch (state) {
    case 'running':
      return <span aria-hidden className={statusDotClass({ tone: 'success' })} />;
    case 'paused':
      return <span aria-hidden className={statusDotClass({ tone: 'neutral', glyph: 'ring' })} />;
    case 'failed':
      return <span aria-hidden className={statusDotClass({ tone: 'error' })} />;
    case 'approval':
      // The status dot has no warning tone (its `progress` pulses); the warning indicator fills the same dot.
      return <span aria-hidden className="inline-block size-2 shrink-0 rounded-full bg-warning-indicator" />;
    case 'done':
    case 'approved':
      return (
        <Icon size="xs" tone="muted" aria-hidden>
          <IconCheckmark2Medium />
        </Icon>
      );
    case 'declined':
    case 'deleted':
      return (
        <Icon size="xs" tone="muted" aria-hidden>
          <IconCrossMedium />
        </Icon>
      );
  }
}

/** The state's glyph and word. `label` says it for more than one object ("2 schedules running"). */
export function StateMark({ state, label }: { state: ActState; label?: string }) {
  return (
    <span data-state={state} className="flex shrink-0 items-center gap-2">
      {/* Every glyph centres in one 14 px box, so the word sits at the same place for a dot, a ring or a tick. */}
      <span className="flex size-icon-xs items-center justify-center">
        <StateGlyph state={state} />
      </span>
      {/* A label counts objects ("2 schedules running"), a figure that changes in place: tabular. */}
      <Txt as="span" variant="subheading" tone="ink" wrap="nowrap" numeric={label !== undefined} data-state-word="">
        {label ?? STATE_WORDS[state]}
      </Txt>
    </span>
  );
}

/**
 * A labelled action: the signal "this needs you" (Approve, Decline; a schedule's Run again). When the callback returns
 * a promise the button holds itself disabled until it settles, so a second click cannot send the action twice.
 */
export function ActButton({
  onClick,
  primary = false,
  disabled = false,
  children,
}: {
  onClick: () => unknown;
  primary?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  const { waiting, run } = usePendingClick(onClick);
  return (
    <Button
      size="sm"
      variant={primary ? 'primary' : undefined}
      onClick={run}
      disabled={disabled || waiting}
      // The label takes the stream's floor, 14 (`stream-register.css`); the button keeps its 28 px height.
      data-stream-action=""
    >
      {children}
    </Button>
  );
}

/**
 * One of an object's controls (pause, resume): an icon button on the message block's action metric, its label in the
 * tooltip and, unless `name` says more, as the accessible name. Held disabled while the promise its callback returns is pending.
 *
 * The tooltip is a label with nothing in it to reach, so it takes no pointer (`disableHoverablePopup`, which `Button`'s
 * own `tooltip` does not offer): it closes as the pointer leaves the button, and a click where it stands goes to what
 * is under it.
 */
export function ActIconButton({
  onClick,
  label,
  name = label,
  tooltipSide,
  children,
}: {
  onClick: () => unknown;
  label: string;
  /** A fuller accessible name; it starts with the label, which is what a voice user sees and says. */
  name?: string;
  /** The side its tooltip opens on: away from the controls beside it. The DS default is the top. */
  tooltipSide?: TooltipContentProps['side'];
  children: ReactNode;
}) {
  const { waiting, run } = usePendingClick(onClick);
  return (
    <Tooltip disableHoverablePopup>
      <TooltipTrigger
        render={
          <Button variant="ghost" size={MESSAGE_ACTION_SIZE} onClick={run} disabled={waiting} aria-label={name}>
            {children}
          </Button>
        }
      />
      <TooltipContent side={tooltipSide}>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * A line that is the way to its object's page, opened in a new tab (as the answer's object chip opens it): the line's
 * own words, then a quiet ↗ that says it leads somewhere without a hover, on the line's marks' rung (14, the state
 * glyph's box). The words truncate before the arrow, so the arrow stays after the ellipsis. The link carries the muted
 * ink its words and arrow inherit (the state word and a live figure keep the main ink); on hover and keyboard focus
 * they step up to the main ink, the stream's running-text link (a search hit, "Show more"). The keyboard ring is a
 * text link's, 4 px.
 */
export function ObjectLineLink({
  href,
  name,
  children,
  ...props
}: {
  href: string;
  /** The accessible name (`openLineName`). */
  name: string;
  children: ReactNode;
} & Record<`data-${string}`, string>) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={name}
      data-object-line=""
      className={cn(
        'flex max-w-full min-w-0 cursor-pointer items-center gap-1 rounded-(--stream-link-ring-radius) text-muted-foreground hover:text-foreground focus-visible:text-foreground',
        controlStateColorTransition,
        focusRing,
      )}
      {...props}
    >
      {children}
      <Icon size="xs" aria-hidden data-line-mark="" className="shrink-0">
        <IconArrowUpRight />
      </Icon>
    </a>
  );
}

/**
 * The stream's copy icon-button: the glyph turns into a tick, the tooltip says "Copied" and a status line tells
 * assistive technology what was copied.
 */
export function CopyTextButton({
  text,
  label,
  copied,
  size = 'icon-sm',
  className,
}: {
  text: string;
  /** The button's name: "Copy schedule ID", "Copy result". */
  label: string;
  /** What the status line says once it is copied: "schedule ID copied". */
  copied: string;
  size?: IconButtonSize;
  className?: string;
}) {
  const { isCopied, handleCopy } = useCopyToClipboard({ text, showToast: false });
  return (
    <>
      <Button
        variant="ghost"
        size={size}
        onClick={handleCopy}
        tooltip={isCopied ? 'Copied' : label}
        aria-label={label}
        className={className}
      >
        {isCopied ? <IconCheckmark2Medium /> : <IconSquareBehindSquare1 />}
      </Button>
      <span role="status" className="sr-only">
        {isCopied ? copied : ''}
      </span>
    </>
  );
}

/** Copies the object's full ID; the tooltip and a status line say "Copied". The ID itself is never on screen. */
export function CopyIdButton({ id, kind, size }: { id: string; kind: string; size?: IconButtonSize }) {
  return <CopyTextButton text={id} label={`Copy ${kind} ID`} copied={`${kind} ID copied`} size={size} />;
}

/**
 * An Act's actions, the same in the stream, on the dock and on a schedule's page: the labelled actions first (`main`:
 * Approve and Decline, Run again), then the object's control (`objects`: pause / resume), an icon button on the
 * message block's action metric, in the resting icon ink. On a coarse pointer each answers a tap over 44 × 44
 * (`stream-register.css`).
 */
export function ActActions({
  main,
  objects,
  className,
}: {
  main?: ReactNode;
  objects?: ReactNode;
  className?: string;
}) {
  if (!main && !objects) return null;
  return (
    <div data-act-actions className={cn('flex shrink-0 items-center gap-(--stream-act-button-gap)', className)}>
      {main && (
        <div data-act-main className="flex items-center gap-(--stream-act-button-gap)">
          {main}
        </div>
      )}
      {objects && (
        <div data-stream-controls className="flex items-center gap-(--stream-action-gap)">
          {objects}
        </div>
      )}
    </div>
  );
}

export interface ActBlockProps {
  /** The header: the object's Act line (`act-line.tsx`), the same line the dock shows. */
  line: ReactNode;
  description: string;
  /** Next run, counts and cost; or when it was asked. Figures keep one width. */
  meta: ReactNode;
  /** What follows the meta on its line: the object's ID chip, which copies it. */
  reference?: ReactNode;
  state: ActState;
  /** What the block is, for assistive technology: "Schedule". */
  'aria-label': string;
  className?: string;
}

/**
 * The tracker: what lives on or waits for a person, inside the step that made it. The one surface in the fold's
 * container: Mastra's raised in-flow surface (`raisedSurfaceStyle`: `card` with the `shadow-raised` rim), radius 12,
 * padding 16. Its header is the object's Act line, as the dock draws it: the state leads, the actions stand on the
 * right; under it the description and the meta, from the tracker's own left edge. The header's row is 24 tall whether
 * it holds buttons or none, so where it fits on one row the tracker is the same height in every state. Header →
 * description 8 (the 30 px icon buttons' lower edge keeps 5 px from the description), description → meta 4. The ID
 * chip (24) centres on the meta's 20 px line and stands out past it, as the buttons do past theirs.
 */
export function ActBlock({ line, description, meta, reference, state, className, ...props }: ActBlockProps) {
  return (
    <div
      role="group"
      aria-label={props['aria-label']}
      data-act-block
      data-state={state}
      className={cn(
        raisedSurfaceStyle,
        'flex min-w-0 flex-col gap-(--stream-act-title-gap) rounded-(--stream-tracker-radius) p-(--stream-inset)',
        className,
      )}
    >
      {line}
      <div className="flex min-w-0 flex-col gap-(--stream-act-line-gap)">
        <Txt variant="body" tone="muted" truncate title={description} className="min-h-lh">
          {description}
        </Txt>
        {/* The meta truncates from its end; the chip keeps its length, and where both do not fit it takes a line of
            its own under the meta. The line carries the muted ink, which the facts and the chip both take
            (`stream-register.css`: the chip takes the size and ink of the text it sits in). */}
        <div
          data-act-meta
          className={cn(
            textStyle({ variant: 'body', tone: 'muted' }),
            'flex min-w-0 flex-wrap items-center gap-x-(--stream-act-icon-gap) gap-y-(--stream-act-line-gap)',
          )}
        >
          <Txt variant="body" truncate numeric className="min-h-lh min-w-0">
            {meta}
          </Txt>
          {reference && <span className="flex h-lh shrink-0 items-center">{reference}</span>}
        </div>
      </div>
    </div>
  );
}
