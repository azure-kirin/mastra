#!/usr/bin/env node
/**
 * Records what the demo layer serves, from a running Mastra server, into typed fixtures under `../fixtures/recorded/`.
 *
 * Read-only: GET requests, plus the metrics breakdown, a query sent as POST. Nothing is created, resumed or approved.
 *
 *   node src/demo/record/record-fixtures.mjs [threadId …]
 *   MASTRA_DEMO_RECORD_URL=http://localhost:4111/api node src/demo/record/record-fixtures.mjs
 *
 * Then format the output: `pnpm exec oxfmt src/demo/fixtures/recorded`.
 *
 * What is personal or not ours to publish is replaced (`sanitize`): the home directory becomes `~` and the project
 * folder `~/code/studio-demo`, time zones become `UTC`, provider-encrypted and provider-signed payloads, credentials,
 * signed URL queries and other opaque tokens become short stand-ins.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.MASTRA_DEMO_RECORD_URL ?? 'http://localhost:4111/api';
const AGENT_ID = 'agent';
const DEFAULT_THREADS = [
  'b4798366-ddaf-4e34-af5c-dfeb55581bf6',
  '4825b4dd-fc3f-4dc6-9ddc-579d1510170f',
  'a197c4ac-2bb7-49bc-bd4f-fc733451360c',
];
const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../fixtures/recorded');
const HOME = homedir();

const threadIds = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_THREADS;

async function get(route) {
  const response = await fetch(`${BASE}${route}`);
  if (!response.ok) throw new Error(`GET ${route} → ${response.status}`);
  return response.json();
}

async function query(route, body) {
  const response = await fetch(`${BASE}${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`POST ${route} → ${response.status}`);
  return response.json();
}

// The fixtures are published with the code, so what is not ours to publish is replaced before it is written.
// Provider-encrypted and provider-signed payloads (a web search result's `encryptedContent`, a citation's
// `encryptedIndex`, a reasoning part's `signature`) are opaque blobs tied to the recording's own API session: each
// becomes a short stand-in of the same type. Studio branches on none of them; Code prints the stand-in as it is.
const ENCRYPTED = '<encrypted by the provider>';
const SIGNED = '<signed by the provider>';
const SECRET = '<redacted>';
const ENCRYPTED_KEY = /^encrypted/i;
const SIGNED_KEY = /^(signature|redacted_?data)$/i;
// Credentials in any shape: request headers, cookies, keys, tokens. Token counts are numbers and stay.
const SECRET_KEY = /^(authorization|cookie|set-cookie|x-api-key|api[-_]?key|(client[-_]?)?secret|password|.*token)$/i;
// An opaque value under a key not listed above: a long unbroken base64 or a JWT.
const OPAQUE_VALUE = /^(?:[A-Za-z0-9+/_-]{100,}={0,2}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*)$/;
// The query of a signed URL carries its credential.
const SIGNED_URL_PARAM =
  /([?&](?:X-Amz-[A-Za-z-]+|X-Goog-[A-Za-z-]+|Signature|sig|token|access_token|Key-Pair-Id|Policy|Expires)=)[^&\s"'#]+/g;
// The recorded server's project folder names the recording machine's folders; a Mastra project keeps its code in
// `src/mastra`, so everything before that becomes one neutral folder.
const PROJECT_DIR = /~(?:\/[^/\s'"`;]+)+?(?=\/src\/mastra\b)/g;
const NEUTRAL_PROJECT_DIR = '~/code/studio-demo';

function sanitizeString(value) {
  if (OPAQUE_VALUE.test(value)) return SECRET;
  return value.split(HOME).join('~').replace(PROJECT_DIR, NEUTRAL_PROJECT_DIR).replace(SIGNED_URL_PARAM, `$1${SECRET}`);
}

/**
 * Removes what is personal or not ours to publish and is not read by the UI: home directory paths and the project
 * folder, the user's time zone, provider-encrypted and signed payloads, credentials.
 */
function sanitize(value) {
  if (typeof value === 'string') return sanitizeString(value);
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => {
        if (typeof entry === 'string') {
          if (key === 'timeZone' || key === 'observedTimezone') return [key, 'UTC'];
          if (ENCRYPTED_KEY.test(key)) return [key, ENCRYPTED];
          if (SIGNED_KEY.test(key)) return [key, SIGNED];
          if (SECRET_KEY.test(key)) return [key, SECRET];
        }
        return [key, sanitize(entry)];
      }),
    );
  }
  return value;
}

