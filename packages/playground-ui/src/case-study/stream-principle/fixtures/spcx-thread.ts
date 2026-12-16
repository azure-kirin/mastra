/**
 * The SPCX thread (`b4798366-…`, "SPCX stock price now and recurring every-minute updates") as Studio's demo plays
 * it, copied from the demo's recording (`packages/playground/src/demo/fixtures/recorded/thread-b4798366.ts`) and
 * trimmed to what the stream reads: no source parts, no empty reasoning, no encrypted search content, no token
 * estimates. The demo's "Stop the schedule" turn is left out, as the demo leaves it out.
 */
import type { MastraDBMessage } from '@mastra/core/agent/message-list';

/** A message as the API serves it: its time is a string. */
function stored(message: { createdAt: string } & Record<string, unknown>): MastraDBMessage {
  return { ...message, createdAt: new Date(message.createdAt) } as unknown as MastraDBMessage;
}

/** The user asks for the price now and every minute. */
export const ASK_PRICE = stored({
  id: 'b15124ea-0dc0-4f23-991d-6ed8c2edba49',
  role: 'signal',
  type: 'user',
  createdAt: '2026-12-11T09:30:16.082Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'text',
        text: 'Tell me the SPCX stock price now, then every minute.',
        createdAt: 1796981416082,
      },
    ],
    metadata: {
      signal: {
        id: 'b15124ea-0dc0-4f23-991d-6ed8c2edba49',
        type: 'user',
        tagName: 'user',
        createdAt: '2026-12-11T09:30:16.082Z',
        acceptedAt: '2026-12-11T09:30:16.075Z',
        attributes: {
          timeZone: 'UTC',
        },
        metadata: {
          clientMessageId: 'client-set-8366ddaf-0e34-4f5c-9feb-55581bf658c8',
        },
      },
    },
  },
});

/** The reply: a web search, the schedule it started (`start_schedule` returns the schedule), the answer. */
export const FIRST_REPLY = stored({
  id: '30d00ba2-111d-4d73-bd61-852073d6df4b',
  role: 'assistant',
  createdAt: '2026-12-11T09:30:20.651Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'tool-invocation',
        toolInvocation: {
          toolCallId: 'srvtoolu_01AzWu2wS4XJ57pqFRK4ZNnW',
          toolName: 'web_search',
          args: {
            query: 'SPCX stock price today',
          },
          state: 'result',
          result: [
            {
              url: 'https://www.coindesk.com/price/stock/spcx',
              title: 'SPCX Stock Price Today',
              pageAge: null,
              type: 'web_search_result',
            },
            {
              url: 'https://www.investing.com/equities/spacex',
              title: 'SpaceX Stock: IPO Date, Share Price & News - Investing.com',
              pageAge: '36 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.coingecko.com/en/stocks/spacex',
              title: 'SpaceX Stock Price: SPCX Stock Chart, Market Cap & News Today',
              pageAge: '11 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.google.com/finance/beta/quote/SPCX:NASDAQ',
              title: 'Space Exploration Technologies Corp (SPCX) Stock Price & News - Google Finance',
              pageAge: '135 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.investing.com/news/stock-market-news/why-is-space-exploration-technologies-stock-climbing-today-93CH-5079800',
              title: 'Why is Space Exploration Technologies stock climbing today? By Investing.com',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.trading212.com/trading-instruments/invest/SPCX.US',
              title: 'Invest in SpaceX, NASDAQ: SPCX Stock - Commission-Free Investing',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.google.com/finance/quote/SPCX:NASDAQ',
              title: 'Space Exploration Technologies Corp (SPCX: NASDAQ) Stock Price & News - Google Finance',
              pageAge: '10 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.fool.com/investing/2026/12/10/prediction-these-2-stocks-will-be-worth-more-than-spacex-by-the-end-of-2027/',
              title: 'Prediction: These 2 Stocks Will Be Worth More Than SpaceX by the End of 2027',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://robinhood.com/us/en/stocks/SPCX/',
              title: 'The SPAC and New Issue ETF',
              pageAge: null,
              type: 'web_search_result',
            },
          ],
        },
        providerExecuted: true,
        createdAt: 1796981420651,
      },
      {
        type: 'tool-invocation',
        toolInvocation: {
          state: 'result',
          result: {
            id: 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
            agentId: 'agent',
            threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
            resourceId: 'agent',
            prompt:
              "Look up the latest SpaceX (Nasdaq: SPCX) stock price and report it in one short line: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
            cron: '* * * * *',
            status: 'active',
            nextFireAt: 1796981460000,
            createdAt: 1796981420656,
            updatedAt: 1796981420656,
          },
          toolCallId: 'toolu_01T2pwgc5vPmrF1V2A6Mdhtk',
          toolName: 'start_schedule',
          args: {
            schedule: '* * * * *',
            prompt:
              "Look up the latest SpaceX (Nasdaq: SPCX) stock price and report it in one short line: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
          },
        },
        updatedAt: 1796981420659,
      },
      {
        type: 'step-start',
        createdAt: 1796981420662,
        model: 'anthropic/claude-sonnet-5-5',
      },
      {
        type: 'text',
        text: '**SPCX (Space Exploration Technologies Corp, Nasdaq)** is at about **$139.87** right now.\n\n-',
        createdAt: 1796981423640,
      },
      {
        type: 'text',
        text: 'The price is up 1.72% (+$2.37) as of 4:00 PM ET.',
        createdAt: 1796981423640,
      },
      {
        type: 'text',
        text: '-',
        createdAt: 1796981423640,
      },
      {
        type: 'text',
        text: "Google Finance's earlier quote on Dec 10 was $140.04.",
        createdAt: 1796981423640,
      },
      {
        type: 'text',
        text: '',
        createdAt: 1796981423640,
      },
      {
        type: 'text',
        text: 'The 52-week range is $104.83 to $225.64.',
        createdAt: 1796981423640,
      },
      {
        type: 'text',
        text: "The sources differ by a few cents and by timestamp. These are web-page quotes, not a licensed real-time feed, so they may lag by a few minutes. Don't trade on them.\n\nI've started a recurring schedule that runs every minute. Its ID is `agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f`. Each run looks up the latest SPCX price and reports it in one line. If the market is closed, the price will stay flat, and the report will say so.\n\nTo stop the updates, tell me and I'll pause the schedule.",
        createdAt: 1796981423640,
      },
    ],
  },
});

