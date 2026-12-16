import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CopyTextButton } from './act-block';
import { MIDDLE_DOT, sentence } from './model';
import type { DetailPair, DetailValue, SearchHit } from './step-pairs';
import { Code } from '@/ds/components/Code/code';
import { DisclosureChevron } from '@/ds/components/DisclosureChevron/disclosure-chevron';
import { useOptionalMessageScroller } from '@/ds/components/MessageScroller';
import { textStyle } from '@/ds/primitives/text';
import { controlStateColorTransition, focusRing } from '@/ds/primitives/transitions';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * What an opened step shows: label–value pairs in words, each label over its value, then `Code`, which opens the
 * arguments and the result as code on plates. Everything stands on the row's one left edge.
 * ---------------------------------------------------------------------------------------------------------------- */

const labelInk = textStyle({ variant: 'body', tone: 'faint' });
const valueInk = textStyle({ variant: 'body', tone: 'muted' });

/** "Show more", "Show 7 more": a quiet text button that answers with ink. */
function MoreButton({
  expanded,
  controls,
  more = 'Show more',
  onToggle,
}: {
  expanded: boolean;
  controls: string;
  more?: string;
  onToggle: () => void;
}) {
  const scroller = useOptionalMessageScroller();
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={() => {
        // It grows only downward: the stream stops following its end, so nothing above moves.
        if (!expanded) scroller?.stopFollowing();
        onToggle();
      }}
      className={cn(
        textStyle({ variant: 'body', tone: 'faint' }),
        'cursor-pointer self-start rounded-(--stream-link-ring-radius) hover:text-foreground',
        controlStateColorTransition,
        focusRing,
      )}
    >
      {expanded ? 'Show less' : more}
    </button>
  );
}

/**
 * A body clipped to 8 of its own lines, with "Show more" when it runs past them; opened, it scrolls inside 320 and
 * the keyboard reaches it.
 */
export function Clipped({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const bodyId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  // Measured while clipped: the toggle shows only when the body runs past its 8 lines.
  useEffect(() => {
    const body = bodyRef.current;
    if (!body || expanded) return;
    const measure = () => setOverflows(body.scrollHeight > body.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [expanded, children]);

  return (
    <div className="flex min-w-0 flex-col gap-(--stream-gap-attach)">
      <div
        id={bodyId}
        ref={bodyRef}
        data-stream-well-body={expanded ? 'expanded' : 'clipped'}
        tabIndex={expanded ? 0 : undefined}
        role={expanded ? 'region' : undefined}
        aria-label={expanded ? `${label}, full` : undefined}
        className={cn('min-w-0 rounded-(--stream-link-ring-radius) text-body', focusRing, className)}
      >
        {children}
      </div>
      {(overflows || expanded) && (
        <MoreButton expanded={expanded} controls={bodyId} onToggle={() => setExpanded(value => !value)} />
      )}
    </div>
  );
}

/** How many of a search's results show before "Show N more". */
const HITS_SHOWN = 2;

/**
 * A result's words as one flowing item: the title in the secondary ink, then " · " and the domain in the muted ink,
 * wrapping to two lines at most. The domain is never what the clamp takes: where the flow would run past two lines,
 * the item lays out long (`data-long`) and the domain floats to the end of the second line, after a spacer one line
 * tall, so the title clamps with its ellipsis right before it. The flow is measured at each width; long, it stays long
 * until the width or the words change.
 */
function HitWords({ title, domain, link }: { title: string; domain?: string; link: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const widthRef = useRef(0);
  const [width, setWidth] = useState(0);
  const [long, setLong] = useState(false);

  // A new width lays the item out in the flow again, to be measured there.
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry?.contentRect.width ?? 0);
      if (next === widthRef.current) return;
      widthRef.current = next;
      setLong(false);
      setWidth(next);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // Measured in the flow: the domain on a third line means the item lays out long.
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || long || !domain) return;
    if (box.scrollHeight > box.clientHeight + 1) setLong(true);
  }, [long, width, title, domain]);

  const domainWords = domain && (
    <span data-hit-domain="" className={cn(labelInk, long ? 'float-right clear-right ps-1' : 'whitespace-nowrap')}>
      {long ? `${MIDDLE_DOT.trimStart()}${domain}` : `${MIDDLE_DOT}${domain}`}
    </span>
  );
  return (
    <span ref={ref} data-long={long || undefined} className="line-clamp-2 wrap-anywhere">
      {long && <span aria-hidden className="float-right h-lh" />}
      {long && domainWords}
      <span
        data-hit-title=""
        className={cn(valueInk, link && 'group-hover/hit:text-foreground group-focus-visible/hit:text-foreground')}
      >
        {title}
      </span>
      {!long && domainWords}
    </span>
  );
}

/**
 * A search's results, one flowing item each (`HitWords`), the whole item the link to the page, 8 apart; "Show N more"
 * is the list's last line. The count stands on the pair's label ("Results · 9").
 */
