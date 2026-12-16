import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  DELETE_CALL_ID,
  NOTES_TURN_RUN,
  awaitingApproval,
  awaitingDeletes,
  decided,
  moment,
  otherSchedule,
  spcxSchedule,
} from './fixtures/moments';
import type { ChatMoment } from './fixtures/moments';
import { ASK_NOTES, ASK_PRICE, FIRST_REPLY, NOTES_STEPS, SCHEDULE_RUNS } from './fixtures/spcx-thread';
import { controls, find, px, sizeLine, visibleText } from './measure';
import { CasePage, Figure, Measured, Section, Stage } from './presentation';
import type { Reading } from './presentation';
import { FixtureChat, SheetThread } from './sheet-chat';
import { TrackerSpecimen } from './specimens';
import { Dock } from '@/domains/chat/stream/dock';
import type { DockOutcome } from '@/domains/chat/stream/dock';
import { useStreamActions } from '@/domains/chat/stream/stream-actions';
import { StreamRegister } from '@/domains/chat/stream/stream-register';
import { Button } from '@/ds/components/Button/Button';
import { Txt } from '@/ds/components/Txt/Txt';

/* ----------------------------------------------------------------------------------------------------------------
 * Acting on it: what needs a person or keeps running (Act). The chat once, to show where the line lives; then the
 * line itself in each of its states, as the dock draws it; then the tracker the same line heads in the thread.
 * ---------------------------------------------------------------------------------------------------------------- */

const ANSWERED = [ASK_PRICE, FIRST_REPLY];
const FAILED_RUNS = [SCHEDULE_RUNS[0]?.cost ?? 0, 0];

const RUNNING = moment('dock-running', ANSWERED);
const BEFORE_FIRST_RUN = moment('dock-new', ANSWERED, { schedules: [spcxSchedule({ runCosts: [], secondsLeft: 30 })] });
const PAUSED = moment('dock-paused', ANSWERED, { schedules: [spcxSchedule({ status: 'paused' })] });
const FAILED = moment('dock-failed', ANSWERED, { schedules: [spcxSchedule({ failed: true, runCosts: FAILED_RUNS })] });
const APPROVAL = moment('dock-approval', [ASK_NOTES, awaitingApproval(NOTES_STEPS, DELETE_CALL_ID, NOTES_TURN_RUN)], {
  onDecision: approved => [ASK_NOTES, decided(NOTES_STEPS, DELETE_CALL_ID, approved)],
});
const TWO = moment('dock-two', ANSWERED, { schedules: [spcxSchedule(), otherSchedule()] });
const SEVERAL = moment(
  'dock-several',
  [ASK_NOTES, awaitingDeletes(['notes.md', 'prices.md', 'summary.md'], NOTES_TURN_RUN)],
  { schedules: [spcxSchedule(), otherSchedule({ failed: true, runCosts: [0] })] },
);
const APPROVED: DockOutcome = { kind: 'approved', title: 'Delete notes.md' };

/**
 * The dock without the composer: the register, and what the composer lends the dock. The composer is the line's
 * container (a narrow line with labelled actions says less) and sets its corner; the dock's surface
 * runs on under the composer's top edge, so here it is cut where the composer would begin, on a hairline that stands
 * for that edge.
 */
function LineFrame({ children }: { children: ReactNode }) {
  return (
    <StreamRegister className="w-full max-w-(--stream-column)">
      <div className="@container/stream-line overflow-hidden border-b border-border [--composer-radius:var(--stream-composer-radius)]">
        {children}
      </div>
    </StreamRegister>
  );
}

/** The thread's dock, as the chat draws it, with its own actions: Pause, Resume, Run again, Approve, Decline. */
function ThreadDock({ outcome }: { outcome?: DockOutcome }) {
  const { dock } = useStreamActions();
  return <Dock {...dock} outcome={outcome ?? dock.outcome} />;
}

/** The dock at a moment; `outcome` holds its request line as it stands for 4 s after a decision. */
function LiveLine({ moment: shown, outcome }: { moment: ChatMoment; outcome?: DockOutcome }) {
  return (
    <FixtureChat moment={shown} actions>
      <LineFrame>
        <ThreadDock outcome={outcome} />
      </LineFrame>
    </FixtureChat>
  );
}

