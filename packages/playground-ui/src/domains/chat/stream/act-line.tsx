import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { ActActions, ActButton, ActIconButton, ObjectLineLink, StateMark } from './act-block';
import type { DockRequest } from './dock';
import { countWords } from './dock-lines';
import {
  MIDDLE_DOT,
  SCHEDULE_ACTION_WORDS,
  STATE_WORDS,
  countdownFact,
  factText,
  openLineName,
  scheduleActions,
  scheduleFactList,
  scheduleFacts,
  scheduleShortFacts,
  sentence,
} from './model';
import type { ApprovalState, Fact, ScheduleActionSet, ScheduleControl, SchedulePlace } from './model';
import type { ScheduleHandlers, ScheduleView } from './schedule-block';
import { usePendingClick } from './use-pending-click';
import { Button } from '@/ds/components/Button/Button';
import { Txt } from '@/ds/components/Txt/Txt';
import { createCentralIcon } from '@/ds/icons/central/create-central-icon';
import { IconArrowRotateClockwise } from '@/ds/icons/central/IconArrowRotateClockwise';
import { IconPlay } from '@/ds/icons/central/IconPlay';
import { IconPlayCircle } from '@/ds/icons/central/IconPlayCircle';

/* ----------------------------------------------------------------------------------------------------------------
 * The Act line: one line for what lives on or waits for you, the same on the dock and as a tracker's header. The
 * state mark and word lead, then the facts, then the ↗ where the line is the way to the object's page; on the right
 * the actions: a labelled one when the object needs the person, then the object's pause / resume.
 * ---------------------------------------------------------------------------------------------------------------- */

/**
 * A fact's words. A live figure (the countdown, the cost) takes the main ink; the words
 * around it keep the line's ink, so on a link they step up on hover and the figure stays.
 */
function FactWords({ fact }: { fact: Fact }) {
  if (typeof fact === 'string') return fact;
  return fact.map((piece, at) =>
    piece.live ? (
      <span key={at} data-live-figure="" className="text-foreground">
        {piece.text}
      </span>
    ) : (
      <Fragment key={at}>{piece.text}</Fragment>
    ),
  );
}

/** A line's facts, joined by the middle dot (`FactWords`). `lead` opens with the dot, for facts after the state word. */
export function Facts({ facts, lead = false }: { facts: Fact[]; lead?: boolean }) {
  return (
    <>
      {lead && <span data-line-dot="">{MIDDLE_DOT.trimStart()}</span>}
      {facts.map((fact, index) => (
        <Fragment key={index}>
          {index > 0 && MIDDLE_DOT}
          <FactWords fact={fact} />
        </Fragment>
      ))}
    </>
  );
}

/**
 * How a line stands in a narrow place, under 480 (`stream-register.css`), which has no room for its whole sentence. What is not shown is always somewhere else on screen, and always in the line's text
 * for assistive technology.
 * - `state`: one row, the state alone ("Failed ↗"): the rest is in the tracker and on the object's page.
 * - `object`: one row, the state's mark and the object ("Delete notes.md"): a person has to know what they decide on,
 *   and the amber mark with Decline and Approve says that they have to. Only while the object stands whole beside the
 *   actions; otherwise `rows`.
 * - `facts`: one row, the state and the few facts that matter there (`short`), each whole or not at all.
 * - `rows`: two rows: the whole line, then the actions, right-aligned.
 */
export type NarrowLine = 'state' | 'object' | 'facts' | 'rows';

/** The line's width, followed while `measured`: what fits is read again at each one. */
function useLineWidth(ref: RefObject<HTMLElement | null>, measured: boolean): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const line = ref.current;
    if (!measured || !line || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(line);
    return () => observer.disconnect();
  }, [ref, measured]);
  return width;
}

/**
 * Whether the line's object stands whole beside its actions, so a decision is never asked on a cut name. Measured on
 * one row at each width and for each object, with and without a count; cut, the line keeps two rows until one changes.
 */
function useWholeObject(ref: RefObject<HTMLElement | null>, width: number, measured: boolean, object: string) {
  const [cutAt, setCutAt] = useState<string>();
  const key = `${width}:${object}`;
  const whole = cutAt !== key;
  useLayoutEffect(() => {
    const words = ref.current?.querySelector('[data-line-sentence]');
    if (!measured || !whole || !words) return;
    if (words.scrollWidth > words.clientWidth) setCutAt(key);
  }, [ref, measured, whole, key]);
  return whole;
}

