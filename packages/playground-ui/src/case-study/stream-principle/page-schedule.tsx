import { useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { moment } from './fixtures/moments';
import { ASK_PRICE, FIRST_REPLY, SCHEDULE, SCHEDULE_RUNS } from './fixtures/spcx-thread';
import { byText, find, sizeLine, smallestText, visibleText } from './measure';
import { CasePage, Figure, Measured, Section, Stage } from './presentation';
import type { Reading } from './presentation';
import { FixtureChat } from './sheet-chat';
import { ScheduleActs } from '@/domains/chat/stream/act-line';
import { DeleteScheduleButton, ScheduleDetails, ScheduleHead, ScheduleRuns } from '@/domains/chat/stream/schedule-page';
import type { ScheduleRunRow } from '@/domains/chat/stream/schedule-page';
import { useStreamActions } from '@/domains/chat/stream/stream-actions';
import { StreamRegister } from '@/domains/chat/stream/stream-register';

/* ----------------------------------------------------------------------------------------------------------------
 * The schedule's page: what a schedule opens on in Studio, from the parts that live in playground-ui. The head says
 * what the dock and the tracker say; then what it sends and where it came from; then its runs.
 * ---------------------------------------------------------------------------------------------------------------- */

const PAGE = moment('page', [ASK_PRICE, FIRST_REPLY]);

/** The parts on the fixture's schedule, with its own actions, in the register's column. */
function OnSchedule({ children }: { children: ReactNode }) {
  return (
    <FixtureChat moment={PAGE} actions>
      <StreamRegister className="flex max-w-(--stream-column) min-w-0 flex-col">{children}</StreamRegister>
    </FixtureChat>
  );
}

function Head() {
  const { schedules, pauseSchedule, resumeSchedule, runSchedule } = useStreamActions();
  const schedule = schedules[SCHEDULE.id];
  if (!schedule) return null;
  return (
    <ScheduleHead
      schedule={schedule}
      actions={
        <ScheduleActs
          schedule={schedule}
          place="page"
          onPause={() => pauseSchedule(schedule.id)}
          onResume={() => resumeSchedule(schedule.id)}
          onRun={runSchedule && (() => runSchedule(schedule.id))}
        />
      }
      remove={
        <DeleteScheduleButton
          id={schedule.id}
          cadence={schedule.cadence}
          hasConversation
          onDelete={() => Promise.resolve()}
        />
      }
    />
  );
}

function Details() {
  return (
    <ScheduleDetails
      prompt={SCHEDULE.prompt}
      target={{ label: 'Agent', name: 'agent' }}
      origin={{ title: 'SPCX stock price now and recurring every-minute updates', href: '#conversation' }}
      id={SCHEDULE.id}
    />
  );
}

/** The runs as the page lists them, newest first; durations from the runs' traces in the demo's recording. */
function Runs() {
  const runs = useMemo<ScheduleRunRow[]>(() => {
    const now = Date.now();
    return [
      { key: 'second', at: now - 12_000, state: 'done', durationMs: 2670, cost: SCHEDULE_RUNS[1]?.cost },
      { key: 'first', at: now - 72_000, state: 'done', durationMs: 3420, cost: SCHEDULE_RUNS[0]?.cost },
    ];
  }, []);
  return <ScheduleRuns runs={runs} />;
}

const READINGS: Reading[] = [
  { name: 'Title', read: root => sizeLine(find(root, "[data-stage='head'] [data-schedule-head] h1")) },
  {
    name: 'Facts',
    read: root => visibleText(find(root, "[data-stage='head'] [data-schedule-head] > :is(div:last-child, p)")),
  },
  { name: 'State', read: root => visibleText(byText(root, 'Running', "[data-stage='head'] [data-schedule-head] *")) },
  {
    name: 'Smallest text',
    read: root =>
      [...root.querySelectorAll<HTMLElement>('[data-stage]')]
        .map(stage => parseFloat(smallestText(stage)))
        .filter(Number.isFinite)
        .reduce((least, size) => Math.min(least, size), Infinity)
        .toString(),
  },
];

export function SchedulePage() {
  const pageRef = useRef<HTMLElement>(null);
  return (
    <CasePage
      pageRef={pageRef}
      kicker="Stream principle"
      title="The schedule’s page"
      lede="A schedule opens on a page made of the stream’s own parts, so it reads the way it did in the chat."
    >
      <Section id="head" number={1} title="The head says what the dock says.">
        <Figure
          stage={
            <Stage name="head">
              <OnSchedule>
                <Head />
              </OnSchedule>
            </Stage>
          }
          caption="The dock’s state and facts, in the same order; the page adds Run now and Delete."
        />
      </Section>

      <Section id="details" number={2} title="Then what it sends, and where it came from.">
        <Figure
          stage={
            <Stage name="details">
              <OnSchedule>
                <Details />
              </OnSchedule>
            </Stage>
          }
          caption="The conversation that started it is one link away."
        />
      </Section>

      <Section id="runs" number={3} title="Then its runs, newest first.">
        <Figure
          stage={
            <Stage name="runs">
              <OnSchedule>
                <Runs />
              </OnSchedule>
            </Stage>
          }
          caption="Each run says how it went, how long it took and what it cost."
        />
      </Section>

      <Measured pageRef={pageRef} readings={READINGS} />
    </CasePage>
  );
}
