import type { ReactNode } from 'react';

/* ----------------------------------------------------------------------------------------------------------------
 * The demo layer's switch, read before Studio starts. `?demo=<scenario>` turns it on for this tab (and starts the
 * scenario from its first step, or from step `&step=<n>`, counted from 1), `?demo=off` turns it off, `&controls=0` hides the step control.
 * Without the parameter the tab keeps what it was last asked. Off, nothing else of the layer is loaded.
 * ---------------------------------------------------------------------------------------------------------------- */

/** The tab's switch (sessionStorage). The rule is repeated in index.html, which keeps the dev refresh stream closed. */
export const DEMO_FLAG_KEY = 'mastra-studio:demo';

export interface DemoRequest {
  scenarioId: string;
  /** Show the step control. */
  controls: boolean;
  /** Start at this step (0-based; the address counts from 1); otherwise continue where the scenario stands. */
  step?: number;
  /** Continue the stored state of the scenario even though the address names it (a page opened from the demo). */
  resume: boolean;
  /** The address named the scenario: open its thread unless continuing. */
  fromAddress: boolean;
}

interface DemoFlag {
  scenarioId: string;
  controls: boolean;
}

const DEMO_PARAMS = ['demo', 'step', 'controls', 'resume'];

function readFlag(): DemoFlag | undefined {
  try {
    const raw = window.sessionStorage.getItem(DEMO_FLAG_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : undefined;
    if (parsed && typeof parsed === 'object' && 'scenarioId' in parsed && typeof parsed.scenarioId === 'string') {
      return { scenarioId: parsed.scenarioId, controls: !('controls' in parsed) || parsed.controls !== false };
    }
  } catch {
    // Unreadable storage: the tab is not in demo mode.
  }
  return undefined;
}

function writeFlag(flag: DemoFlag | undefined) {
  try {
    if (flag) window.sessionStorage.setItem(DEMO_FLAG_KEY, JSON.stringify(flag));
    else window.sessionStorage.removeItem(DEMO_FLAG_KEY);
  } catch {
    // Without storage the demo lasts until the next reload.
  }
}

/** Reads the switch from the address, then the tab; takes the demo parameters out of the address. */
export function readDemoRequest(): DemoRequest | undefined {
  const url = new URL(window.location.href);
  const asked = url.searchParams.get('demo');
  const stepParam = url.searchParams.get('step');
  const controlsParam = url.searchParams.get('controls');
  const resume = url.searchParams.get('resume') === '1';
  // `step` and `controls` are the demo's only while it is on; other pages may use the names.
  if (asked !== null || (readFlag() && DEMO_PARAMS.some(param => url.searchParams.has(param)))) {
    for (const param of DEMO_PARAMS) url.searchParams.delete(param);
    // A reload continues the scenario instead of starting it again.
    window.history.replaceState(window.history.state, '', url);
  }

  if (asked === 'off') {
    writeFlag(undefined);
    return undefined;
  }
  const stored = readFlag();
  const scenarioId = asked ?? stored?.scenarioId;
  if (!scenarioId) return undefined;
  const controls = controlsParam === null ? (asked ? true : (stored?.controls ?? true)) : controlsParam !== '0';
  writeFlag({ scenarioId, controls });
  // `&step=3` is the third step, as the control counts.
  const step = stepParam !== null && Number.isInteger(Number(stepParam)) ? Number(stepParam) - 1 : undefined;
  return {
    scenarioId,
    controls,
    step: asked && !resume ? (step ?? 0) : step,
    resume,
    fromAddress: asked !== null,
  };
}

/** Starts the demo layer when the tab asks for it. Returns what Studio draws over the app (the step control). */
export async function startDemoIfRequested(): Promise<ReactNode | undefined> {
  const request = readDemoRequest();
  if (!request) return undefined;
  const { startDemo } = await import('./layer');
  return startDemo(request);
}
