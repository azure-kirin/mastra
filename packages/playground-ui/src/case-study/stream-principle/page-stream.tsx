import { useRef } from 'react';
import {
  DELETE_CALL_ID,
  FIRST_TURN,
  FIRST_TURN_RUN,
  NOTES_TURN_RUN,
  SEARCH_CALL_ID,
  answerParagraph,
  awaitingApproval,
  callInProgress,
  moment,
  onlyCall,
  stepsOnly,
} from './fixtures/moments';
import { ASK_NOTES, ASK_PRICE, FIRST_REPLY, FIRST_RUN_REPLY, NOTES_STEPS, SCHEDULE } from './fixtures/spcx-thread';
import { OPEN_ALL, between, find, px, radius, sizeLine, smallestText } from './measure';
import { CasePage, Figure, Measured, Pair, Section, Stage, WhenNear } from './presentation';
import type { Reading } from './presentation';
import { SheetStream } from './sheet-chat';
import { OpenedStream } from './specimens';
import { ObjectIdChip } from '@/domains/chat/stream/object-link';
import { PairList } from '@/domains/chat/stream/step-details';
import { StreamRegister } from '@/domains/chat/stream/stream-register';

/* ----------------------------------------------------------------------------------------------------------------
 * The stream: what was said (Read) and what the agent did (Trace). One decision per section, each shown by the
 * stream's own parts on the recorded thread.
 * ---------------------------------------------------------------------------------------------------------------- */

const RUNNING = moment('running', [ASK_PRICE, callInProgress(FIRST_REPLY, SEARCH_CALL_ID, FIRST_TURN_RUN)], {
  runId: FIRST_TURN_RUN,
  schedules: [],
});
const DONE = moment('done', [ASK_PRICE, stepsOnly(FIRST_REPLY)]);
const ONE_STEP = moment('one-step', [stepsOnly(FIRST_RUN_REPLY)]);
const SEVERAL_STEPS = moment('several-steps', [stepsOnly(FIRST_REPLY)]);
const ONE_WAITING = moment('one-waiting', [
  ASK_NOTES,
  onlyCall(awaitingApproval(NOTES_STEPS, DELETE_CALL_ID, NOTES_TURN_RUN), DELETE_CALL_ID),
]);
const ANSWER = moment('answer', [answerParagraph(FIRST_REPLY, 'Its ID is')]);

const FOLD_LINE = ['[data-trace-fold] > button'];
const FOLD_AND_ROWS = ['[data-trace-fold] > button', '[data-step-row] > button'];

const at = (root: HTMLElement, stage: string, selector: string) => find(root, `[data-stage='${stage}'] ${selector}`);
const lineIn = (root: HTMLElement, stage: string) =>
  at(root, stage, ':is([data-trace-fold] > button, [data-trace-status])');

const READINGS: Reading[] = [
  {
    name: 'Column',
    read: root => px(String(at(root, 'turn', '[data-stream-register]').getBoundingClientRect().width)),
  },
  {
    name: 'Fold line → answer, left edges',
    read: root =>
      between(
        lineIn(root, 'turn'),
        'left',
        at(root, 'turn', "[data-message-block='none'] [data-message-block-text]"),
        'left',
      ),
  },
  { name: 'Fold line height', read: root => px(String(lineIn(root, 'turn').getBoundingClientRect().height)) },
  {
    name: 'Running line opens',
    read: root => (lineIn(root, 'running').matches('button') ? 'yes' : 'no: it is a status'),
  },
  {
    name: 'Rows inside: one step, several',
    read: root =>
      `${root.querySelectorAll("[data-stage='one-step'] [data-step-row]").length}, ${root.querySelectorAll("[data-stage='several-steps'] [data-step-row]").length}`,
  },
  { name: 'Fold radius', read: root => radius(at(root, 'one-step', '[data-fold-body]')) },
  {
    name: 'Waiting fold',
    read: root => (at(root, 'waiting', '[data-trace-fold]').hasAttribute('data-open') ? 'open by itself' : 'closed'),
  },
  {
    name: 'Label → value',
    read: root =>
      between(
        at(root, 'details', '[data-stream-pairs] dt'),
        'bottom',
        at(root, 'details', '[data-stream-pairs] dd'),
        'top',
      ),
  },
  { name: 'Pair → pair', read: root => px(getComputedStyle(at(root, 'details', '[data-stream-pairs]')).rowGap) },
  {
    name: 'Plate: radius · inset',
    read: root => {
      const plate = at(root, 'code', '[data-stream-plate]');
      const style = getComputedStyle(plate);
      const inset = (side: 'Top' | 'Left') =>
        px(String(parseFloat(style[`padding${side}`]) + parseFloat(style[`border${side}Width`])));
      return `${radius(plate)} · ${inset('Top')} × ${inset('Left')}`;
    },
  },
  { name: 'Code', read: root => sizeLine(at(root, 'code', '[data-stream-plate] :is(pre, code)')) },
  {
    name: 'Chip in an answer: height · text',
    read: root => {
      const chip = at(root, 'chip-answer', '[data-object-link]');
      return `${px(String(chip.getBoundingClientRect().height))} · ${sizeLine(find(chip, ':scope > span, :scope > a > span'))}`;
    },
  },
  {
    name: 'Chip on its page: height · text',
    read: root => {
      const chip = at(root, 'chip-page', '[data-object-link]');
      return `${px(String(chip.getBoundingClientRect().height))} · ${sizeLine(find(chip, ':scope > span, :scope > a > span'))}`;
    },
  },
  {
    name: 'Smallest text',
    read: root =>
      [...root.querySelectorAll<HTMLElement>('[data-stage]')]
        .map(stage => smallestText(stage))
        .filter(Boolean)
        .map(text => parseFloat(text))
        .reduce((least, size) => Math.min(least, size), Infinity)
        .toString(),
  },
];

