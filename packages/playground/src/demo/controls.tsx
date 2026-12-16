import { Button } from '@mastra/playground-ui/components/Button';
import { Txt } from '@mastra/playground-ui/components/Txt';
import { IconArrowRotateCounterClockwise } from '@mastra/playground-ui/icons/central/IconArrowRotateCounterClockwise';
import { IconChevronLeftMedium } from '@mastra/playground-ui/icons/central/IconChevronLeftMedium';
import { IconChevronRightMedium } from '@mastra/playground-ui/icons/central/IconChevronRightMedium';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { COMPOSER_INPUT, performOnPage } from './page';
import type { DemoServer } from './server';

/* ----------------------------------------------------------------------------------------------------------------
 * The step control: scenario, step n/N, previous / next / restart, in a corner outside the chat. `[` and `]` step
 * from the keyboard even when the control is hidden. Every change of the mocked server refetches the page's queries,
 * the way a live server's push and polling would bring the change in.
 * ---------------------------------------------------------------------------------------------------------------- */

const NOTICE_MS = 4_000;
/** A step's action played through the page normally lands at once; if the page did nothing, the step is entered. */
const PERFORM_TIMEOUT_MS = 2_500;

/** Typing in a field, where `[` and `]` are text. The chat's composer holds focus, so while it is empty they step. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLTextAreaElement && target.matches(COMPOSER_INPUT) && target.value === '') return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

export function DemoLayer({ server, controls }: { server: DemoServer; controls: boolean }) {
  const queryClient = useQueryClient();
  const step = useSyncExternalStore(
    useCallback(onChange => server.subscribe(onChange), [server]),
    () => server.state.step,
  );
  const [notice, setNotice] = useState<string>();
  const performing = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(
    () =>
      server.subscribe(change => {
        if (change.kind === 'notice') {
          setNotice(change.text);
          return;
        }
        clearTimeout(performing.current);
        // What a live server would push or the page would poll for: every query reads the mocked server again.
        void queryClient.invalidateQueries();
      }),
    [server, queryClient],
  );

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(undefined), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  const next = useCallback(() => {
    const upcoming = server.nextStep;
    if (!upcoming) return;
    clearTimeout(performing.current);
    if (upcoming.via && performOnPage(upcoming)) {
      const from = server.state.step;
      performing.current = setTimeout(() => {
        if (server.state.step === from) server.next();
      }, PERFORM_TIMEOUT_MS);
      return;
    }
    server.next();
  }, [server]);

  // The chat only ever adds what a live server sends; it has no way to take a turn back. Going back reloads the page,
  // which rebuilds the chat from the mocked server at the earlier step.
  const previous = useCallback(() => {
    if (server.state.step === 0) return;
    server.previous();
    window.location.reload();
  }, [server]);
  const restart = useCallback(() => {
    server.restart();
    window.location.reload();
  }, [server]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target)) return;
      if (event.key === ']') next();
      else if (event.key === '[') previous();
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    // Capture: the key steps before the focused composer takes it as text.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [next, previous]);

  useEffect(() => () => clearTimeout(performing.current), []);

  if (!controls) return null;

  const { scenario } = server;
  const total = scenario.steps.length;
  const current = scenario.steps[step];

  return (
    <div
      data-demo-control=""
      role="region"
      aria-label="Demo steps"
      className="fixed right-3 bottom-3 z-50 flex max-w-80 flex-col gap-1 rounded-lg border border-border bg-surface-panel px-3 py-2 shadow-overlay"
    >
      <div className="flex items-center justify-between gap-3">
        <Txt variant="eyebrow" tone="warning">
          Demo data
        </Txt>
        <Txt variant="meta" tone="muted" numeric>
          {step + 1}/{total}
        </Txt>
      </div>
      <Txt
        variant="body-sm"
        tone="ink"
        truncate
        title={scenario.simulated ? `Simulated: ${scenario.simulated}` : undefined}
      >
        {scenario.title}
      </Txt>
      <div className="flex items-center gap-2">
        <Txt variant="meta" tone="muted" truncate className="min-w-0 flex-1">
          {current?.title}
        </Txt>
        <Button size="icon-sm" variant="ghost" tooltip="Previous step ([)" onClick={previous} disabled={step === 0}>
          <IconChevronLeftMedium />
        </Button>
        <Button size="icon-sm" variant="ghost" tooltip="Next step (])" onClick={next} disabled={step >= total - 1}>
          <IconChevronRightMedium />
        </Button>
        <Button size="icon-sm" variant="ghost" tooltip="Restart" onClick={restart}>
          <IconArrowRotateCounterClockwise />
        </Button>
      </div>
      {notice && (
        <Txt variant="meta" tone="muted" role="status">
          {notice}
        </Txt>
      )}
    </div>
  );
}