/** One state: its name on the left, the line, and one quiet line under it saying what to notice. */
function StateRow({
  name,
  stage,
  note,
  action,
  children,
}: {
  name: string;
  stage: string;
  note: ReactNode;
  /** A control for the row's specimen, at the end of its quiet line. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div data-stage={stage} className="grid min-w-0 gap-x-8 gap-y-2 lg:grid-cols-[10rem_minmax(0,1fr)]">
      <Txt as="h3" variant="body">
        {name}
      </Txt>
      <div className="flex min-w-0 flex-col gap-2">
        {children}
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <Txt variant="body" tone="muted" wrap="pretty">
            {note}
          </Txt>
          {action}
        </div>
      </div>
    </div>
  );
}

/** States on one stage, a row each. */
function States({ children }: { children: ReactNode }) {
  return (
    <div className="w-full min-w-0 rounded-card border border-border bg-background p-4 sm:p-8">
      <div className="flex min-w-0 flex-col gap-8">{children}</div>
    </div>
  );
}

/** The dock's words, then its controls by name. */
const dockLine = (root: HTMLElement, stage: string) => {
  const line = find(root, `[data-stage='${stage}'] [data-dock] [data-act-line]`);
  const words = find(line, '[data-line-words]');
  const parts = [...words.querySelectorAll<HTMLElement>(':is([data-state], [data-line-sentence])')].map(visibleText);
  const link = words.querySelector('a[data-line-link]');
  const actions = line.querySelector<HTMLElement>('[data-act-actions]');
  return `${parts.join(' ')}${link ? ' ↗' : ''} | ${actions ? controls(actions) || 'none' : 'none'}`;
};

const READINGS: Reading[] = [
  ...(
    [
      ['before-first-run', 'Before the first run'],
      ['running', 'Running'],
      ['paused', 'Paused'],
      ['two', 'Two schedules'],
      ['failed', 'Failed'],
      ['approval', 'Approval'],
      ['several', 'Several requests'],
    ] as const
  ).map(([stage, name]) => ({ name: `Line: ${name}`, read: (root: HTMLElement) => dockLine(root, stage) })),
  {
    name: 'Line: outcome',
    read: root => visibleText(find(root, "[data-stage='outcome'] [data-dock] [data-act-line]")),
  },
  {
    name: 'Line height, alone · in the chat',
    read: root =>
      `${px(getComputedStyle(find(root, "[data-stage='running'] [data-dock] > div")).height)} · ${px(getComputedStyle(find(root, "[data-stage='in-chat'] [data-dock] > div")).height)}`,
  },
  {
    name: 'Line → composer text, left edges',
    read: root => {
      const lead = find(root, "[data-stage='in-chat'] [data-dock] [data-line-words]");
      const text = find(root, "[data-stage='in-chat'] [data-slot='composer-input']");
      return px(
        String(
          lead.getBoundingClientRect().left -
            (text.getBoundingClientRect().left + parseFloat(getComputedStyle(text).paddingLeft)),
        ),
      );
    },
  },
  {
    name: 'Line: link',
    read: root => {
      const link = find(root, "[data-stage='in-chat'] [data-dock] a[data-line-link]") as HTMLAnchorElement;
      return `${new URL(link.href).pathname} · “${link.getAttribute('aria-label') ?? ''}”`;
    },
  },
  {
    name: 'Labelled action',
    read: root => sizeLine(find(root, "[data-stage='failed'] [data-act-main] [data-stream-action]")),
  },
  {
    name: 'Icon control: glyph in box',
    read: root => {
      const icon = find(root, "[data-stage='running'] [data-stream-controls] > :is(button, a[href])");
      return `${px(String(icon.querySelector('svg')?.getBoundingClientRect().width ?? 0))} in ${px(String(icon.getBoundingClientRect().width))}`;
    },
  },
  { name: 'Tracker: controls', read: root => controls(find(root, "[data-stage='tracker'] [data-act-actions]")) },
];

export function ActingPage() {
  const pageRef = useRef<HTMLElement>(null);
  const [round, setRound] = useState(0);
  return (
    <CasePage
      pageRef={pageRef}
      kicker="Stream principle"
      title="Acting on it"
      lede="What keeps running or waits for you has one standing place: a line of its own in the dock over the composer, and a card in the step that started it."
    >
      <Section id="one-line" number={1} title="What keeps running lives in one line over the composer.">
        <Figure
          stage={
            <Stage name="in-chat" width="chat">
              <SheetThread moment={RUNNING} height="12rem" />
            </Stage>
          }
          caption="The whole line opens the schedule’s page; pausing is an icon at its end."
        />
      </Section>

      <Section id="states" number={2} title="The line says only what is known.">
        <States>
          <StateRow
            name="Before the first run"
            stage="before-first-run"
            note="Nothing to count yet, so it names only when."
          >
            <LiveLine moment={BEFORE_FIRST_RUN} />
          </StateRow>
          <StateRow name="Running" stage="running" note="When, how many runs, and what they cost so far.">
            <LiveLine moment={RUNNING} />
          </StateRow>
          <StateRow name="Paused" stage="paused" note="Quiet: no countdown, and Resume is the one control left.">
            <LiveLine moment={PAUSED} />
          </StateRow>
          <StateRow
            name="Two schedules"
            stage="two"
            note="Their runs and costs add up, one icon pauses both, and the line leads to the list."
          >
            <LiveLine moment={TWO} />
          </StateRow>
          <StateRow
            name="After a decision"
            stage="outcome"
            note="The outcome stands over the schedule for a moment, then its row goes. The schedule’s line has not moved."
          >
            <LiveLine moment={RUNNING} outcome={APPROVED} />
          </StateRow>
        </States>
      </Section>

      <Section id="needs-you" number={3} title="A labelled button means you are needed.">
        <Figure
          stage={
            <States>
              <StateRow
                name="A run failed"
                stage="failed"
                note="Run again comes before Pause, and the reason takes the cost’s place."
              >
                <LiveLine moment={FAILED} />
              </StateRow>
              <StateRow
                name="Approval required"
                stage="approval"
                note="The schedule under it runs on and can be paused. Decide here to see the outcome."
                action={
                  <Button size="sm" variant="ghost" onClick={() => setRound(value => value + 1)}>
                    Ask again
                  </Button>
                }
              >
                <LiveLine key={round} moment={APPROVAL} />
              </StateRow>
              <StateRow
                name="Several at once"
                stage="several"
                note="The oldest request first, with how many wait. A failed schedule among several is named, never counted as running."
              >
                <LiveLine moment={SEVERAL} />
              </StateRow>
            </States>
          }
          caption="Pause and resume stay icons; only these actions carry words."
        />
      </Section>

      <Section id="tracker" number={4} title="Where it began, the same line heads a card.">
        <Figure
          stage={
            <Stage name="tracker">
              <TrackerSpecimen />
            </Stage>
          }
          caption="In the step that started it, the tracker keeps the dock’s facts in the same order, then adds the prompt and the ID."
        />
      </Section>

      <Measured pageRef={pageRef} readings={READINGS} />
    </CasePage>
  );
}
