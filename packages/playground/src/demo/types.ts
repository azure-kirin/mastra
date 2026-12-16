import type { ListMemoryThreadMessagesResponse, SerializedRouteResponse } from '@mastra/client-js';

/* ----------------------------------------------------------------------------------------------------------------
 * The demo layer's data: what was recorded from a real server, and the scenarios stepped over it.
 * ---------------------------------------------------------------------------------------------------------------- */

export type StoredThread = SerializedRouteResponse<'GET /memory/threads'>['threads'][number];
export type StoredMessage = ListMemoryThreadMessagesResponse['messages'][number];
export type Schedule = SerializedRouteResponse<'GET /schedules'>['schedules'][number];
export type AgentSchedule = Extract<Schedule, { agentId: string }>;
export type ScheduleTrigger = SerializedRouteResponse<'GET /schedules/:scheduleId/triggers'>['triggers'][number];
export type CostGroup = SerializedRouteResponse<'POST /observability/metrics/breakdown'>['groups'][number];

/** What every Studio page asks the server for on load. */
export interface RecordedStudio {
  authCapabilities: SerializedRouteResponse<'GET /auth/capabilities'>;
  agents: SerializedRouteResponse<'GET /agents'>;
  agent: SerializedRouteResponse<'GET /agents/:agentId'>;
  systemPackages: SerializedRouteResponse<'GET /system/packages'>;
  builderSettings: SerializedRouteResponse<'GET /editor/builder/settings'>;
  builderModels: SerializedRouteResponse<'GET /editor/builder/models/available'>;
  voiceSpeakers: SerializedRouteResponse<'GET /agents/:agentId/voice/speakers'>;
  channelPlatforms: SerializedRouteResponse<'GET /channels/platforms'>;
  mcpServers: SerializedRouteResponse<'GET /mcp/v0/servers'>;
  memoryStatus: SerializedRouteResponse<'GET /memory/status'>;
  memoryConfig: SerializedRouteResponse<'GET /memory/config'>;
  workflows: SerializedRouteResponse<'GET /workflows'>;
  tools: SerializedRouteResponse<'GET /tools'>;
  processors: SerializedRouteResponse<'GET /processors'>;
  scorers: SerializedRouteResponse<'GET /scores/scorers'>;
  workspaces: SerializedRouteResponse<'GET /workspaces'>;
  threads: SerializedRouteResponse<'GET /memory/threads'>;
}

/** A tool call as its trace recorded it. */
export interface TracedToolCall {
  toolCallId: string;
  toolName: string;
  args: unknown;
  result: unknown;
  startedAt: number;
  endedAt?: number;
}

/** What the demo reads from a trace: stored messages can lose a turn's later steps, the trace keeps the whole turn. */
export interface TraceSummary {
  traceId: string;
  runId: string;
  startedAt: number;
  endedAt?: number;
  /** The run's whole answer. */
  text: string;
  toolCalls: TracedToolCall[];
}

/** One thread as the server had it when it was recorded. */
export interface RecordedThread {
  thread: SerializedRouteResponse<'GET /memory/threads/:threadId'>;
  /** Oldest first. */
  messages: StoredMessage[];
  schedules: Schedule[];
  triggers: Record<string, ScheduleTrigger[]>;
  costs: CostGroup[];
  observationalMemory: SerializedRouteResponse<'GET /memory/observational-memory'>;
  workingMemory: SerializedRouteResponse<'GET /memory/threads/:threadId/working-memory'>;
  /** By trace id. */
  traces: Record<string, TraceSummary>;
}

/* --- The mocked server ------------------------------------------------------------------------------------------ */

/** Everything the mocked server holds that a step can change. Times are as recorded; the server rebases them. */
export interface ServerSnapshot {
  /** The thread list, newest first. */
  threads: StoredThread[];
  /** By thread id, oldest first. */
  messages: Record<string, StoredMessage[]>;
  schedules: Schedule[];
  /** By schedule id, newest first. */
  triggers: Record<string, ScheduleTrigger[]>;
  /** The cost breakdown of each thread's runs, by thread id. */
  costs: Record<string, CostGroup[]>;
  /** The traces of the runs that happened, as recorded (a summary of each run's root span). */
  traces: TraceSummary[];
}

/** A user action on the page. Stepping forward performs the next step's action; doing it by hand advances too. */
export type DemoAction = 'send' | 'approve' | 'decline' | 'pause' | 'resume' | 'delete';

/** The run the agent is on in a step: `running` keeps the chat busy; `suspended` waits on an approval. */
export interface StepRun {
  id: string;
  status: 'running' | 'suspended';
}

export interface ScenarioStep {
  /** What the step shows, in a few words. */
  title: string;
  /** The user action that leads into this step. */
  via?: DemoAction;
  /** For `via: 'send'`: the message the user sends. */
  message?: string;
  /** The recorded moment this step stands at: entering the step rebases every recorded time so this moment is now. */
  at: number;
  run?: StepRun;
  snapshot: ServerSnapshot;
}

export interface Scenario {
  id: string;
  title: string;
  /** The agent and thread the scenario plays in. */
  agentId: string;
  threadId: string;
  /** What in the scenario is not as recorded. */
  simulated?: string;
  /** A manual run fails with this error instead of going as a recorded run went (a scripted failure). */
  manualRunFailure?: string;
  /** What the calls no recording holds return once approved, by tool call id. */
  simulatedResults?: Record<string, unknown>;
  steps: ScenarioStep[];
}
