import { ActBlock } from './act-block';
import { ApprovalLine } from './act-line';
import type { ApprovalState } from './model';

/** A call waiting for a person, in the words of its own data: the tool and its arguments, nothing made up. */
export interface ApprovalView {
  toolCallId: string;
  /** "Delete notes.md". */
  title: string;
  /** Where it acts and on how much: "Agent Workspace · 1 file". */
  description: string;
  /** When it was asked, "11:32". */
  askedAt?: string;
}

/**
 * A call waiting for a person, and afterwards the record of what they decided. Its header is the approval's line, as
 * the dock draws it: the state leads ("Approval required · Delete notes.md"), Decline and Approve on the right.
 */
export function ApprovalBlock({
  approval,
  state,
  onApprove,
  onDecline,
  disabled = false,
}: {
  approval: ApprovalView;
  state: ApprovalState;
  onApprove?: () => unknown;
  onDecline?: () => unknown;
  /** The chat is busy and cannot take the decision yet. */
  disabled?: boolean;
}) {
  const waiting = state === 'approval';
  // The meta line is always there, so the block keeps its height: without a time it says only what it is.
  const asked = approval.askedAt
    ? waiting
      ? `Waiting since ${approval.askedAt}`
      : `Asked at ${approval.askedAt}`
    : waiting
      ? 'Waiting for you'
      : 'Decided here';
  return (
    <ActBlock
      aria-label="Approval"
      line={
        <ApprovalLine
          title={approval.title}
          state={state}
          onApprove={onApprove}
          onDecline={onDecline}
          disabled={disabled}
        />
      }
      description={approval.description}
      meta={asked}
      state={state}
    />
  );
}
