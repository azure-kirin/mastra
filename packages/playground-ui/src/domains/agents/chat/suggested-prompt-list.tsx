import { useAgentChatFeatures } from './features';

import { useChatRunning, useChatSend } from '@/domains/chat/context/chat-context';
import { Button } from '@/ds/components/Button';
import { IconPromptSuggestion } from '@/ds/icons/central/IconPromptSuggestion';
import { Icon } from '@/ds/icons/Icon';
import { textStyle } from '@/ds/primitives/text';
import { controlStateColorTransition, focusRing } from '@/ds/primitives/transitions';
import { cn } from '@/lib/utils';

interface SuggestedPromptListProps {
  prompts: string[];
  /**
   * By the stream principle: quiet 48 px rows on the composer's action row: the composer's 18 px glyph on the "+"
   * glyph's vertical in its resting icon ink, the text on Mastra's `body` role (14/20) in muted ink, light enough to
   * read as an offer rather than a message; hover by ink alone.
   */
  principle?: boolean;
}

const STAGGER_BASE_MS = 240;
const STAGGER_STEP_MS = 60;

/** Renders agent-configured prompts as chat actions that respect send permissions. */
export const SuggestedPromptList = ({ prompts, principle = false }: SuggestedPromptListProps) => {
  const send = useChatSend();
  const { isRunning, canSendWhileStreaming } = useChatRunning();
  const { canExecute } = useAgentChatFeatures();

  if (prompts.length === 0) return null;

  const sendBlocked = isRunning && !canSendWhileStreaming;
  const isDisabled = sendBlocked || canExecute === false;

  if (principle) {
    return (
      <ul className="flex w-full flex-col" data-testid="suggested-prompt-list">
        {prompts.map((prompt, index) => (
          <li
            key={prompt}
            className="starter-chip"
            style={{ animationDelay: `${STAGGER_BASE_MS + index * STAGGER_STEP_MS}ms` }}
          >
            {/* The prompts are the agent's own free text: one neutral icon for all of them, none of their own. */}
            <button
              type="button"
              disabled={isDisabled}
              onClick={() => void send({ message: prompt })}
              data-stream-prompt=""
              className={cn(
                'group flex min-h-(--stream-prompt-height) w-full cursor-pointer items-start gap-(--stream-prompt-icon-gap) rounded-(--stream-ring-radius) px-(--stream-prompt-inset-inline) py-(--stream-prompt-inset-block) text-start disabled:cursor-not-allowed disabled:opacity-50',
                textStyle({ variant: 'body', quiet: 'self' }),
                controlStateColorTransition,
                focusRing,
              )}
            >
              {/* The box inks the glyph: the composer's resting icon ink, the text's ink on hover. One text line high,
                  it keeps the glyph centred on the first line when a prompt wraps. */}
              <span
                className={cn(
                  'flex h-(--text-body--line-height) shrink-0 items-center text-muted-icon group-hover:text-foreground',
                  controlStateColorTransition,
                )}
              >
                <Icon size="fill" className="size-(--stream-prompt-icon)">
                  <IconPromptSuggestion />
                </Icon>
              </span>
              <span className="min-w-0 flex-1">{prompt}</span>
            </button>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="flex w-full flex-col gap-1 px-3" data-testid="suggested-prompt-list">
      {prompts.map((prompt, index) => (
        <li
          key={prompt}
          className="starter-chip"
          style={{ animationDelay: `${STAGGER_BASE_MS + index * STAGGER_STEP_MS}ms` }}
        >
          <Button
            variant="ghost"
            align="start"
            wrap
            className="w-full"
            disabled={isDisabled}
            onClick={() => void send({ message: prompt })}
          >
            {prompt}
          </Button>
        </li>
      ))}
    </ul>
  );
};