export function StreamPage() {
  const pageRef = useRef<HTMLElement>(null);
  return (
    <CasePage
      pageRef={pageRef}
      kicker="Stream principle"
      title="The stream"
      lede="What was said, and what the agent did to get there: the conversation reads first, and the work folds into one quiet line."
    >
      <Section
        id="conversation-first"
        number={1}
        title="The conversation reads first; the work folds into one line above the answer."
      >
        <Figure
          stage={
            <Stage name="turn">
              <SheetStream moment={FIRST_TURN} />
            </Stage>
          }
          caption="Only your message sits on a surface. The fold’s line and the answer start on one edge."
        />
      </Section>

      <Section id="opens-when-done" number={2} title="The line opens only when there is something to show.">
        <Pair>
          <Figure
            stage={
              <Stage name="running">
                <SheetStream moment={RUNNING} />
              </Stage>
            }
            caption="Running: a status, with nothing to open yet"
          />
          <Figure
            stage={
              <Stage name="done">
                <SheetStream moment={DONE} />
              </Stage>
            }
            caption="Done: the same line, now a way in"
          />
        </Pair>
      </Section>

      <Section id="one-or-several" number={3} title="One step is its own line; several are summed up.">
        <Pair>
          <Figure
            stage={
              <Stage name="one-step">
                <OpenedStream moment={ONE_STEP} open={FOLD_LINE} />
              </Stage>
            }
            caption="One step opens straight onto its details"
          />
          <Figure
            stage={
              <Stage name="several-steps">
                <OpenedStream moment={SEVERAL_STEPS} open={FOLD_LINE} />
              </Stage>
            }
            caption="Several open into a row for each"
          />
        </Pair>
      </Section>

      <Section id="waits-open" number={4} title="A step that needs you opens by itself.">
        <Figure
          stage={
            <Stage name="waiting">
              <WhenNear minHeight="14rem">
                <SheetStream moment={ONE_WAITING} />
              </WhenNear>
            </Stage>
          }
          caption="The line says what waits, and the approval sits right under it. Nothing in between repeats the line."
        />
      </Section>

      <Section id="details" number={5} title="Opened, a step says what it did in words before any code.">
        <Figure
          stage={
            <Stage name="details">
              <OpenedStream moment={SEVERAL_STEPS} open={FOLD_AND_ROWS} />
            </Stage>
          }
          caption="A search lists its results under their count; the step that started a schedule holds its tracker."
        />
      </Section>

      <Section id="code" number={6} title="Code waits behind a link, on plates of its own.">
        <Figure
          stage={
            <Stage name="code">
              <OpenedStream moment={ONE_STEP} open={OPEN_ALL} />
            </Stage>
          }
          caption="Arguments and result each get a plate, under the search’s results."
        />
      </Section>

      <Section id="object-chip" number={7} title="An ID the thread knows becomes a link to its page.">
        <Pair>
          <Figure
            stage={
              <Stage name="chip-answer">
                <SheetStream moment={ANSWER} />
              </Stage>
            }
            caption="In an answer: the ID shortened, a link, a copy button"
          />
          <Figure
            stage={
              <Stage name="chip-page">
                <StreamRegister className="max-w-(--stream-column)">
                  <PairList pairs={[{ label: 'ID', value: <ObjectIdChip id={SCHEDULE.id} kind="schedule" /> }]} />
                </StreamRegister>
              </Stage>
            }
            caption="On its own page: copy only, at the size of the text around it"
          />
        </Pair>
      </Section>

      <Measured pageRef={pageRef} readings={READINGS} />
    </CasePage>
  );
}