/** The schedule’s first run: the signal it sent. */
export const FIRST_RUN_SIGNAL = stored({
  id: '6e196a70-51c4-4947-a694-f08b8577a6b7',
  role: 'signal',
  type: 'schedule',
  createdAt: '2026-12-11T09:31:00.008Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'text',
        text: "Look up the latest SpaceX (Nasdaq: SPCX) stock price and report it in one short line: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
        createdAt: 1796981460008,
      },
    ],
    metadata: {
      signal: {
        id: '6e196a70-51c4-4947-a694-f08b8577a6b7',
        type: 'notification',
        tagName: 'schedule',
        createdAt: '2026-12-11T09:31:00.008Z',
        acceptedAt: '2026-12-11T09:31:00.004Z',
      },
    },
    providerMetadata: {
      mastra: {
        schedule: {
          scheduleId: 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
          threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
        },
      },
    },
  },
});

/** The first run’s reply: one search, the answer. */
export const FIRST_RUN_REPLY = stored({
  id: 'fd735b06-4a6e-4514-996b-00670e9ce8a2',
  role: 'assistant',
  createdAt: '2026-12-11T09:31:03.418Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'tool-invocation',
        toolInvocation: {
          toolCallId: 'srvtoolu_014n8BqtqL9eskyCHSjgWdBo',
          toolName: 'web_search',
          args: {
            query: 'SPCX SpaceX stock price now',
          },
          state: 'result',
          result: [
            {
              url: 'https://www.coingecko.com/en/stocks/spacex',
              title: 'SpaceX Stock Price: SPCX Stock Chart, Market Cap & News Today',
              pageAge: '11 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.investing.com/equities/spacex',
              title: 'SpaceX Stock: IPO Date, Share Price & News - Investing.com',
              pageAge: '36 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.trading212.com/trading-instruments/invest/SPCX.US',
              title: 'Invest in SpaceX, NASDAQ: SPCX Stock - Commission-Free Investing',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.benzinga.com/trading-ideas/movers/26/12/64042024/spacex-stock-climbs-whats-going-on',
              title: "SpaceX Stock Climbs: What's Going On? - SpaceX (NASDAQ:SPCX) - Benzinga",
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://en.wikipedia.org/wiki/Initial_public_offering_of_SpaceX',
              title: 'Initial public offering of SpaceX',
              pageAge: null,
              type: 'web_search_result',
            },
            {
              url: 'https://www.fool.com/investing/2026/12/10/spacex-could-make-this-ai-stock-a-huge-winner-too-hint-its-not-tesla/',
              title: "SpaceX Could Make This AI Stock a Huge Winner Too (Hint: It's Not Tesla)",
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://fool.com/investing/2026/12/10/spacex-tried-to-buy-tesla-if-they-try-again-it-should-be-the-other-way-around',
              title: 'SpaceX Tried to Buy Tesla. If They Try Again, It Should Be the Other Way Around.',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://fool.com/investing/2026/12/10/as-tesla-spacex-merger-talks-end-only-one-of-the-stocks-is-a-buy',
              title: 'As the Tesla-SpaceX Merger Talks End, Only One of the Stocks Is a Buy',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.fool.com/investing/2026/12/10/prediction-these-2-stocks-will-be-worth-more-than-spacex-by-the-end-of-2027/',
              title: 'Prediction: These 2 Stocks Will Be Worth More Than SpaceX by the End of 2027',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
          ],
        },
        providerExecuted: true,
        createdAt: 1796981463418,
      },
      {
        type: 'text',
        text: '**SPCX: $139.22, +$1.24 (+0.90%)**, as of the 4:00 PM ET close on Dec 10.',
        createdAt: 1796981463418,
      },
      {
        type: 'text',
        text: "That's the last quote I could find.",
        createdAt: 1796981463418,
      },
      {
        type: 'text',
        text: "The market is likely closed or pre-open right now, so the price isn't updating live. I found no Dec 11 trading quote.\n\nQuotes from other sites differ slightly. CoinDesk showed $139.87 earlier, and a tokenized-asset listing showed about $137.87.",
        createdAt: 1796981463418,
      },
    ],
  },
});

