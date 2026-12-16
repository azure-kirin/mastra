/* ----------------------------------------------------------------------------------------------------------------
 * A turn's fold in one line. Finished, it names up to two of the turn's actions and counts the rest; while the turn
 * runs it says the current step; while the agent waits for a person it names the other steps and adds the wait, or,
 * when the waiting step is the only one, says what waits. Pure.
 * ---------------------------------------------------------------------------------------------------------------- */

export interface FoldEntry {
  /** The action as the summary names it, lowercase: "searched the web". */
  name: string;
  /** A tool call. Memory and thinking are steps too, but the summary names them only when there is nothing else. */
  tool: boolean;
  /** The step runs now: its line in the present tense. */
  running?: { verb: string; subject?: string };
  /** The step waits for a person: what it asks ("Delete notes.md"). */
  waiting?: string;
}

export interface FoldSummary {
  /** A loader (the turn works) or the waiting dot (it waits for a person); none once it is finished. */
  glyph?: 'running' | 'waiting';
  /** The line's first words, in the secondary ink: the named actions, the current step's verb, "Thinking". */
  lead: string;
  /** What follows in the muted ink: the current step's subject, what waits, "+3 steps". */
  rest?: string;
  /** How `rest` joins `lead`: a middle dot for a subject, a comma for the count of further steps. */
  join?: 'dot' | 'comma';
  /** The number of steps inside, for assistive technology. */
  count: number;
}

/** How many named actions a finished fold shows before it counts the rest. */
const NAMED = 2;

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The fold's line. `thinking`: the turn still works and no step runs, so the line says the agent thinks. */
export function foldSummary(entries: readonly FoldEntry[], { thinking = false } = {}): FoldSummary {
  const count = entries.length;
  const waiting = entries.find(entry => entry.waiting);
  if (waiting?.waiting) {
    // With other steps beside it, the line names those and adds the wait; the waiting step's own row names what it
    // asks, so the line does not say it twice. Alone, the line is that step: what waits, by name.
    const others = entries.filter(entry => !entry.waiting);
    if (others.length === 0) {
      return { glyph: 'waiting', lead: 'Waiting for approval', rest: waiting.waiting, join: 'dot', count };
    }
    const done = foldSummary(others);
    const lead = done.rest ? `${done.lead}${done.join === 'comma' ? ', ' : ' · '}${done.rest}` : done.lead;
    return { glyph: 'waiting', lead, rest: 'waiting for approval', join: 'dot', count };
  }

  const running = entries.findLast(entry => entry.running);
  if (running?.running) {
    return { glyph: 'running', lead: running.running.verb, rest: running.running.subject, join: 'dot', count };
  }
  if (thinking) return { glyph: 'running', lead: 'Thinking', count };

  const tools = entries.filter(entry => entry.tool);
  const counted = tools.length > 0 ? tools : entries;
  const names: string[] = [];
  for (const entry of counted) if (!names.includes(entry.name)) names.push(entry.name);
  const named = names.slice(0, NAMED);
  const more = counted.filter(entry => !named.includes(entry.name)).length;
  return {
    lead: capitalise(named.join(', ')),
    rest: more > 0 ? `+${more} ${more === 1 ? 'step' : 'steps'}` : undefined,
    join: 'comma',
    count,
  };
}
