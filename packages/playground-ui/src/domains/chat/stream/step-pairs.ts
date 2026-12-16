import { WORKSPACE_TOOLS } from '../tools/workspace-tool-constants';
import { cadenceWords } from './model';
import type { MemoryMarker } from './trace-words';

/* ----------------------------------------------------------------------------------------------------------------
 * An opened step in product language: label–value pairs in words. A tool this file knows has its own view (a web
 * search lists what it found, a file tool says the path and size); any other tool shows the top level of its
 * arguments and result, a nested or long value as a line of code. The JSON as written stays one click away (`Code`). Pure.
 * ---------------------------------------------------------------------------------------------------------------- */

export interface SearchHit {
  title: string;
  /** "coindesk.com". */
  domain?: string;
  url?: string;
}

export type DetailValue =
  /** Words; a long text wraps and is clipped to 8 lines. */
  | { kind: 'text'; text: string }
  /** A nested or long value: one line of code. */
  | { kind: 'code'; text: string }
  /** A search's results: how many, and each as "title · domain". */
  | { kind: 'results'; count: number; hits: SearchHit[] };

export interface DetailPair {
  label: string;
  value: DetailValue;
}

export interface StepPairsInput {
  toolName: string;
  input: unknown;
  output: unknown;
  /** The call's error, when it failed. */
  error?: string;
  decision?: 'approval' | 'approved' | 'declined';
}

type Args = Record<string, unknown>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim() : undefined;

const words = (label: string, value: string | undefined): DetailPair[] =>
  value === undefined ? [] : [{ label, value: { kind: 'text', text: value } }];