/** The schedule’s second run. */
export const SECOND_RUN_SIGNAL = stored({
  id: '8630d3d0-84e7-4493-8882-b10b21886e94',
  role: 'signal',
  type: 'schedule',
  createdAt: '2026-12-11T09:32:00.007Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'text',
        text: "Look up the latest SpaceX (Nasdaq: SPCX) stock price and report it in one short line: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
        createdAt: 1796981520007,
      },
    ],
    metadata: {
      signal: {
        id: '8630d3d0-84e7-4493-8882-b10b21886e94',
        type: 'notification',
        tagName: 'schedule',
        createdAt: '2026-12-11T09:32:00.007Z',
        acceptedAt: '2026-12-11T09:32:00.002Z',
      },
    },
    providerMetadata: {
      mastra: {
        schedule: {
          scheduleId: 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
          threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
        },
      },
    },
  },
});

/** The second run’s reply: a search, then memory compressed the thread. */
export const SECOND_RUN_REPLY = stored({
  id: '1fc862ef-d8b7-4ef3-a418-9b79da754dc4',
  role: 'assistant',
  createdAt: '2026-12-11T09:32:02.669Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'tool-invocation',
        toolInvocation: {
          toolCallId: 'srvtoolu_01Wiymg8Rjz9wgbB2pq4tLzh',
          toolName: 'web_search',
          args: {
            query: 'SPCX SpaceX shares today Dec 11',
          },
          state: 'result',
          result: [
            {
              url: 'https://fool.com/investing/2026/12/11/spacex-tesla-call-off-merger-stock-want-own-now-answer-might-surprise',
              title:
                "SpaceX and Tesla Call Off Merger. This is the Stock I'd Want to Own Now (the Answer Might Surprise You)",
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.tradingview.com/symbols/NASDAQ-SPCX/',
              title: 'SpaceX Stock Price, Chart & IPO Details — TradingView',
              pageAge: '3 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.fool.com/investing/2026/12/10/as-tesla-spacex-merger-talks-end-only-one-of-the-stocks-is-a-buy/',
              title: 'As the Tesla-SpaceX Merger Talks End, Only One of the Stocks Is a Buy',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://en.wikipedia.org/wiki/Initial_public_offering_of_SpaceX',
              title: 'Initial public offering of SpaceX',
              pageAge: null,
              type: 'web_search_result',
            },
            {
              url: 'https://longbridge.com/en/news/308372128',
              title: "SpaceX Stock Climbs: What's Going On?",
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://finance.yahoo.com/quote/SPCX/',
              title: 'Space Exploration Technologies Corp. (SPCX) Stock Price, News, Quote & History - Yahoo Finance',
              pageAge: '1 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://investing.com/news/stock-market-news/why-is-space-exploration-technologies-stock-climbing-today-93CH-5079800',
              title: 'Why is Space Exploration Technologies stock climbing today? By Investing.com',
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://fool.com/investing/2026/12/10/tesla-stock-dropped-after-the-spacex-merger-was-called-off-it-s-still-overvalued',
              title: "Tesla Stock Dropped After the SpaceX Merger Was Called Off. It's Still Overvalued.",
              pageAge: '0 days ago',
              type: 'web_search_result',
            },
            {
              url: 'https://www.cnbc.com/quotes/SPCX',
              title: "Check out Space Exploration Technologies Corp's stock price (SPCX) in real time",
              pageAge: '2 days ago',
              type: 'web_search_result',
            },
          ],
        },
        providerExecuted: true,
        createdAt: 1796981522669,
      },
      {
        type: 'text',
        text: '**SPCX: $139.22, +$1.24 (+0.90%)**, regular-session close on Dec 10 at 4:00 PM ET.',
        createdAt: 1796981522669,
      },
      {
        type: 'text',
        text: 'Yahoo shows an overnight quote of $136.60 (-1.88%) from the Blue Ocean ATS at 12:33 AM ET.',
        createdAt: 1796981522669,
      },
      {
        type: 'text',
        text: "The regular market is closed, so the price is unchanged since the last report. I'll update when the Dec 11 session opens.",
        createdAt: 1796981522669,
      },
      {
        type: 'data-om-buffering-start',
        data: {
          cycleId: 'buffer-obs-1796981529545-ttjuma4ci',
          operationType: 'observation',
          startedAt: '2026-12-11T09:32:09.545Z',
          tokensToBuffer: 6329,
          recordId: '322be977-5d3b-4885-b365-690769149d37',
          threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
          threadIds: ['b4798366-ddaf-4e34-af5c-dfeb55581bf6'],
          config: {
            messageTokens: 30000,
            observationTokens: 40000,
            scope: 'thread',
          },
        },
      },
      {
        type: 'data-om-buffering-end',
        data: {
          cycleId: 'buffer-obs-1796981529545-ttjuma4ci',
          operationType: 'observation',
          completedAt: '2026-12-11T09:32:12.498Z',
          durationMs: 2953,
          tokensBuffered: 6329,
          bufferedTokens: 366,
          recordId: '322be977-5d3b-4885-b365-690769149d37',
          threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
          observations:
            'Date: Dec 11, 2026\n* 🔴 (11:30) User asked for SPCX (SpaceX, Nasdaq) stock price now, then updated every minute.\n  * -> Agent searched web, reported SPCX ~$139.87, up 1.72% (+$2.37) as of 4:00 PM ET; 52-week range $104.83–$225.64. Noted quotes are web-page quotes, may lag, not for trading.\n  * -> Agent created recurring schedule (every minute, cron "* * * * *"), ID agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f. Each run: one-line price, change vs. previous close, quote timestamp, market-closed note.\n* 🟡 (11:31) Scheduled run: agent found latest regular-session close SPCX $139.22, +$1.24 (+0.90%), at 4:00 PM ET Dec 10. No Dec 11 trading quote found; market likely closed/pre-open. CoinDesk showed $139.87; tokenized listing ~$137.87.\n* 🟡 (11:32) Scheduled run: agent confirmed $139.22 regular close Dec 10. Yahoo overnight quote $136.60 (-1.88%) from Blue Ocean ATS at 12:33 AM ET. Regular market closed, price unchanged; agent said it would update when Dec 11 session opens.\n* 🔴 (11:33) User asked to stop the schedule.\n  * ✅ Stop-schedule request received; SPCX price-update schedule (agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f) to be paused/stopped per user request.',
        },
      },
    ],
  },
});

