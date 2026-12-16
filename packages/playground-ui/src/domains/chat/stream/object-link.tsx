/* oxlint-disable react/only-export-components -- the link and the renderer's `components` that draw it share this module */
import type { ComponentProps } from 'react';
import type { Components, ExtraProps } from 'react-markdown';
import { CopyIdButton } from './act-block';
import { shortObjectId } from './model';
import type { AnswerObject } from './model';
import { focusRing } from '@/ds/primitives/transitions';
import { cn } from '@/lib/utils';

/* ----------------------------------------------------------------------------------------------------------------
 * An object link: an object the thread knows, named by its ID in an answer's text. One inline-code chip holds the ID,
 * shortened in the middle and itself the way to the object's page, and at its end a copy button for the whole ID. Its
 * metrics are the register's (`stream-register.css`, "An object link"): it reads as part of the sentence and never
 * makes its line taller.
 * ---------------------------------------------------------------------------------------------------------------- */

const KIND_WORDS: Record<AnswerObject['kind'], string> = { schedule: 'Schedule' };

/**
 * The object's ID as a link to its page, opened in a new tab as the dock's line and the tracker's title open it, then
 * its copy button. On screen the ID is shortened; assistive technology hears what it is and the whole ID
 * once (the link's name), and a pointer reads the same in the text's title.
 */
function ObjectLink({ object }: { object: AnswerObject }) {
  const name = `${KIND_WORDS[object.kind]} ${object.id}`;
  return (
    // The chip's fill switches at once on hover, as every control's background does (`transitions.ts`).
    <span data-object-link={object.kind}>
      <a
        href={object.href}
        target="_blank"
        rel="noreferrer"
        aria-label={name}
        className={cn('cursor-pointer rounded-(--stream-link-ring-radius)', focusRing)}
      >
        {/* The title sits on the text, not the link: on the link it would also be its description, a second reading. */}
        <span title={name}>{shortObjectId(object.id)}</span>
      </a>
      <CopyIdButton id={object.id} kind={object.kind} />
    </span>
  );
}

/**
 * The same chip where it only copies: on the object's own page, where there is nowhere to go, and in its tracker, whose
 * title already opens it. The shortened ID as text (its title and the chip's name carry the whole ID), then its copy
 * button.
 */
export function ObjectIdChip({ id, kind }: { id: string; kind: AnswerObject['kind'] }) {
  const name = `${KIND_WORDS[kind]} ${id}`;
  return (
    <span data-object-link={kind} role="group" aria-label={name}>
      <span title={name}>{shortObjectId(id)}</span>
      <CopyIdButton id={id} kind={kind} />
    </span>
  );
}

type CodeProps = ComponentProps<'code'> & ExtraProps;

/**
 * The answer's inline code, for the markdown renderer's `components`: a code span whose text is exactly the ID of an
 * object the thread knows is that object's link; any other code span is the renderer's own, untouched. Exact match
 * only: a string that merely looks like an ID is not one the thread knows. A fenced block never reaches it (the
 * renderer draws fences through `CodeBlock`).
 */
export function answerCodeComponents(objects: ReadonlyMap<string, AnswerObject>): Components {
  return {
    code: function AnswerCode({ node: _node, children, ...props }: CodeProps) {
      const object = typeof children === 'string' ? objects.get(children) : undefined;
      if (object) return <ObjectLink object={object} />;
      return <code {...props}>{children}</code>;
    },
  };
}
