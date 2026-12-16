import type { ReactNode } from 'react';
import { DEMO_FLAG_KEY } from './boot';
import type { DemoRequest } from './boot';
import { DemoLayer } from './controls';
import { createDemoHandlers } from './handlers';
import { interceptServer } from './intercept';
import { carryDemoIntoNewTabs, guardComposer } from './page';
import { SCENARIOS, scenarioById } from './scenarios';
import { DemoServer, STATE_KEY } from './server';

/**
 * Turns the demo on before Studio starts: the mocked server, every request to the real one answered from it, the
 * page guards. Returns the step control, which Studio draws inside its query client.
 */
export function startDemo(request: DemoRequest): ReactNode | undefined {
  const scenario = scenarioById(request.scenarioId);
  if (!scenario) {
    console.error(
      `[demo] Unknown scenario "${request.scenarioId}". Scenarios: ${SCENARIOS.map(entry => entry.id).join(', ')}.`,
    );
    window.sessionStorage.removeItem(DEMO_FLAG_KEY);
    return undefined;
  }

  const server = new DemoServer({
    scenarios: SCENARIOS,
    scenarioId: scenario.id,
    step: request.step,
    resume: request.step === undefined,
    storage: window.localStorage,
  });
  interceptServer(createDemoHandlers(server));
  // Pages opened from the chat (a schedule's page) share the state: what one tab does, the others show.
  window.addEventListener('storage', event => {
    if (event.key === STATE_KEY) server.sync(event.newValue);
  });

  // Named in the address: open the scenario's thread, wherever the address pointed.
  if (request.fromAddress && !request.resume) {
    const base = window.MASTRA_STUDIO_BASE_PATH || '';
    const url = new URL(window.location.href);
    url.pathname = `${base}/agents/${scenario.agentId}/threads/${scenario.threadId}`;
    window.history.replaceState(window.history.state, '', url);
  }

  guardComposer(server, () => {
    console.info('[demo] Nothing scripted to send at this step; the message was not sent.');
    server.notify('Nothing scripted to send at this step');
  });
  carryDemoIntoNewTabs(server, () => request.controls);

  console.info(
    `[demo] Demo data: "${scenario.title}", step ${server.state.step + 1}/${scenario.steps.length}. Every API request is answered from recordings; nothing reaches the server. ?demo=off turns it off.`,
  );
  return <DemoLayer server={server} controls={request.controls} />;
}
