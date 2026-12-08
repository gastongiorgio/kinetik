import type { ReactElement } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { ProjectsPage } from '@/pages/projects-page';

export const Route = createFileRoute('/projects')({
  component: function ProjectsRoute(): ReactElement {
    const navigate = Route.useNavigate();

    return (
      <ProjectsPage
        onOpenProductions={(projectId, intent) => {
          void navigate({
            to: '/productions',
            search:
              intent === 'create'
                ? { projectId, intent: 'create' }
                : { projectId }
          });
        }}
      />
    );
  }
});
