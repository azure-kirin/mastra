// @vitest-environment jsdom
import '@/test/inert-resize-observer';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ThreadRailLayer } from '../thread';
import { MessageScrollerProvider } from '@/ds/components/MessageScroller';
import type { ThreadRailTurn } from '@/ds/components/ThreadRail';
import { TooltipProvider } from '@/ds/components/Tooltip';

const turn = (index: number): ThreadRailTurn => ({
  key: `turn-${index}`,
  messageId: `message-${index}`,
  prompt: `Prompt ${index}`,
  files: [],
  hiddenFileCount: 0,
});

const renderLayer = (count: number, minTurns?: number) =>
  render(
    <TooltipProvider>
      <MessageScrollerProvider>
        <ThreadRailLayer turns={Array.from({ length: count }, (_, index) => turn(index + 1))} minTurns={minTurns} />
      </MessageScrollerProvider>
    </TooltipProvider>,
  );

afterEach(cleanup);

describe('ThreadRailLayer', () => {
  it('draws the rail from one turn, as Mastra ships it', () => {
    renderLayer(1);
    expect(screen.getByTestId('thread-rail-layer')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Jump to/ })).toHaveLength(1);
  });

  it('draws nothing with no turns', () => {
    renderLayer(0);
    expect(screen.queryByTestId('thread-rail-layer')).toBeNull();
  });

  it('by the stream principle draws nothing, not even its layer, until a second turn', () => {
    const { container } = renderLayer(1, 2);
    expect(screen.queryByTestId('thread-rail-layer')).toBeNull();
    expect(container.querySelector('button, a, [tabindex]')).toBeNull();
  });

  it('by the stream principle draws every mark from the second turn', () => {
    renderLayer(2, 2);
    expect(screen.getByTestId('thread-rail-layer')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /Jump to/ })).toHaveLength(2);
  });
});
