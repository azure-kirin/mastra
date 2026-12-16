import type { ComponentProps, ComponentType, ReactNode } from 'react';
import { AgentHeaderActions } from './agent-header-actions';
import { AgentPageConfig } from './agent-page-config';
import type { AgentPageConfigProps } from './agent-page-config';
import { AgentPageFrame } from './agent-page-frame';
import { AgentPageTabs } from './agent-page-tabs';
import { Breadcrumb, Crumb } from '@/ds/components/Breadcrumb';
import { AgentIcon } from '@/ds/icons/AgentIcon';
import { useLinkComponent } from '@/lib/framework';

export interface AgentPageDock {
  open: boolean;
  toggle: () => void;
  Mount: ComponentType<{ children: ReactNode }>;
}

export interface AgentPageProps {
  agent: { id: string; name: string };
  overviewHref: string;
  switcher?: ReactNode;
  actions?: Omit<ComponentProps<typeof AgentHeaderActions>, 'configToggle'>;
  tabs?: ComponentProps<typeof AgentPageTabs>;
  config?: Pick<AgentPageConfigProps, 'dock' | 'children' | 'shortcut'>;
  /**
   * By the stream principle the header joins the chat's type rule, nothing under 14: the crumbs on Mastra's
   * `subheading` (14/20, medium), the tabs on `body` (14/20), on every tab of the page.
   */
  principle?: boolean;
  children?: ReactNode;
}

/** The agent route composition shared by Studio and its hosts. */
export function AgentPage({
  agent,
  overviewHref,
  switcher,
  actions,
  tabs,
  config,
  principle = false,
  children,
}: AgentPageProps) {
  const crumbVariant = principle ? 'subheading' : undefined;
  const { Link } = useLinkComponent();
  const page = (configToggle?: ReactNode) => (
    <AgentPageFrame
      agentId={agent.id}
      breadcrumbs={
        <Breadcrumb label="Breadcrumb" className="flex-1">
          <Crumb as={Link} href={overviewHref} icon={<AgentIcon />} textVariant={crumbVariant}>
            Agents
          </Crumb>
          <Crumb as="span" isCurrent switcher={switcher} textVariant={crumbVariant}>
            {agent.name}
          </Crumb>
        </Breadcrumb>
      }
      headerActions={<AgentHeaderActions {...actions} configToggle={configToggle} />}
      tabs={tabs && <AgentPageTabs labelVariant={principle ? 'body' : 'caption'} {...tabs} />}
    >
      {children}
    </AgentPageFrame>
  );

  if (!config) return page();
  return (
    <AgentPageConfig dock={config.dock} shortcut={config.shortcut} renderPage={page}>
      {config.children}
    </AgentPageConfig>
  );
}
