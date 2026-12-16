import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

/* ----------------------------------------------------------------------------------------------------------------
 * The pages read their numbers from the page: a value table or a measurement prints what renders and what the register
 * resolves to, never a number typed in. Every reader takes a root and returns the text it prints.
 * ---------------------------------------------------------------------------------------------------------------- */

export type Reader = (root: HTMLElement) => string;

/** Marks the elements a reader adds for a moment to resolve a variable or a token. */
const PROBE = 'data-measure-probe';

const isProbeRecord = (record: MutationRecord) =>
  record.type === 'childList' &&
  [...record.addedNodes, ...record.removedNodes].every(node => node instanceof HTMLElement && node.hasAttribute(PROBE));

/**
 * The readers' texts for the specimen under `rootRef`, read again whenever it resizes or its content changes (a fold
 * opens, a state switches).
 */
export function useReadings(
  rootRef: RefObject<HTMLElement | null>,
  readers: Record<string, Reader>,
): Record<string, string> {
  const [readings, setReadings] = useState<Record<string, string>>({});
  const readersRef = useRef(readers);
  readersRef.current = readers;

  // After the commit, not during it: a legend inside its own specimen runs before the specimen's ref is set.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let frame = 0;
    const read = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next: Record<string, string> = {};
        for (const [key, reader] of Object.entries<Reader>(readersRef.current)) {
          try {
            next[key] = reader(root);
          } catch {
            next[key] = '';
          }
        }
        setReadings(current => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
      });
    };
    read();
    const resize = new ResizeObserver(read);
    resize.observe(root);
    // A reader's own probes come and go under the root: they change nothing a legend reads.
    const mutation = new MutationObserver(records => {
      if (records.every(isProbeRecord)) return;
      read();
    });
    mutation.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    // The theme lives on <html>: a switch repaints every ink and surface.
    const theme = new MutationObserver(read);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
      theme.disconnect();
    };
  }, [rootRef]);

  return readings;
}

/* --- Readers' parts ------------------------------------------------------------------------------------------- */

export function find(root: HTMLElement, selector: string): HTMLElement {
  const element = root.matches(selector) ? root : root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`Nothing matches ${selector}`);
  return element;
}

/** The innermost element under `root` whose own text starts with `text`. */
export function byText(root: HTMLElement, text: string, within = '*'): HTMLElement {
  const own = (element: Element) =>
    [...element.childNodes]
      .filter(node => node.nodeType === Node.TEXT_NODE)
      .map(node => node.textContent)
      .join('')
      .trim();
  for (const element of root.querySelectorAll<HTMLElement>(within)) {
    if (own(element).startsWith(text)) return element;
  }
  throw new Error(`No text ${text}`);
}

const round = (value: number) => String(Math.round(value * 100) / 100);

/** A length in px, as a number on the page ("16"). */
export const px = (value: string) => round(parseFloat(value));

/** Size and line, "16/28". */
export function sizeLine(element: Element): string {
  const style = getComputedStyle(element);
  return `${px(style.fontSize)}/${px(style.lineHeight)}`;
}

/** The corner radius, from the top start corner. */
export function radius(element: Element, pseudo?: string): string {
  return px(getComputedStyle(element, pseudo).borderTopLeftRadius);
}

/**
 * A register variable as it resolves at `element`, in px: drawn on a probe's width, so a `calc()` or a `rem` resolves
 * as the parts that read it do.
 */
export function variable(element: HTMLElement, name: string): string {
  const probe = document.createElement('div');
  probe.setAttribute(PROBE, '');
  probe.style.cssText = `position:absolute;visibility:hidden;height:0;width:var(${name})`;
  element.appendChild(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return round(width);
}

/** A weight variable as it resolves at `element` ("500"), drawn on a probe's `font-weight`. */
export function weightOf(element: HTMLElement, name: string): string {
  const probe = document.createElement('span');
  probe.setAttribute(PROBE, '');
  probe.style.cssText = `position:absolute;visibility:hidden;font-weight:var(${name})`;
  element.appendChild(probe);
  const value = getComputedStyle(probe).fontWeight;
  probe.remove();
  return value;
}

/** The text an element shows on screen: what only assistive technology reads (`sr-only`) left out. */
export function visibleText(element: HTMLElement): string {
  const copy = element.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('.sr-only').forEach(hidden => hidden.remove());
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** The names of the buttons and links under `element`, as a pointer reads them: label, or tooltip name. */
export function controls(element: HTMLElement): string {
  return [...element.querySelectorAll<HTMLElement>('button, a[href]')]
    .filter(control => control.getBoundingClientRect().width > 0 && control.getAttribute('data-active') !== 'false')
    .map(control => control.getAttribute('aria-label') || visibleText(control))
    .filter(Boolean)
    .join(', ');
}

/** The smallest text in the specimen: every element that holds visible text of its own. */
export function smallestText(root: HTMLElement): string {
  let smallest = Infinity;
  let count = 0;
  for (const element of root.querySelectorAll<HTMLElement>('*')) {
    const own = [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    if (!own) continue;
    const box = element.getBoundingClientRect();
    // Text for assistive technology only (`sr-only`) is clipped to 1 px: it is not on screen.
    if (box.width <= 1 || box.height <= 1) continue;
    count += 1;
    smallest = Math.min(smallest, parseFloat(getComputedStyle(element).fontSize));
  }
  return count === 0 ? '' : `${round(smallest)} px, across ${count} text elements`;
}

/** The distance from one element's edge to another's, in px. */
export function between(
  from: Element,
  fromEdge: 'top' | 'bottom' | 'left' | 'right',
  to: Element,
  toEdge: typeof fromEdge,
) {
  return round(to.getBoundingClientRect()[toEdge] - from.getBoundingClientRect()[fromEdge]);
}

/* --- Opening a specimen as a reader would ---------------------------------------------------------------------- */

/** What a reader clicks to open everything: the fold's line, each step's row, each `Code`. */
export const OPEN_ALL = [
  '[data-trace-fold] > button',
  '[data-step-row] > button',
  '[data-stream-code] > button',
] as const;

/**
 * Opens what matches `selectors` under `rootRef`, once, as a reader's clicks would: each closed disclosure (a button
 * with `aria-expanded="false"`), in order, pass after pass while new ones appear (an opened row shows its `Code`).
 */
export function useOpened(rootRef: RefObject<HTMLElement | null>, selectors: readonly string[]) {
  const key = selectors.join('|');
  useEffect(() => {
    const root = rootRef.current;
    if (!root || selectors.length === 0) return;
    let passes = 0;
    let frame = 0;
    const pass = () => {
      let clicked = false;
      for (const selector of selectors) {
        for (const button of root.querySelectorAll<HTMLButtonElement>(selector)) {
          if (button.getAttribute('aria-expanded') !== 'false') continue;
          button.click();
          clicked = true;
        }
      }
      passes += 1;
      if (clicked && passes < 6) frame = requestAnimationFrame(pass);
    };
    frame = requestAnimationFrame(pass);
    return () => cancelAnimationFrame(frame);
    // The selectors are read once, by their joined key.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [rootRef, key]);
}
