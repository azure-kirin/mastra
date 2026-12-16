import type { ReactNode } from 'react';
import { useState } from 'react';
import { StateMark } from './act-block';
import { Facts } from './act-line';
import { formatCost, scheduleMetaFacts } from './model';
import { ObjectIdChip } from './object-link';
import type { ScheduleView } from './schedule-block';
import { deleteScheduleWords } from './schedule-runs';
import type { RunOutcome } from './schedule-runs';
import { PairList } from './step-details';
import type { ShownPair } from './step-details';
import { agentGlyph } from '@/ds/components/AgentIndicator/agent-glyph';
import { AlertDialog } from '@/ds/components/AlertDialog';
import { Button } from '@/ds/components/Button';
import { DataList, DataListSkeleton, useDataListKeyboard } from '@/ds/components/DataList';
import { RelativeTimestamp } from '@/ds/components/RelativeTimestamp';
import { Txt } from '@/ds/components/Txt/Txt';
import { Icon } from '@/ds/icons/Icon';
import { TrashIcon } from '@/ds/icons/TrashIcon';
import { focusRing } from '@/ds/primitives/transitions';
import { usePendingAction } from '@/hooks/use-pending-action';
import { useLinkComponent } from '@/lib/framework';
import { cn } from '@/lib/utils';
import { formatDuration } from '@/utils/duration';
import { toast } from '@/utils/toast';

/* ----------------------------------------------------------------------------------------------------------------
 * A schedule's own page by the stream principle: the object and its controls, what it sends and where it came from,
 * then its runs. The words, marks and facts are the dock's and the tracker's; the page's content sits in the register
 * (its root carries `streamRegisterProps()`), so its type and corners are the stream's. Nothing here fetches.
 * ---------------------------------------------------------------------------------------------------------------- */

const ScheduleGlyph = agentGlyph('scheduling');

/**
 * The schedule as an object: its glyph and its page title ("Runs every minute"), its state, its actions, and under
 * them its facts in the tracker's meta order and words ("Next run in 42s · 2 runs · $0.25 so far"). The actions are
 * the tracker's, by the same rule (`ScheduleActs` at `page`): Run now (Run again after a failed run), then pause /
 * resume. Nothing opens (the page is the schedule's) and nothing copies the ID here: its chip in the details does.
 * `remove` (Delete) stands last, apart from them: it is not a control of the running schedule but its removal. Before
 * the first run the facts say only when it runs. The state word stands before the actions, as on the schedule line;
 * the live figures (the countdown, the cost) take the main ink, as there.
 */
export function ScheduleHead({
  schedule,
  actions,
  remove,
}: {
  schedule: ScheduleView;
  actions?: ReactNode;
  remove?: ReactNode;
}) {
  const facts = scheduleMetaFacts(schedule);
  return (
    <header data-schedule-head className="flex min-w-0 flex-col gap-(--stream-act-title-gap)">
      <div className="flex min-w-0 flex-wrap items-center gap-x-(--stream-act-actions-gap) gap-y-(--stream-act-title-gap)">
        {/* The title keeps its length: on a narrow page the state and the actions wrap under it instead, and keep the
            right edge, as in the tracker. */}
        <span className="flex min-w-fit flex-1 items-center gap-(--stream-act-icon-gap)">
          <Icon size="sm" tone="muted">
            <ScheduleGlyph />
          </Icon>
          <Txt as="h1" variant="heading" tone="ink" truncate className="min-w-0">
            {`Runs ${schedule.cadence}`}
          </Txt>
        </span>
        <div
          data-act-state-actions
          className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-x-(--stream-act-actions-gap) gap-y-(--stream-act-title-gap)"
        >
          <div className="flex h-control-sm items-center gap-3">
            <StateMark state={schedule.state} />
            {actions}
          </div>
          {remove}
        </div>
      </div>
      {facts.length > 0 && (
        <Txt variant="body" tone="muted" numeric>
          <Facts facts={facts} />
        </Txt>
      )}
    </header>
  );
}