/** The user asks for a file and its deletion. */
export const ASK_NOTES = stored({
  id: '87589365-e7c0-41d3-af93-bacd6b6dc025',
  role: 'signal',
  type: 'user',
  createdAt: '2026-12-11T09:32:23.472Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'text',
        text: 'Create notes.md with three lines, then delete it.',
        createdAt: 1796981543472,
      },
    ],
    metadata: {
      signal: {
        id: '87589365-e7c0-41d3-af93-bacd6b6dc025',
        type: 'user',
        tagName: 'user',
        createdAt: '2026-12-11T09:32:23.472Z',
        acceptedAt: '2026-12-11T09:32:23.467Z',
        attributes: {
          timeZone: 'UTC',
        },
        metadata: {
          clientMessageId: 'client-set-0e342f5c-dfeb-4558-9bf6-58c88f82068e',
        },
      },
    },
  },
});

/** The reply that wrote the file and deleted it once approved. */
export const NOTES_STEPS = stored({
  id: '94acace3-0c02-41a9-a389-15e9ca9a334e',
  role: 'assistant',
  createdAt: '2026-12-11T09:32:24.818Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'tool-invocation',
        toolInvocation: {
          state: 'result',
          result: 'Wrote 105 bytes to notes.md',
          toolCallId: 'toolu_01CPjSodzj7Qob65iBao3jQ8',
          toolName: 'mastra_workspace_write_file',
          args: {
            path: 'notes.md',
            content:
              'Line one: hello from Mastra.\nLine two: this is a temporary note.\nLine three: it will be deleted shortly.\n',
          },
        },
        updatedAt: 1796981544832,
        createdAt: 1796981548654,
      },
      {
        type: 'data-workspace-metadata',
        data: {
          toolName: 'mastra_workspace_write_file',
          toolCallId: 'toolu_01CPjSodzj7Qob65iBao3jQ8',
          id: 'agent-workspace',
          name: 'Agent Workspace',
        },
        createdAt: 1796981544829,
      },
      {
        type: 'step-start',
        createdAt: 1796981544836,
        model: 'anthropic/claude-sonnet-5-5',
      },
      {
        type: 'tool-invocation',
        toolInvocation: {
          state: 'result',
          toolCallId: 'toolu_01Dwd8KaYC8NuProatpaCNcn',
          toolName: 'mastra_workspace_delete',
          args: {
            path: 'notes.md',
          },
          result: 'Deleted notes.md',
        },
        createdAt: 1796981545803,
        updatedAt: 1796981548660,
      },
      {
        type: 'data-workspace-metadata',
        data: {
          toolName: 'mastra_workspace_delete',
          toolCallId: 'toolu_01Dwd8KaYC8NuProatpaCNcn',
          id: 'agent-workspace',
          name: 'Agent Workspace',
        },
        createdAt: 1796981548657,
      },
      {
        type: 'step-start',
        createdAt: 1796981548666,
      },
    ],
  },
});

