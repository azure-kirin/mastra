import { useChatRunning } from '../context/chat-context';
import { Dock } from './dock';
import { useStreamActions } from './stream-actions';
import { MessageScrollerButton } from '@/ds/components/MessageScroller';
import { cn } from '@/lib/utils';
// The register's values, wherever the stream draws (the live chat mounts the register on its shell).
import './stream-register.css';

/** The scroll-to-end button, Mastra's own, as the dock places it: centred over the dock's slot (`Dock`). */
export function StreamScrollToEnd({ className }: { className?: string }) {
  const { isRunning } = useChatRunning();
  return (
    <MessageScrollerButton
      busy={isRunning}
      className={cn('pointer-events-auto static shrink-0 translate-x-0 rtl:translate-x-0', className)}
    />
  );
}

/**
 * The thread's dock: the oldest waiting request, or for 4 s the outcome of the last one, over the thread's schedules.
 * The scroll-to-end button stands over it, outside its lines.
 */
export function StreamDock() {
  const { dock } = useStreamActions();
  return <Dock {...dock} scroll={<StreamScrollToEnd />} />;
}
