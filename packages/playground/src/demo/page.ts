import type { DemoServer } from './server';
import type { ScenarioStep } from './types';

/* ----------------------------------------------------------------------------------------------------------------
 * The demo's few touches on the page itself, all from outside the app: it keeps an unscripted message from being
 * sent, carries the demo into pages opened in a new tab, and plays a step's user action through the page's own
 * controls so the app runs its real flow (the pending bubble, the dock's outcome row).
 * ---------------------------------------------------------------------------------------------------------------- */

const COMPOSER = 'form[data-slot="composer"]';
export const COMPOSER_INPUT = 'textarea[data-slot="composer-input"]';
/** Where the step control lives; the page's own controls are looked for outside it. */
export const DEMO_CONTROL = '[data-demo-control]';

/**
 * Keeps the composer from sending when no user turn is scripted next: typing works, sending says so quietly.
 * Listens before the app does (window, capture phase).
 */
export function guardComposer(server: DemoServer, onBlocked: () => void): () => void {
  const blocks = () => !server.expects('send');
  const inComposer = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest(COMPOSER));

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    if (!(event.target instanceof HTMLTextAreaElement) || !event.target.matches(COMPOSER_INPUT)) return;
    if (!event.target.value.trim() || !blocks()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    onBlocked();
  };
  const onSubmit = (event: SubmitEvent) => {
    if (!inComposer(event.target) || !blocks()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    onBlocked();
  };
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('submit', onSubmit, true);
  return () => {
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('submit', onSubmit, true);
  };
}

/** A page Studio opens in a new tab (a schedule's page) opens in demo mode too, on the same scenario state. */
export function carryDemoIntoNewTabs(server: DemoServer, controls: () => boolean): () => void {
  const onClick = (event: MouseEvent) => {
    const link = event.target instanceof Element ? event.target.closest('a[target="_blank"]') : null;
    if (!(link instanceof HTMLAnchorElement)) return;
    const url = new URL(link.href, window.location.href);
    if (url.origin !== window.location.origin || url.searchParams.has('demo')) return;
    url.searchParams.set('demo', server.scenario.id);
    url.searchParams.set('resume', '1');
    if (!controls()) url.searchParams.set('controls', '0');
    link.href = url.toString();
  };
  // Before the click opens the tab: pointerdown also covers a middle click.
  window.addEventListener('pointerdown', onClick, true);
  window.addEventListener('click', onClick, true);
  return () => {
    window.removeEventListener('pointerdown', onClick, true);
    window.removeEventListener('click', onClick, true);
  };
}

const visible = (element: Element) => element instanceof HTMLElement && element.offsetParent !== null;

/**
 * The page's own enabled button with this label (its text, or the name of an icon button such as Pause), outside the
 * demo control. The dock's first: it acts on the request the script means (the oldest), where an opened step's tracker
 * may hold another one.
 */
function pageButton(label: string): HTMLButtonElement | undefined {
  return [
    ...document.querySelectorAll<HTMLButtonElement>('[data-dock] button'),
    ...document.querySelectorAll('button'),
  ].find(
    button =>
      !button.disabled &&
      button.getAttribute('aria-disabled') !== 'true' &&
      !button.closest(DEMO_CONTROL) &&
      (button.textContent?.trim() === label || button.getAttribute('aria-label') === label) &&
      visible(button),
  );
}

/** Types into the composer the way a person does, so the app's own state takes the text. */
function typeIntoComposer(text: string): HTMLFormElement | undefined {
  const input = document.querySelector<HTMLTextAreaElement>(COMPOSER_INPUT);
  const form = input?.closest<HTMLFormElement>(COMPOSER);
  if (!input || !form || input.disabled) return undefined;
  const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  setValue?.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return form;
}

/**
 * Plays a step's user action through the page: sends its message from the composer, clicks Approve, Decline or
 * Pause. The request that follows moves the demo server to the step. Returns false when the page has no such control
 * (Studio's current chat has no Pause, a composer may be disabled): the step is then entered directly.
 */
export function performOnPage(step: ScenarioStep): boolean {
  switch (step.via) {
    case 'send': {
      if (!step.message) return false;
      const form = typeIntoComposer(step.message);
      if (!form) return false;
      // The app reads the text from its state: submit once React has taken it.
      requestAnimationFrame(() => form.requestSubmit());
      return true;
    }
    case 'approve':
    case 'decline':
    case 'pause':
    case 'resume': {
      const button = pageButton(step.via[0].toUpperCase() + step.via.slice(1));
      button?.click();
      return Boolean(button);
    }
    default:
      return false;
  }
}
