import { getResponse } from 'msw';
import type { HttpHandler } from 'msw';

/* ----------------------------------------------------------------------------------------------------------------
 * In demo mode nothing reaches the server. Every request to the API is answered by the demo's MSW handlers, in the
 * page itself (no service worker); a request no handler answers fails at once and names itself in the console.
 * ---------------------------------------------------------------------------------------------------------------- */

/** The server's routes as the page sees them: the API prefix, plus what the dev server proxies beside it. */
function isServerUrl(url: URL, apiPrefix: string, serverOrigin: string): boolean {
  if (url.origin === serverOrigin) return true;
  if (url.origin !== window.location.origin) return false;
  return [apiPrefix, '/voice', '/refresh-events'].some(prefix => url.pathname.startsWith(prefix));
}

function refuse(method: string, url: string): Response {
  console.error(`[demo] No recorded response for ${method} ${url}. The request was not sent.`);
  return Response.json({ error: `Demo mode: no recorded response for ${method} ${url}` }, { status: 501 });
}

/** Routes every request to the server through `handlers`. */
export function interceptServer(handlers: HttpHandler[]): void {
  const apiPrefix = window.MASTRA_API_PREFIX || '/api';
  const serverOrigin = `${window.MASTRA_SERVER_PROTOCOL || 'http'}://${window.MASTRA_SERVER_HOST || 'localhost'}:${window.MASTRA_SERVER_PORT || 4111}`;
  const toServer = (url: string | URL) => isServerUrl(new URL(url, window.location.href), apiPrefix, serverOrigin);

  const send = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const request = new Request(input, init);
    if (!toServer(request.url)) return send(input, init);
    return (await getResponse(handlers, request)) ?? refuse(request.method, request.url);
  };

  // The app talks to the server through fetch; anything else that tries is stopped and named.
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function openUnlessServer(this: XMLHttpRequest, ...args: Parameters<typeof open>) {
    const [method, url] = args;
    if (toServer(url)) {
      refuse(method, String(url));
      throw new Error(`Demo mode: ${method} ${String(url)} was not sent`);
    }
    return open.apply(this, args);
  } as typeof open;

  const NativeEventSource = window.EventSource;
  window.EventSource = class DemoEventSource extends NativeEventSource {
    constructor(url: string | URL, init?: EventSourceInit) {
      if (toServer(url)) {
        refuse('GET', String(url));
        throw new Error(`Demo mode: event stream ${String(url)} was not opened`);
      }
      super(url, init);
    }
  };

  const beacon = navigator.sendBeacon?.bind(navigator);
  if (beacon) {
    navigator.sendBeacon = (url, data) => (toServer(url) ? (refuse('POST', String(url)), false) : beacon(url, data));
  }
}