/**
 * How many of the short facts stand whole on the line's one row; the rest are left out, so a figure is never cut and
 * the ↗ stays after the last word. Measured with all of them in place, at each width and for each shape of the words: a
 * countdown's tick, in tabular figures, changes neither.
 */
function useWholeFacts(ref: RefObject<HTMLElement | null>, width: number, facts: Fact[]): number {
  const [cut, setCut] = useState<{ key: string; kept: number }>();
  const key = `${width}:${facts.map(factText).join(MIDDLE_DOT).replace(/\d/g, '0')}`;
  const measured = cut?.key === key;
  const total = facts.length;
  useLayoutEffect(() => {
    const short = ref.current?.querySelector('[data-line-short]');
    if (measured || !short) return;
    const box = short.getBoundingClientRect();
    // A fact that does not fit wraps under the row, or, alone on it, runs past its end.
    const whole = [...short.children].findIndex(fact => {
      const { top, right } = fact.getBoundingClientRect();
      return top > box.top + box.height / 2 || right > box.right + 0.5;
    });
    if (whole >= 0) setCut({ key, kept: whole });
  }, [ref, measured, key]);
  return measured ? cut.kept : total;
}

const NO_FACTS: Fact[] = [];

/**
 * The line: the state, then the rest as one sentence, then the actions on the right. The sentence takes what room is
 * left and truncates from its end; the state word never does. Where the line names an object with a page (`link`), the
 * state and the sentence are the link to it, with a ↗ after the words that stays after the ellipsis; the right side
 * keeps only what acts on the object. The line says less, or takes a second row, in a narrow place
 * (`narrow`). Its row height is its place's (`--stream-line-row`: the dock's 40, a tracker header's 24).
 */
