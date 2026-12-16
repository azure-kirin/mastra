import { useRef } from 'react';
import { answerParagraph, moment, onlyCall, toolCallIdOf } from './fixtures/moments';
import { ASK_PRICE, FIRST_REPLY, FIRST_RUN_REPLY, FIRST_RUN_SIGNAL } from './fixtures/spcx-thread';
import { find, px, radius, smallestText, variable, weightOf } from './measure';
import { Beside, CasePage, Figure, Measured, Section, Stage, ValueTable } from './presentation';
import type { Reading, ValueRow } from './presentation';
import { SheetStream, SheetThread } from './sheet-chat';
import { OpenedStream } from './specimens';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * Foundations: what the stream is drawn with. Each section is the stream itself with the values it uses beside it,
 * every value read from the register's variables as the parts resolve them, every swatch drawn with the variable.
 * ---------------------------------------------------------------------------------------------------------------- */

/** The first turn, its answer cut to the paragraph that names the schedule. */
const SHORT_REPLY = answerParagraph(FIRST_REPLY, 'Its ID is', { steps: true });
const SHORT_TURN = moment('short-turn', [ASK_PRICE, SHORT_REPLY]);
/** That turn, then the first scheduled run, each answer one paragraph. */
const SCHEDULED_TURN = moment('scheduled-turn', [
  ASK_PRICE,
  SHORT_REPLY,
  FIRST_RUN_SIGNAL,
  answerParagraph(FIRST_RUN_REPLY, '4:00 PM ET close', { steps: true }),
]);
/** The step that started the schedule, alone: its tracker, and its code on plates. */
const SCHEDULE_STEP = moment('schedule-step', [
  ASK_PRICE,
  onlyCall(FIRST_REPLY, toolCallIdOf(FIRST_REPLY, 'start_schedule')),
]);
/** The exchange alone, short enough for the chat to show your message, the answer and the composer together. */
const SHORT_EXCHANGE = moment('short-exchange', [ASK_PRICE, answerParagraph(FIRST_REPLY, 'Its ID is')]);
const FOLD_LINE = ['[data-trace-fold] > button'];
const FOLD_AND_CODE = ['[data-trace-fold] > button', '[data-stream-code] > button'];

/** A length variable, in px. */
const length = (name: string) => ({ read: (root: HTMLElement) => variable(root, name) });

/** A type role: size / line, and its weight where it is not the regular one. */
const role = (size: string, line: string, weight?: string) => ({
  read: (root: HTMLElement) =>
    `${variable(root, size)} / ${variable(root, line)}${weight ? ` · ${weightOf(root, weight)}` : ''}`,
});

/** "Aa" at a role's size, the role's own weight. */
const typeSwatch = (size: string, weight: string, mono = false) => (
  <span
    className={cn('text-foreground', mono && 'font-mono')}
    style={{ fontSize: `var(${size})`, fontWeight: `var(${weight})`, lineHeight: 1 }}
  >
    Aa
  </span>
);

const TYPE: ValueRow[] = [
  {
    key: 'read',
    swatch: typeSwatch('--stream-read-size', '--stream-read-weight'),
    token: '--stream-read-*',
    value: role('--stream-read-size', '--stream-read-leading'),
    use: 'Your message, the answer, the composer',
  },
  {
    key: 'body',
    swatch: typeSwatch('--text-body', '--text-body--font-weight'),
    token: '--text-body',
    value: role('--text-body', '--text-body--line-height'),
    use: 'Fold lines, step details, the dock, facts',
  },
  {
    key: 'subheading',
    swatch: typeSwatch('--text-subheading', '--text-subheading--font-weight'),
    token: '--text-subheading',
    value: role('--text-subheading', '--text-subheading--line-height', '--text-subheading--font-weight'),
    use: 'A state word leading a line',
  },
  {
    key: 'code',
    swatch: typeSwatch('--text-body', '--text-body--font-weight', true),
    token: '--text-body, mono',
    value: role('--text-body', '--text-body--line-height'),
    use: 'Code on a plate',
  },
];

/** A bar as tall as the gap. */
const gapSwatch = (name: string) => (
  <span className="w-6 rounded-xs bg-fill-strong" style={{ height: `var(${name})` }} />
);

const GAP = (key: string, name: string, use: string): ValueRow => ({
  key,
  swatch: gapSwatch(name),
  token: name,
  value: length(name),
  use,
});

const GAPS: ValueRow[] = [
  GAP('turn', '--stream-gap-turn', 'Before a new turn: your message, a scheduled run'),
  GAP('block', '--stream-gap-block', 'Between voices in a turn: the fold, the answer'),
  GAP('paragraph', '--stream-gap-paragraph', 'Between an answer’s paragraphs and lists'),
  GAP('fold', '--stream-fold-gap', 'Inside an opened step: line, details, Code'),
  GAP('attach', '--stream-gap-attach', 'Where one thing attaches: a line to its container, an answer to its icons'),
  GAP('label', '--stream-detail-label-gap', 'A label to its value'),
];

/** A corner, drawn with the part's surface and its radius. */
const cornerSwatch = (name: string, surface: string) => (
  <span className={cn('size-8 border-t border-l', surface)} style={{ borderTopLeftRadius: `var(${name})` }} />
);

