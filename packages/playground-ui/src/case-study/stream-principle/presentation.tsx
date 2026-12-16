import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { useReadings } from './measure';
import type { Reader } from './measure';
import { StreamRegister } from '@/domains/chat/stream/stream-register';
import { Button } from '@/ds/components/Button/Button';
import { CardContent, CardLink, CardTitle } from '@/ds/components/Card/Card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/ds/components/Collapsible/collapsible';
import { DisclosureChevron } from '@/ds/components/DisclosureChevron';
import { TooltipProvider } from '@/ds/components/Tooltip/tooltip';
import { Txt } from '@/ds/components/Txt/Txt';
import { IconChevronLeftMedium } from '@/ds/icons/central/IconChevronLeftMedium';
import { IconChevronRightMedium } from '@/ds/icons/central/IconChevronRightMedium';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * The case study's page parts. A page shows the produced UI first: a title and one sentence, then numbered sections,
 * each a decision stated as a sentence over one specimen on a stage and one quiet line under it. Values appear only
 * where they are the subject (Foundations), read from the live stylesheet; measurements wait behind a disclosure.
 * ---------------------------------------------------------------------------------------------------------------- */

/**
 * A page: on the rail's colour, so a stage (the app's page colour, with its edge) reads as a window onto Studio. The
 * header states what the page is for; sections stack 64 apart, one left edge for heads, stages and captions.
 */