export function ActLine({
  lead,
  rest = [],
  numeric,
  link,
  count,
  actions,
  narrow,
  short = NO_FACTS,
}: {
  lead: ReactNode;
  rest?: Fact[];
  /** The sentence holds figures that change in place: tabular. */
  numeric?: boolean;
  /** The object's page and the link's name (`openLineName`). */
  link?: { href: string; name: string };
  /** Which of several the line shows, beside the actions that decide on it. */
  count?: ReactNode;
  actions?: ReactNode;
  /** What the line keeps in a narrow place; without it the sentence only truncates. */
  narrow?: NarrowLine;
  /** For `narrow: 'facts'`: the facts it keeps, the one that matters most first. */
  short?: Fact[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useLineWidth(ref, narrow === 'object' || narrow === 'facts');
  const object = `${count ? 'counted:' : ''}${rest.map(factText).join(MIDDLE_DOT)}`;
  const whole = useWholeObject(ref, width, narrow === 'object', object);
  const kept = useWholeFacts(ref, width, short);
  const words = (
    <>
      {lead}
      {rest.length > 0 && (
        // Inside the link the sentence takes the link's ink, which steps up on hover and focus.
        <Txt
          as="span"
          variant="body"
          tone={link ? undefined : 'muted'}
          truncate
          numeric={numeric}
          data-line-sentence=""
          className="min-w-0"
        >
          <Facts facts={rest} lead />
        </Txt>
      )}
      {narrow === 'facts' &&
        kept > 0 && (
          // The sentence beside it is what assistive technology reads.
          <Txt
            as="span"
            variant="body"
            tone={link ? undefined : 'muted'}
            numeric
            aria-hidden
            data-line-short=""
            className="hidden"
          >
            {short.slice(0, kept).map((fact, index) => (
              <span key={index} className="shrink-0 whitespace-pre">
                {index === 0 ? MIDDLE_DOT.trimStart() : MIDDLE_DOT}
                <FactWords fact={fact} />
              </span>
            ))}
          </Txt>
        )}
    </>
  );
  return (
    <div
      ref={ref}
      data-act-line
      data-line-narrow={narrow === 'object' && !whole ? 'rows' : narrow}
      className="flex min-h-(--stream-line-row) min-w-0 items-center gap-3"
    >
      <span data-line-words className="flex min-w-0 flex-1 items-center gap-1">
        {link ? (
          <ObjectLineLink href={link.href} name={link.name} data-line-link="">
            {words}
          </ObjectLineLink>
        ) : (
          words
        )}
      </span>
      {count}
      {actions}
    </div>
  );
}

/**
 * Which of the waiting requests the line shows, "1 of 3"; on one row in a narrow place, where every pixel goes to the
 * object's name, "1/3". Assistive technology hears "1 of 3" in both.
 */
function LineCount({ place, total }: NonNullable<DockRequest['count']>) {
  return (
    <Txt as="span" variant="body" tone="muted" wrap="nowrap" numeric data-line-count="" className="relative shrink-0">
      <span data-count="words">{countWords({ place, total })}</span>
      <span aria-hidden data-count="short" className="hidden">
        {place}/{total}
      </span>
    </Txt>
  );
}

/* --- A schedule's actions --------------------------------------------------------------------------------------- */

/** The actions `scheduleActions` gives a schedule at `place`, from the handlers the host passes. */
function scheduleActionSet(
  schedule: ScheduleView,
  place: SchedulePlace,
  { onRun }: ScheduleHandlers,
): ScheduleActionSet {
  return scheduleActions(schedule, { place, canRun: Boolean(onRun) });
}

/**
 * Pause, drawn on Central's optical inset (2, the set's smaller rung) with its line weight kept. Central's two outlined
 * bars are nearly solid at 18 px: 82 px² of ink against 59 for Resume's play and 59–64 for the composer's icons, so it
 * read a size larger than its neighbours; inset, it carries 70 px² in a 10.5 × 11.75 box, and the pair reads as one
 * size (a play's point carries less than its box). Central's `IconPause` also draws today's Studio (workflows, runs),
 * so the inset is the stream's own.
 */
const IconPauseInset = createCentralIcon(
  'IconPause',
  () => (
    <>
      <path
        d="M5 6C5 4.89543 5.89543 4 7 4C8.10457 4 9 4.89543 9 6V18C9 19.1046 8.10457 20 7 20C5.89543 20 5 19.1046 5 18V6Z"
        stroke="currentColor"
        strokeWidth="2.3333"
      />
      <path
        d="M15 6C15 4.89543 15.8954 4 17 4C18.1046 4 19 4.89543 19 6V18C19 19.1046 18.1046 20 17 20C15.8954 20 15 19.1046 15 18V6Z"
        stroke="currentColor"
        strokeWidth="2.3333"
      />
    </>
  ),
  2,
);

/**
 * Pause or resume, one schedule or all of the dock's: one slot, the last in its row, so it keeps its x whatever labelled
 * action stands before it. `label` and `name` as on `ActIconButton`. On the dock its tooltip opens down,
 * over the composer's text: above it are the request's Decline and Approve.
 */
export function PauseControl({
  action,
  onClick,
  place,
  label = SCHEDULE_ACTION_WORDS[action],
  name,
}: {
  action: ScheduleControl;
  place: SchedulePlace;
  onClick: () => unknown;
  label?: string;
  name?: string;
}) {
  return (
    <ActIconButton onClick={onClick} label={label} name={name} tooltipSide={place === 'dock' ? 'bottom' : undefined}>
      {action === 'pause' ? <IconPauseInset /> : <IconPlay />}
    </ActIconButton>
  );
}

/** A schedule's one icon control, its glyph following the server's status. None where the host passes no handler for it. */
export function SchedulePauseButton({
  set,
  place,
  onPause,
  onResume,
}: { set: ScheduleActionSet; place: SchedulePlace } & Pick<ScheduleHandlers, 'onPause' | 'onResume'>) {
  const onClick = set.control === 'pause' ? onPause : onResume;
  return set.control && onClick ? <PauseControl action={set.control} place={place} onClick={onClick} /> : null;
}

/** Whether `SchedulePauseButton` draws anything for this set and these handlers. */
function hasControl(set: ScheduleActionSet, { onPause, onResume }: ScheduleHandlers): boolean {
  return Boolean((set.control === 'pause' && onPause) || (set.control === 'resume' && onResume));
}

/**
 * The labelled manual run: Run again after a failed run, Run now on the schedule's page; Mastra's default button (the
 * primary one stays Approve's). It shows Mastra's loading state while the request is out and, after it, for as long
 * as the schedule says a run is starting (`set.running`, from the host: until the server records the run), so every
 * place that shows the schedule shows the run starting, whichever was pressed. Its glyph (retry for Run again, a
 * circled play for Run now, apart from Resume's bare play) is where the loader stands, so the button keeps its width
 * and nothing beside it moves.
 */
export function ScheduleRunButton({ set, onRun }: { set: ScheduleActionSet; onRun?: () => unknown }) {
  const { waiting, run } = usePendingClick(onRun ?? (() => undefined));
  if (!set.run || !onRun) return null;
  return (
    <Button
      size="sm"
      icon={set.run === 'run-again' ? <IconArrowRotateClockwise /> : <IconPlayCircle />}
      onClick={run}
      loading={waiting || set.running}
      // The label takes the stream's floor, 14 (`stream-register.css`), as every labelled action does.
      data-stream-action=""
    >
      {SCHEDULE_ACTION_WORDS[set.run]}
    </Button>
  );
}

/**
 * A schedule's actions on its running, by meaning: the labelled manual run only when it needs the person (or, on its
 * page, Run now), then pause / resume. The schedule line and the schedule's page draw them through this. The way to
 * its page is not here: it is the line that names it.
 */
export function ScheduleActs({
  schedule,
  place,
  className,
  ...handlers
}: { schedule: ScheduleView; place: SchedulePlace; className?: string } & ScheduleHandlers) {
  const set = scheduleActionSet(schedule, place, handlers);
  return (
    <ActActions
      className={className}
      main={set.run && handlers.onRun && <ScheduleRunButton set={set} onRun={handlers.onRun} />}
      objects={
        hasControl(set, handlers) && (
          <SchedulePauseButton set={set} place={place} onPause={handlers.onPause} onResume={handlers.onResume} />
        )
      }
    />
  );
}

/* --- The lines ---------------------------------------------------------------------------------------------------- */

/**
 * A schedule's line: its state, its cadence and, on the dock, the rest of its facts ("Running · every minute · next in
 * 42s · 2 runs · $0.25 so far ↗"). As a tracker's header it says the state and the cadence only ("Running · every
 * minute ↗"): the tracker's meta line says the rest, so nothing is said twice. The line is the link to the schedule's
 * page; its name leaves the countdown out (it ticks every second), so it changes only when the schedule does.
 * In a narrow place the dock says the cost, then the countdown (`scheduleShortFacts`); with Run again there it keeps the state alone, as the tracker says the rest; the tracker keeps its
 * cadence on a row of its own, as nothing else in the tracker says it.
 */
export function ScheduleLine({
  schedule,
  place,
  ...handlers
}: {
  schedule: ScheduleView;
  place: Extract<SchedulePlace, 'dock' | 'tracker'>;
} & ScheduleHandlers) {
  const set = scheduleActionSet(schedule, place, handlers);
  const { state, cadence, secondsLeft } = schedule;
  const onDock = place === 'dock';
  const next = state === 'running' && secondsLeft !== undefined && countdownFact('next', secondsLeft);
  const facts = onDock ? scheduleFactList(next, schedule) : [];
  // Its reason is words, which truncate: only a line of figures takes the short form.
  const calm = onDock && schedule.failure === undefined;
  const name = openLineName(
    'schedule',
    sentence(STATE_WORDS[state], cadence, onDock && scheduleFacts(undefined, schedule)),
  );
  return (
    <ActLine
      lead={<StateMark state={state} />}
      rest={[cadence, ...facts]}
      numeric
      link={set.href ? { href: set.href, name } : undefined}
      narrow={set.run && handlers.onRun ? (onDock ? 'state' : 'rows') : calm ? 'facts' : undefined}
      short={calm ? scheduleShortFacts(next, schedule) : undefined}
      actions={<ScheduleActs schedule={schedule} place={place} {...handlers} />}
    />
  );
}

/**
 * A call waiting for a person, as a line: "Approval required · Delete notes.md", Decline then Approve on the right
 * (the primary is Approve's); in a narrow place the object leads (`NarrowLine`). Once decided it is the record: "Approved · Delete notes.md", no actions. It has no page,
 * so it is not a link.
 */
export function ApprovalLine({
  title,
  state,
  count,
  onApprove,
  onDecline,
  disabled = false,
}: {
  title: string;
  state: ApprovalState;
  /** Its place among the requests that wait, when there are several. */
  count?: DockRequest['count'];
  onApprove?: () => unknown;
  onDecline?: () => unknown;
  /** The chat is busy and cannot take the decision yet. */
  disabled?: boolean;
}) {
  const waiting = state === 'approval' && Boolean(onApprove || onDecline);
  return (
    <ActLine
      lead={<StateMark state={state} />}
      rest={[title]}
      count={count && <LineCount {...count} />}
      narrow={waiting ? 'object' : undefined}
      actions={
        waiting && (
          <ActActions
            main={
              <>
                {onDecline && (
                  <ActButton onClick={onDecline} disabled={disabled}>
                    Decline
                  </ActButton>
                )}
                {onApprove && (
                  <ActButton onClick={onApprove} disabled={disabled} primary>
                    Approve
                  </ActButton>
                )}
              </>
            }
          />
        )
      }
    />
  );
}
