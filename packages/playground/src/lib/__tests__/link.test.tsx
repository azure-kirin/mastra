// @vitest-environment jsdom
import { Breadcrumb, Crumb } from '@mastra/playground-ui/components/Breadcrumb';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link as RouterLink, MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { Link } from '../link';

afterEach(() => cleanup());

const Where = () => <output data-testid="where">{useLocation().pathname}</output>;

const renderAt = (crumb: React.ReactNode) =>
  render(
    <MemoryRouter initialEntries={['/agents/agent/threads/thread-1']}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <Breadcrumb>{crumb}</Breadcrumb>
              <Where />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );

describe('Crumb with a link component', () => {
  it("leads to the crumb's href through Studio's Link, not to the current page", () => {
    renderAt(
      <Crumb as={Link} href="/agents">
        Agents
      </Crumb>,
    );

    const crumb = screen.getByRole('link', { name: 'Agents' });
    expect(crumb.getAttribute('href')).toBe('/agents');

    fireEvent.click(crumb);
    expect(screen.getByTestId('where').textContent).toBe('/agents');
  });

  it('keeps a router link given `to` on its target', () => {
    renderAt(
      <Crumb as={RouterLink} to="/agent-builder/agents">
        Agents
      </Crumb>,
    );

    const crumb = screen.getByRole('link', { name: 'Agents' });
    expect(crumb.getAttribute('href')).toBe('/agent-builder/agents');

    fireEvent.click(crumb);
    expect(screen.getByTestId('where').textContent).toBe('/agent-builder/agents');
  });
});
