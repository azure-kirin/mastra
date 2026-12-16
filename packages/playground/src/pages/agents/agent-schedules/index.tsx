import { PageLayout } from '@mastra/playground-ui/components/PageLayout';
import { PermissionDenied } from '@mastra/playground-ui/domains/auth/components/permission-denied';
import { is401UnauthorizedError, is403ForbiddenError } from '@mastra/playground-ui/utils/errors';
import { useSchedules } from '@mastra/react/hooks/schedules';
import { useParams } from 'react-router';
import { StudioSessionExpired } from '@/domains/auth/components/studio-session-expired';
import { SchedulesPage as SchedulesPageContent } from '@/domains/schedules/components/schedules-page';

/**
 * The agent's schedules tab: the schedules list, scoped to the agent. The agent layout owns the crumbs and the tabs,
 * so this page brings its own padded `PageLayout` body, as the workflow's schedules tab does.
 */
function AgentSchedules() {
  const { agentId } = useParams();
  const { error } = useSchedules(agentId ? { agentId } : {});

  if (!agentId) return null;

  let content: React.ReactNode;
  if (error && is401UnauthorizedError(error)) {
    content = <StudioSessionExpired variant="fill" />;
  } else if (error && is403ForbiddenError(error)) {
    content = <PermissionDenied variant="fill" resource="schedules" />;
  } else {
    content = (
      <div className="h-full">
        <SchedulesPageContent agentId={agentId} />
      </div>
    );
  }

  return (
    <PageLayout variant="page">
      <h1 className="sr-only">Schedules</h1>
      {content}
    </PageLayout>
  );
}

export default AgentSchedules;