/** "file_path" → "File path", "showHidden" → "Show hidden". */
export function humanKey(key: string): string {
  const spaced = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** A value longer than this, or on more than one line, is code rather than words. */
const LONG = 120;

/** One top-level value in words, or as a line of code when it is nested or long. */
function valueOf(value: unknown): DetailValue | undefined {
  if (value === undefined) return undefined;
  if (value === null) return { kind: 'text', text: 'None' };
  if (typeof value === 'boolean') return { kind: 'text', text: value ? 'Yes' : 'No' };
  if (typeof value === 'number') return { kind: 'text', text: String(value) };
  if (typeof value === 'string') {
    if (!value.trim()) return undefined;
    return value.length > LONG || value.includes('\n') ? { kind: 'code', text: value } : { kind: 'text', text: value };
  }
  try {
    return { kind: 'code', text: JSON.stringify(value) };
  } catch {
    return { kind: 'code', text: String(value) };
  }
}

/** The top level of a record as pairs. */
function recordPairs(record: Record<string, unknown>): DetailPair[] {
  return Object.entries(record).flatMap(([key, value]) => {
    const shown = valueOf(value);
    return shown ? [{ label: humanKey(key), value: shown }] : [];
  });
}

function domainOf(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

function bytes(n: number): string {
  if (n < 1024) return `${n} ${n === 1 ? 'byte' : 'bytes'}`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

const byteLength = (value: string) => new TextEncoder().encode(value).length;

const pathOf = (args: Args) => text(args.path) ?? text(args.file_path);

/** A file tool's size: what the result says it wrote, else the text it carries. */
function sizeOf(args: Args, output: unknown): string | undefined {
  const said = typeof output === 'string' ? /(\d+) bytes?/.exec(output)?.[1] : undefined;
  if (said) return bytes(Number(said));
  const content =
    text(args.content) ?? (typeof output === 'string' ? output : text(isRecord(output) ? output.content : undefined));
  return content === undefined ? undefined : bytes(byteLength(content));
}

/** A listing's last paragraph is its summary: "0 directories, 0 files". */
function listingSummary(output: unknown): string | undefined {
  if (typeof output !== 'string') return undefined;
  const start = output.lastIndexOf('\n\n');
  return start === -1 ? undefined : text(output.slice(start + 2));
}

const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

type View = (args: Args, output: unknown) => DetailPair[];

const fileView: View = args => words('Path', pathOf(args));

const VIEWS: Record<string, View> = {
  web_search: (args, output) => {
    const pairs = words('Query', text(args.query));
    if (Array.isArray(output)) {
      const hits = output.flatMap((hit): SearchHit[] => {
        if (!isRecord(hit)) return [];
        const url = text(hit.url);
        const title = text(hit.title) ?? url;
        return title ? [{ title, url, domain: domainOf(url) }] : [];
      });
      pairs.push({ label: 'Results', value: { kind: 'results', count: output.length, hits } });
    }
    return pairs;
  },
  web_fetch: (args, output) => [
    ...words('Address', text(args.url)),
    ...words('Status', isRecord(output) && typeof output.status === 'number' ? `HTTP ${output.status}` : undefined),
  ],
  start_schedule: (args, output) => {
    const cron = text(args.schedule) ?? text(args.cron) ?? (isRecord(output) ? text(output.cron) : undefined);
    return [...words('Runs', cron && cadenceWords(cron)), ...words('Prompt', text(args.prompt))];
  },
  stop_schedule: (_args, output) => {
    const cron = isRecord(output) ? text(output.cron) : undefined;
    const status = isRecord(output) ? text(output.status) : undefined;
    return [...words('Runs', cron && cadenceWords(cron)), ...words('Status', status && capitalise(status))];
  },
  [WORKSPACE_TOOLS.FILESYSTEM.WRITE_FILE]: (args, output) => [
    ...fileView(args, output),
    ...words('Size', sizeOf(args, output)),
  ],
  [WORKSPACE_TOOLS.FILESYSTEM.READ_FILE]: (args, output) => [
    ...fileView(args, output),
    ...words('Size', output === undefined ? undefined : sizeOf({}, output)),
  ],
  [WORKSPACE_TOOLS.FILESYSTEM.EDIT_FILE]: fileView,
  [WORKSPACE_TOOLS.FILESYSTEM.DELETE]: fileView,
  [WORKSPACE_TOOLS.FILESYSTEM.MKDIR]: fileView,
  [WORKSPACE_TOOLS.FILESYSTEM.FILE_STAT]: fileView,
  [WORKSPACE_TOOLS.FILESYSTEM.LIST_FILES]: (args, output) => [
    ...words('Path', pathOf(args) ?? '/'),
    ...words('Contents', listingSummary(output)),
  ],
  [WORKSPACE_TOOLS.SANDBOX.EXECUTE_COMMAND]: (args, output) => {
    const command = text(args.command);
    const code = isRecord(output) ? output.exitCode : undefined;
    return [
      ...(command ? [{ label: 'Command', value: { kind: 'code', text: command } as DetailValue }] : []),
      ...words('Exit code', typeof code === 'number' ? String(code) : undefined),
    ];
  },
};

/** A tool this file does not know: the top level of its arguments, then of its result. */
function anyTool(args: Args, output: unknown): DetailPair[] {
  const pairs = recordPairs(args);
  if (isRecord(output)) pairs.push(...recordPairs(output));
  else {
    const result = valueOf(output);
    if (result) pairs.push({ label: 'Result', value: result });
  }
  return pairs;
}

export function stepPairs({ toolName, input, output, error, decision }: StepPairsInput): DetailPair[] {
  const args = isRecord(input) ? input : {};
  const view = VIEWS[toolName];
  // A declined call never ran: its result is the decline, which the decision pair already says.
  const shownOutput = decision === 'declined' ? undefined : output;
  const pairs = view ? view(args, shownOutput) : anyTool(args, shownOutput);
  if (decision === 'approved' || decision === 'declined') {
    pairs.push({ label: 'Approval', value: { kind: 'text', text: decision === 'approved' ? 'Approved' : 'Declined' } });
  }
  if (error) pairs.push({ label: 'Error', value: { kind: 'text', text: error } });
  return pairs;
}

function tokens(n: number | undefined): string | undefined {
  if (!n) return undefined;
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n));
}

/** Memory compressed: how far, and what it kept, as text. */
export function memoryPairs(marker: MemoryMarker): DetailPair[] {
  const from = tokens(
    marker.tokensObserved ?? marker.tokensBuffered ?? marker.tokensActivated ?? marker.tokensToObserve,
  );
  const to = tokens(marker.observationTokens ?? marker.bufferedTokens);
  return [
    ...words('Tokens', from && to ? `${from} → ${to}` : from),
    ...words('Observations', text(marker.observations)),
    ...words('Error', text(marker.error)),
  ];
}