/** A value that leads somewhere: the place's name in the main ink, a text link's 4 px ring. */
export function PairLink({ href, children }: { href: string; children: ReactNode }) {
  const { Link } = useLinkComponent();
  return (
    <Link
      href={href}
      className={cn(
        'rounded-(--stream-link-ring-radius) wrap-anywhere text-foreground underline-offset-2 hover:underline',
        focusRing,
      )}
    >
      {children}
    </Link>
  );
}

export interface ScheduleDetailsProps {
  /** What each run sends; long prompts wrap. */
  prompt?: string;
  /** What runs: the agent or the workflow, and its page. */
  target?: { label: 'Agent' | 'Workflow'; name: string; href?: string };
  /** The conversation the schedule was made in, when it has one. */
  origin?: { title: string; href: string };
  id: string;
  /** Further facts the schedule carries (its time zone, when it ends), in the same form. */
  more?: ShownPair[];
}

/** What the schedule sends, what runs it, where it came from and its ID: label over value, one column. */
export function ScheduleDetails({ prompt, target, origin, id, more = [] }: ScheduleDetailsProps) {
  const pairs: ShownPair[] = [
    ...(prompt ? [{ label: 'Prompt', value: <p className="wrap-anywhere whitespace-pre-wrap">{prompt}</p> }] : []),
    ...(target
      ? [
          {
            label: target.label,
            value: target.href ? <PairLink href={target.href}>{target.name}</PairLink> : target.name,
          },
        ]
      : []),
    ...(origin ? [{ label: 'Conversation', value: <PairLink href={origin.href}>{origin.title}</PairLink> }] : []),
    ...more,
    { label: 'ID', value: <ObjectIdChip id={id} kind="schedule" /> },
  ];
  return <PairList pairs={pairs} />;
}

/** One of the schedule's runs as its page lists it. */
export interface ScheduleRunRow extends RunOutcome {
  key: string;
  /** When it fired. */
  at: number;
  /** What it cost, in dollars, when the server estimated it. */
  cost?: number;
  /** Its trace in Studio, when it has one. */
  traceHref?: string;
}

const RUN_COLUMNS = 'minmax(0, 1fr) minmax(0, 1.5fr) auto auto';

function RunCells({ run }: { run: ScheduleRunRow }) {
  return (
    <>
      <DataList.Cell tone="muted">
        <RelativeTimestamp value={run.at} />
      </DataList.Cell>
      <DataList.Cell>
        {run.state || run.word ? (
          <span className="flex min-w-0 items-center gap-2">
            {run.state ? (
              <StateMark state={run.state} />
            ) : (
              <Txt as="span" variant="subheading" tone="ink" wrap="nowrap">
                {run.word}
              </Txt>
            )}
            {run.error && (
              <Txt as="span" variant="body" tone="muted" truncate title={run.error} className="min-w-0">
                {run.error}
              </Txt>
            )}
          </span>
        ) : null}
      </DataList.Cell>
      <DataList.Cell align="end" numeric>
        {formatDuration(run.durationMs)}
      </DataList.Cell>
      <DataList.Cell align="end" numeric>
        {run.cost !== undefined ? formatCost(run.cost) : null}
      </DataList.Cell>
    </>
  );
}

/** The runs' section: its heading, then what it holds. */
function RunsSection({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="schedule-runs" className="flex min-w-0 flex-col gap-(--stream-gap-attach)">
      <Txt as="h2" id="schedule-runs" variant="subheading" tone="ink">
        Runs
      </Txt>
      {children}
    </section>
  );
}

/** The runs' section while they load. */
export function ScheduleRunsSkeleton() {
  return (
    <RunsSection>
      <div data-stream-table>
        <DataListSkeleton columns={RUN_COLUMNS} />
      </div>
    </RunsSection>
  );
}

