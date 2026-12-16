import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Panel, useDefaultLayout } from 'react-resizable-panels';
import type { PanelImperativeHandle } from 'react-resizable-panels';
import { useIsMobile } from '@/hooks/use-is-mobile';
import { CollapsiblePanel } from '@/lib/resize/collapsible-panel';
import type { CollapsiblePanelHandle } from '@/lib/resize/collapsible-panel';
import { PanelDrawer } from '@/lib/resize/panel-drawer';
import { PanelGroup } from '@/lib/resize/panel-group';
import { PanelSeparator } from '@/lib/resize/separator';

export interface AgentPanelLayoutProps {
  agentId: string;
  children: ReactNode;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
  leftDrawerLabel?: string;
  rightDrawerLabel?: string;
  browserOverlay?: ReactNode;
  isMemoryTimelineOpen?: boolean;
  registerThreadsPanel?: (handle: CollapsiblePanelHandle | null, hasSavedLayout: boolean) => void;
  /**
   * The left panel starts closed while this browser has no layout saved for the agent; a saved layout (the person's
   * own open or close) wins. `expand()` still opens it at its default width.
   */
  leftCollapsedByDefault?: boolean;
}

// Panel sizes in percent, keyed by panel id: what the group shows when no layout is saved and the left panel starts
// closed.
const LEFT_COLLAPSED_LAYOUT = { 'left-slot': 0, 'main-slot': 100 };

export function AgentPanelLayout({
  agentId,
  children,
  leftSlot,
  rightSlot,
  leftDrawerLabel = 'Open left panel',
  rightDrawerLabel = 'Open right panel',
  browserOverlay,
  isMemoryTimelineOpen = false,
  registerThreadsPanel,
  leftCollapsedByDefault = false,
}: AgentPanelLayoutProps) {
  const isMobile = useIsMobile();
  const leftPanelRef = useRef<PanelImperativeHandle | null>(null);
  const wasMemoryTimelineOpen = useRef(false);
  const sizeBeforeMemoryDetail = useRef<string | undefined>(undefined);
  const { defaultLayout, onLayoutChange } = useDefaultLayout({
    id: `agent-layout-v6-${agentId}`,
    storage: typeof localStorage === 'undefined' ? { getItem: () => null, setItem: () => {} } : localStorage,
  });
  // The fallback is the group's first layout, so the closed panel is closed on first paint, not folded after it.
  const startsCollapsed = leftCollapsedByDefault && Boolean(leftSlot) && !defaultLayout;

  useEffect(() => {
    const leftPanel = leftPanelRef.current;
    if (!leftPanel) return;
    const wasOpen = wasMemoryTimelineOpen.current;
    wasMemoryTimelineOpen.current = isMemoryTimelineOpen;
    if (isMemoryTimelineOpen && !wasOpen) {
      sizeBeforeMemoryDetail.current = `${leftPanel.getSize().inPixels}px`;
      leftPanel.resize('50%');
    } else if (!isMemoryTimelineOpen && wasOpen) {
      leftPanel.resize(sizeBeforeMemoryDetail.current ?? '300px');
      sizeBeforeMemoryDetail.current = undefined;
    }
  }, [isMemoryTimelineOpen]);

  if (isMobile) {
    return (
      <div className="relative size-full overflow-hidden">
        <div className="size-full min-w-0">{children}</div>
        {leftSlot && (
          <PanelDrawer direction="left" label={leftDrawerLabel}>
            {leftSlot}
          </PanelDrawer>
        )}
        {rightSlot && (
          <PanelDrawer direction="right" label={rightDrawerLabel}>
            {rightSlot}
          </PanelDrawer>
        )}
        {browserOverlay}
      </div>
    );
  }

  return (
    <div className="relative size-full overflow-hidden">
      <PanelGroup
        className="size-full min-h-0 min-w-0"
        defaultLayout={startsCollapsed ? LEFT_COLLAPSED_LAYOUT : defaultLayout}
        onLayoutChange={onLayoutChange}
      >
        {leftSlot && (
          <CollapsiblePanel
            id="left-slot"
            direction="left"
            // A panel that starts closed by default counts as settled, like a saved layout: nothing folds or
            // reopens it on the person's behalf.
            ref={handle => registerThreadsPanel?.(handle, Boolean(defaultLayout) || startsCollapsed)}
            panelRef={leftPanelRef}
            collapsible
            collapsedSize={0}
            expandShortcut="{"
            minSize={256}
            maxSize="50%"
            defaultSize={300}
            className="min-w-0"
          >
            {leftSlot}
          </CollapsiblePanel>
        )}
        {leftSlot && <PanelSeparator />}
        <Panel id="main-slot" className="relative grid min-w-0 overflow-y-auto">
          {children}
        </Panel>
        {rightSlot && (
          <>
            <PanelSeparator />
            <Panel id="right-slot" minSize={320} maxSize="45%" defaultSize={420} className="min-w-0">
              {rightSlot}
            </Panel>
          </>
        )}
      </PanelGroup>
      {browserOverlay}
    </div>
  );
}
