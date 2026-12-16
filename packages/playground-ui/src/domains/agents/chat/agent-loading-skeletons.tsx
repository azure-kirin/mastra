import type { CSSProperties } from 'react';
import { messageBlockProps, messageBlockSlot, streamRegisterProps } from '@/domains/chat/stream/model';
import { Skeleton } from '@/ds/components/Skeleton';
import { cn } from '@/lib/utils';

export function ChatMessagesLoadingSkeleton() {
  return (
    <div className="min-h-0 space-y-4 overflow-hidden pt-4">
      <div className="flex justify-start">
        <Skeleton shape="card" className="h-10 w-2/3" />
      </div>
      <div className="flex justify-end">
        <Skeleton shape="card" className="h-12 w-3/5" />
      </div>
      <div className="flex justify-start">
        <div className="w-4/5 space-y-2">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}

export function AgentChatLoadingSkeleton() {
  return (
    <div className="grid size-full min-h-0 overflow-hidden p-4 md:px-8">
      <div className="mx-auto grid size-full min-h-0 max-w-[80ch] grid-rows-[1fr_auto]">
        <ChatMessagesLoadingSkeleton />
        <ComposerLoadingSkeleton />
      </div>
    </div>
  );
}

export function ComposerLoadingSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('rounded-3xl border border-border bg-background p-3', className)}>
      <Skeleton className="h-5 w-1/2" />
      <div className="mt-4 flex items-center justify-between">
        <Skeleton shape="pill" className="h-control-md w-24" />
        <Skeleton shape="circle" className="size-control-md" />
      </div>
    </div>
  );
}

// Mirrors the /new landing silhouette (greeting, centered composer, prompt cards) so the
// page resolves in place instead of jumping from a docked-chat skeleton.
export function AgentLandingLoadingSkeleton({ principle = false }: { principle?: boolean }) {
  if (principle) return <StreamLandingLoadingSkeleton />;

  return (
    <div
      className="flex size-full min-h-0 flex-col items-center justify-center p-4 md:px-8"
      data-testid="agent-landing-skeleton"
      aria-busy="true"
    >
      <div className="flex w-full max-w-[80ch] flex-col gap-6">
        <div className="flex flex-col items-center gap-4">
          <Skeleton shape="circle" className="size-avatar-lg" />
          <Skeleton className="h-7 w-2/3" />
        </div>
        <ComposerLoadingSkeleton />
        <div className="flex flex-col gap-1 px-3">
          <Skeleton shape="pill" className="h-control-md w-2/3" />
          <Skeleton shape="pill" className="h-control-md w-1/2" />
          <Skeleton shape="pill" className="h-control-md w-3/5" />
        </div>
      </div>
    </div>
  );
}

/**
 * The /new landing by the stream principle, laid out as `Thread` lays out its landing so the page resolves without a
 * jump: the stream's register and column, the dock's bottom anchoring (`landingDockClasses`, `center`), the landing's
 * `gap-6`, and the heading on its own line. No avatar: the resolved heading shows one only for an agent with a
 * picture, and the page knows no picture while the agent loads. The composer is the raised message block's outline;
 * prompt rows take the principle's 48 px row, their bar where a prompt's glyph starts.
 */
function StreamLandingLoadingSkeleton() {
  return (
    <div
      {...streamRegisterProps()}
      className="flex size-full min-h-0 flex-col justify-end overflow-hidden px-2 pt-12 pb-[max(--spacing(12),30dvh)]"
      data-testid="agent-landing-skeleton"
      aria-busy="true"
    >
      {/* The root's 8 is the chat viewport's edge; here the composer column's 4 side room plus the landing's 8 (12
          from `md`). */}
      <div className="mx-auto flex w-full max-w-[calc(var(--stream-column)+2rem)] flex-col gap-6 px-3 md:px-4">
        <div className="flex justify-center">
          <Skeleton className="h-(--text-display--line-height) w-2/3" />
        </div>
        <StreamComposerSkeleton />
        <div className="flex flex-col">
          {PROMPT_WIDTHS.map(width => (
            <div key={width} className="flex h-(--stream-prompt-height) items-center px-(--stream-prompt-inset-inline)">
              <Skeleton shape="pill" className={cn('h-control-md', width)} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const PROMPT_WIDTHS = ['w-2/3', 'w-1/2', 'w-3/5'];

// The composer leads with the "+": the start bar stands where its button does, by the block's rule for that glyph.
const COMPOSER_LEAD: CSSProperties = {
  ['--stream-lead-overhang' as string]: 'calc(var(--stream-action-pad) + var(--stream-bearing-plus))',
};

/**
 * The composer by the principle, as the raised message block lays it out: the text bar on the text's inset and first
 * line, the start bar from the "+" button, the circle where the Send button ends (on the text's edge). Its outline is
 * a ring, so it takes no room and every part lands where the composer's does.
 */
function StreamComposerSkeleton() {
  return (
    <div
      {...messageBlockProps('raised')}
      style={COMPOSER_LEAD}
      className="flex flex-col gap-1.5 rounded-(--stream-composer-radius) bg-background pb-3 ring-1 ring-border"
    >
      <div {...messageBlockSlot.text} className="pb-2">
        <div className="flex h-(--stream-read-leading) w-1/2 items-center">
          <Skeleton className="h-5 w-full" />
        </div>
      </div>
      <div {...messageBlockSlot.actions} className="flex items-center justify-between">
        <div {...messageBlockSlot.start} className="flex">
          <Skeleton shape="pill" className="h-control-md w-24" />
        </div>
        <div {...messageBlockSlot.end} className="flex">
          <Skeleton shape="circle" className="size-control-md" />
        </div>
      </div>
    </div>
  );
}
