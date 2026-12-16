import { useRef } from 'react';
import { moment } from './fixtures/moments';
import type { ChatMoment } from './fixtures/moments';
import { OPEN_ALL, useOpened } from './measure';
import { FixtureChat, SheetStream } from './sheet-chat';
import { ScheduleBlock } from '@/domains/chat/stream/schedule-block';
import { useStreamActions } from '@/domains/chat/stream/stream-actions';
import { StreamRegister } from '@/domains/chat/stream/stream-register';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * Specimens several pages show: the stream opened as a reader would open it, and a schedule's tracker. Both the
 * stream's own parts on the fixture thread.
 * ---------------------------------------------------------------------------------------------------------------- */

/** The stream at `moment`, with what `open` matches opened as a reader would. */
export function OpenedStream({
  moment: shown,
  open = OPEN_ALL,
  className,
}: {
  moment: ChatMoment;
  open?: readonly string[];
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  useOpened(rootRef, open);
  return (
    <div ref={rootRef} className={cn('min-w-0', className)}>
      <SheetStream moment={shown} />
    </div>
  );
}

/** The schedule's tracker, as the step that made it shows it: the thread's schedule, its own actions. */
export function TrackerSpecimen({ shown = moment('tracker', []) }: { shown?: ChatMoment }) {
  return (
    <FixtureChat moment={shown} actions>
      <StreamRegister className="flex w-full max-w-(--stream-column) flex-col">
        <ThreadTracker />
      </StreamRegister>
    </FixtureChat>
  );
}

function ThreadTracker() {
  const { schedules, pauseSchedule, resumeSchedule } = useStreamActions();
  const [schedule] = Object.values(schedules);
  if (!schedule) return null;
  return (
    <ScheduleBlock
      schedule={schedule}
      onPause={() => pauseSchedule(schedule.id)}
      onResume={() => resumeSchedule(schedule.id)}
    />
  );
}
