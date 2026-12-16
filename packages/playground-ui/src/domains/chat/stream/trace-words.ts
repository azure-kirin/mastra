import type { ComponentType } from 'react';
import { WORKSPACE_TOOLS } from '../tools/workspace-tool-constants';
import { cadenceWords, sentence } from './model';
import { agentGlyph } from '@/ds/components/AgentIndicator/agent-glyph';
import { toolPhrases } from '@/ds/components/ai/tool-call/tool-phrases';
import { presentTool } from '@/ds/components/ai/tool-call/tool-presentation';

/* ----------------------------------------------------------------------------------------------------------------
 * A step in one sentence: verb · subject · one fact of the result. A small explicit table for the tools this agent
 * has, and for any other tool its humanised name and first meaningful argument.
 * ---------------------------------------------------------------------------------------------------------------- */

export interface StepWords {
  icon: ComponentType;
  /** The action in a fold's summary, lowercase: "searched the web", "started a schedule". */
  name: string;
  /** Past tense once done, present while it runs: "Searched the web" / "Searching the web". */
  verb: string;
  /** What it was about; shown at once, while the step still runs. */
  subject?: string;
  /** One fact of the result, once there is a result. */
  fact?: string;
}

export interface StepCall {
  toolName: string;
  input: unknown;
  output: unknown;
  /** The call settled with a result. */
  done: boolean;
  /** The call failed. */
  failed: boolean;
  /** Where the call stands with a person's approval, when it asked for one. */
  decision?: 'approval' | 'approved' | 'declined';
}

type Args = Record<string, unknown>;

