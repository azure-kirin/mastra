// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dock } from '../dock';
import type { DockLines, DockRequest, DockSchedule } from '../dock';
import {
  RUN_STARTING,
  scheduleActions,
  scheduleControl,
  scheduleFacts,
  scheduleMeta,
  scheduleMetaFacts,
} from '../model';
import { ScheduleBlock } from '../schedule-block';
import type { ScheduleHandlers, ScheduleView } from '../schedule-block';
import { TooltipProvider } from '@/ds/components/Tooltip';

const register = readFileSync(resolve(__dirname, '../stream-register.css'), 'utf8');

afterEach(cleanup);

const view = (figures: Partial<ScheduleView>): ScheduleView => ({
  id: 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
  cadence: 'every minute',
  prompt: 'Look up the current SPCX stock price.',
  state: 'running',
  ...figures,
});

type DockCase =
  | ({ kind: 'schedule' } & Partial<ScheduleView> & ScheduleHandlers)
  | Extract<DockSchedule, { kind: 'schedules' }>
  | ({ kind: 'approval' } & DockRequest);

/** The dock with the one line a case names. */
function linesOf(dock: DockCase): DockLines {
  if (dock.kind === 'approval') return { request: dock };
  if (dock.kind === 'schedules') return { schedule: dock };
  const { kind, onPause, onResume, onRun, ...schedule } = dock;
  return { schedule: { kind, schedule: view({ id: '', ...schedule }), onPause, onResume, onRun } };
}

/** The dock's line as it reads: the state, then the rest of the sentence. */
function dockLine(dock: DockCase): string {
  const { container } = render(
    <TooltipProvider>
      <Dock {...linesOf(dock)} />
    </TooltipProvider>,
  );
  const parts = container.querySelectorAll('[data-line-words] :is([data-state], [data-line-sentence])');
  return [...parts].map(part => part.textContent).join(' ');
}

describe('scheduleFacts', () => {
  it('puts the count next to the cost it explains, in one order for every state', () => {
    expect(scheduleFacts('next in 49s', { state: 'running', runs: 2, cost: 0.25 })).toBe(
      'next in 49s · 2 runs · $0.25 so far',
    );
    expect(scheduleFacts(undefined, { state: 'paused', runs: 2, cost: 0.25 })).toBe('2 runs · $0.25');
  });

  it('says one run in the singular and a capped count with a plus', () => {
    expect(scheduleFacts(undefined, { state: 'running', runs: 1, cost: 0.11 })).toBe('1 run · $0.11 so far');
    expect(scheduleFacts(undefined, { state: 'paused', runs: 1, runsMore: true, cost: 1 })).toBe('1+ runs · $1.00');
  });

  it('shows neither figure before the first run', () => {
    expect(scheduleFacts('next in 30s', { state: 'running', runs: 0, cost: 0 })).toBe('next in 30s');
    expect(scheduleFacts(undefined, { state: 'paused', runs: 0, cost: 0 })).toBe('');
  });

  it('leaves out a figure the host does not have', () => {
    expect(scheduleFacts('next in 30s', { state: 'running', runs: 3 })).toBe('next in 30s · 3 runs');
    expect(scheduleFacts(undefined, { state: 'running', cost: 0.25 })).toBe('$0.25 so far');
  });

  it('counts a failed run and says why it failed in the cost’s place', () => {
    expect(scheduleFacts(undefined, { state: 'failed', runs: 2, cost: 0.11, failure: 'The run failed.' })).toBe(
      '2 runs · The run failed.',
    );
  });
});