// The recorded server can be older or newer than the client in this repo. Fields its response types do not declare are
// dropped, so the fixtures stay typed against `@mastra/client-js`; Studio does not read them.
const AGENT_TOOL_FIELDS = new Set([
  'id',
  'title',
  'description',
  'inputSchema',
  'outputSchema',
  'requestContextSchema',
  'requireApproval',
]);
const OM_RECORD_FIELDS = new Set([
  'id',
  'scope',
  'resourceId',
  'threadId',
  'activeObservations',
  'bufferedObservations',
  'bufferedObservationChunks',
  'bufferedReflection',
  'originType',
  'generationCount',
  'lastObservedAt',
  'totalTokensObserved',
  'observationTokenCount',
  'pendingMessageTokens',
  'isObserving',
  'isReflecting',
  'config',
  'metadata',
  'createdAt',
  'updatedAt',
]);
const UNDECLARED_AGENT_LIST_FIELDS = ['id'];

function onlyDeclaredTool(tool) {
  return Object.fromEntries(Object.entries(tool).filter(([key]) => AGENT_TOOL_FIELDS.has(key)));
}

function withoutConfigFields(response, keys) {
  return {
    ...response,
    config: Object.fromEntries(Object.entries(response.config ?? {}).filter(([key]) => !keys.includes(key))),
  };
}

function withoutInternalWorkflows(workflows) {
  return Object.fromEntries(Object.entries(workflows).filter(([id]) => !id.startsWith('agent-')));
}

function onlyDeclaredToolFields(agent) {
  if (!agent?.tools) return agent;
  const tools = Object.fromEntries(
    Object.entries(agent.tools).map(([name, tool]) => [
      name,
      Object.fromEntries(Object.entries(tool).filter(([key]) => AGENT_TOOL_FIELDS.has(key))),
    ]),
  );
  return { ...agent, tools };
}

function onlyDeclaredRecordFields(record) {
  return record ? Object.fromEntries(Object.entries(record).filter(([key]) => OM_RECORD_FIELDS.has(key))) : record;
}

function onlyDeclaredOmFields(response) {
  return {
    ...response,
    record: onlyDeclaredRecordFields(response.record),
    history: response.history?.map(onlyDeclaredRecordFields),
  };
}

/** What the demo needs from a trace: the run, its tool calls and its whole answer (stored messages can lose parts). */
function summarizeTrace(trace) {
  const spans = trace.spans ?? [];
  const run =
    spans.find(span => span.spanType === 'agent_run' && !span.parentSpanId) ??
    spans.find(span => span.spanType === 'agent_run');
  const toolCalls = spans
    .filter(span => span.spanType === 'tool_call' && span.attributes?.toolCallId)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map(span => ({
      toolCallId: span.attributes.toolCallId,
      toolName: span.name.replace(/^tool: '(.*)'$/, '$1'),
      args: span.input ?? {},
      result: span.output,
      startedAt: Date.parse(span.startedAt),
      endedAt: span.endedAt ? Date.parse(span.endedAt) : undefined,
    }));
  return {
    traceId: trace.traceId,
    runId: run?.metadata?.runId ?? '',
    startedAt: run ? Date.parse(run.startedAt) : 0,
    endedAt: run?.endedAt ? Date.parse(run.endedAt) : undefined,
    text: typeof run?.output?.text === 'string' ? run.output.text : '',
    toolCalls,
  };
}

// The client types a stored message's `createdAt` as a Date (JSON carries a string): those are written as Dates.
const DATE_MARK = '__date__:';
const DATE_PATTERN = new RegExp(`"${DATE_MARK}([^"]+)"`, 'g');
const asDate = message => ({ ...message, createdAt: `${DATE_MARK}${message.createdAt}` });

// A stored text part can carry `metadata.mastra.sealedAt`, which the client's message type does not declare and
// Studio does not read (it reads only a pending part's `metadata.status`, which stored parts never have).
const withoutTextPartMetadata = message => ({
  ...message,
  content: {
    ...message.content,
    parts: message.content.parts.map(part => {
      if (part.type !== 'text' || !part.metadata) return part;
      const { metadata: _metadata, ...rest } = part;
      return rest;
    }),
  },
});

function moduleSource({ imports, name, type, value, doc }) {
  return [
    `// Recorded from a local Mastra server by src/demo/record/record-fixtures.mjs. Re-record instead of editing by hand.`,
    imports,
    '',
    `/** ${doc} */`,
    `export const ${name}: ${type} = ${JSON.stringify(sanitize(value), null, 2).replace(DATE_PATTERN, "new Date('$1')")};`,
    '',
  ].join('\n');
}

