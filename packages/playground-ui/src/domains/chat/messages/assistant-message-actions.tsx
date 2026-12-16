import { ProviderLogo } from '@/domains/llm';
import { Button } from '@/ds/components/Button';
import type { IconButtonSize } from '@/ds/components/Button';
import { MessageCopyButton, MessageMetadata } from '@/ds/components/Message';
import { IconStopCircle } from '@/ds/icons/central/IconStopCircle';
import { IconVoiceSimple } from '@/ds/icons/central/IconVoiceSimple';

export function AssistantMessageActions({
  text,
  modelMetadata,
  isSpeaking,
  onReadAloud,
  onStopSpeaking,
  size = 'icon-sm',
}: {
  text: string;
  modelMetadata?: { modelId: string; modelProvider: string };
  isSpeaking?: boolean;
  onReadAloud?: (text: string) => void;
  onStopSpeaking?: () => void;
  /** The icon buttons' rung. */
  size?: IconButtonSize;
}) {
  return (
    <>
      {modelMetadata && (
        <MessageMetadata>
          <ProviderLogo providerId={modelMetadata.modelProvider} size={14} />
          <span>
            {modelMetadata.modelProvider}/{modelMetadata.modelId}
          </span>
        </MessageMetadata>
      )}
      {(onReadAloud || onStopSpeaking) &&
        (isSpeaking ? (
          <Button variant="ghost" size={size} tooltip="Stop" aria-label="Stop" onClick={() => onStopSpeaking?.()}>
            <IconStopCircle />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size={size}
            tooltip="Read aloud"
            aria-label="Read aloud"
            onClick={() => onReadAloud?.(text)}
          >
            <IconVoiceSimple />
          </Button>
        ))}
      <MessageCopyButton text={text} size={size} />
    </>
  );
}