describe('the tracker and the dock say the same facts', () => {
  it('reads the tracker’s meta in the dock’s order', () => {
    expect(scheduleMeta(view({ runs: 2, cost: 0.25, secondsLeft: 42 }))).toBe(
      'Next run in 42s · 2 runs · $0.25 so far',
    );
    expect(scheduleMeta(view({ runs: 0, cost: 0, secondsLeft: 42 }))).toBe('Next run in 42s');
    expect(scheduleMeta(view({ state: 'paused', runs: 2, cost: 0.25 }))).toBe('Next run on resume · 2 runs · $0.25');
    expect(scheduleMeta(view({ state: 'done', runs: 2, cost: 0.25, lastRunAt: '11:32' }))).toBe(
      'Last run 11:32 · 2 runs · $0.25',
    );
  });

  it('shows the count on the running line, as on the paused one', () => {
    const schedule = { kind: 'schedule', cadence: 'every minute', cost: 0.25, runs: 2 } as const;
    expect(dockLine({ ...schedule, secondsLeft: 49 })).toBe(
      'Running · every minute · next in 49s · 2 runs · $0.25 so far',
    );
    cleanup();
    expect(dockLine({ ...schedule, state: 'paused' })).toBe('Paused · every minute · 2 runs · $0.25');
  });

  it('shows neither count nor cost on the dock before the first run', () => {
    expect(dockLine({ kind: 'schedule', cadence: 'every minute', secondsLeft: 30, runs: 0, cost: 0 })).toBe(
      'Running · every minute · next in 30s',
    );
  });

  it('counts a failed run on the dock and keeps the failure', () => {
    expect(
      dockLine({
        kind: 'schedule',
        state: 'failed',
        cadence: 'every minute',
        runs: 2,
        cost: 0.11,
        failure: 'The run failed.',
      }),
    ).toBe('Failed · every minute · 2 runs · The run failed.');
  });

  it('adds the runs of several schedules to their line', () => {
    expect(dockLine({ kind: 'schedules', running: 2, failed: 0, paused: 0, runs: 2, cost: 0.25 })).toBe(
      '2 schedules running · 2 runs · $0.25 so far',
    );
  });

  it('inks the figures that change in place, the countdown and the cost, in the main ink, and the words muted', () => {
    const { container } = render(
      <TooltipProvider>
        <Dock {...linesOf({ kind: 'schedule', secondsLeft: 49, runs: 2, cost: 0.25 })} />
      </TooltipProvider>,
    );
    const figures = [...container.querySelectorAll('[data-line-sentence] [data-live-figure]')];
    expect(figures.map(figure => figure.textContent)).toEqual(['49s', '$0.25']);
    for (const figure of figures) expect(figure.className).toContain('text-foreground');
    expect(scheduleMetaFacts(view({ runs: 2, cost: 0.25, secondsLeft: 42 }))).toEqual([
      [{ text: 'Next run ' }, { text: 'in ' }, { text: '42s', live: true }],
      '2 runs',
      [{ text: '$0.25', live: true }, { text: ' so far' }],
    ]);
  });

  it('sets the count of several schedules in tabular figures, as it changes in place', () => {
    const { container } = render(
      <TooltipProvider>
        <Dock {...linesOf({ kind: 'schedules', running: 2, failed: 0, paused: 0, runs: 2, cost: 0.25 })} />
      </TooltipProvider>,
    );
    const word = container.querySelector('span[data-state] > span:last-child');
    expect(word?.textContent).toBe('2 schedules running');
    expect(word?.className).toContain('tabular-nums');
  });
});

/** What a region's line keeps in a narrow place (`NarrowLine`); none for a line that only truncates. */
function narrowLine(region: Element) {
  return region.querySelector('[data-act-line]')?.getAttribute('data-line-narrow') ?? null;
}

/** The names of a region's actions, in keyboard order: a labelled button's text, an icon control's name. */
/** The names of the actions on the right side of a dock line or a tracker. */
function rightSide(region: Element): string[] {
  const actions = region.querySelector<HTMLElement>('[data-act-actions]');
  return actions ? actionNames(actions) : [];
}

function actionNames(region: HTMLElement): string[] {
  return [...region.querySelectorAll<HTMLElement>('button, a[href]')].map(
    control => control.getAttribute('aria-label') ?? control.textContent ?? '',
  );
}

