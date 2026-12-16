import { Button } from '@mastra/playground-ui/components/Button';
import { DisabledFeatureButton } from '@mastra/playground-ui/components/DisabledFeatureButton';
import { IconCall } from '@mastra/playground-ui/icons/central/IconCall';
import { IconCallCancel } from '@mastra/playground-ui/icons/central/IconCallCancel';
import type { VoiceCallControls } from '../types';

export interface VoiceCallButtonProps {
  voiceCall: VoiceCallControls;
}

export const VoiceCallButton = ({ voiceCall }: VoiceCallButtonProps) => {
  const { isLiveKitAvailable } = voiceCall;

  // Calls need the LiveKit connection route on the server. Without it the control stays in view and says what to add,
  // on hover as well as on focus: an aria-disabled Button takes no pointer, so its own tooltip would open on focus only.
  if (voiceCall.status === 'idle' && !isLiveKitAvailable) {
    return (
      <DisabledFeatureButton
        icon={<IconCall />}
        label="Start voice call"
        tooltipContent="Add @mastra/livekit to enable voice calls."
        docsHref="https://mastra.ai/integrations/voice/livekit"
        side="top"
      />
    );
  }

  if (voiceCall.status === 'idle') {
    return (
      <Button
        variant="ghost"
        size="icon-md"
        type="button"
        aria-label="Start voice call"
        tooltip="Start voice call"
        data-testid="voice-call-button"
        onClick={() => voiceCall.start()}
      >
        <IconCall />
      </Button>
    );
  }

  if (voiceCall.status === 'connecting') {
    return (
      <Button
        loading
        variant="ghost"
        size="icon-md"
        type="button"
        tooltip="Connecting…"
        data-testid="voice-call-button"
      >
        <IconCall />
      </Button>
    );
  }

  return (
    <Button
      variant="destructive-ghost"
      size="icon-md"
      type="button"
      tooltip="End voice call"
      data-testid="voice-call-button"
      onClick={() => voiceCall.stop()}
    >
      <IconCallCancel />
    </Button>
  );
};
