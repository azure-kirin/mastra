import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { MessageBlock, MessageBlockActions, MessageBlockText } from './message-block';
import type { AnswerObject } from './model';
import { answerCodeComponents } from './object-link';
import { MarkdownRenderer } from '@/ds/components/MarkdownRenderer';

/* ----------------------------------------------------------------------------------------------------------------
 * Read: the conversation. The largest text, the main ink, no frame; the user's message sits in a bubble. Both are
 * message blocks (`message-block.tsx`): the answer with no surface, the user's message on `fill`.
 * ---------------------------------------------------------------------------------------------------------------- */

/** What the answer's text can name by ID: the thread's objects, by ID. */
export type AnswerObjects = ReadonlyMap<string, AnswerObject>;

/**
 * The agent's answer: Studio's markdown renderer on the `read` role, so lists are lists, bold is bold and a code
 * span is a code span. Paragraphs, lists and blocks are one `paragraph` gap apart (the register sets it). A code span
 * that is exactly the ID of one of `objects` is that object's link (`object-link.tsx`).
 */
export function AnswerText({
  text,
  streaming = false,
  objects,
}: {
  text: string;
  streaming?: boolean;
  objects?: AnswerObjects;
}) {
  // The renderer re-draws every block when `components` changes: it changes only with the objects.
  const components = useMemo(() => (objects?.size ? answerCodeComponents(objects) : undefined), [objects]);
  return (
    // `message-content` is what the transcript's annotations select from, as in every `Message`.
    <div data-slot="message-content" data-gap="paragraph" className="stream-answer min-w-0 text-pretty">
      <MarkdownRenderer streaming={streaming} tableActions components={components}>
        {text}
      </MarkdownRenderer>
    </div>
  );
}

/**
 * An answer and its icons, `attach` apart: a block with no surface, so its text stands on the column's edge and the
 * first icon's glyph on the text's. Without icons (an answer the reply goes on from) it is the text alone.
 */
export function Answer({
  text,
  streaming,
  actions,
  objects,
}: {
  text: string;
  streaming?: boolean;
  actions?: ReactNode;
  objects?: AnswerObjects;
}) {
  return (
    <MessageBlock surface="none" data-voice="read">
      <MessageBlockText>
        <AnswerText text={text} streaming={streaming} objects={objects} />
      </MessageBlockText>
      {actions && <MessageBlockActions start={actions} />}
    </MessageBlock>
  );
}

/**
 * The user's message: a block on `fill`, the message bubble (radius 16: a container in the stream), solid, with no
 * outline in any state. Its text sits one corner in from the side (16) and 12 from the top and bottom. No actions.
 * While the server has not taken it yet it is `pending`, which only the attribute says (`data-message-pending`).
 */
export function UserBubble({
  children,
  pending = false,
  messageId,
}: {
  children: ReactNode;
  pending?: boolean;
  messageId?: string;
}) {
  return (
    <div
      data-voice="read"
      data-message-id={messageId}
      data-message-pending={pending || undefined}
      className="flex min-w-0 justify-end"
    >
      <MessageBlock surface="fill" className="max-w-[70%]">
        <MessageBlockText as="p" data-slot="message-content" className="text-pretty whitespace-pre-wrap">
          {children}
        </MessageBlockText>
      </MessageBlock>
    </div>
  );
}