describe('a schedule’s pause / resume control', () => {
  it('follows the server’s status, not the state word', () => {
    expect(scheduleControl('active')).toBe('pause');
    expect(scheduleControl('paused')).toBe('resume');
    expect(scheduleControl('completed')).toBeUndefined();
    expect(scheduleControl(undefined)).toBeUndefined();
  });
});

describe('actions by meaning (`scheduleActions`)', () => {
  const schedule = view({ control: 'pause', href: '/s' });

  it('gives a calm schedule its pause control only, its line or title the link to its page', () => {
    expect(scheduleActions(schedule, { place: 'dock', canRun: true })).toEqual({
      href: '/s',
      run: undefined,
      running: false,
      control: 'pause',
      idChip: false,
    });
    expect(scheduleActions(schedule, { place: 'tracker', canRun: true })).toEqual({
      href: '/s',
      run: undefined,
      running: false,
      control: 'pause',
      idChip: true,
    });
    expect(
      scheduleActions({ ...schedule, state: 'paused', control: 'resume' }, { place: 'dock', canRun: true }).run,
    ).toBe(undefined);
  });

  it('offers Run again when the last run failed, running or paused, wherever the schedule stands', () => {
    const failed = { ...schedule, state: 'failed' as const, failure: 'The run failed.' };
    for (const place of ['dock', 'tracker', 'page'] as const) {
      expect(scheduleActions(failed, { place, canRun: true }).run).toBe('run-again');
      expect(scheduleActions({ ...failed, state: 'paused', control: 'resume' }, { place, canRun: true }).run).toBe(
        'run-again',
      );
    }
  });

  it('offers Run now on the schedule’s page in a calm state, with no link (it is the page) and no chip (its details have one)', () => {
    expect(scheduleActions(schedule, { place: 'page', canRun: true })).toEqual({
      href: undefined,
      run: 'run-now',
      running: false,
      control: 'pause',
      idChip: false,
    });
  });

  it('leaves out the link where the schedule has no page', () => {
    expect(scheduleActions({ ...schedule, href: undefined }, { place: 'dock', canRun: true }).href).toBeUndefined();
  });

  it('offers no manual run when the host cannot run one', () => {
    expect(scheduleActions({ ...schedule, failure: 'x' }, { place: 'dock', canRun: false }).run).toBeUndefined();
    expect(scheduleActions(schedule, { place: 'page', canRun: false }).run).toBeUndefined();
  });

  it('shows a manual run that is starting as loading', () => {
    expect(
      scheduleActions({ ...schedule, failure: 'x', runStarting: true }, { place: 'dock', canRun: true }),
    ).toMatchObject({ run: 'run-again', running: true });
  });

  it('gives a deleted schedule nothing', () => {
    expect(scheduleActions({ ...schedule, state: 'deleted' }, { place: 'tracker', canRun: true })).toEqual({
      running: false,
      idChip: false,
    });
  });

  it('says a starting manual run in the cost’s place, then the facts as they stand', () => {
    expect(scheduleFacts(undefined, { state: 'failed', runs: 2, failure: 'The run failed.', runStarting: true })).toBe(
      `2 runs · ${RUN_STARTING}`,
    );
    expect(scheduleMeta(view({ runs: 2, cost: 0.25, secondsLeft: 42, runStarting: true }))).toBe(
      'Next run in 42s · 2 runs · starting a run',
    );
  });
});

