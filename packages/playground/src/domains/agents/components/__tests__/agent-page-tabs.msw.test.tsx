import type { ListSchedulesResponse } from '@mastra/client-js';
import { TooltipProvider } from '@mastra/playground-ui/components/Tooltip';
import { LinkComponentProvider } from '@mastra/playground-ui/lib/framework';
import { MastraReactProvider } from '@mastra/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import React from 'react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AgentLayout } from '../../agent-layout';
import { systemPackages } from './fixtures/channels';
import { agentsResponse, v2Agent } from './fixtures/composer-model-settings';
import { server } from '@/test/msw-server';

const agentSchedules: ListSchedulesResponse = {
  schedules: [
    {
      id: 'agent_1',
      agentId: 'agent-1',
      threadId: 'thread-1',
      resourceId: 'agent-1',
      prompt: 'Report the price',
      cron: '* * * * *',
      status: 'active',
      nextFireAt: 1_700_000_060_000,
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
    },
  ],
};

vi.mock('@mastra/playground-ui/utils/toast', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const BASE_URL = 'http://localhost:4111';

const StubLink = ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
  <a {...props}>{children}</a>
);

const navigateSpy = vi.fn();
const enabledPackages = { ...systemPackages, cmsEnabled: true, observabilityEnabled: true };

const noopPaths = {
  agentLink: () => '',
  agentMessageLink: () => '',
  workflowLink: () => '',
  toolLink: () => '',
  scoreLink: () => '',
  scorerLink: () => '',
  toolByAgentLink: () => '',
  toolByWorkflowLink: () => '',
  promptLink: () => '',
  legacyWorkflowLink: () => '',
  policyLink: () => '',
  vNextNetworkLink: () => '',
  agentBuilderLink: () => '',
  mcpServerLink: () => '',
  mcpServerToolLink: () => '',
  workflowRunLink: () => '',
  datasetLink: () => '',
  datasetItemLink: () => '',
  experimentLink: () => '',
  cmsAgentEditLink: () => '',
} as never;

function renderLayout(initialEntry = '/agents/agent-1/chat/new') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  const view = render(
    <MastraReactProvider baseUrl={BASE_URL}>
      <QueryClientProvider client={queryClient}>
        <LinkComponentProvider Link={StubLink as never} navigate={navigateSpy} paths={noopPaths}>
          <TooltipProvider>
            <MemoryRouter initialEntries={[initialEntry]}>
              <Routes>
                <Route
                  path="/agents/:agentId/*"
                  element={
                    <AgentLayout>
                      <div data-testid="agent-child" />
                    </AgentLayout>
                  }
                />
              </Routes>
            </MemoryRouter>
          </TooltipProvider>
        </LinkComponentProvider>
      </QueryClientProvider>
    </MastraReactProvider>,
  );
  return { ...view, queryClient };
}

function commonHandlers(packagesResponse = systemPackages) {
  return [
    http.get(`${BASE_URL}/api/agents`, () => HttpResponse.json(agentsResponse)),
    http.get(`${BASE_URL}/api/agents/agent-1`, () => HttpResponse.json(v2Agent)),
    http.get(`${BASE_URL}/api/system/packages`, () => HttpResponse.json(packagesResponse)),
    http.get(`${BASE_URL}/api/auth/capabilities`, () => HttpResponse.json({ enabled: false })),
    http.get(`${BASE_URL}/api/editor/builder/settings`, () => HttpResponse.json({})),
  ];
}

afterEach(() => {
  cleanup();
  navigateSpy.mockReset();
});