/** The closing answer after the approval. */
export const NOTES_ANSWER = stored({
  id: '38afe160-f85b-4805-a434-812c0e044487',
  role: 'assistant',
  createdAt: '2026-12-11T09:32:29.791Z',
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  resourceId: 'agent',
  content: {
    format: 2,
    parts: [
      {
        type: 'text',
        text: 'I created `notes.md` with three lines, then deleted it. The workspace has no leftover files.\n\nThe three lines were:\n1. Line one: hello from Mastra.\n2. Line two: this is a temporary note.\n3. Line three: it will be deleted shortly.\n\nfile://~/code/studio-demo/src/mastra/public/workspace/',
        createdAt: 1796981549791,
      },
    ],
  },
});

/** The schedule the first reply started, as the API serves it. */
export const SCHEDULE = {
  id: 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
  cron: '* * * * *',
  prompt:
    "Look up the latest SpaceX (Nasdaq: SPCX) stock price and report it in one short line: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
  threadId: 'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
};

/** The schedule's two runs, oldest first: when each fired (ms) and what it cost (Studio's estimate, in dollars). */
export const SCHEDULE_RUNS = [
  { at: 1796981460004, cost: 0.105718 + 0.00309 },
  { at: 1796981520002, cost: 0.140196 + 0.00219 },
];
