import type { IconButtonSize } from '../Button';
import { CopyButton } from '../CopyButton';

export function MessageCopyButton({ text, size = 'icon-sm' }: { text: string; size?: IconButtonSize }) {
  return <CopyButton content={text} size={size} variant="ghost" tooltip="Copy message" showToast={false} />;
}
