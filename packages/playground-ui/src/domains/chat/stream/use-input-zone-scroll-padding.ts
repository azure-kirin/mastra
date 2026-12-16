import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Keeps whatever takes keyboard focus in the stream clear of the input zone. The zone (the scroll button's band, the
 * dock, the composer) is sticky over the end of the scroller, so a step line or a copy button scrolled into view by
 * focus would land behind it; the scroller's bottom scroll padding is the zone's height, and follows it.
 */
export function useInputZoneScrollPadding(transcriptRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof ResizeObserver === 'undefined') return;
    const viewport = transcriptRef.current?.closest<HTMLElement>('[data-slot="message-scroller-viewport"]');
    const zone = viewport?.querySelector<HTMLElement>('[data-slot="chat-shell-dock"]');
    if (!viewport || !zone) return;
    const sync = () => {
      viewport.style.scrollPaddingBottom = `${zone.offsetHeight}px`;
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(zone);
    return () => {
      observer.disconnect();
      viewport.style.scrollPaddingBottom = '';
    };
  }, [transcriptRef, enabled]);
}
