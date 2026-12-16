import { Children, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { FoldSummary } from './fold-words';
import { MIDDLE_DOT } from './model';
import { DisclosureChevron } from '@/ds/components/DisclosureChevron/disclosure-chevron';
import { useOptionalMessageScroller } from '@/ds/components/MessageScroller';
import { Spinner } from '@/ds/components/Spinner/spinner';
import { Icon } from '@/ds/icons/Icon';
import { textStyle } from '@/ds/primitives/text';
import { controlStateColorTransition } from '@/ds/primitives/transitions';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * Trace: what the agent did. A turn's steps are one fold: one quiet line on the column's left edge, which opens into
 * one hairline container whose rows are the steps. No fill anywhere in the Trace voice; hover, focus and the open
 * state answer with ink.
 * ---------------------------------------------------------------------------------------------------------------- */

// The line's words go to the main ink when its button is hovered, focused from the keyboard or open.
const answerInk = cn(
  'group-hover/fold:text-foreground group-focus-visible/fold:text-foreground group-aria-expanded/fold:text-foreground',
  controlStateColorTransition,
);

/**
 * The line's glyph while the turn works or waits. It stands after the words, so they start on the stream's left edge
 * in every state and never move when the glyph comes or goes; only what follows it (the chevron) does.
 */
function FoldGlyph({ glyph }: { glyph: FoldSummary['glyph'] }) {
  if (glyph === 'running') {
    return (
      <Icon size="sm" tone="faint" className="shrink-0">
        <Spinner size="sm" tone="muted" aria-hidden role="presentation" />
      </Icon>
    );
  }
  if (glyph === 'waiting') {
    return (
      <span aria-hidden className="flex size-icon-sm shrink-0 items-center justify-center">
        <span className="size-2 rounded-full bg-warning-indicator" />
      </span>
    );
  }
  return null;
}

/** The words of a fold's line: the lead in the secondary ink, the rest in the muted one. */
function FoldWords({ summary, openable }: { summary: FoldSummary; openable: boolean }) {
  const join = summary.join === 'comma' ? ', ' : MIDDLE_DOT;
  return (
    <span
      className={cn(textStyle({ variant: 'body', tone: 'faint', truncate: true }), 'min-w-0', openable && answerInk)}
    >
      <span className={cn(textStyle({ variant: 'body', tone: 'muted' }), openable && answerInk)}>{summary.lead}</span>
      {summary.rest && `${join}${summary.rest}`}
    </span>
  );
}

// Words · glyph · chevron. A long line truncates its words; the glyph and the chevron stay whole.
const lineClass =
  'relative flex h-(--stream-trace-height) max-w-full min-w-0 items-center gap-(--stream-trace-gap) text-start';

/**
 * A Trace line that opens nothing: the agent thinks, or a fold whose one step has nothing to show beyond its words.
 * A status, so its words are announced as they change; a running loader is said by the present tense ("Searching").
 * No `aria-busy` here: on a live region it would hold those announcements back until the step ends.
 */
export function TraceStatusLine({ summary, label }: { summary: FoldSummary; label?: string }) {
  return (
    <div data-trace-status role="status" aria-label={label} className={lineClass}>
      <FoldWords summary={summary} openable={false} />
      {summary.count > 1 && <span className="sr-only">{`, ${summary.count} steps`}</span>}
      <FoldGlyph glyph={summary.glyph} />
    </div>
  );
}

/** The agent works and has not started a step: "Thinking", with a loader, where the turn's fold will stand. */
export function ThinkingLine() {
  return (
    <div className="animate-in delay-300 duration-200 fade-in-0 fill-mode-backwards motion-reduce:animate-none">
      <TraceStatusLine summary={{ glyph: 'running', lead: 'Thinking', count: 0 }} label="Thinking" />
    </div>
  );
}

export interface TraceFoldProps {
  summary: FoldSummary;
  /** The fold waits for a person: it opens by itself and scrolls into view. */
  waiting?: boolean;
  /** "Steps", "Scheduled run": what the container holds, for assistive technology. */
  label?: string;
  /**
   * The rows (`StepRow`), or one `FoldBlock` of content (the one step's details, a run's prompt). With none, the line
   * has nothing to open: plain text, no chevron, not a button.
   */
  children?: ReactNode;
}

/**
 * One line, then, once opened, one container the width of the column: a hairline, no fill, radius 16, its rows
 * divided by hairlines. A line opens only onto something it does not say itself. The line's chevron stands right after its words (and the glyph, while there is one). Opening
 * grows only downward.
 */
export function TraceFold({ summary, waiting = false, label = 'Steps', children }: TraceFoldProps) {
  const [open, setOpen] = useState(waiting);
  const bodyId = useId();
  const scroller = useOptionalMessageScroller();
  const foldRef = useRef<HTMLDivElement>(null);
  const wasWaiting = useRef(waiting);
  const rows = Children.toArray(children);
  const openable = rows.length > 0;
  const hasBody = useRef(openable);
  hasBody.current = openable;

  // A fold that starts to wait for a person opens by itself and comes into view, clear of the input zone (the
  // scroller's bottom scroll padding is the zone's height).
  useEffect(() => {
    if (!waiting) {
      wasWaiting.current = false;
      return;
    }
    if (!wasWaiting.current && hasBody.current) setOpen(true);
    wasWaiting.current = true;
    const fold = foldRef.current;
    if (!fold) return;
    const frame = requestAnimationFrame(() => {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      fold.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [waiting]);

  const count = summary.count;
  if (!openable) {
    return (
      <div ref={foldRef} data-trace-fold data-waiting={waiting || undefined} className="flex min-w-0 flex-col">
        <TraceStatusLine summary={summary} />
      </div>
    );
  }
  return (
    <div
      ref={foldRef}
      data-trace-fold
      data-open={open || undefined}
      data-waiting={waiting || undefined}
      className="flex min-w-0 flex-col gap-(--stream-gap-attach)"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        aria-busy={summary.glyph === 'running' || undefined}
        onClick={() => {
          // What the reader opens is read from where it starts: the stream stops following its end.
          if (!open) scroller?.stopFollowing();
          setOpen(value => !value);
        }}
        className={cn(
          lineClass,
          // The chevron takes the button's ink: muted at rest, the main ink on hover, keyboard focus and open.
          'group/fold cursor-pointer self-start text-subtle-foreground outline-hidden hover:text-foreground focus-visible:text-foreground aria-expanded:text-foreground',
          controlStateColorTransition,
          // The keyboard ring is an outline 8 px past the line's ends: a ring, never a fill.
          'before:pointer-events-none before:absolute before:-inset-x-2 before:inset-y-0 before:rounded-(--stream-ring-radius)',
          'focus-visible:before:outline-1 focus-visible:before:outline-border-focus focus-visible:before:outline-solid',
        )}
      >
        <FoldWords summary={summary} openable />
        {count > 1 && <span className="sr-only">{`, ${count} steps`}</span>}
        <FoldGlyph glyph={summary.glyph} />
        <Icon size="sm" className="-ms-1 shrink-0">
          <DisclosureChevron />
        </Icon>
      </button>
      {open && (
        <div
          id={bodyId}
          role="group"
          aria-label={label}
          data-fold-body
          className="flex min-w-0 flex-col divide-y divide-border overflow-hidden rounded-(--stream-fold-radius) border border-border"
        >
          {rows}
        </div>
      )}
    </div>
  );
}

export interface StepRowProps {
  /** The action, in the secondary ink: "Searched the web". */
  verb: string;
  /** What it was about and one fact of its result, in the muted ink. */
  subject?: string;
  fact?: string;
  numeric?: boolean;
  /** What the row opens: pairs in words, a tracker, `Code`. A row without it is plain text. */
  children?: ReactNode;
  /** Opened from the start. */
  defaultOpen?: boolean;
}

// A row's words answer its button's hover, keyboard focus and open state with ink.
const rowInk = cn(
  'group-hover/row:text-foreground group-focus-visible/row:text-foreground group-aria-expanded/row:text-foreground',
  controlStateColorTransition,
);

/**
 * A step in the opened fold: its action, then its subject and fact, the chevron at the row's end. Opened, its content
 * stands under it on the same left edge. Padding 12 × 16; no fill in any state.
 */
export function StepRow({ verb, subject, fact, numeric = false, children, defaultOpen = false }: StepRowProps) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  const scroller = useOptionalMessageScroller();
  const tail = [subject, fact].filter(Boolean).join(MIDDLE_DOT);
  // A row with nothing to show beyond its words is plain: no chevron, not a button.
  const openable = Children.toArray(children).length > 0;

  const words = (
    <span className="flex min-w-0 flex-1 items-baseline gap-2">
      <span className={cn(textStyle({ variant: 'body', tone: 'muted' }), 'shrink-0', openable && rowInk)}>{verb}</span>
      {tail && (
        <span
          className={cn(
            textStyle({ variant: 'body', tone: 'faint', truncate: true, numeric }),
            'min-w-0',
            openable && rowInk,
          )}
        >
          {tail}
        </span>
      )}
    </span>
  );

  const pad = 'px-(--stream-fold-row-inline) py-(--stream-fold-row-block)';

  if (!openable) {
    return (
      <div data-step-row className={cn('flex min-w-0 items-center gap-2', pad)}>
        {words}
      </div>
    );
  }

  return (
    <div data-step-row data-open={open || undefined} className="flex min-w-0 flex-col">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => {
          if (!open) scroller?.stopFollowing();
          setOpen(value => !value);
        }}
        className={cn(
          'group/row flex w-full min-w-0 cursor-pointer items-center gap-2 text-start text-subtle-foreground outline-hidden hover:text-foreground focus-visible:text-foreground aria-expanded:text-foreground',
          controlStateColorTransition,
          'focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-border-focus focus-visible:outline-solid',
          pad,
        )}
      >
        {words}
        <Icon size="sm">
          <DisclosureChevron />
        </Icon>
      </button>
      {open && (
        <div
          id={bodyId}
          role="region"
          aria-label={verb}
          className="flex min-w-0 flex-col gap-(--stream-fold-gap) px-(--stream-fold-row-inline) pb-(--stream-fold-row-block)"
        >
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Content that is the whole of an opened fold, at a row's padding: a scheduled run's prompt, or the details of a
 * fold's one step (its tracker or pairs, then `Code`), `fold-gap` apart as in an opened row.
 */
export function FoldBlock({ children }: { children: ReactNode }) {
  return (
    <div
      data-fold-block
      className="flex min-w-0 flex-col gap-(--stream-fold-gap) px-(--stream-fold-row-inline) py-(--stream-fold-row-block)"
    >
      {children}
    </div>
  );
}