const CORNER = (key: string, name: string, surface: string, use: string): ValueRow => ({
  key,
  swatch: cornerSwatch(name, surface),
  token: name,
  value: length(name),
  use,
});

const CONTAINERS: ValueRow[] = [
  CORNER(
    'composer',
    '--stream-composer-radius',
    'border-transparent bg-card shadow-raised',
    'The composer, on the card',
  ),
  CORNER('bubble', '--stream-bubble-radius', 'border-transparent bg-fill-subtle', 'Your message, on a fill'),
  CORNER('fold', '--stream-fold-radius', 'border-border', 'An opened fold: a hairline, no fill'),
  CORNER(
    'tracker',
    '--stream-tracker-radius',
    'border-transparent bg-card shadow-raised',
    'A tracker: the card and its rim',
  ),
  CORNER('plate', '--stream-well-radius', 'border-separator bg-nested', 'A plate of code: nested, a lighter edge'),
  CORNER('ring', '--stream-ring-radius', 'border-border-focus', 'A row’s keyboard ring'),
  CORNER('link-ring', '--stream-link-ring-radius', 'border-border-focus', 'A text link’s keyboard ring'),
];

const BLOCK: ValueRow[] = [
  {
    key: 'none',
    token: '--stream-block-inset-none',
    value: length('--stream-block-inset-none'),
    use: 'The answer: no surface, text on the column',
  },
  {
    key: 'fill',
    token: '--stream-block-inset-fill',
    value: length('--stream-block-inset-fill'),
    use: 'Your message: text one corner in',
  },
  {
    key: 'raised',
    token: '--stream-block-inset-raised',
    value: length('--stream-block-inset-raised'),
    use: 'The composer: text one corner in',
  },
  { key: 'icon', token: '--stream-action-icon', value: length('--stream-action-icon'), use: 'An action’s glyph' },
  { key: 'control', token: '--stream-action-control', value: length('--stream-action-control'), use: 'Its button' },
  { key: 'gap', token: '--stream-action-gap', value: length('--stream-action-gap'), use: 'Between buttons' },
];

const at = (root: HTMLElement, stage: string, selector: string) => find(root, `[data-stage='${stage}'] ${selector}`);

const READINGS: Reading[] = [
  {
    name: 'Column',
    read: root => px(String(at(root, 'type', '[data-stream-register]').getBoundingClientRect().width)),
  },
  { name: 'Smallest text, type specimen', read: root => smallestText(at(root, 'type', '[data-stream-register]')) },
  {
    name: 'Corners measured: composer · bubble · fold · tracker',
    read: root =>
      [
        radius(at(root, 'message-block', '.composer-box')),
        radius(at(root, 'containers', "[data-message-block='fill']")),
        radius(at(root, 'containers', '[data-fold-body]')),
        radius(at(root, 'containers', '[data-act-block]')),
      ].join(' · '),
  },
  {
    name: 'Turn gap measured',
    read: root => px(getComputedStyle(at(root, 'gaps', "[data-gap='turn']")).rowGap),
  },
];

export function FoundationsPage() {
  const pageRef = useRef<HTMLElement>(null);
  return (
    <CasePage
      pageRef={pageRef}
      kicker="Stream principle"
      title="Foundations"
      lede="What the stream is drawn with. Every value here is read from the live stylesheet, and every swatch is drawn with the token it names."
    >
      <Section id="type" number={1} title="Two sizes of type, and nothing smaller.">
        <Beside
          figure={
            <Figure
              stage={
                <Stage name="type">
                  <OpenedStream moment={SHORT_TURN} open={FOLD_LINE} />
                </Stage>
              }
              caption="What is read takes the larger size; every line, label and value takes the smaller."
            />
          }
          values={<ValueTable label="Type" rows={TYPE} />}
        />
      </Section>

      <Section id="gaps" number={2} title="One ladder of gaps, each set by its container.">
        <Beside
          figure={
            <Figure
              stage={
                <Stage name="gaps">
                  <SheetStream moment={SCHEDULED_TURN} />
                </Stage>
              }
              caption="A turn, then a scheduled run: the largest step parts turns, the smallest joins a line to what it opens."
            />
          }
          values={<ValueTable label="Gaps" rows={GAPS} />}
        />
      </Section>

      <Section id="containers" number={3} title="Each level in, a tighter corner and a quieter surface.">
        <Beside
          figure={
            <Figure
              stage={
                <Stage name="containers">
                  <OpenedStream moment={SCHEDULE_STEP} open={FOLD_AND_CODE} />
                </Stage>
              }
              caption="Your message on a fill; the fold a hairline; inside it the tracker on the card and code on plates, each a step tighter."
            />
          }
          values={<ValueTable label="Containers" rows={CONTAINERS} />}
        />
      </Section>

      <Section id="message-block" number={4} title="Your message, the answer and the composer are one block.">
        <Beside
          figure={
            <Figure
              stage={
                <Stage name="message-block" width="chat">
                  <SheetThread moment={SHORT_EXCHANGE} height="26rem" />
                </Stage>
              }
              caption="On three surfaces, the text sits one corner in, and the first icon stands on the text’s edge."
            />
          }
          values={<ValueTable label="Message block" rows={BLOCK} />}
        />
      </Section>

      <Measured pageRef={pageRef} readings={READINGS} />
    </CasePage>
  );
}