async function recordStudio() {
  const value = {
    authCapabilities: await get('/auth/capabilities'),
    agents: Object.fromEntries(
      Object.entries(await get('/agents')).map(([id, agent]) => [
        id,
        Object.fromEntries(
          Object.entries(onlyDeclaredToolFields(agent)).filter(([key]) => !UNDECLARED_AGENT_LIST_FIELDS.includes(key)),
        ),
      ]),
    ),
    agent: onlyDeclaredToolFields(await get(`/agents/${AGENT_ID}`)),
    systemPackages: await get('/system/packages'),
    builderSettings: await get('/editor/builder/settings'),
    builderModels: await get('/editor/builder/models/available'),
    voiceSpeakers: await get(`/agents/${AGENT_ID}/voice/speakers`),
    channelPlatforms: await get('/channels/platforms'),
    mcpServers: await get('/mcp/v0/servers'),
    memoryStatus: await get(`/memory/status?agentId=${AGENT_ID}`),
    memoryConfig: withoutConfigFields(await get(`/memory/config?agentId=${AGENT_ID}`), ['generateTitle']),
    // The recorded server lists only its internal processor workflows, in a graph format this client no longer reads.
    workflows: withoutInternalWorkflows(await get('/workflows')),
    tools: Object.fromEntries(Object.entries(await get('/tools')).map(([id, tool]) => [id, onlyDeclaredTool(tool)])),
    processors: await get('/processors'),
    scorers: await get('/scores/scorers'),
    workspaces: await get('/workspaces'),
    threads: await get(`/memory/threads?resourceId=${AGENT_ID}&agentId=${AGENT_ID}`),
  };
  await writeFile(
    path.join(OUT_DIR, 'studio.ts'),
    moduleSource({
      imports: `import type { RecordedStudio } from '../../types';`,
      name: 'recordedStudio',
      type: 'RecordedStudio',
      value,
      doc: 'What every Studio page asks the server for on load: the agent, the thread list, settings.',
    }),
  );
}

async function recordThread(threadId) {
  const thread = await get(`/memory/threads/${threadId}?agentId=${AGENT_ID}`);
  const { messages } = await get(
    `/memory/threads/${threadId}/messages?agentId=${AGENT_ID}&perPage=500&includeSystemReminders=true`,
  );
  messages.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  const storedMessages = messages.map(withoutTextPartMetadata).map(asDate);
  const { schedules } = await get(`/schedules?threadId=${threadId}`);
  const triggers = {};
  for (const schedule of schedules) {
    triggers[schedule.id] = (await get(`/schedules/${schedule.id}/triggers?limit=100`)).triggers;
  }
  const { groups: costs } = await query('/observability/metrics/breakdown', {
    name: ['mastra_model_total_input_tokens', 'mastra_model_total_output_tokens'],
    aggregation: 'sum',
    groupBy: ['runId', 'name'],
    filters: { threadId },
    limit: 1000,
  });
  const traces = {};
  for (const message of messages) {
    const traceId = message.content?.metadata?.traceId;
    if (typeof traceId === 'string' && !traces[traceId]) {
      traces[traceId] = summarizeTrace(await get(`/observability/traces/${traceId}`));
    }
  }
  const value = {
    thread,
    messages: storedMessages,
    schedules,
    triggers,
    costs,
    observationalMemory: onlyDeclaredOmFields(
      await get(`/memory/observational-memory?agentId=${AGENT_ID}&resourceId=${AGENT_ID}&threadId=${threadId}`),
    ),
    workingMemory: await get(`/memory/threads/${threadId}/working-memory?agentId=${AGENT_ID}&resourceId=${AGENT_ID}`),
    traces,
  };
  const short = threadId.slice(0, 8);
  await writeFile(
    path.join(OUT_DIR, `thread-${short}.ts`),
    moduleSource({
      imports: `import type { RecordedThread } from '../../types';`,
      name: `thread${short}`,
      type: 'RecordedThread',
      value,
      doc: `Thread \`${threadId}\` ("${thread.title}"): messages, schedules, their runs and costs, and its traces.`,
    }),
  );
}

await mkdir(OUT_DIR, { recursive: true });
await recordStudio();
for (const threadId of threadIds) await recordThread(threadId);
console.info(`Recorded ${threadIds.length} threads into ${OUT_DIR}`);