describe('AgentLayout tool tabs', () => {
  describe('when the agent has schedules', () => {
    it('adds a Schedules tab with their count, to the agent’s schedules', async () => {
      server.use(
        ...commonHandlers(),
        http.get(`${BASE_URL}/api/schedules`, ({ request }) =>
          HttpResponse.json(
            new URL(request.url).searchParams.get('agentId') === 'agent-1' ? agentSchedules : { schedules: [] },
          ),
        ),
      );
      renderLayout();

      const tab = await screen.findByRole('link', { name: 'Schedules (1)' });
      expect(tab.getAttribute('href')).toBe('/agents/agent-1/schedules');
    });
  });

  describe('when the agent has no schedules', () => {
    it('shows no Schedules tab', async () => {
      server.use(
        ...commonHandlers(),
        http.get(`${BASE_URL}/api/schedules`, () => HttpResponse.json({ schedules: [] })),
      );
      const { queryClient } = renderLayout();

      await waitFor(() =>
        expect(queryClient.getQueryState(['schedules', { agentId: 'agent-1' }])?.status).toBe('success'),
      );
      expect(screen.queryByRole('link', { name: /Schedules/ })).toBeNull();
    });
  });

  describe('when the editor is unavailable', () => {
    it('replaces the Editor tab with a disabled icon button', async () => {
      server.use(...commonHandlers());
      const { queryClient } = renderLayout();

      await waitFor(() => expect(queryClient.getQueryState(['mastra-packages'])?.status).toBe('success'));
      const editor = screen.getByRole('button', { name: 'Editor' });
      expect(
        within(screen.getByRole('navigation', { name: 'Agent views' }))
          .getAllByRole('link')
          .map(tab => tab.textContent),
      ).toEqual(['Chat']);
      expect(editor.getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(editor);
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('explains how to enable the Editor when focused', async () => {
      server.use(...commonHandlers());
      renderLayout();
      const editor = await screen.findByRole('button', { name: 'Editor' });
      fireEvent.focus(editor);

      const tooltip = await screen.findByRole('tooltip');
      expect(within(tooltip).queryByText('Editor')).toBeNull();
      expect(tooltip.textContent).toContain('Add @mastra/editor');
    });

    it('links to the Editor documentation from the tooltip', async () => {
      server.use(...commonHandlers());
      renderLayout();
      const editor = await screen.findByRole('button', { name: 'Editor' });
      fireEvent.focus(editor);

      const docsLink = within(await screen.findByRole('tooltip')).getByRole('link', { name: 'Learn more' });
      expect(docsLink.getAttribute('href')).toBe('https://mastra.ai/docs/editor/overview');
      expect(docsLink.getAttribute('target')).toBe('_blank');
      expect(docsLink.getAttribute('rel')).toBe('noopener noreferrer');
    });
  });

  describe('when the editor is configured but observability is not', () => {
    it('shows Editor as a tab and Traces as a disabled button', async () => {
      server.use(...commonHandlers({ ...enabledPackages, observabilityEnabled: false }));
      const { queryClient } = renderLayout();

      await waitFor(() => expect(queryClient.getQueryState(['mastra-packages'])?.status).toBe('success'));
      expect(
        within(screen.getByRole('navigation', { name: 'Agent views' }))
          .getAllByRole('link')
          .map(tab => tab.textContent),
      ).toEqual(['Chat', 'Editor']);
      expect(screen.getByRole('button', { name: 'Traces' }).getAttribute('aria-disabled')).toBe('true');
    });

    it('links to the observability documentation from the Traces tooltip', async () => {
      server.use(...commonHandlers({ ...enabledPackages, observabilityEnabled: false }));
      renderLayout();
      const traces = await screen.findByRole('button', { name: 'Traces' });
      fireEvent.focus(traces);

      const docsLink = within(await screen.findByRole('tooltip')).getByRole('link', { name: 'Learn more' });
      expect(docsLink.getAttribute('href')).toBe('https://mastra.ai/docs/observability/overview');
      expect(docsLink.getAttribute('target')).toBe('_blank');
    });
  });

  describe('when the editor is configured', () => {
    it('renders the selected Editor after Chat and Traces', async () => {
      server.use(...commonHandlers(enabledPackages));
      renderLayout('/agents/agent-1/editor');
      const editor = await screen.findByRole('link', { name: 'Editor' });
      expect(
        within(screen.getByRole('navigation', { name: 'Agent views' }))
          .getAllByRole('link')
          .map(tab => tab.textContent),
      ).toEqual(['Chat', 'Traces', 'Editor']);
      expect(editor.getAttribute('aria-current')).toBe('page');
      await waitFor(() =>
        expect(screen.getByRole('link', { name: 'Editor' }).getAttribute('aria-disabled')).not.toBe('true'),
      );
    });

    it('navigates to the Editor', async () => {
      server.use(...commonHandlers(enabledPackages));
      renderLayout();

      expect((await screen.findByRole('link', { name: 'Editor' })).getAttribute('href')).toBe('/agents/agent-1/editor');
    });
  });

  describe('when the user is in a conversation', () => {
    it('opens Traces filtered to that conversation', async () => {
      server.use(...commonHandlers(enabledPackages));
      renderLayout('/agents/agent-1/threads/thread-1');

      expect((await screen.findByRole('link', { name: 'Traces' })).getAttribute('href')).toBe(
        '/agents/agent-1/traces?filterThreadId=thread-1',
      );
    });
  });

  describe('when the user is in a new conversation', () => {
    it('opens Traces for the whole agent', async () => {
      server.use(...commonHandlers(enabledPackages));
      renderLayout('/agents/agent-1/threads/new');

      expect((await screen.findByRole('link', { name: 'Traces' })).getAttribute('href')).toBe('/agents/agent-1/traces');
    });
  });

  describe('when Traces is filtered to a conversation', () => {
    it('returns to that conversation from Chat', async () => {
      server.use(...commonHandlers(enabledPackages));
      renderLayout('/agents/agent-1/traces?filterThreadId=thread-1');

      expect((await screen.findByRole('link', { name: 'Chat' })).getAttribute('href')).toBe(
        '/agents/agent-1/threads/thread-1',
      );
    });
  });

  describe('when Traces excludes a conversation', () => {
    it('opens a new conversation from Chat', async () => {
      server.use(...commonHandlers(enabledPackages));
      renderLayout('/agents/agent-1/traces?filterThreadId=thread-1&filterThreadId.op=isNot');

      expect((await screen.findByRole('link', { name: 'Chat' })).getAttribute('href')).toBe(
        '/agents/agent-1/threads/new',
      );
    });
  });

  describe('when Traces has no conversation filter', () => {
    it('opens a new conversation from Chat', async () => {
      server.use(...commonHandlers(enabledPackages));
      renderLayout('/agents/agent-1/traces');

      expect((await screen.findByRole('link', { name: 'Chat' })).getAttribute('href')).toBe(
        '/agents/agent-1/threads/new',
      );
    });
  });

  it('highlights the Chat tab on the thread routes', async () => {
    server.use(...commonHandlers());

    renderLayout('/agents/agent-1/threads/new');

    const chatTab = await screen.findByRole('link', { name: 'Chat' });
    expect(chatTab.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('button', { name: 'Traces' }).getAttribute('aria-disabled')).toBe('true');
  });
});

describe('AgentLayout header type', () => {
  const STORAGE_KEY = 'mastra-studio:stream-principle';
  afterEach(() => window.localStorage.removeItem(STORAGE_KEY));

  const headerRoles = async (initialEntry: string) => {
    server.use(...commonHandlers(enabledPackages));
    renderLayout(initialEntry);
    const tab = await screen.findByRole('link', { name: 'Traces' });
    const crumb = within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByRole('link', { name: 'Agents' });
    return { crumb: crumb.className, tab: tab.lastElementChild?.className ?? '' };
  };

  describe('when the stream principle is on', () => {
    it('sets the crumbs and the tabs at 14/20 on every tab', async () => {
      for (const entry of ['/agents/agent-1/threads/thread-1', '/agents/agent-1/traces']) {
        const { crumb, tab } = await headerRoles(entry);
        expect(crumb).toContain('text-subheading');
        expect(tab).toContain('text-body');
        cleanup();
      }
    });
  });

  describe('when the stream principle is off', () => {
    it('keeps the control label on the crumbs and the caption on the tabs', async () => {
      window.localStorage.setItem(STORAGE_KEY, 'today');
      const { crumb, tab } = await headerRoles('/agents/agent-1/threads/thread-1');
      expect(crumb).toContain('text-label');
      expect(tab).toContain('text-caption');
    });
  });
});
