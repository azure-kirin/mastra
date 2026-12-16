// Recorded from a local Mastra server by src/demo/record/record-fixtures.mjs. Re-record instead of editing by hand.
import type { RecordedThread } from '../../types';

/** Thread `4825b4dd-fc3f-4dc6-9ddc-579d1510170f` ("SPCX stock price now and scheduled every-minute updates"): messages, schedules, their runs and costs, and its traces. */
export const thread4825b4dd: RecordedThread = {
  thread: {
    id: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
    resourceId: 'agent',
    title: 'SPCX stock price now and scheduled every-minute updates',
    metadata: {},
    createdAt: '2026-12-11T11:42:53.345Z',
    updatedAt: '2026-12-11T11:44:58.711Z',
  },
  messages: [
    {
      id: 'def91550-bc64-4c2b-b25f-6810c4a4316d',
      content: {
        format: 2,
        parts: [
          {
            type: 'text',
            text: 'Tell me the SPCX stock price now, then every minute.',
            createdAt: 1796989373346,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'text:6791a29d035f44716b81f3e4f075776c40e01356b2022d2a2e382f8b731d95bc',
                  tokens: 12,
                },
              },
            },
          },
        ],
        metadata: {
          signal: {
            id: 'def91550-bc64-4c2b-b25f-6810c4a4316d',
            type: 'user',
            tagName: 'user',
            createdAt: '2026-12-11T11:42:53.346Z',
            acceptedAt: '2026-12-11T11:42:53.338Z',
            attributes: {
              timeZone: 'UTC',
            },
            metadata: {
              clientMessageId: 'client-set-b4ddfc3f-4dc6-4ddc-979d-1510170f0f3e',
            },
          },
        },
      },
      role: 'signal',
      createdAt: new Date('2026-12-11T11:42:53.346Z'),
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
      type: 'user',
    },
    {
      id: 'a41a7641-0919-439e-891b-a200496343fa',
      content: {
        format: 2,
        parts: [
          {
            type: 'reasoning',
            reasoning: '',
            details: [
              {
                type: 'text',
                text: '',
              },
            ],
            providerMetadata: {
              anthropic: {
                signature: '<signed by the provider>',
              },
            },
            createdAt: 1796989377462,
          },
          {
            type: 'tool-invocation',
            toolInvocation: {
              toolCallId: 'srvtoolu_01FNsyyzvfgA6RugPoFu66tW',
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
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.coingecko.com/en/stocks/spacex',
                  title: 'SpaceX Stock Price: SPCX Stock Chart, Market Cap & News Today',
                  pageAge: '11 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.google.com/finance/beta/quote/SPCX:NASDAQ',
                  title: 'Space Exploration Technologies Corp (SPCX) Stock Price & News - Google Finance',
                  pageAge: '135 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.investing.com/news/stock-market-news/why-is-space-exploration-technologies-stock-climbing-today-93CH-5079800',
                  title: 'Why is Space Exploration Technologies stock climbing today? By Investing.com',
                  pageAge: '0 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.investing.com/equities/spcx-usd-perpetual-futures',
                  title: 'SpaceX Perpetual Futures Stock Price Today',
                  pageAge: '175 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.trading212.com/trading-instruments/invest/SPCX.US',
                  title: 'Invest in SpaceX, NASDAQ: SPCX Stock - Commission-Free Investing',
                  pageAge: '0 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.google.com/finance/quote/SPCX:NASDAQ',
                  title: 'Space Exploration Technologies Corp (SPCX: NASDAQ) Stock Price & News - Google Finance',
                  pageAge: '10 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.fool.com/investing/2026/12/10/prediction-these-2-stocks-will-be-worth-more-than-spacex-by-the-end-of-2027/',
                  title: 'Prediction: These 2 Stocks Will Be Worth More Than SpaceX by the End of 2027',
                  pageAge: '0 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://robinhood.com/us/en/stocks/SPCX/',
                  title: 'The SPAC and New Issue ETF',
                  pageAge: null,
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
              ],
            },
            providerMetadata: {
              anthropic: {
                caller: {
                  type: 'direct',
                },
              },
              mastra: {
                tokenEstimate: {
                  'tool-call-name:2a71962642386c3567807e49b5fd456adf11992beb05fc78bb50c8ff9192fb5c': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-call-name:2a71962642386c3567807e49b5fd456adf11992beb05fc78bb50c8ff9192fb5c',
                    tokens: 3,
                  },
                  'tool-call-args-json:2a64ddc777a0b98b6a0fa88e5ebaf43a47ff0671db10085048ca3c28c1c0a4fa': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-call-args-json:2a64ddc777a0b98b6a0fa88e5ebaf43a47ff0671db10085048ca3c28c1c0a4fa',
                    tokens: 8,
                  },
                  'tool-result-json:3467b4ff99ad356c29420201e5d17117e5f0934da1a90a59ec38f1cfbf4d5316': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-result-json:3467b4ff99ad356c29420201e5d17117e5f0934da1a90a59ec38f1cfbf4d5316',
                    tokens: 814,
                  },
                },
              },
            },
            providerExecuted: true,
            createdAt: 1796989377462,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'ld8TPXuVBLmrdxuF',
              url: 'https://www.coindesk.com/price/stock/spcx',
              title: 'SPCX Stock Price Today',
              providerMetadata: {
                anthropic: {
                  pageAge: null,
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:261ff7895cfa9938a29439d2f202df3283bf23775cb71b3e9d0b9f17c626d197',
                  tokens: 68,
                },
              },
            },
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: '6Ep1ZofQyxJW7KkK',
              url: 'https://www.coingecko.com/en/stocks/spacex',
              title: 'SpaceX Stock Price: SPCX Stock Chart, Market Cap & News Today',
              providerMetadata: {
                anthropic: {
                  pageAge: '11 days ago',
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:9c34d89cb0a1f4504258375f08c14f409af1e31f36802f8e7bd02870228457c3',
                  tokens: 79,
                },
              },
            },
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'SA1cMDEqDezdPQzr',
              url: 'https://www.google.com/finance/beta/quote/SPCX:NASDAQ',
              title: 'Space Exploration Technologies Corp (SPCX) Stock Price & News - Google Finance',
              providerMetadata: {
                anthropic: {
                  pageAge: '135 days ago',
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:b00a2384b4fe71e913ef3388a81070ddf8367c2cdaeaa6a795440047ed2c9b62',
                  tokens: 87,
                },
              },
            },
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'ZlfouzPB0Fd3chEz',
              url: 'https://www.investing.com/news/stock-market-news/why-is-space-exploration-technologies-stock-climbing-today-93CH-5079800',
              title: 'Why is Space Exploration Technologies stock climbing today? By Investing.com',
              providerMetadata: {
                anthropic: {
                  pageAge: '0 days ago',
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:db00712825c67abecaa9edd6d3513cbe9706073caf6718e8440b03f0fc55ae8a',
                  tokens: 110,
                },
              },
            },
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'WhqabbtoM31taUnu',
              url: 'https://www.investing.com/equities/spcx-usd-perpetual-futures',
              title: 'SpaceX Perpetual Futures Stock Price Today',
              providerMetadata: {
                anthropic: {
                  pageAge: '175 days ago',
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:3d5befb64ad4eb8b08849a9ff6b21d45db205c7933a21970192870681a2d30dc',
                  tokens: 81,
                },
              },
            },
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'Q4auglDa4JOviGfm',
              url: 'https://www.trading212.com/trading-instruments/invest/SPCX.US',
              title: 'Invest in SpaceX, NASDAQ: SPCX Stock - Commission-Free Investing',
              providerMetadata: {
                anthropic: {
                  pageAge: '0 days ago',
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:8ba0128ea5164aa13f7130f541d949b3acddc36d20825d4e1bb68bbb5c4d9dbd',
                  tokens: 87,
                },
              },
            },
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: '94625zhVKjEWk5gN',
              url: 'https://www.google.com/finance/quote/SPCX:NASDAQ',
              title: 'Space Exploration Technologies Corp (SPCX: NASDAQ) Stock Price & News - Google Finance',
              providerMetadata: {
                anthropic: {
                  pageAge: '10 days ago',
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:bc30aa71c787d31f81fcdd32ae4cd9af4fdeb8fc0fe2ceea938abc3f2d340df3',
                  tokens: 87,
                },
              },
            },
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'SYXYpMR63OJHkU2r',
              url: 'https://www.fool.com/investing/2026/12/10/prediction-these-2-stocks-will-be-worth-more-than-spacex-by-the-end-of-2027/',
              title: 'Prediction: These 2 Stocks Will Be Worth More Than SpaceX by the End of 2027',
              providerMetadata: {
                anthropic: {
                  pageAge: '0 days ago',
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:a2f5856347fac314c701c8beb51577567646ecd2e972efe95ee90ba188d8ba9e',
                  tokens: 120,
                },
              },
            },
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'hGwJXdlKbbHzHMTf',
              url: 'https://robinhood.com/us/en/stocks/SPCX/',
              title: 'The SPAC and New Issue ETF',
              providerMetadata: {
                anthropic: {
                  pageAge: null,
                },
              },
            },
            createdAt: 1796989377462,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-source:1c2784ca4f7d8c06ffdcd5478e64b01efcda4fd470cd6ad69d505d3248b28d1d',
                  tokens: 71,
                },
              },
            },
          },
          {
            type: 'reasoning',
            reasoning: '',
            details: [
              {
                type: 'text',
                text: '',
              },
            ],
            providerMetadata: {
              anthropic: {
                signature: '<signed by the provider>',
              },
            },
            createdAt: 1796989377462,
          },
          {
            type: 'tool-invocation',
            toolInvocation: {
              state: 'result',
              result: {
                id: 'agent_81bf29de-26f1-408b-afc4-8cdee0472619',
                agentId: 'agent',
                threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
                resourceId: 'agent',
                prompt:
                  "Look up the latest SPCX (Space Exploration Technologies, NASDAQ: SPCX) stock price and report it briefly: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
                cron: '* * * * *',
                status: 'active',
                nextFireAt: 1796989380000,
                createdAt: 1796989377469,
                updatedAt: 1796989377469,
              },
              toolCallId: 'toolu_0122NqYB3nUCzWXAz4K6Np1K',
              toolName: 'start_schedule',
              args: {
                schedule: '* * * * *',
                prompt:
                  "Look up the latest SPCX (Space Exploration Technologies, NASDAQ: SPCX) stock price and report it briefly: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
              },
            },
            providerMetadata: {
              anthropic: {
                caller: {
                  type: 'direct',
                },
              },
              mastra: {
                tokenEstimate: {
                  'tool-call-name:e30a3f9576040269b964968fb0717f50e60b23decc1f9592ba54107ad7e2afac': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-call-name:e30a3f9576040269b964968fb0717f50e60b23decc1f9592ba54107ad7e2afac',
                    tokens: 4,
                  },
                  'tool-call-args-json:2191baa0626aaf01e61a946d3428d75e391df78d09ce49f8be15d886a27a15a9': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-call-args-json:2191baa0626aaf01e61a946d3428d75e391df78d09ce49f8be15d886a27a15a9',
                    tokens: 59,
                  },
                  'tool-result-json:8e02ebc1f1b5b407e4bba5c6ccf98e31da518b8f27b2c6bf0ec64088716d5dbd': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-result-json:8e02ebc1f1b5b407e4bba5c6ccf98e31da518b8f27b2c6bf0ec64088716d5dbd',
                    tokens: 155,
                  },
                },
              },
            },
            updatedAt: 1796989377473,
          },
          {
            type: 'step-start',
            createdAt: 1796989377478,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-step-start:c999fa0dd510a0c953f2fe5fc45c2ee36bc7958a4cc8dc8d04259a17060f0130',
                  tokens: 16,
                },
              },
            },
            model: 'anthropic/claude-sonnet-5-5',
          },
          {
            type: 'text',
            text: '**SPCX (Space Exploration Technologies, NASDAQ) is trading at about $139–140.** The sources I found differ slightly:\n\n- ',
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: 'CoinDesk shows $139.87, up 1.72% (+$2.37), as of 4:00 PM ET.',
            providerMetadata: {
              anthropic: {
                citations: [
                  {
                    type: 'web_search_result_location',
                    cited_text:
                      '**$139.87** Up 1.72 percent, +$2.37 1.72%($2.37) As of today at 4:00 PM ET · Industry: SERVICES-COMPUTER PROGRAMMING, DATA PROCESSING, ETC.\n\n',
                    url: 'https://www.coindesk.com/price/stock/spcx',
                    title: 'SPCX Stock Price Today',
                    encrypted_index: '<encrypted by the provider>',
                  },
                ],
              },
            },
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: '\n- ',
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: 'Investing.com lists 139.71 (+1.25%).',
            providerMetadata: {
              anthropic: {
                citations: [
                  {
                    type: 'web_search_result_location',
                    cited_text: '|  |\n| --- | --- | --- | --- | --- |\n| SPCX  | 139.71 | +1.25% | 47.49M |  |',
                    url: 'https://www.investing.com/news/stock-market-news/why-is-space-exploration-technologies-stock-climbing-today-93CH-5079800',
                    title: 'Why is Space Exploration Technologies stock climbing today? By Investing.com',
                    encrypted_index: '<encrypted by the provider>',
                  },
                ],
              },
            },
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: ' ',
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: 'It also reports a session high of $143.15 against an opening price of $138.44.',
            providerMetadata: {
              anthropic: {
                citations: [
                  {
                    type: 'web_search_result_location',
                    cited_text:
                      '…roadmap and continued Wall Street support from select analysts, proved sufficient to push SPCX to a **session high of $143.15** — well above its open...',
                    url: 'https://www.investing.com/news/stock-market-news/why-is-space-exploration-technologies-stock-climbing-today-93CH-5079800',
                    title: 'Why is Space Exploration Technologies stock climbing today? By Investing.com',
                    encrypted_index: '<encrypted by the provider>',
                  },
                ],
              },
            },
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: '\n- ',
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: 'Motley Fool shows $139.22 (+0.90%, +$1.24).',
            providerMetadata: {
              anthropic: {
                citations: [
                  {
                    type: 'web_search_result_location',
                    cited_text:
                      '$46,652.00\n\n-4.1%\n\n-$1,997.38\n\nANT\n\n$116.20\n\n-1.9%\n\n-$2.27\n\nSPCX\n\n$139.22\n\n+0.9%\n\n+$1.24\n\nAAPL\n\n$341.43\n\n-3.1%\n\n-$10.84\n\nAMZN\n\n$249.89\n\n-3.0%\n\n-$7.66\n...',
                    url: 'https://www.fool.com/investing/2026/12/10/prediction-these-2-stocks-will-be-worth-more-than-spacex-by-the-end-of-2027/',
                    title: 'Prediction: These 2 Stocks Will Be Worth More Than SpaceX by the End of 2027',
                    encrypted_index: '<encrypted by the provider>',
                  },
                ],
              },
            },
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: '\n\nThe market cap is about ',
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: '$1.9 trillion',
            providerMetadata: {
              anthropic: {
                citations: [
                  {
                    type: 'web_search_result_location',
                    cited_text:
                      'Space Exploration Technologies (**SPCX** +0.90%) is one of the largest companies in the world, with a $1.9 trillion market cap. ',
                    url: 'https://www.fool.com/investing/2026/12/10/prediction-these-2-stocks-will-be-worth-more-than-spacex-by-the-end-of-2027/',
                    title: 'Prediction: These 2 Stocks Will Be Worth More Than SpaceX by the End of 2027',
                    encrypted_index: '<encrypted by the provider>',
                  },
                ],
              },
            },
            createdAt: 1796989381755,
          },
          {
            type: 'text',
            text: ".\n\nI assumed you meant the SpaceX listing. A different fund, the SPAC and New Issue ETF, also uses the SPCX ticker. If you meant that one, tell me and I'll switch.\n\n**Every-minute updates:** I started a schedule that runs every minute (`* * * * *`). Each run will look up the latest SPCX price, change and timestamp. The first run should fire within about a minute. If you want to stop it, tell me and I'll pause it. The schedule ID is `agent_81bf29de-26f1-408b-afc4-8cdee0472619`.\n\nPrices come from web search, so they may lag a real-time feed by a few minutes. The market is also closed outside US trading hours, so the quote may not change during those periods.",
            createdAt: 1796989381755,
          },
        ],
        metadata: {
          modelId: 'claude-sonnet-5-5',
          provider: 'anthropic',
          traceId: 'bbee2279adbe160f1ae1c562fdd0c29f',
        },
        content:
          ".\n\nI assumed you meant the SpaceX listing. A different fund, the SPAC and New Issue ETF, also uses the SPCX ticker. If you meant that one, tell me and I'll switch.\n\n**Every-minute updates:** I started a schedule that runs every minute (`* * * * *`). Each run will look up the latest SPCX price, change and timestamp. The first run should fire within about a minute. If you want to stop it, tell me and I'll pause it. The schedule ID is `agent_81bf29de-26f1-408b-afc4-8cdee0472619`.\n\nPrices come from web search, so they may lag a real-time feed by a few minutes. The market is also closed outside US trading hours, so the quote may not change during those periods.",
      },
      role: 'assistant',
      createdAt: new Date('2026-12-11T11:42:57.462Z'),
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
    },
    {
      id: 'afd88d48-e318-4947-8c58-317fedb9d4ad',
      content: {
        format: 2,
        parts: [
          {
            type: 'text',
            text: "Look up the latest SPCX (Space Exploration Technologies, NASDAQ: SPCX) stock price and report it briefly: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
            createdAt: 1796989387488,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'text:5ba4623568a1297fc0d0f6ab67edde55de776d092ee451707ccaed7bbcad1286',
                  tokens: 47,
                },
              },
            },
          },
        ],
        providerMetadata: {
          mastra: {
            schedule: {
              scheduleId: 'agent_81bf29de-26f1-408b-afc4-8cdee0472619',
              threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
            },
          },
        },
        metadata: {
          signal: {
            id: 'afd88d48-e318-4947-8c58-317fedb9d4ad',
            type: 'notification',
            tagName: 'schedule',
            createdAt: '2026-12-11T11:43:07.488Z',
            acceptedAt: '2026-12-11T11:43:07.481Z',
          },
        },
      },
      role: 'signal',
      createdAt: new Date('2026-12-11T11:43:07.488Z'),
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
      type: 'schedule',
    },
    {
      id: '1200f5f9-e4a6-426f-9981-5c38bd34839a',
      content: {
        format: 2,
        parts: [
          {
            type: 'tool-invocation',
            toolInvocation: {
              toolCallId: 'srvtoolu_01QPbWnfPxuxHJdeUKSoBeGT',
              toolName: 'web_search',
              args: {
                query: 'SPCX SpaceX stock price now',
              },
              state: 'result',
              result: [
                {
                  url: 'https://www.coinbase.com/stock/SPCX',
                  title: 'SpaceX (SPCX) Stock Price Today, News, Chart, Earnings',
                  pageAge: '13 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.kraken.com/stocks/spcx',
                  title: 'SpaceX (SPCX) Stock price today - quote & chart',
                  pageAge: '133 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.coingecko.com/en/stocks/spacex',
                  title: 'SpaceX Stock Price: SPCX Stock Chart, Market Cap & News Today',
                  pageAge: '11 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.trading212.com/trading-instruments/invest/SPCX.US',
                  title: 'Invest in SpaceX, NASDAQ: SPCX Stock - Commission-Free Investing',
                  pageAge: '0 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.benzinga.com/trading-ideas/movers/26/12/64042024/spacex-stock-climbs-whats-going-on',
                  title: "SpaceX Stock Climbs: What's Going On? - SpaceX (NASDAQ:SPCX) - Benzinga",
                  pageAge: '0 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.google.com/finance/quote/SPCX:NASDAQ',
                  title: 'Space Exploration Technologies Corp (SPCX: NASDAQ) Stock Price & News - Google Finance',
                  pageAge: '10 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://en.wikipedia.org/wiki/Initial_public_offering_of_SpaceX',
                  title: 'Initial public offering of SpaceX',
                  pageAge: null,
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.fool.com/investing/2026/12/10/spacex-could-make-this-ai-stock-a-huge-winner-too-hint-its-not-tesla/',
                  title: "SpaceX Could Make This AI Stock a Huge Winner Too (Hint: It's Not Tesla)",
                  pageAge: '0 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
                {
                  url: 'https://www.fool.com/investing/2026/12/10/prediction-these-2-stocks-will-be-worth-more-than-spacex-by-the-end-of-2027/',
                  title: 'Prediction: These 2 Stocks Will Be Worth More Than SpaceX by the End of 2027',
                  pageAge: '0 days ago',
                  encryptedContent: '<encrypted by the provider>',
                  type: 'web_search_result',
                },
              ],
            },
            providerMetadata: {
              anthropic: {
                caller: {
                  type: 'direct',
                },
              },
            },
            providerExecuted: true,
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'eXwZrCF3QrklPbJC',
              url: 'https://www.coinbase.com/stock/SPCX',
              title: 'SpaceX (SPCX) Stock Price Today, News, Chart, Earnings',
              providerMetadata: {
                anthropic: {
                  pageAge: '13 days ago',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'B3o5dTKESzUH3cQF',
              url: 'https://www.kraken.com/stocks/spcx',
              title: 'SpaceX (SPCX) Stock price today - quote & chart',
              providerMetadata: {
                anthropic: {
                  pageAge: '133 days ago',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'bKEieCJtGe7RkO8w',
              url: 'https://www.coingecko.com/en/stocks/spacex',
              title: 'SpaceX Stock Price: SPCX Stock Chart, Market Cap & News Today',
              providerMetadata: {
                anthropic: {
                  pageAge: '11 days ago',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'gIoekkiSfPzIL85G',
              url: 'https://www.trading212.com/trading-instruments/invest/SPCX.US',
              title: 'Invest in SpaceX, NASDAQ: SPCX Stock - Commission-Free Investing',
              providerMetadata: {
                anthropic: {
                  pageAge: '0 days ago',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: '6eGgqC0CgWk980Ft',
              url: 'https://www.benzinga.com/trading-ideas/movers/26/12/64042024/spacex-stock-climbs-whats-going-on',
              title: "SpaceX Stock Climbs: What's Going On? - SpaceX (NASDAQ:SPCX) - Benzinga",
              providerMetadata: {
                anthropic: {
                  pageAge: '0 days ago',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'GxNXdhAr0l2Lo0Tz',
              url: 'https://www.google.com/finance/quote/SPCX:NASDAQ',
              title: 'Space Exploration Technologies Corp (SPCX: NASDAQ) Stock Price & News - Google Finance',
              providerMetadata: {
                anthropic: {
                  pageAge: '10 days ago',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'P7MA2SFe0efpQUfJ',
              url: 'https://en.wikipedia.org/wiki/Initial_public_offering_of_SpaceX',
              title: 'Initial public offering of SpaceX',
              providerMetadata: {
                anthropic: {
                  pageAge: null,
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'LgLedyEgZHlTyjTT',
              url: 'https://www.fool.com/investing/2026/12/10/spacex-could-make-this-ai-stock-a-huge-winner-too-hint-its-not-tesla/',
              title: "SpaceX Could Make This AI Stock a Huge Winner Too (Hint: It's Not Tesla)",
              providerMetadata: {
                anthropic: {
                  pageAge: '0 days ago',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'qETIsqpBiAiTLtRh',
              url: 'https://www.fool.com/investing/2026/12/10/prediction-these-2-stocks-will-be-worth-more-than-spacex-by-the-end-of-2027/',
              title: 'Prediction: These 2 Stocks Will Be Worth More Than SpaceX by the End of 2027',
              providerMetadata: {
                anthropic: {
                  pageAge: '0 days ago',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'reasoning',
            reasoning: '',
            details: [
              {
                type: 'text',
                text: '',
              },
            ],
            providerMetadata: {
              anthropic: {
                signature: '<signed by the provider>',
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'text',
            text: "**SPCX is at about $139.30, up roughly 0.96%.** This is the Benzinga quote, and it has no timestamp. I couldn't find a live, timestamped quote for this minute.\n\n- **Benzinga:** ",
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: '3hcFDGCsZeaFUmIs',
              url: 'https://www.benzinga.com/trading-ideas/movers/26/12/64042024/spacex-stock-climbs-whats-going-on',
              title: "SpaceX Stock Climbs: What's Going On? - SpaceX (NASDAQ:SPCX) - Benzinga",
              providerMetadata: {
                anthropic: {
                  citedText:
                    'SPCX Price Action: **SpaceX shares were up 1.30% at $139.78** at the time of publication on Thursday, according to Benzinga Pro. ',
                  encryptedIndex: '<encrypted by the provider>',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'text',
            text: 'shares were up 1.30% at $139.78 when its article was published on Thursday.',
            providerMetadata: {
              anthropic: {
                citations: [
                  {
                    type: 'web_search_result_location',
                    cited_text:
                      'SPCX Price Action: **SpaceX shares were up 1.30% at $139.78** at the time of publication on Thursday, according to Benzinga Pro. ',
                    url: 'https://www.benzinga.com/trading-ideas/movers/26/12/64042024/spacex-stock-climbs-whats-going-on',
                    title: "SpaceX Stock Climbs: What's Going On? - SpaceX (NASDAQ:SPCX) - Benzinga",
                    encrypted_index: '<encrypted by the provider>',
                  },
                ],
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'text',
            text: ' ',
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'UuJ3jtRhmpOctmYM',
              url: 'https://www.benzinga.com/trading-ideas/movers/26/12/64042024/spacex-stock-climbs-whats-going-on',
              title: "SpaceX Stock Climbs: What's Going On? - SpaceX (NASDAQ:SPCX) - Benzinga",
              providerMetadata: {
                anthropic: {
                  citedText:
                    "SPCX Space Exploration Technologies Corp · **$139.30** 0.96%\n\n# SpaceX Stock Climbs: What's Going On?\n",
                  encryptedIndex: '<encrypted by the provider>',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'text',
            text: 'Its ticker widget shows $139.30, up 0.96%.',
            providerMetadata: {
              anthropic: {
                citations: [
                  {
                    type: 'web_search_result_location',
                    cited_text:
                      "SPCX Space Exploration Technologies Corp · **$139.30** 0.96%\n\n# SpaceX Stock Climbs: What's Going On?\n",
                    url: 'https://www.benzinga.com/trading-ideas/movers/26/12/64042024/spacex-stock-climbs-whats-going-on',
                    title: "SpaceX Stock Climbs: What's Going On? - SpaceX (NASDAQ:SPCX) - Benzinga",
                    encrypted_index: '<encrypted by the provider>',
                  },
                ],
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'text',
            text: '\n- **Motley Fool:** ',
            createdAt: 1796989392371,
          },
          {
            type: 'source',
            source: {
              sourceType: 'url',
              id: 'LXQSUiHA7V74emye',
              url: 'https://www.fool.com/investing/2026/12/10/spacex-could-make-this-ai-stock-a-huge-winner-too-hint-its-not-tesla/',
              title: "SpaceX Could Make This AI Stock a Huge Winner Too (Hint: It's Not Tesla)",
              providerMetadata: {
                anthropic: {
                  citedText:
                    'SPCX - Space Exploration Technologies: **$138.23+$0.25** (+0.18%) · NASDAQ · As of 1:52 PM ET 12/10/26 · **(+0.30%)+$0.41**\n\n$47,399.00\n\n-6.9%\n\n-$3,49...',
                  encryptedIndex: '<encrypted by the provider>',
                },
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'text',
            text: '$138.23, up $0.25 (+0.18%), as of 1:52 PM ET on 12/10/26.',
            providerMetadata: {
              anthropic: {
                citations: [
                  {
                    type: 'web_search_result_location',
                    cited_text:
                      'SPCX - Space Exploration Technologies: **$138.23+$0.25** (+0.18%) · NASDAQ · As of 1:52 PM ET 12/10/26 · **(+0.30%)+$0.41**\n\n$47,399.00\n\n-6.9%\n\n-$3,49...',
                    url: 'https://www.fool.com/investing/2026/12/10/spacex-could-make-this-ai-stock-a-huge-winner-too-hint-its-not-tesla/',
                    title: "SpaceX Could Make This AI Stock a Huge Winner Too (Hint: It's Not Tesla)",
                    encrypted_index: '<encrypted by the provider>',
                  },
                ],
              },
            },
            createdAt: 1796989392371,
          },
          {
            type: 'text',
            text: " This is an earlier Thursday quote.\n- **Market status:** The US market is probably closed or in the pre-market session right now, which is why the quotes barely move. If so, the last regular-session close (about $139.87 per the earlier CoinDesk quote) is the latest official price.\n\nThe schedule is still running every minute. Tell me if you'd like me to pause it.",
            createdAt: 1796989392371,
          },
        ],
        content:
          " This is an earlier Thursday quote.\n- **Market status:** The US market is probably closed or in the pre-market session right now, which is why the quotes barely move. If so, the last regular-session close (about $139.87 per the earlier CoinDesk quote) is the latest official price.\n\nThe schedule is still running every minute. Tell me if you'd like me to pause it.",
        metadata: {
          modelId: 'claude-sonnet-5-5',
          provider: 'anthropic',
          traceId: '57dcb8f14719d173b28d2a7d5a735c90',
        },
      },
      role: 'assistant',
      createdAt: new Date('2026-12-11T11:43:12.371Z'),
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
    },
    {
      id: '28f72e7b-4275-43ea-87fa-ad0bdb9cbc89',
      content: {
        format: 2,
        parts: [
          {
            type: 'text',
            text: 'Create notes.md with three lines, then delete it.',
            createdAt: 1796989492873,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'text:83fffc44f24f9e130592ce6360b127c9fd724c706c4d1efc504f82677d6a6c27',
                  tokens: 12,
                },
              },
            },
          },
        ],
        metadata: {
          signal: {
            id: '28f72e7b-4275-43ea-87fa-ad0bdb9cbc89',
            type: 'user',
            tagName: 'user',
            createdAt: '2026-12-11T11:44:52.873Z',
            acceptedAt: '2026-12-11T11:44:52.868Z',
            attributes: {
              timeZone: 'UTC',
            },
            metadata: {
              clientMessageId: 'client-set-58d021f7-d301-443e-ae1c-f3ded996fc8f',
            },
          },
        },
      },
      role: 'signal',
      createdAt: new Date('2026-12-11T11:44:52.873Z'),
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
      type: 'user',
    },
    {
      id: '4d80eb09-73d0-4064-9735-e7a7ff4d4dbb',
      content: {
        format: 2,
        parts: [
          {
            type: 'tool-invocation',
            toolInvocation: {
              state: 'result',
              result: 'Wrote 29 bytes to notes.md',
              toolCallId: 'toolu_01P8g9LULR5BAsq8caP5k8vA',
              toolName: 'mastra_workspace_write_file',
              args: {
                path: 'notes.md',
                content: 'Line one\nLine two\nLine three\n',
              },
            },
            providerMetadata: {
              anthropic: {
                caller: {
                  type: 'direct',
                },
              },
              mastra: {
                tokenEstimate: {
                  'tool-call-name:83ca3a8ac61c21aa2acf9530adb62e8a630811e9eef0e7bbf0090f65cd1d7a32': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-call-name:83ca3a8ac61c21aa2acf9530adb62e8a630811e9eef0e7bbf0090f65cd1d7a32',
                    tokens: 8,
                  },
                  'tool-call-args-json:8664b61261ec77310f9263a180a26df11074d694c51a76927183b467f9bedb5c': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-call-args-json:8664b61261ec77310f9263a180a26df11074d694c51a76927183b467f9bedb5c',
                    tokens: 21,
                  },
                  'tool-result-json:2c45fcffeeb0b8e63e62edffa10019f9484434b70ea4417842772717ac38dfb2': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-result-json:2c45fcffeeb0b8e63e62edffa10019f9484434b70ea4417842772717ac38dfb2',
                    tokens: 7,
                  },
                },
              },
            },
            updatedAt: 1796989493909,
            createdAt: 1796989497508,
          },
          {
            type: 'data-workspace-metadata',
            data: {
              toolName: 'mastra_workspace_write_file',
              toolCallId: 'toolu_01P8g9LULR5BAsq8caP5k8vA',
              id: 'agent-workspace',
              name: 'Agent Workspace',
              status: 'pending',
              createdAt: '2026-12-11T08:19:20.859Z',
              lastAccessedAt: '2026-12-11T11:44:53.903Z',
              filesystem: {
                id: 'local-fs-mxipsza2-k1wgv5',
                name: 'LocalFilesystem',
                provider: 'local',
                status: 'ready',
                metadata: {
                  basePath: '~/code/studio-demo/src/mastra/public/workspace',
                  contained: true,
                },
              },
              sandbox: {
                provider: 'local',
                status: 'pending',
                resources: {
                  memoryMB: 16384,
                  cpuCores: 10,
                },
              },
            },
            createdAt: 1796989493906,
          },
          {
            type: 'step-start',
            createdAt: 1796989493913,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  'part-step-start:de49a53d52c67b55d3500e60d097834a664c66724b4232c0f8b7750f93966074': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'part-step-start:de49a53d52c67b55d3500e60d097834a664c66724b4232c0f8b7750f93966074',
                    tokens: 16,
                  },
                  'part-step-start:fb0d6b2fbb7659f8003e1566403936f49ab3af2bd27b82763d7b43908d49ebf2': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'part-step-start:fb0d6b2fbb7659f8003e1566403936f49ab3af2bd27b82763d7b43908d49ebf2',
                    tokens: 29,
                  },
                },
              },
            },
            model: 'anthropic/claude-sonnet-5-5',
          },
          {
            type: 'tool-invocation',
            toolInvocation: {
              state: 'result',
              toolCallId: 'toolu_01K9GVo5rRryJhinkkQtPzKA',
              toolName: 'mastra_workspace_delete',
              args: {
                path: 'notes.md',
              },
              result: 'Deleted notes.md',
            },
            providerMetadata: {
              anthropic: {
                caller: {
                  type: 'direct',
                },
              },
              mastra: {
                tokenEstimate: {
                  'tool-call-name:35da47da6cab07d1a29f3e9bd291bc14a07445b74993c5764b94ec3395e01268': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-call-name:35da47da6cab07d1a29f3e9bd291bc14a07445b74993c5764b94ec3395e01268',
                    tokens: 6,
                  },
                  'tool-call-args-json:3b321ffc343470aa8823b957731117919703f97ff7267821a111070f0ac2dd7e': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-call-args-json:3b321ffc343470aa8823b957731117919703f97ff7267821a111070f0ac2dd7e',
                    tokens: 7,
                  },
                  'tool-result-json:059f7d4d0445bd2486e5b037240dca2295f3ccc7d452f43239889002ede521cf': {
                    v: 8,
                    source: 'v8:tokenx',
                    key: 'tool-result-json:059f7d4d0445bd2486e5b037240dca2295f3ccc7d452f43239889002ede521cf',
                    tokens: 5,
                  },
                },
              },
            },
            createdAt: 1796989494756,
            updatedAt: 1796989497516,
          },
          {
            type: 'data-workspace-metadata',
            data: {
              toolName: 'mastra_workspace_delete',
              toolCallId: 'toolu_01K9GVo5rRryJhinkkQtPzKA',
              id: 'agent-workspace',
              name: 'Agent Workspace',
              status: 'pending',
              createdAt: '2026-12-11T08:19:20.859Z',
              lastAccessedAt: '2026-12-11T11:44:57.512Z',
              filesystem: {
                id: 'local-fs-mxipsza2-k1wgv5',
                name: 'LocalFilesystem',
                provider: 'local',
                status: 'ready',
                metadata: {
                  basePath: '~/code/studio-demo/src/mastra/public/workspace',
                  contained: true,
                },
              },
              sandbox: {
                provider: 'local',
                status: 'pending',
                resources: {
                  memoryMB: 16384,
                  cpuCores: 10,
                },
              },
            },
            createdAt: 1796989497512,
          },
          {
            type: 'step-start',
            createdAt: 1796989497523,
            providerMetadata: {
              mastra: {
                tokenEstimate: {
                  v: 8,
                  source: 'v8:tokenx',
                  key: 'part-step-start:cb5243977ba740c18a661ed018961ca702aac65f0fc6301ab8dc87ef7f29efce',
                  tokens: 16,
                },
              },
            },
          },
        ],
        metadata: {
          modelId: 'claude-sonnet-5-5',
          provider: 'anthropic',
          traceId: 'c796ef04db9b5f92bd21dab879934977',
          mastra: {
            responseBoundary: true,
          },
        },
        toolInvocations: [
          {
            state: 'result',
            result: 'Wrote 29 bytes to notes.md',
            toolCallId: 'toolu_01P8g9LULR5BAsq8caP5k8vA',
            toolName: 'mastra_workspace_write_file',
            args: {
              path: 'notes.md',
              content: 'Line one\nLine two\nLine three\n',
            },
          },
          {
            state: 'result',
            toolCallId: 'toolu_01K9GVo5rRryJhinkkQtPzKA',
            toolName: 'mastra_workspace_delete',
            args: {
              path: 'notes.md',
            },
            result: 'Deleted notes.md',
          },
        ],
      },
      role: 'assistant',
      createdAt: new Date('2026-12-11T11:44:53.897Z'),
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
    },
    {
      id: '45181e2e-3a55-4109-99e5-16c7f005f171',
      content: {
        format: 2,
        parts: [
          {
            type: 'text',
            text: 'I created `notes.md` with three lines ("Line one", "Line two", "Line three"), then deleted it. The workspace has no leftover file.\n\nThe SPCX price schedule is still running every minute. Tell me if you want it paused.\n\nfile://~/code/studio-demo/src/mastra/public/workspace/',
            createdAt: 1796989498701,
          },
        ],
        content:
          'I created `notes.md` with three lines ("Line one", "Line two", "Line three"), then deleted it. The workspace has no leftover file.\n\nThe SPCX price schedule is still running every minute. Tell me if you want it paused.\n\nfile://~/code/studio-demo/src/mastra/public/workspace/',
        metadata: {
          modelId: 'claude-sonnet-5-5',
          provider: 'anthropic',
          traceId: 'c796ef04db9b5f92bd21dab879934977',
        },
      },
      role: 'assistant',
      createdAt: new Date('2026-12-11T11:44:58.701Z'),
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
    },
  ],
  schedules: [
    {
      id: 'agent_81bf29de-26f1-408b-afc4-8cdee0472619',
      agentId: 'agent',
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
      prompt:
        "Look up the latest SPCX (Space Exploration Technologies, NASDAQ: SPCX) stock price and report it briefly: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
      cron: '* * * * *',
      status: 'paused',
      nextFireAt: 1796989440000,
      lastFireAt: 1796989387475,
      lastRunId: 'sched_agent_81bf29de-26f1-408b-afc4-8cdee0472619_1796989380000',
      createdAt: 1796989377469,
      updatedAt: 1796989404045,
    },
  ],
  triggers: {
    'agent_81bf29de-26f1-408b-afc4-8cdee0472619': [
      {
        id: '2c339aad-c603-4d20-b191-acb4f3ddf31c',
        scheduleId: 'agent_81bf29de-26f1-408b-afc4-8cdee0472619',
        runId: '916ddd25-3a43-4958-8398-acb39e282549',
        scheduledFireAt: 1796989380000,
        actualFireAt: 1796989387479,
        outcome: 'succeeded',
        triggerKind: 'schedule-fire',
      },
    ],
  },
  costs: [
    {
      dimensions: {
        runId: 'c99996ba-a981-4a18-8bcc-107c2bd30330',
        name: 'mastra_model_total_input_tokens',
      },
      value: 91844,
      estimatedCost: 0.183688,
      costUnit: 'USD',
    },
    {
      dimensions: {
        runId: '7412e79c-8766-4c42-a3de-34badadbf8d7',
        name: 'mastra_model_total_input_tokens',
      },
      value: 58275,
      estimatedCost: 0.11655,
      costUnit: 'USD',
    },
    {
      dimensions: {
        runId: '916ddd25-3a43-4958-8398-acb39e282549',
        name: 'mastra_model_total_input_tokens',
      },
      value: 52589,
      estimatedCost: 0.105178,
      costUnit: 'USD',
    },
    {
      dimensions: {
        runId: '7412e79c-8766-4c42-a3de-34badadbf8d7',
        name: 'mastra_model_total_output_tokens',
      },
      value: 958,
      estimatedCost: 0.00958,
      costUnit: 'USD',
    },
    {
      dimensions: {
        runId: '916ddd25-3a43-4958-8398-acb39e282549',
        name: 'mastra_model_total_output_tokens',
      },
      value: 500,
      estimatedCost: 0.005000000000000001,
      costUnit: 'USD',
    },
    {
      dimensions: {
        runId: 'c99996ba-a981-4a18-8bcc-107c2bd30330',
        name: 'mastra_model_total_output_tokens',
      },
      value: 257,
      estimatedCost: 0.0025700000000000002,
      costUnit: 'USD',
    },
  ],
  observationalMemory: {
    record: {
      id: '6fd4fcce-0722-4e18-8a05-8fdabba5f59b',
      scope: 'thread',
      threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
      resourceId: 'agent',
      createdAt: '2026-12-11T11:42:53.369Z',
      updatedAt: '2026-12-11T11:44:57.532Z',
      originType: 'initial',
      generationCount: 0,
      activeObservations: '',
      totalTokensObserved: 0,
      observationTokenCount: 0,
      pendingMessageTokens: 4808,
      isReflecting: false,
      isObserving: false,
      config: {
        observation: {
          model: 'anthropic/claude-haiku-5-5',
          maxRetries: 8,
          failurePolicy: 'abort',
          messageTokens: 30000,
          shareTokenBudget: false,
          modelSettings: {},
          providerOptions: {
            google: {
              thinkingConfig: {
                thinkingBudget: 215,
              },
            },
          },
          maxTokensPerBatch: 10000,
          bufferTokens: 6000,
          bufferOnIdle: false,
          observeOnContextOverflow: true,
          bufferActivation: 0.8,
          activateOnProviderChange: false,
          blockAfter: 36000,
          previousObserverTokens: false,
          threadTitle: false,
          observeAttachments: ['image/*', 'application/pdf'],
          extractors: [
            {
              name: 'current-task',
              slug: 'current-task',
              instructions:
                'State the current task(s) explicitly. Can be single or multiple:\n- Primary: What the agent is currently working on\n- Secondary: Other pending tasks (mark as "waiting for user" if appropriate)\n\nIf the agent started doing something without user approval, note that it\'s off-task.',
              schema: {
                def: {
                  type: 'string',
                },
                type: 'string',
              },
              mode: 'inline',
              includePreviousExtraction: true,
              metadataKeyPath: 'currentTask',
              retryStructuredExtractionOnEmptyObject: false,
              required: false,
              internal: true,
              instructionsConfig:
                'State the current task(s) explicitly. Can be single or multiple:\n- Primary: What the agent is currently working on\n- Secondary: Other pending tasks (mark as "waiting for user" if appropriate)\n\nIf the agent started doing something without user approval, note that it\'s off-task.',
              schemaConfig: {
                def: {
                  type: 'string',
                },
                type: 'string',
              },
            },
            {
              name: 'suggested-response',
              slug: 'suggested-response',
              instructions:
                'Hint for the agent\'s immediate next message. Examples:\n- "I\'ve updated the navigation model. Let me walk you through the changes..."\n- "The assistant should wait for the user to respond before continuing."\n- Call the view tool on src/example.ts to continue debugging.',
              schema: {
                def: {
                  type: 'string',
                },
                type: 'string',
              },
              mode: 'inline',
              includePreviousExtraction: true,
              metadataKeyPath: 'suggestedResponse',
              retryStructuredExtractionOnEmptyObject: false,
              required: false,
              internal: true,
              instructionsConfig:
                'Hint for the agent\'s immediate next message. Examples:\n- "I\'ve updated the navigation model. Let me walk you through the changes..."\n- "The assistant should wait for the user to respond before continuing."\n- Call the view tool on src/example.ts to continue debugging.',
              schemaConfig: {
                def: {
                  type: 'string',
                },
                type: 'string',
              },
            },
          ],
        },
        reflection: {
          model: 'anthropic/claude-haiku-5-5',
          maxRetries: 8,
          failurePolicy: 'abort',
          observationTokens: 40000,
          shareTokenBudget: false,
          modelSettings: {},
          providerOptions: {
            google: {
              thinkingConfig: {
                thinkingBudget: 1024,
              },
            },
          },
          bufferActivation: 0.5,
          activateOnProviderChange: false,
          blockAfter: 48000,
          extractors: [
            {
              name: 'current-task',
              slug: 'current-task',
              instructions:
                'State the current task(s) explicitly. Can be single or multiple:\n- Primary: What the agent is currently working on\n- Secondary: Other pending tasks (mark as "waiting for user" if appropriate)\n\nIf the agent started doing something without user approval, note that it\'s off-task.',
              schema: {
                def: {
                  type: 'string',
                },
                type: 'string',
              },
              mode: 'inline',
              includePreviousExtraction: true,
              metadataKeyPath: 'currentTask',
              retryStructuredExtractionOnEmptyObject: false,
              required: false,
              internal: true,
              instructionsConfig:
                'State the current task(s) explicitly. Can be single or multiple:\n- Primary: What the agent is currently working on\n- Secondary: Other pending tasks (mark as "waiting for user" if appropriate)\n\nIf the agent started doing something without user approval, note that it\'s off-task.',
              schemaConfig: {
                def: {
                  type: 'string',
                },
                type: 'string',
              },
            },
            {
              name: 'suggested-response',
              slug: 'suggested-response',
              instructions:
                'Hint for the agent\'s immediate next message. Examples:\n- "I\'ve updated the navigation model. Let me walk you through the changes..."\n- "The assistant should wait for the user to respond before continuing."\n- Call the view tool on src/example.ts to continue debugging.',
              schema: {
                def: {
                  type: 'string',
                },
                type: 'string',
              },
              mode: 'inline',
              includePreviousExtraction: true,
              metadataKeyPath: 'suggestedResponse',
              retryStructuredExtractionOnEmptyObject: false,
              required: false,
              internal: true,
              instructionsConfig:
                'Hint for the agent\'s immediate next message. Examples:\n- "I\'ve updated the navigation model. Let me walk you through the changes..."\n- "The assistant should wait for the user to respond before continuing."\n- Call the view tool on src/example.ts to continue debugging.',
              schemaConfig: {
                def: {
                  type: 'string',
                },
                type: 'string',
              },
            },
          ],
        },
        scope: 'thread',
      },
    },
    history: [
      {
        id: '6fd4fcce-0722-4e18-8a05-8fdabba5f59b',
        scope: 'thread',
        threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
        resourceId: 'agent',
        createdAt: '2026-12-11T11:42:53.369Z',
        updatedAt: '2026-12-11T11:44:57.532Z',
        originType: 'initial',
        generationCount: 0,
        activeObservations: '',
        totalTokensObserved: 0,
        observationTokenCount: 0,
        pendingMessageTokens: 4808,
        isReflecting: false,
        isObserving: false,
        config: {
          observation: {
            model: 'anthropic/claude-haiku-5-5',
            maxRetries: 8,
            failurePolicy: 'abort',
            messageTokens: 30000,
            shareTokenBudget: false,
            modelSettings: {},
            providerOptions: {
              google: {
                thinkingConfig: {
                  thinkingBudget: 215,
                },
              },
            },
            maxTokensPerBatch: 10000,
            bufferTokens: 6000,
            bufferOnIdle: false,
            observeOnContextOverflow: true,
            bufferActivation: 0.8,
            activateOnProviderChange: false,
            blockAfter: 36000,
            previousObserverTokens: false,
            threadTitle: false,
            observeAttachments: ['image/*', 'application/pdf'],
            extractors: [
              {
                name: 'current-task',
                slug: 'current-task',
                instructions:
                  'State the current task(s) explicitly. Can be single or multiple:\n- Primary: What the agent is currently working on\n- Secondary: Other pending tasks (mark as "waiting for user" if appropriate)\n\nIf the agent started doing something without user approval, note that it\'s off-task.',
                schema: {
                  def: {
                    type: 'string',
                  },
                  type: 'string',
                },
                mode: 'inline',
                includePreviousExtraction: true,
                metadataKeyPath: 'currentTask',
                retryStructuredExtractionOnEmptyObject: false,
                required: false,
                internal: true,
                instructionsConfig:
                  'State the current task(s) explicitly. Can be single or multiple:\n- Primary: What the agent is currently working on\n- Secondary: Other pending tasks (mark as "waiting for user" if appropriate)\n\nIf the agent started doing something without user approval, note that it\'s off-task.',
                schemaConfig: {
                  def: {
                    type: 'string',
                  },
                  type: 'string',
                },
              },
              {
                name: 'suggested-response',
                slug: 'suggested-response',
                instructions:
                  'Hint for the agent\'s immediate next message. Examples:\n- "I\'ve updated the navigation model. Let me walk you through the changes..."\n- "The assistant should wait for the user to respond before continuing."\n- Call the view tool on src/example.ts to continue debugging.',
                schema: {
                  def: {
                    type: 'string',
                  },
                  type: 'string',
                },
                mode: 'inline',
                includePreviousExtraction: true,
                metadataKeyPath: 'suggestedResponse',
                retryStructuredExtractionOnEmptyObject: false,
                required: false,
                internal: true,
                instructionsConfig:
                  'Hint for the agent\'s immediate next message. Examples:\n- "I\'ve updated the navigation model. Let me walk you through the changes..."\n- "The assistant should wait for the user to respond before continuing."\n- Call the view tool on src/example.ts to continue debugging.',
                schemaConfig: {
                  def: {
                    type: 'string',
                  },
                  type: 'string',
                },
              },
            ],
          },
          reflection: {
            model: 'anthropic/claude-haiku-5-5',
            maxRetries: 8,
            failurePolicy: 'abort',
            observationTokens: 40000,
            shareTokenBudget: false,
            modelSettings: {},
            providerOptions: {
              google: {
                thinkingConfig: {
                  thinkingBudget: 1024,
                },
              },
            },
            bufferActivation: 0.5,
            activateOnProviderChange: false,
            blockAfter: 48000,
            extractors: [
              {
                name: 'current-task',
                slug: 'current-task',
                instructions:
                  'State the current task(s) explicitly. Can be single or multiple:\n- Primary: What the agent is currently working on\n- Secondary: Other pending tasks (mark as "waiting for user" if appropriate)\n\nIf the agent started doing something without user approval, note that it\'s off-task.',
                schema: {
                  def: {
                    type: 'string',
                  },
                  type: 'string',
                },
                mode: 'inline',
                includePreviousExtraction: true,
                metadataKeyPath: 'currentTask',
                retryStructuredExtractionOnEmptyObject: false,
                required: false,
                internal: true,
                instructionsConfig:
                  'State the current task(s) explicitly. Can be single or multiple:\n- Primary: What the agent is currently working on\n- Secondary: Other pending tasks (mark as "waiting for user" if appropriate)\n\nIf the agent started doing something without user approval, note that it\'s off-task.',
                schemaConfig: {
                  def: {
                    type: 'string',
                  },
                  type: 'string',
                },
              },
              {
                name: 'suggested-response',
                slug: 'suggested-response',
                instructions:
                  'Hint for the agent\'s immediate next message. Examples:\n- "I\'ve updated the navigation model. Let me walk you through the changes..."\n- "The assistant should wait for the user to respond before continuing."\n- Call the view tool on src/example.ts to continue debugging.',
                schema: {
                  def: {
                    type: 'string',
                  },
                  type: 'string',
                },
                mode: 'inline',
                includePreviousExtraction: true,
                metadataKeyPath: 'suggestedResponse',
                retryStructuredExtractionOnEmptyObject: false,
                required: false,
                internal: true,
                instructionsConfig:
                  'Hint for the agent\'s immediate next message. Examples:\n- "I\'ve updated the navigation model. Let me walk you through the changes..."\n- "The assistant should wait for the user to respond before continuing."\n- Call the view tool on src/example.ts to continue debugging.',
                schemaConfig: {
                  def: {
                    type: 'string',
                  },
                  type: 'string',
                },
              },
            ],
          },
          scope: 'thread',
        },
      },
    ],
  },
  workingMemory: {
    workingMemory: null,
    source: 'resource',
    workingMemoryTemplate: null,
    threadExists: true,
  },
  traces: {
    bbee2279adbe160f1ae1c562fdd0c29f: {
      traceId: 'bbee2279adbe160f1ae1c562fdd0c29f',
      runId: '7412e79c-8766-4c42-a3de-34badadbf8d7',
      startedAt: 1796989373340,
      endedAt: 1796989381766,
      text: "**SPCX (Space Exploration Technologies, NASDAQ) is trading at about $139–140.** The sources I found differ slightly:\n\n- CoinDesk shows $139.87, up 1.72% (+$2.37), as of 4:00 PM ET.\n- Investing.com lists 139.71 (+1.25%). It also reports a session high of $143.15 against an opening price of $138.44.\n- Motley Fool shows $139.22 (+0.90%, +$1.24).\n\nThe market cap is about $1.9 trillion.\n\nI assumed you meant the SpaceX listing. A different fund, the SPAC and New Issue ETF, also uses the SPCX ticker. If you meant that one, tell me and I'll switch.\n\n**Every-minute updates:** I started a schedule that runs every minute (`* * * * *`). Each run will look up the latest SPCX price, change and timestamp. The first run should fire within about a minute. If you want to stop it, tell me and I'll pause it. The schedule ID is `agent_81bf29de-26f1-408b-afc4-8cdee0472619`.\n\nPrices come from web search, so they may lag a real-time feed by a few minutes. The market is also closed outside US trading hours, so the quote may not change during those periods.",
      toolCalls: [
        {
          toolCallId: 'toolu_0122NqYB3nUCzWXAz4K6Np1K',
          toolName: 'start_schedule',
          args: {
            schedule: '* * * * *',
            prompt:
              "Look up the latest SPCX (Space Exploration Technologies, NASDAQ: SPCX) stock price and report it briefly: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
          },
          result: {
            id: 'agent_81bf29de-26f1-408b-afc4-8cdee0472619',
            agentId: 'agent',
            threadId: '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
            resourceId: 'agent',
            prompt:
              "Look up the latest SPCX (Space Exploration Technologies, NASDAQ: SPCX) stock price and report it briefly: price, change vs. previous close, and the quote's timestamp. Note if the market is closed.",
            cron: '* * * * *',
            status: 'active',
            nextFireAt: 1796989380000,
            createdAt: 1796989377469,
            updatedAt: 1796989377469,
          },
          startedAt: 1796989377466,
          endedAt: 1796989377471,
        },
      ],
    },
    '57dcb8f14719d173b28d2a7d5a735c90': {
      traceId: '57dcb8f14719d173b28d2a7d5a735c90',
      runId: '916ddd25-3a43-4958-8398-acb39e282549',
      startedAt: 1796989387482,
      endedAt: 1796989392380,
      text: "**SPCX is at about $139.30, up roughly 0.96%.** This is the Benzinga quote, and it has no timestamp. I couldn't find a live, timestamped quote for this minute.\n\n- **Benzinga:** shares were up 1.30% at $139.78 when its article was published on Thursday. Its ticker widget shows $139.30, up 0.96%.\n- **Motley Fool:** $138.23, up $0.25 (+0.18%), as of 1:52 PM ET on 12/10/26. This is an earlier Thursday quote.\n- **Market status:** The US market is probably closed or in the pre-market session right now, which is why the quotes barely move. If so, the last regular-session close (about $139.87 per the earlier CoinDesk quote) is the latest official price.\n\nThe schedule is still running every minute. Tell me if you'd like me to pause it.",
      toolCalls: [],
    },
    c796ef04db9b5f92bd21dab879934977: {
      traceId: 'c796ef04db9b5f92bd21dab879934977',
      runId: 'c99996ba-a981-4a18-8bcc-107c2bd30330',
      startedAt: 1796989492869,
      endedAt: 1796989494764,
      text: '',
      toolCalls: [
        {
          toolCallId: 'toolu_01P8g9LULR5BAsq8caP5k8vA',
          toolName: 'mastra_workspace_write_file',
          args: {
            path: 'notes.md',
            content: 'Line one\nLine two\nLine three\n',
          },
          result: 'Wrote 29 bytes to notes.md',
          startedAt: 1796989493899,
          endedAt: 1796989493908,
        },
        {
          toolCallId: 'toolu_01K9GVo5rRryJhinkkQtPzKA',
          toolName: 'mastra_workspace_delete',
          args: {
            path: 'notes.md',
          },
          result: 'Deleted notes.md',
          startedAt: 1796989497510,
          endedAt: 1796989497514,
        },
      ],
    },
  },
};
