import { useState } from 'react';
import { THREAD_MOMENTS } from './fixtures/moments';
import { CasePage, Figure, PageCards, Rules, Section, Stage, Stepper, VoiceTable } from './presentation';
import { SheetThread } from './sheet-chat';
import { Txt } from '@/ds/components/Txt/Txt';

/* ----------------------------------------------------------------------------------------------------------------
 * The Overview: what the principle is, in ten seconds. Studio's own chat on the recorded thread at its most telling
 * moment, one control to walk the thread, then what each voice is for, three rules, and the other pages.
 * ---------------------------------------------------------------------------------------------------------------- */

/** What to notice at each moment of the thread, by the moment's key. */
const NOTICE: Record<string, string> = {
  thinking: 'Before the first step, one quiet line says the agent is at work.',
  searching: 'The step under way names itself; there is nothing to open yet.',
  started: 'The answer links the new schedule by its ID, and the dock keeps it in sight over the composer.',
  'first-run': 'A scheduled run arrives as a turn of its own, marked by when it ran.',
  'second-run': 'The dock counts the runs and what they cost, so the thread never has to.',
  waiting: 'The one step that needs you opens by itself, and the dock asks on a line of its own, over the schedule.',
  approved: 'The decision is written into the step, and the answer follows.',
  paused: 'Paused, the dock goes quiet and keeps only Resume.',
  failed: 'A failed run asks for you: Run again, with the reason where the cost was.',
};

/** The moment the page opens on: the schedule just started, with a fold, an answer with its ID and the dock. */
const OPENING = THREAD_MOMENTS.findIndex(moment => moment.key === 'started');

function Hero() {
  const [index, setIndex] = useState(OPENING);
  const shown = THREAD_MOMENTS[index] ?? THREAD_MOMENTS[OPENING];
  if (!shown) return null;
  return (
    // The page's title names the scene; its heading is for assistive technology.
    <section aria-labelledby="thread" className="min-w-0">
      <Txt as="h2" id="thread" className="sr-only">
        Studio’s agent chat on a recorded thread
      </Txt>
      <Figure
        stage={
          <Stage name="thread" width="chat">
            <SheetThread key={shown.key} moment={shown} height="min(40rem, 80dvh)" />
          </Stage>
        }
        caption={NOTICE[shown.key]}
        action={
          <Stepper
            label="Moment in the thread"
            steps={THREAD_MOMENTS.map(moment => moment.title)}
            index={index}
            onIndex={setIndex}
          />
        }
      />
    </section>
  );
}

export function OverviewPage() {
  return (
    <CasePage
      kicker="Case study · Mastra Studio"
      title="Stream principle"
      lede="The agent’s chat, read in three voices: what was said, what needs you or keeps running, and what the agent did."
    >
      <Hero />

      <Section id="voices" title="What each voice is for">
        <VoiceTable
          rows={[
            {
              name: 'Read',
              what: 'The conversation: your message and the agent’s answer.',
              looks: 'The largest text in full ink. The answer has no frame; your message sits in a bubble.',
              does: 'Read it.',
            },
            {
              name: 'Act',
              what: 'What needs you or keeps running: an approval, a schedule.',
              looks: 'A line for each in the dock over the composer, and a card in the step that started it.',
              does: 'Approve or decline, pause or resume, run again, open its page.',
            },
            {
              name: 'Trace',
              what: 'What the agent did to get there.',
              looks: 'One quiet line per turn that opens into its steps.',
              does: 'Open it when you want to check the work.',
            },
          ]}
        />
      </Section>

      <Section id="rules" title="Three rules">
        <Rules
          rules={[
            {
              title: 'Nothing is said twice',
              body: 'A step’s line is the step. Opened, it shows the details, never the line again.',
            },
            {
              title: 'A labelled button means you are needed',
              body: 'Pause and resume are icons. Only Approve, Decline and Run again carry words.',
            },
            {
              title: 'The line never moves',
              body: 'The schedule’s line stands right over the composer and stays there. A request takes a row above it, so nothing you reach for slips away.',
            },
          ]}
        />
      </Section>

      <Section id="pages" title="Open a part">
        <PageCards
          pages={[
            {
              id: 'case-study-stream-principle--the-stream',
              name: 'The stream',
              why: 'The conversation and the fold: what was said, and the work behind it.',
            },
            {
              id: 'case-study-stream-principle--acting-on-it',
              name: 'Acting on it',
              why: 'The dock and the tracker: what runs, what waits, and what needs you.',
            },
            {
              id: 'case-study-stream-principle--the-schedules-page',
              name: 'The schedule’s page',
              why: 'The same parts, grown into the page a schedule opens on.',
            },
            {
              id: 'case-study-stream-principle--foundations',
              name: 'Foundations',
              why: 'Type, gaps, corners and surfaces, with their live values.',
            },
          ]}
        />
      </Section>
    </CasePage>
  );
}