function SearchResults({ hits }: { hits: SearchHit[] }) {
  const listId = useId();
  const [all, setAll] = useState(false);
  if (hits.length === 0) return null;
  const shown = all ? hits : hits.slice(0, HITS_SHOWN);
  const hidden = hits.length - HITS_SHOWN;
  return (
    <div className="flex min-w-0 flex-col gap-(--stream-gap-attach)">
      <ul id={listId} className="flex min-w-0 flex-col gap-(--stream-gap-attach)">
        {shown.map((hit, index) => (
          <li key={`${hit.url ?? hit.title}:${index}`} className="flex min-w-0 flex-col">
            {hit.url ? (
              <a
                href={hit.url}
                target="_blank"
                rel="noreferrer"
                data-stream-hit
                className={cn(
                  'group/hit flex min-w-0 flex-col rounded-(--stream-link-ring-radius)',
                  controlStateColorTransition,
                  focusRing,
                )}
              >
                <HitWords title={hit.title} domain={hit.domain} link />
              </a>
            ) : (
              <div data-stream-hit className="flex min-w-0 flex-col">
                <HitWords title={hit.title} domain={hit.domain} link={false} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <MoreButton
          expanded={all}
          controls={listId}
          more={`Show ${hidden} more`}
          onToggle={() => setAll(value => !value)}
        />
      )}
    </div>
  );
}

function Value({ label, value }: { label: string; value: DetailValue }) {
  switch (value.kind) {
    case 'text':
      return (
        <Clipped label={label}>
          <p className={cn(valueInk, 'wrap-anywhere whitespace-pre-wrap')}>{value.text}</p>
        </Clipped>
      );
    case 'code':
      // A nested or long value is code: on a plate, as under `Code`, wrapped and clipped to 8 lines.
      return (
        <div data-stream-plate className="min-w-0">
          <Clipped label={label}>
            <Code code={value.text} overflow="wrap" />
          </Clipped>
        </div>
      );
    case 'results':
      return <SearchResults hits={value.hits} />;
  }
}

/** A pair's label; a count belongs to it ("Results · 9"). */
function pairLabel({ label, value }: DetailPair): string {
  return value.kind === 'results' ? sentence(label, String(value.count)) : label;
}

/** A pair whose value is already drawn: a text, a link, a chip. */
export interface ShownPair {
  label: string;
  value: ReactNode;
}

/**
 * Label–value pairs, one column: each label on its own line in the muted ink, its value under it at the same left
 * edge, full width, in the secondary ink. Label → value 4, pair → pair the fold's 12. The one markup for every pair
 * list in the register, a step's details and an object's page alike.
 */
export function PairList({ pairs }: { pairs: ShownPair[] }) {
  if (pairs.length === 0) return null;
  return (
    <dl data-stream-pairs className="flex min-w-0 flex-col gap-(--stream-fold-gap)">
      {pairs.map((pair, index) => (
        <div key={`${pair.label}:${index}`} className="flex min-w-0 flex-col gap-(--stream-detail-label-gap)">
          <dt className={cn(labelInk, 'wrap-anywhere tabular-nums')}>{pair.label}</dt>
          <dd className={cn(valueInk, 'min-w-0')}>{pair.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A step's details: its pairs in words, each value drawn by its kind. */
export function DetailPairs({ pairs }: { pairs: DetailPair[] }) {
  return (
    <PairList
      pairs={pairs.map(pair => ({ label: pairLabel(pair), value: <Value label={pair.label} value={pair.value} /> }))}
    />
  );
}

/** Text that is the whole of an opened row: a scheduled run's prompt, the agent's thinking. */
export function DetailText({ label, text }: { label: string; text: string }) {
  return (
    <Clipped label={label}>
      <p className={cn(valueInk, 'wrap-anywhere whitespace-pre-wrap')}>{text}</p>
    </Clipped>
  );
}

/* --- Code --------------------------------------------------------------------------------------------------------- */

export interface CodeSection {
  /** "Arguments", "Result". */
  label: string;
  value: unknown;
}

function json(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
}

/**
 * One section of `Code` on its own plate (`data-stream-plate`: the register's lightest box for code inside the fold):
 * its label in the muted ink (`faint`) with the copy button at the top right, the code, then "Show more", all inside
 * the plate.
 */
function CodePlate({ label, value }: CodeSection) {
  const code = json(value);
  return (
    <section aria-label={label} data-stream-plate className="flex min-w-0 flex-col gap-(--stream-gap-attach)">
      <div className="flex h-5 min-w-0 items-center justify-between gap-2">
        <span className={labelInk}>{label}</span>
        {/* A 28 px button on the 20 px label line overhangs it by 4 each side, so the line keeps its height. */}
        <CopyTextButton
          text={code}
          label={`Copy ${label.toLowerCase()}`}
          copied={`${label} copied`}
          className="-my-1"
        />
      </div>
      <Clipped label={label}>
        {/* No size of its own: code takes the section's 14/20. */}
        <Code code={code} lang="json" overflow="wrap" />
      </Clipped>
    </section>
  );
}

/**
 * The step's data as written, behind a header row, `Code ⌄`, at the bottom of an opened step: each section a plate of
 * code in Mastra's syntax colours, 8 lines with "Show more"; copy copies the JSON. Plates stack `attach` apart.
 */
export function StepCode({ sections }: { sections: CodeSection[] }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const scroller = useOptionalMessageScroller();
  if (sections.length === 0) return null;
  return (
    <div data-stream-code data-open={open || undefined} className="flex min-w-0 flex-col gap-(--stream-fold-gap)">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => {
          if (!open) scroller?.stopFollowing();
          setOpen(value => !value);
        }}
        className={cn(
          labelInk,
          'flex h-5 cursor-pointer items-center gap-1 self-start rounded-(--stream-link-ring-radius) hover:text-foreground aria-expanded:text-foreground',
          controlStateColorTransition,
          focusRing,
        )}
      >
        Code
        <DisclosureChevron className="size-icon-sm" />
      </button>
      {open && (
        <div id={bodyId} role="group" aria-label="Code" className="flex min-w-0 flex-col gap-(--stream-gap-attach)">
          {sections.map(section => (
            <CodePlate key={section.label} {...section} />
          ))}
        </div>
      )}
    </div>
  );
}
