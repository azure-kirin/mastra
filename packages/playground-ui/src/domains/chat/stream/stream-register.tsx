import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import './stream-register.css';

/**
 * The register on a region: the `read` role and the gap ladder are custom properties set once on this element
 * (`stream-register.css`); every part inside reads them.
 */
export function StreamRegister({ className, ...props }: ComponentProps<'div'>) {
  return <div data-stream-register className={cn('min-w-0', className)} {...props} />;
}