export interface ScheduleRunsProps {
  runs: ScheduleRunRow[];
  /** What closes the list: the host's next-page loader (`DataList.NextPageLoading`). */
  more?: ReactNode;
}

/**
 * The schedule's runs, newest first: when, how it went, how long it took, what it cost. A run with a trace is a row
 * that opens it; a run without one is plain text. Times, durations and costs take tabular figures.
 */
export function ScheduleRuns({ runs, more }: ScheduleRunsProps) {
  const { Link } = useLinkComponent();
  const linked = runs.filter(run => run.traceHref).length;
  const { containerRef, getRowProps } = useDataListKeyboard({ count: linked });
  let linkIndex = -1;

  if (runs.length === 0) {
    return (
      <RunsSection>
        <Txt variant="body" tone="muted">
          No runs yet.
        </Txt>
      </RunsSection>
    );
  }

  return (
    <RunsSection>
      <div data-stream-table className="min-w-0">
        <DataList columns={RUN_COLUMNS} fit="container" scrollRef={containerRef}>
          <DataList.Top>
            <DataList.TopCell>When</DataList.TopCell>
            <DataList.TopCell>Outcome</DataList.TopCell>
            <DataList.TopCell align="end">Duration</DataList.TopCell>
            <DataList.TopCell align="end">Cost</DataList.TopCell>
          </DataList.Top>
          {runs.map(run => {
            if (!run.traceHref) {
              return (
                <DataList.RowStatic key={run.key}>
                  <RunCells run={run} />
                </DataList.RowStatic>
              );
            }
            linkIndex += 1;
            return (
              <DataList.RowLink key={run.key} to={run.traceHref} LinkComponent={Link} {...getRowProps(linkIndex)}>
                <RunCells run={run} />
              </DataList.RowLink>
            );
          })}
          {more}
        </DataList>
      </div>
    </RunsSection>
  );
}

export interface DeleteScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cadence: string;
  id: string;
  hasConversation: boolean;
  /** Deletes the schedule. The dialog shows its progress; a rejection keeps it open and says why. */
  onDelete: () => Promise<unknown>;
  onSuccess?: () => void;
}

/** Mastra's confirmation for a destructive action, for a schedule: Cancel, or Delete schedule. */
export function DeleteScheduleDialog({
  open,
  onOpenChange,
  cadence,
  id,
  hasConversation,
  onDelete,
  onSuccess,
}: DeleteScheduleDialogProps) {
  const deletion = usePendingAction(onDelete, {
    onError: error =>
      toast.error(`Failed to delete schedule: ${error instanceof Error ? error.message : 'Unknown error'}`),
  });

  const handleDelete = async () => {
    if (!(await deletion.run())) return;
    toast.success('Schedule deleted');
    onOpenChange(false);
    onSuccess?.();
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Content>
        <AlertDialog.Header>
          <AlertDialog.Title>Delete schedule?</AlertDialog.Title>
          <AlertDialog.Description>{deleteScheduleWords({ cadence, id, hasConversation })}</AlertDialog.Description>
        </AlertDialog.Header>
        <AlertDialog.Footer>
          <AlertDialog.Cancel disabled={deletion.isRunning}>Cancel</AlertDialog.Cancel>
          <Button
            icon={<TrashIcon />}
            variant="destructive"
            loading={deletion.isRunning}
            onClick={() => void handleDelete()}
          >
            Delete schedule
          </Button>
        </AlertDialog.Footer>
      </AlertDialog.Content>
    </AlertDialog>
  );
}

/** The page's Delete: opens the confirmation. */
export function DeleteScheduleButton(props: Omit<DeleteScheduleDialogProps, 'open' | 'onOpenChange'>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="sm"
        variant="destructive-ghost"
        icon={<TrashIcon />}
        onClick={() => setOpen(true)}
        // The label takes the register's floor, 14, as the tracker's actions do.
        data-stream-action=""
      >
        Delete
      </Button>
      <DeleteScheduleDialog open={open} onOpenChange={setOpen} {...props} />
    </>
  );
}
