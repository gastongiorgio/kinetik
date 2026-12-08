import type { ReactElement } from 'react';
import { projectSchema } from '@kinetik/contracts';
import { createFileRoute } from '@tanstack/react-router';

import { readSelectedProjectId } from '@/features/projects/project-selection';
import { ProjectsPage } from '@/pages/projects-page';

interface ProjectsSearch {
  projectId?: string | null | undefined;
}

function normalizeProjectsSearch(
  search: Record<string, unknown>
): ProjectsSearch {
  if (search.projectId === null) {
    return {
      projectId: null
    };
  }

  const result = projectSchema.shape.id.safeParse(search.projectId);

  return {
    projectId: result.success ? result.data : undefined
  };
}

export const Route = createFileRoute('/projects')({
  validateSearch: normalizeProjectsSearch,

  component: function ProjectsRoute(): ReactElement {
    const navigate = Route.useNavigate();

    const { projectId } = Route.useSearch({
      select: normalizeProjectsSearch
    });

    return (
      <ProjectsPage
        selectedProjectId={
          projectId === undefined ? readSelectedProjectId() : projectId
        }
        onSelectedProjectChange={(id) => {
          void navigate({
            to: '/projects',
            search: {
              projectId: id
            },
            replace: true
          });
        }}
        onOpenProductions={(id, intent) => {
          void navigate({
            to: '/productions',
            search:
              intent === 'create'
                ? {
                    projectId: id,
                    intent: 'create'
                  }
                : {
                    projectId: id
                  }
          });
        }}
      />
    );
  }
});
