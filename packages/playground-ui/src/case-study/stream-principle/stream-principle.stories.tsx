import type { Meta, StoryObj } from '@storybook/react-vite';
import { ActingPage } from './page-acting';
import { FoundationsPage } from './page-foundations';
import { OverviewPage } from './page-overview';
import { SchedulePage } from './page-schedule';
import { StreamPage } from './page-stream';

/* ----------------------------------------------------------------------------------------------------------------
 * The stream principle in five pages, each with one job: the Overview says what it is in ten seconds; The stream,
 * Acting on it and The schedule's page show one decision per numbered section; Foundations shows the values the
 * stream is drawn with. Every specimen is Studio's own chat parts on a recorded thread; buttons change the page only.
 * ---------------------------------------------------------------------------------------------------------------- */

const meta = {
  title: 'Case study/Stream principle',
  tags: ['!autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'The agent chat read in three voices: Read (what was said), Act (what needs you or keeps running) and Trace (what the agent did). Every specimen is the chat’s own parts on a recorded thread.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {
  render: () => <OverviewPage />,
  parameters: {
    docs: {
      description: {
        story:
          'What the principle is for, in ten seconds: Studio’s chat on the recorded thread with a stepper through its moments, what each voice is for, three rules, and the other pages.',
      },
    },
  },
};

export const TheStream: Story = {
  name: 'The stream',
  render: () => <StreamPage />,
  parameters: {
    docs: {
      description: {
        story:
          'Read and Trace: the conversation first, the fold and when it opens, one step and several, a step that waits, details in words, code behind a link, and the object chip.',
      },
    },
  },
};

export const ActingOnIt: Story = {
  name: 'Acting on it',
  render: () => <ActingPage />,
  parameters: {
    docs: {
      description: {
        story:
          'Act: the dock over the composer in its states (running, before the first run, paused, failed, approval, two schedules) and the tracker it heads in the thread.',
      },
    },
  },
};

export const TheSchedulesPage: Story = {
  name: 'The schedule’s page',
  render: () => <SchedulePage />,
  parameters: {
    docs: {
      description: {
        story: 'The page a schedule opens on, from the stream’s own parts: its head, its details, its runs.',
      },
    },
  },
};

export const Foundations: Story = {
  render: () => <FoundationsPage />,
  parameters: {
    docs: {
      description: {
        story:
          'Type, gaps, corners and surfaces, and the message block, each beside the stream it draws; every value read from the live stylesheet.',
      },
    },
  },
};