export function CasePage({
  kicker,
  title,
  lede,
  pageRef,
  children,
}: {
  kicker: string;
  title: string;
  lede: ReactNode;
  pageRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  return (
    <TooltipProvider>
      <main ref={pageRef} data-case-page className="min-h-dvh min-w-0 bg-sidebar">
        {/* The page's one measure: every block (header, section heads, stages, pairs, tables, cards) takes this column,
            centred, so every left and right edge is the column's. Fluid below it. */}
        <div className="mx-auto flex max-w-[calc(64rem+4rem)] min-w-0 flex-col gap-16 px-4 py-12 sm:px-8 sm:py-16">
          <header className="flex max-w-180 flex-col gap-3">
            <Txt variant="body" tone="muted">
              {kicker}
            </Txt>
            <Txt as="h1" variant="hero" wrap="balance">
              {title}
            </Txt>
            <Txt variant="lead" tone="muted" wrap="pretty">
              {lede}
            </Txt>
          </header>
          {children}
        </div>
      </main>
    </TooltipProvider>
  );
}

/**
 * A section: its number and the decision it shows, as a sentence. A section without a number is a part of the
 * Overview (its table, its rules, its pages), named by a heading.
 */
export function Section({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number?: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-6">
      <div className="flex max-w-200 min-w-0 items-baseline gap-3">
        {number !== undefined && (
          <Txt as="span" variant="display" tone="faint" numeric aria-hidden>
            {String(number).padStart(2, '0')}
          </Txt>
        )}
        <Txt as="h2" id={id} variant="display" wrap="balance">
          {title}
        </Txt>
      </div>
      {children}
    </section>
  );
}

/**
 * The stage a specimen stands on: the app's page colour with its edge, roomy padding, the page's full measure. `column`
 * holds a stream specimen to the stream's column (720), centred as the chat centres it; `chat` is Studio's whole chat,
 * which centres that column in a side room of its own.
 */
export function Stage({
  name,
  width = 'column',
  children,
}: {
  /** Names the stage for the page's measurements (`[data-stage="…"]`). */
  name: string;
  width?: 'column' | 'chat';
  children: ReactNode;
}) {
  return (
    <div data-stage={name} className="w-full min-w-0 rounded-card border border-border bg-background p-4 sm:p-8">
      {width === 'column' ? <div className="mx-auto w-full max-w-180 min-w-0">{children}</div> : children}
    </div>
  );
}

/** The one quiet line under a specimen: body, muted, left on the stage's edge. `action` stands at its end. */
export function Quiet({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <figcaption className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-2">
      <Txt variant="body" tone="muted" wrap="pretty">
        {children}
      </Txt>
      {action}
    </figcaption>
  );
}

/** A specimen on its stage with its one quiet line. */
export function Figure({ stage, caption, action }: { stage: ReactNode; caption: ReactNode; action?: ReactNode }) {
  return (
    <figure className="flex w-full min-w-0 flex-col gap-3">
      {stage}
      <Quiet action={action}>{caption}</Quiet>
    </figure>
  );
}

/**
 * Two specimens of one decision, each named under its stage: the measure split in two from `lg` up, top-aligned, each
 * stage as tall as its specimen with its name right under it, so a shorter one leaves no room inside its stage.
 */
export function Pair({ children }: { children: ReactNode }) {
  return <div className="grid min-w-0 items-start gap-8 lg:grid-cols-2 lg:gap-6">{children}</div>;
}

/**
 * A specimen and its values under it: on the measure, a table beside the specimen would hold the stream under its
 * real 720, so the table takes the full width under the caption instead.
 */
export function Beside({ figure, values }: { figure: ReactNode; values: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-8">
      {figure}
      {values}
    </div>
  );
}

/* --- Values ------------------------------------------------------------------------------------------------------ */

/** A cell: what the page shows as written, or what a reader reads from the live stylesheet. */
export type ValueCell = ReactNode | { read: Reader };

const isRead = (cell: ValueCell): cell is { read: Reader } =>
  typeof cell === 'object' && cell !== null && 'read' in cell && typeof cell.read === 'function';

export interface ValueRow {
  key: string;
  /** Drawn with the row's own variable, so the picture is the value. */
  swatch?: ReactNode;
  /** The token, in mono. */
  token: ReactNode;
  value: ValueCell;
  /** What it is for, in a few words. */
  use: ReactNode;
}

/**
 * Tokens with their values and what each is for. The values are read inside the register, where its variables live,
 * so each is what the parts resolve; nothing is typed in. Narrow, each row stacks its use under its token and value.
 */
export function ValueTable({ label, rows }: { label: string; rows: ValueRow[] }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const readers = Object.fromEntries(
    rows.flatMap(row => (isRead(row.value) ? [[row.key, row.value.read] as const] : [])),
  );
  const readings = useReadings(rootRef, readers);
  return (
    <StreamRegister ref={rootRef} className="@container/values">
      <div role="table" aria-label={label} className="flex min-w-0 flex-col">
        <div role="row" className="sr-only">
          <span role="columnheader">Token</span>
          <span role="columnheader">Value</span>
          <span role="columnheader">For</span>
        </div>
        {rows.map(row => (
          <div
            key={row.key}
            role="row"
            data-value-row={row.key}
            className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-border py-3 first:border-t @lg/values:grid-cols-[minmax(0,16rem)_8rem_minmax(0,1fr)]"
          >
            <span role="cell" className="flex min-w-0 items-center gap-3">
              {row.swatch && (
                <span aria-hidden className="flex size-10 shrink-0 items-center justify-center">
                  {row.swatch}
                </span>
              )}
              <Txt as="span" variant="body" font="mono" tone="muted" wrap="anywhere">
                {row.token}
              </Txt>
            </span>
            <Txt as="span" role="cell" variant="body" numeric data-value>
              {isRead(row.value) ? readings[row.key] || '–' : row.value}
            </Txt>
            <Txt as="span" role="cell" variant="body" tone="muted" className="col-span-full @lg/values:col-span-1">
              {row.use}
            </Txt>
          </div>
        ))}
      </div>
    </StreamRegister>
  );
}

/* --- Overview parts ---------------------------------------------------------------------------------------------- */

/** A row of the Overview's table: one voice, what it is, how it looks, what a person does with it. */
export interface VoiceRow {
  name: string;
  what: ReactNode;
  looks: ReactNode;
  does: ReactNode;
}

const VOICE_COLUMNS = ['Voice', 'What it is', 'How it looks', 'What you do with it'] as const;

/** The three voices side by side: a table where it fits, each row stacked with its cells named before. */
export function VoiceTable({ rows }: { rows: VoiceRow[] }) {
  const grid = 'grid min-w-0 gap-x-6 gap-y-3 @3xl/voices:grid-cols-[8rem_repeat(3,minmax(0,1fr))]';
  return (
    <div className="@container/voices rounded-card border border-border bg-background">
      <div role="table" aria-label="What each voice is for" className="flex min-w-0 flex-col">
        <div role="row" className={cn(grid, 'hidden border-b border-border px-6 py-4 @3xl/voices:grid')}>
          {VOICE_COLUMNS.map(column => (
            <Txt key={column} as="span" role="columnheader" variant="body" tone="muted">
              {column}
            </Txt>
          ))}
        </div>
        {rows.map(row => (
          <div key={row.name} role="row" className={cn(grid, 'border-b border-border p-6 last:border-b-0')}>
            <Txt as="span" role="rowheader" variant="heading">
              {row.name}
            </Txt>
            {[row.what, row.looks, row.does].map((cell, index) => (
              <span key={VOICE_COLUMNS[index + 1]} role="cell" className="flex min-w-0 flex-col gap-1">
                <Txt as="span" variant="body" tone="faint" aria-hidden className="@3xl/voices:hidden">
                  {VOICE_COLUMNS[index + 1]}
                </Txt>
                <Txt as="span" variant="body" wrap="pretty">
                  {cell}
                </Txt>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Three rules, a title and one sentence each, three across where they fit. */
export function Rules({ rules }: { rules: { title: string; body: ReactNode }[] }) {
  return (
    <ol aria-label="Three rules" className="grid min-w-0 gap-4 md:grid-cols-3">
      {rules.map((rule, index) => (
        <li
          key={rule.title}
          className="flex min-w-0 flex-col gap-3 rounded-card border border-border bg-background p-6"
        >
          <Txt as="span" variant="body" tone="faint" numeric aria-hidden>
            {String(index + 1).padStart(2, '0')}
          </Txt>
          <Txt as="h3" variant="heading">
            {rule.title}
          </Txt>
          <Txt variant="body" tone="muted" wrap="pretty">
            {rule.body}
          </Txt>
        </li>
      ))}
    </ol>
  );
}

/**
 * Links to the collection's other pages, each saying why to open it. `id` is the page's story id; Storybook builds it
 * from the title and the story's export name.
 */
export function PageCards({ pages }: { pages: { id: string; name: string; why: ReactNode }[] }) {
  return (
    <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {pages.map(page => (
        <CardLink key={page.id} href={`/?path=/story/${page.id}`} target="_top" className="h-full">
          <CardContent>
            <CardTitle>{page.name}</CardTitle>
            <Txt variant="body" tone="muted" wrap="pretty">
              {page.why}
            </Txt>
          </CardContent>
        </CardLink>
      ))}
    </div>
  );
}

/* --- Controls ---------------------------------------------------------------------------------------------------- */

/** Back and forward through a few moments: "3 of 9 · Running". The only control on a page that changes a specimen. */
export function Stepper({
  label,
  steps,
  index,
  onIndex,
}: {
  label: string;
  steps: readonly string[];
  index: number;
  onIndex: (index: number) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center gap-2">
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Previous moment"
        onClick={() => onIndex(index - 1)}
        disabled={index === 0}
      >
        <IconChevronLeftMedium />
      </Button>
      <span aria-live="polite" className="flex min-w-0 items-baseline gap-2">
        <Txt as="span" variant="body" tone="faint" numeric wrap="nowrap">
          {`${index + 1} of ${steps.length}`}
        </Txt>
        <Txt as="span" variant="body" wrap="nowrap">
          {steps[index]}
        </Txt>
      </span>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Next moment"
        onClick={() => onIndex(index + 1)}
        disabled={index === steps.length - 1}
      >
        <IconChevronRightMedium />
      </Button>
    </div>
  );
}

/* --- Measured ---------------------------------------------------------------------------------------------------- */

export interface Reading {
  name: string;
  read: Reader;
}

/**
 * The page's measurements, for the engineer who wants them: closed by default. Open, each reading is taken from the
 * specimens on the page (computed styles, register variables, distances between parts) and kept current.
 */
export function Measured({ pageRef, readings }: { pageRef: RefObject<HTMLElement | null>; readings: Reading[] }) {
  return (
    <div className="min-w-0 border-t border-border pt-6">
      <Collapsible>
        <CollapsibleTrigger variant="body" tone="muted">
          <DisclosureChevron />
          Measured on this page
        </CollapsibleTrigger>
        <CollapsibleContent gap="blocks">
          <MeasuredRows pageRef={pageRef} readings={readings} />
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

function MeasuredRows({ pageRef, readings }: { pageRef: RefObject<HTMLElement | null>; readings: Reading[] }) {
  const values = useReadings(pageRef, Object.fromEntries(readings.map(reading => [reading.name, reading.read])));
  return (
    <div role="table" aria-label="Measured on this page" className="flex max-w-200 min-w-0 flex-col">
      {readings.map(reading => (
        <div
          key={reading.name}
          role="row"
          data-measured-row
          className="grid min-w-0 gap-x-6 gap-y-1 border-b border-border py-2 sm:grid-cols-[16rem_minmax(0,1fr)]"
        >
          <Txt as="span" role="rowheader" variant="body" tone="muted">
            {reading.name}
          </Txt>
          <Txt as="span" role="cell" variant="body" numeric wrap="anywhere" data-reading>
            {values[reading.name] || '–'}
          </Txt>
        </div>
      ))}
    </div>
  );
}

/**
 * Mounts its children once they near the screen. A fold that waits for a person scrolls itself into view when it
 * mounts; out of sight on load, that would pull the whole page down to it.
 */
export function WhenNear({ minHeight, children }: { minHeight: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || near) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) setNear(true);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [near]);
  return (
    <div ref={ref} className="min-w-0" style={near ? undefined : { minHeight }}>
      {near && children}
    </div>
  );
}
