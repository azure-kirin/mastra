import type { ListMemoryThreadMessagesResponse, RouteKey, SerializedRouteResponse } from '@mastra/client-js';
import { http, HttpResponse } from 'msw';
import type { HttpHandler } from 'msw';
import { recordedStudio } from './fixtures/recorded/studio';
import { AGENT_ID, isRecord, RECORDED_THREADS } from './scenarios/build';
import type { DemoServer, ThreadChunk } from './server';
import type { TraceSummary } from './types';

/* ----------------------------------------------------------------------------------------------------------------
 * The API the chat page talks to, answered from the demo server: recorded responses for what does not change, the
 * scenario's state for what does. Same handlers as the house MSW tests, typed against `@mastra/client-js`.
 * ---------------------------------------------------------------------------------------------------------------- */

type Json<K extends RouteKey> = SerializedRouteResponse<K>;

const NOT_FOUND = () => HttpResponse.json({ error: 'Not found' }, { status: 404 });

const encoder = new TextEncoder();
const frame = (chunk: ThreadChunk) => encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`);

function recordedThreadOf(threadId: string) {
  return RECORDED_THREADS.find(thread => thread.thread.id === threadId);
}

export function createDemoHandlers(server: DemoServer): HttpHandler[] {
  const studio = recordedStudio;

  return [
    /* --- Studio chrome: as recorded ------------------------------------------------------------------------- */
    http.get('*/api/auth/capabilities', () => HttpResponse.json(studio.authCapabilities)),
    http.get('*/api/agents', () => HttpResponse.json(studio.agents)),
    http.get('*/api/agents/:agentId', () => HttpResponse.json(studio.agent)),
    http.get('*/api/system/packages', () => HttpResponse.json(studio.systemPackages)),
    http.get('*/api/editor/builder/settings', () => HttpResponse.json(studio.builderSettings)),
    http.get('*/api/editor/builder/models/available', () => HttpResponse.json(studio.builderModels)),
    http.get('*/api/agents/:agentId/voice/speakers', () => HttpResponse.json(studio.voiceSpeakers)),
    http.get('*/api/channels/platforms', () => HttpResponse.json(studio.channelPlatforms)),
    http.get('*/api/mcp/v0/servers', () => HttpResponse.json(studio.mcpServers)),
    http.get('*/api/memory/status', () => HttpResponse.json(studio.memoryStatus)),
    http.get('*/api/memory/config', () => HttpResponse.json(studio.memoryConfig)),
    http.get('*/api/workflows', () => HttpResponse.json(studio.workflows)),
    http.get('*/api/tools', () => HttpResponse.json(studio.tools)),
    http.get('*/api/processors', () => HttpResponse.json(studio.processors)),
    http.get('*/api/scores/scorers', () => HttpResponse.json(studio.scorers)),
    http.get('*/api/workspaces', () => HttpResponse.json(studio.workspaces)),

    /* --- Memory -------------------------------------------------------------------------------------------- */
    http.get('*/api/memory/threads', () => {
      const threads = server.snapshot().threads;
      const body: Json<'GET /memory/threads'> = {
        ...studio.threads,
        threads,
        total: threads.length,
      };
      return HttpResponse.json(body);
    }),
    http.get('*/api/memory/threads/:threadId', ({ params }) => {
      const recorded = recordedThreadOf(String(params.threadId));
      if (!recorded) return NOT_FOUND();
      const listed = server.snapshot().threads.find(thread => thread.id === recorded.thread.id);
      return HttpResponse.json(listed ?? server.rebased(recorded.thread));
    }),
    http.get('*/api/memory/threads/:threadId/messages', ({ params, request }) => {
      const threadId = String(params.threadId);
      if (!recordedThreadOf(threadId)) return NOT_FOUND();
      const url = new URL(request.url);
      const perPage = Number(url.searchParams.get('perPage') ?? 40);
      const page = Number(url.searchParams.get('page') ?? 0);
      const descending = /"direction"\s*:\s*"DESC"/i.test(url.searchParams.get('orderBy') ?? '');
      const all = server.snapshot().messages[threadId] ?? [];
      const ordered = descending ? [...all].reverse() : all;
      const body: ListMemoryThreadMessagesResponse = {
        uiMessages: null,
        messages: ordered.slice(page * perPage, (page + 1) * perPage),
        total: all.length,
        page,
        perPage,
        hasMore: (page + 1) * perPage < all.length,
      };
      return HttpResponse.json(body);
    }),
    // The recorded server (core 1.85) has no thread branches yet; Studio carries on without them.
    http.get('*/api/memory/threads/:threadId/branch-history', NOT_FOUND),
    http.get('*/api/memory/threads/:threadId/branches', NOT_FOUND),
    http.get('*/api/memory/threads/:threadId/working-memory', ({ params }) => {
      const recorded = recordedThreadOf(String(params.threadId));
      return recorded ? HttpResponse.json(recorded.workingMemory) : NOT_FOUND();
    }),
    http.get('*/api/memory/observational-memory', ({ request }) => {
      const recorded = recordedThreadOf(new URL(request.url).searchParams.get('threadId') ?? '');
      return recorded ? HttpResponse.json(recorded.observationalMemory) : NOT_FOUND();
    }),
    http.post('*/api/memory/observational-memory/buffer-status', async ({ request }) => {
      const body: unknown = await request.json();
      const recorded = recordedThreadOf(isRecord(body) ? String(body.threadId ?? '') : '');
      const response: Json<'POST /memory/observational-memory/buffer-status'> = {
        record: recorded?.observationalMemory.record ?? null,
      };
      return HttpResponse.json(response);
    }),

    /* --- Schedules ----------------------------------------------------------------------------------------- */
    http.get('*/api/schedules', ({ request }) => {
      const url = new URL(request.url);
      const threadId = url.searchParams.get('threadId');
      const agentId = url.searchParams.get('agentId');
      const schedules = server
        .snapshot()
        .schedules.filter(
          schedule =>
            (!threadId || ('threadId' in schedule && schedule.threadId === threadId)) &&
            (!agentId || ('agentId' in schedule && schedule.agentId === agentId)),
        );
      const body: Json<'GET /schedules'> = { schedules };
      return HttpResponse.json(body);
    }),
    http.get('*/api/schedules/:scheduleId', ({ params }) => {
      const schedule = server.schedule(String(params.scheduleId));
      return schedule ? HttpResponse.json(schedule) : NOT_FOUND();
    }),
    http.get('*/api/schedules/:scheduleId/triggers', ({ params }) => {
      const body: Json<'GET /schedules/:scheduleId/triggers'> = {
        triggers: server.snapshot().triggers[String(params.scheduleId)] ?? [],
      };
      return HttpResponse.json(body);
    }),
    http.post('*/api/schedules/:scheduleId/pause', ({ params }) => {
      const schedule = server.setSchedule(String(params.scheduleId), 'pause');
      return schedule ? HttpResponse.json(schedule) : NOT_FOUND();
    }),
    http.post('*/api/schedules/:scheduleId/resume', ({ params }) => {
      const schedule = server.setSchedule(String(params.scheduleId), 'resume');
      return schedule ? HttpResponse.json(schedule) : NOT_FOUND();
    }),
    http.post('*/api/schedules/:scheduleId/run', ({ params }) => {
      const answer = server.runSchedule(String(params.scheduleId));
      if (!answer) return NOT_FOUND();
      const body: Json<'POST /schedules/:scheduleId/run'> = answer;
      return HttpResponse.json(body);
    }),
    http.delete('*/api/schedules/:scheduleId', ({ params }) => {
      if (!server.deleteSchedule(String(params.scheduleId))) return NOT_FOUND();
      const body: Json<'DELETE /schedules/:scheduleId'> = { message: 'Schedule deleted' };
      return HttpResponse.json(body);
    }),

    /* --- Traces: each run's trace, from the recorded summary of its root span ------------------------------ */
    http.get('*/api/observability/traces/light', ({ request }) => {
      const url = new URL(request.url);
      const runId = url.searchParams.get('runId');
      const threadId = url.searchParams.get('threadId');
      const traces = server
        .snapshot()
        .traces.filter(trace => (!runId || trace.runId === runId) && (!threadId || threadOfTrace(trace) === threadId));
      const body: Json<'GET /observability/traces/light'> = {
        spans: traces.map(rootSpanOf),
      };
      return HttpResponse.json(body);
    }),

    /* --- Cost ---------------------------------------------------------------------------------------------- */
    http.post('*/api/observability/metrics/breakdown', async ({ request }) => {
      const body: unknown = await request.json();
      const filters = isRecord(body) && isRecord(body.filters) ? body.filters : {};
      const threadId = typeof filters.threadId === 'string' ? filters.threadId : '';
      const response: Json<'POST /observability/metrics/breakdown'> = {
        groups: server.snapshot().costs[threadId] ?? [],
      };
      return HttpResponse.json(response);
    }),

    /* --- The agent: the thread stream, sending, approvals --------------------------------------------------- */
    http.post('*/api/agents/:agentId/threads/subscribe', async ({ request }) => {
      const body: unknown = await request.json();
      const threadId = isRecord(body) ? String(body.threadId ?? '') : '';
      const withHistory = isRecord(body) && Boolean(body.withInitialHistory);
      let close = () => {};
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          if (withHistory) controller.enqueue(frame(server.history(threadId)));
          close = server.openStream(chunk => {
            try {
              controller.enqueue(frame(chunk));
            } catch {
              close();
            }
          });
        },
        cancel() {
          close();
        },
      });
      return new HttpResponse(stream, { headers: { 'content-type': 'text/event-stream' } });
    }),
    http.post('*/api/agents/:agentId/send-message', async ({ request }) => {
      const sent = server.send(clientMessageIdOf(await request.json()));
      if (!sent) {
        // Nothing scripted: the message goes nowhere. The page's own guard stops most sends before they get here.
        return HttpResponse.json({ error: 'The demo has nothing scripted to send at this step' }, { status: 409 });
      }
      const body: Json<'POST /agents/:agentId/send-message'> = { accepted: true, runId: sent.runId };
      return HttpResponse.json(body);
    }),
    http.post('*/api/agents/:agentId/threads/abort', () => {
      const response: Json<'POST /agents/:agentId/threads/abort'> = { aborted: server.abort() };
      return HttpResponse.json(response);
    }),
    http.post('*/api/agents/:agentId/send-tool-approval', async ({ request }) => {
      const body: unknown = await request.json();
      if (!isRecord(body) || typeof body.toolCallId !== 'string') return HttpResponse.json({}, { status: 400 });
      const runId = server.run()?.id ?? '';
      server.decide(body.toolCallId, body.approved === true);
      const response: Json<'POST /agents/:agentId/send-tool-approval'> = {
        accepted: true,
        runId,
        toolCallId: body.toolCallId,
      };
      return HttpResponse.json(response);
    }),
  ];
}

type TraceRoot = Json<'GET /observability/traces/light'>['spans'][number];

/**
 * A run's root span from its recorded summary: the trace, the run and its times. The summary keeps no span id or
 * name, so the span's id is the trace's and its name the span type's; the run ended well when it ended (the recorded
 * runs all did).
 */
function rootSpanOf(trace: TraceSummary): TraceRoot {
  const startedAt = new Date(trace.startedAt).toISOString();
  const endedAt = trace.endedAt !== undefined ? new Date(trace.endedAt).toISOString() : null;
  return {
    traceId: trace.traceId,
    spanId: trace.traceId,
    name: 'agent run',
    spanType: 'agent_run',
    isEvent: false,
    startedAt,
    endedAt,
    status: endedAt ? 'success' : 'running',
    entityType: 'agent',
    entityId: AGENT_ID,
    threadId: threadOfTrace(trace) ?? null,
    metadata: { runId: trace.runId },
    createdAt: startedAt,
    updatedAt: endedAt,
  };
}

/** The recorded thread a trace belongs to. */
function threadOfTrace(trace: TraceSummary): string | undefined {
  return RECORDED_THREADS.find(thread => trace.traceId in thread.traces)?.thread.id;
}

function clientMessageIdOf(body: unknown): string | undefined {
  const message = isRecord(body) ? body.message : undefined;
  const metadata = isRecord(message) ? message.metadata : undefined;
  return isRecord(metadata) && typeof metadata.clientMessageId === 'string' ? metadata.clientMessageId : undefined;
}