describe('the dock and the tracker draw the same actions', () => {
  const failed = {
    kind: 'schedule',
    state: 'failed',
    id: 'agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
    cadence: 'every minute',
    runs: 2,
    cost: 0.11,
    failure: 'The run failed.',
    href: '/workflows/schedules/agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f',
    control: 'pause',
    onPause: () => {},
    onResume: () => {},
    onRun: () => {},
  } as const;

  function dockRegion(dock: DockCase) {
    render(
      <TooltipProvider>
        <Dock {...linesOf(dock)} />
      </TooltipProvider>,
    );
    return screen.getByRole('region', { name: 'Running and waiting' });
  }

  /** The line's link to the schedule's page: where it goes, how it opens and what assistive technology hears. */
  function lineLink(region: HTMLElement) {
    const link = region.querySelector<HTMLAnchorElement>('a[data-line-link]');
    return link && { href: link.getAttribute('href'), target: link.target, name: link.getAttribute('aria-label') };
  }

  it('makes the running line the link to the schedule’s page, and leaves Pause alone on the right', () => {
    const dock = dockRegion({ ...failed, state: 'running', failure: undefined, secondsLeft: 49 });
    expect(lineLink(dock)).toEqual({
      href: failed.href,
      target: '_blank',
      // The countdown ticks every second: the name leaves it out, so it changes only when the schedule does.
      name: 'Open schedule: Running · every minute · 2 runs · $0.11 so far',
    });
    expect(rightSide(dock)).toEqual(['Pause']);
    expect(dock.querySelector('[data-line-link] [data-line-mark]')).not.toBeNull();
    expect(dock.querySelector('[data-stream-action]')).toBeNull();
    expect(narrowLine(dock)).toBe('facts');
  });

  it('swaps Pause for Resume in the same slot on a paused schedule', () => {
    const dock = dockRegion({ ...failed, state: 'paused', failure: undefined, control: 'resume' });
    expect(actionNames(dock)).toEqual(['Open schedule: Paused · every minute · 2 runs · $0.11', 'Resume']);
  });

  it('puts Run again, a labelled default button, before Pause after a failed run', () => {
    const dock = dockRegion(failed);
    expect(actionNames(dock)).toEqual([
      'Open schedule: Failed · every minute · 2 runs · The run failed.',
      'Run again',
      'Pause',
    ]);
    const runAgain = within(dock).getByRole('button', { name: 'Run again' });
    expect(runAgain.getAttribute('data-variant')).toBe('default');
    expect(narrowLine(dock)).toBe('state');
  });

  it('keeps Run again on a paused schedule whose last run failed, with Resume', () => {
    const dock = dockRegion({ ...failed, state: 'paused', control: 'resume' });
    expect(actionNames(dock).slice(1)).toEqual(['Run again', 'Resume']);
    cleanup();
    expect(dockLine({ ...failed, state: 'paused', control: 'resume' })).toBe(
      'Paused · every minute · 2 runs · The run failed.',
    );
  });

  it('shows Run again loading and says the run is starting while it starts', () => {
    const dock = dockRegion({ ...failed, runStarting: true });
    const runAgain = within(dock).getByRole('button', { name: 'Run again' });
    expect(runAgain.getAttribute('aria-disabled')).toBe('true');
    expect(runAgain.hasAttribute('data-button-loading')).toBe(true);
    cleanup();
    expect(dockLine({ ...failed, runStarting: true })).toBe('Failed · every minute · 2 runs · starting a run');
  });

  it('calls the run when Run again is pressed', () => {
    let runs = 0;
    const dock = dockRegion({ ...failed, onRun: () => (runs += 1) });
    within(dock).getByRole('button', { name: 'Run again' }).click();
    expect(runs).toBe(1);
  });

  it('draws a plain line where the schedule has no page', () => {
    const dock = dockRegion({ ...failed, state: 'running', failure: undefined, href: undefined });
    expect(dock.querySelector('a')).toBeNull();
    expect(actionNames(dock)).toEqual(['Pause']);
  });

  it('makes the line of several schedules the link to the list, with no controls', () => {
    const dock = dockRegion({ kind: 'schedules', running: 2, failed: 0, paused: 0, runs: 2, cost: 0.25, href: '/s' });
    expect(lineLink(dock)).toEqual({
      href: '/s',
      target: '_blank',
      name: 'Open schedules: 2 schedules running · 2 runs · $0.25 so far',
    });
    expect(actionNames(dock)).toHaveLength(1);
    expect(dock.querySelector('[data-act-actions]')).toBeNull();
  });

  it('gives the approval its two labelled buttons, Decline then Approve, and no link', () => {
    const dock = dockRegion({ kind: 'approval', title: 'Delete notes.md', onApprove: () => {}, onDecline: () => {} });
    expect(actionNames(dock)).toEqual(['Decline', 'Approve']);
    expect(narrowLine(dock)).toBe('object');
  });

  describe('in a narrow place', () => {
    afterEach(() => void vi.restoreAllMocks());

    /** The sentence is wider than its box, as beside the buttons of a phone's dock. */
    const cutSentence = () => {
      vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(200);
      vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(100);
    };

    it('asks on two rows for an object that does not stand whole beside the buttons', () => {
      cutSentence();
      const dock = dockRegion({ kind: 'approval', title: 'Delete quarterly-report.md', onApprove: () => {} });
      expect(narrowLine(dock)).toBe('rows');
    });

    it('measures a new object again', () => {
      cutSentence();
      const dock = (title: string) => (
        <TooltipProvider>
          <Dock request={{ title, onApprove: () => {} }} />
        </TooltipProvider>
      );
      const { container, rerender } = render(dock('Delete quarterly-report.md'));
      expect(narrowLine(container)).toBe('rows');
      vi.restoreAllMocks();
      rerender(dock('Delete a.md'));
      expect(narrowLine(container)).toBe('object');
    });

    it('keeps a schedule’s state alone however long its reason is, and the whole sentence in its name', () => {
      cutSentence();
      const dock = dockRegion(failed);
      expect(narrowLine(dock)).toBe('state');
      expect(lineLink(dock)?.name).toBe('Open schedule: Failed · every minute · 2 runs · The run failed.');
    });

    const shortFacts = (dock: DockCase) => {
      render(
        <TooltipProvider>
          <Dock {...linesOf(dock)} />
        </TooltipProvider>,
      );
      const short = document.querySelector('[data-line-short]');
      cleanup();
      return short?.textContent;
    };

    it('says what a calm schedule cost, then when it runs next', () => {
      const schedule = { kind: 'schedule', runs: 2, cost: 0.25 } as const;
      expect(shortFacts({ ...schedule, secondsLeft: 49 })).toBe('· $0.25 · next in 49s');
      expect(shortFacts({ ...schedule, state: 'paused' })).toBe('· $0.25');
      expect(shortFacts({ ...schedule, runs: 0, cost: 0, secondsLeft: 49 })).toBe('· next in 49s');
      expect(shortFacts({ ...schedule, cost: undefined, secondsLeft: 49 })).toBe('· next in 49s');
    });

    it('says the states of several schedules, then their cost', () => {
      const several = { kind: 'schedules', failed: 0, runs: 3, cost: 0.36 } as const;
      expect(shortFacts({ ...several, running: 2, paused: 0 })).toBe('· $0.36');
      expect(shortFacts({ ...several, running: 1, paused: 1 })).toBe('· 1 paused · $0.36');
    });

    it('leaves a fact that does not fit out whole, and keeps the whole sentence in the line', () => {
      const rect = (top: number) => ({ top, right: 50, height: 20 }) as DOMRect;
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const second = this.parentElement?.matches('[data-line-short]') && this.previousElementSibling;
        return second ? rect(20) : { ...rect(0), right: 50 };
      });
      const dock = dockRegion({ kind: 'schedule', runs: 2, cost: 0.25, secondsLeft: 49 });
      expect(dock.querySelector('[data-line-short]')?.textContent).toBe('· $0.25');
      expect(dock.querySelector('[data-line-sentence]')?.textContent).toBe(
        '· every minute · next in 49s · 2 runs · $0.25 so far',
      );
    });

    it('keeps the state word in the request’s text for assistive technology', () => {
      const dock = dockRegion({ kind: 'approval', title: 'Delete notes.md', onApprove: () => {} });
      expect(dock.querySelector('[data-state-word]')?.textContent).toBe('Approval required');
      expect(dock.querySelector('[data-line-words]')?.textContent).toBe('Approval required· Delete notes.md');
    });

    it('drops the sides of a line from view only, never from its text', () => {
      const narrow = register.slice(register.indexOf('@container stream-line (width < 30rem)'));
      const hidden = narrow.slice(narrow.indexOf("[data-line-narrow='state']"));
      const rule = hidden.slice(0, hidden.indexOf('}'));
      expect(rule).toMatch(/\[data-line-narrow='facts'\]\)\s+\[data-line-sentence\]/);
      expect(rule).toContain("[data-line-narrow='object']");
      for (const part of ['data-state-word', 'data-line-dot', "data-count='words'"]) expect(rule).toContain(part);
      expect(rule).toContain('clip-path: inset(50%)');
      expect(rule).not.toMatch(/display: none|visibility: hidden/);
    });

    it('gives the tracker’s header with Run again two rows: nothing else in the tracker says the cadence', () => {
      render(
        <TooltipProvider>
          <ScheduleBlock schedule={view({ state: 'failed', failure: 'x', control: 'pause' })} onRun={() => {}} />
        </TooltipProvider>,
      );
      expect(narrowLine(screen.getByRole('group', { name: 'Schedule' }))).toBe('rows');
    });
  });

  it('heads the tracker with the dock’s line: state and cadence, the link, Run again and Pause, the rest in the meta', () => {
    render(
      <TooltipProvider>
        <ScheduleBlock
          schedule={view({ state: 'failed', runs: 2, failure: 'The run failed.', control: 'pause', href: '/s' })}
          onPause={() => {}}
          onResume={() => {}}
          onRun={() => {}}
        />
      </TooltipProvider>,
    );
    const tracker = screen.getByRole('group', { name: 'Schedule' });

    const line = tracker.querySelector<HTMLElement>('[data-act-line]');
    expect(
      [...(line?.querySelectorAll('[data-line-words] :is([data-state], [data-line-sentence])') ?? [])].map(
        part => part.textContent,
      ),
    ).toEqual(['Failed', '· every minute']);
    const link = within(tracker).getByRole('link', { name: 'Open schedule: Failed · every minute' });
    expect(link.getAttribute('href')).toBe('/s');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.querySelector('[data-line-mark]')).not.toBeNull();
    expect(rightSide(tracker)).toEqual(['Run again', 'Pause']);
    // The meta says what the header does not: nothing is said twice.
    expect(tracker.querySelector('[data-act-meta]')?.textContent).toMatch(/^2 runs · The run failed\./);
    // The ID's chip copies and does not open: the title already does.
    const chip = within(tracker).getByRole('group', { name: 'Schedule agent_d1ba7e84-fe45-40f5-8dd5-00f10756df6f' });
    expect(chip.querySelector('a')).toBeNull();
    expect(within(chip).getByRole('button', { name: 'Copy schedule ID' })).toBeTruthy();
  });

  it('gives a calm tracker Pause only, and a deleted one nothing: no link, no chip', () => {
    render(
      <TooltipProvider>
        <ScheduleBlock schedule={view({ control: 'pause', href: '/s' })} onPause={() => {}} onRun={() => {}} />
      </TooltipProvider>,
    );
    expect(rightSide(screen.getByRole('group', { name: 'Schedule' }))).toEqual(['Pause']);
    cleanup();
    render(
      <TooltipProvider>
        <ScheduleBlock schedule={view({ state: 'deleted', href: '/s' })} onRun={() => {}} />
      </TooltipProvider>,
    );
    expect(actionNames(screen.getByRole('group', { name: 'Schedule' }))).toEqual([]);
  });

  it('draws the controls on the message block’s action metric', () => {
    const dock = dockRegion(failed);
    for (const control of dock.querySelectorAll('[data-stream-controls] > :is(button, a)')) {
      expect(control.className).toContain('w-control-md');
    }
  });
});