interface StepRule {
  /** In place of the tool's own glyph. */
  icon?: ComponentType;
  /** The action in a fold's summary; else the tool's own summary phrase. */
  name?: string;
  done: string;
  running: string;
  subject?: (args: Args, result: unknown) => string | undefined;
  fact?: (result: unknown, args: Args) => string | undefined;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function count(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "fool.com/investing/…" for a URL: the host and the start of the path. */
function urlLabel(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${parsed.hostname.replace(/^www\./, '')}${path}`;
  } catch {
    return url;
  }
}

/** The cadence of a schedule read from a call's arguments or its result, whichever names a cron. */
function scheduleCadence(args: Args, result: unknown): string | undefined {
  const cron = text(args.schedule) ?? text(args.cron) ?? (isRecord(result) ? text(result.cron) : undefined);
  return cron ? cadenceWords(cron) : undefined;
}

/** A result that is a schedule record carries its status: "paused". */
function scheduleStatus(result: unknown): string | undefined {
  return isRecord(result) ? text(result.status) : undefined;
}

/** A listing's last paragraph is its summary: "0 directories, 0 files". */
function listingSummary(result: unknown): string | undefined {
  if (typeof result !== 'string') return undefined;
  const start = result.lastIndexOf('\n\n');
  return start === -1 ? undefined : text(result.slice(start + 2));
}

const path = (args: Args) => text(args.path) ?? text(args.file_path);

const STEP_RULES: Record<string, StepRule> = {
  web_search: {
    name: 'searched the web',
    done: 'Searched the web',
    running: 'Searching the web',
    subject: args => text(args.query),
    fact: result => (Array.isArray(result) ? count(result.length, 'result') : undefined),
  },
  web_fetch: {
    done: 'Fetched',
    running: 'Fetching',
    subject: args => urlLabel(text(args.url)),
    fact: result => (isRecord(result) && typeof result.status === 'number' ? `HTTP ${result.status}` : undefined),
  },
  start_schedule: {
    icon: agentGlyph('scheduling'),
    name: 'started a schedule',
    done: 'Started a schedule',
    running: 'Starting a schedule',
    subject: scheduleCadence,
  },
  stop_schedule: {
    icon: agentGlyph('scheduling'),
    name: 'stopped a schedule',
    done: 'Stopped a schedule',
    running: 'Stopping a schedule',
    subject: scheduleCadence,
    fact: scheduleStatus,
  },
  [WORKSPACE_TOOLS.FILESYSTEM.LIST_FILES]: {
    done: 'Listed files',
    running: 'Listing files',
    subject: args => {
      const listed = path(args);
      return !listed || listed === '.' || listed === './' ? '/' : listed;
    },
    fact: listingSummary,
  },
  [WORKSPACE_TOOLS.FILESYSTEM.WRITE_FILE]: {
    done: 'Wrote file',
    running: 'Writing file',
    subject: path,
    fact: result => (typeof result === 'string' ? /(\d+ bytes?)/.exec(result)?.[1] : undefined),
  },
  [WORKSPACE_TOOLS.FILESYSTEM.READ_FILE]: { done: 'Read file', running: 'Reading file', subject: path },
  [WORKSPACE_TOOLS.FILESYSTEM.EDIT_FILE]: { done: 'Edited file', running: 'Editing file', subject: path },
  [WORKSPACE_TOOLS.FILESYSTEM.DELETE]: { done: 'Deleted', running: 'Deleting', subject: path },
  [WORKSPACE_TOOLS.FILESYSTEM.MKDIR]: { done: 'Created folder', running: 'Creating folder', subject: path },
  [WORKSPACE_TOOLS.FILESYSTEM.FILE_STAT]: { done: 'Checked', running: 'Checking', subject: path },
  [WORKSPACE_TOOLS.SANDBOX.EXECUTE_COMMAND]: {
    done: 'Ran',
    running: 'Running',
    subject: args => text(args.command),
    fact: result => {
      const code = isRecord(result) ? result.exitCode : undefined;
      return typeof code === 'number' ? `exit ${code}` : undefined;
    },
  },
};

/** The first short string argument, for a tool the table does not know. */
function firstArgument(args: Args): string | undefined {
  for (const value of Object.values(args)) {
    const candidate = text(value);
    if (candidate && candidate.length <= 120 && !candidate.includes('\n')) return candidate;
  }
  return undefined;
}

/** A tool's action as a fold's summary names it: lowercase, done. */
function toolName(rule: StepRule | undefined, label: string): string {
  return rule?.name ?? toolPhrases(label).one;
}

export function describeStep({ toolName: tool, input, output, done, failed, decision }: StepCall): StepWords {
  const args = isRecord(input) ? input : {};
  const presentation = presentTool(tool, args);
  const rule = STEP_RULES[tool];
  const failure = failed ? 'failed' : undefined;
  const name = toolName(rule, presentation.label);
  const subject = rule
    ? rule.subject?.(args, output)
    : (presentation.description ?? presentation.detail ?? firstArgument(args));

  // A call that asked a person: the request in its own words while it waits or once declined (it never ran, so it
  // never reads as done), the done verb once approved. The decision is the line's fact.
  if (decision === 'approval' || decision === 'declined') {
    const waiting = decision === 'approval';
    return {
      icon: rule?.icon ?? presentation.icon,
      name: waiting ? name : `${presentation.label.toLowerCase()} declined`,
      verb: presentation.label,
      subject: presentation.detail ?? subject,
      fact: waiting ? 'Waiting for approval' : 'Declined',
    };
  }
  const approved = decision === 'approved' ? 'Approved' : undefined;

  if (rule) {
    return {
      icon: rule.icon ?? presentation.icon,
      name,
      verb: done || failed ? rule.done : rule.running,
      subject,
      fact: failure ?? (sentence(done ? rule.fact?.(output, args) : undefined, approved) || undefined),
    };
  }

  return {
    icon: presentation.icon,
    name,
    verb: presentation.label,
    subject,
    fact: failure ?? approved,
  };
}

/* ----------------------------------------------------------------------------------------------------------------
 * Memory: Observational Memory's markers, as the same quiet line.
 * ---------------------------------------------------------------------------------------------------------------- */

export interface MemoryMarker {
  _state?: string;
  operationType?: 'observation' | 'reflection';
  tokensToObserve?: number;
  tokensObserved?: number;
  observationTokens?: number;
  tokensToBuffer?: number;
  tokensBuffered?: number;
  bufferedTokens?: number;
  tokensActivated?: number;
  observations?: string;
  completedAt?: string;
  failedAt?: string;
  error?: string;
}

function tokens(n: number | undefined): string {
  if (!n) return '?';
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n));
}

function flow(from: number | undefined, to: number | undefined): string {
  return `${tokens(from)} → ${tokens(to)} tokens`;
}

export interface MemoryWords extends StepWords {
  running: boolean;
}

/** "Compressed memory · 6.6k → 404 tokens"; while it works, "Compressing memory · 6.3k tokens". */
export function describeMemory(marker: MemoryMarker): MemoryWords {
  const reflection = marker.operationType === 'reflection';
  const icon = agentGlyph(reflection ? 'thinking' : 'memory');
  const done = reflection ? 'Reflected on memory' : 'Compressed memory';
  const doing = reflection ? 'Reflecting on memory' : 'Compressing memory';
  const name = done.toLowerCase();
  const state = marker._state ?? (marker.failedAt ? 'failed' : marker.completedAt ? 'complete' : 'loading');
  switch (state) {
    case 'loading':
      return {
        icon,
        name,
        verb: doing,
        subject: marker.tokensToObserve ? `${tokens(marker.tokensToObserve)} tokens` : undefined,
        running: true,
      };
    case 'buffering':
      return {
        icon,
        name,
        verb: doing,
        subject: marker.tokensToBuffer ? `${tokens(marker.tokensToBuffer)} tokens` : undefined,
        running: true,
      };
    case 'complete':
      return { icon, name, verb: done, subject: flow(marker.tokensObserved, marker.observationTokens), running: false };
    case 'buffering-complete':
      return { icon, name, verb: done, subject: flow(marker.tokensBuffered, marker.bufferedTokens), running: false };
    case 'activated':
      return {
        icon,
        name,
        verb: done,
        subject: flow(marker.tokensActivated, marker.observationTokens),
        running: false,
      };
    default:
      return { icon, name, verb: done, fact: 'failed', running: false };
  }
}
