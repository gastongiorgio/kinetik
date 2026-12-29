import type { ReactElement } from 'react';
import { projectSchema } from '@kinetik/contracts';
import { createFileRoute } from '@tanstack/react-router';

import { ProductionsPage } from '@/pages/productions-page';

type ProductionsSearch = {
  projectId?: string | undefined;
  intent?: 'create' | undefined;
};

function normalizeProductionsSearch(
  search: Record<string, unknown>
): ProductionsSearch {
  const projectId = projectSchema.shape.id.safeParse(search.projectId);

  if (!projectId.success) {
    return {
      projectId: undefined,
      intent:
        search.projectId === undefined && search.intent === 'create'
          ? 'create'
          : undefined
    };
  }

  return {
    projectId: projectId.data,
    intent: search.intent === 'create' ? 'create' : undefined
  };
}

export const Route = createFileRoute('/productions')({
  validateSearch: normalizeProductionsSearch,

  component: function ProductionsRoute(): ReactElement {
    const { projectId, intent } = Route.useSearch({
      select: normalizeProductionsSearch
    });

    const navigate = Route.useNavigate();

    return (
      <ProductionsPage
        key={`${projectId ?? ''}:${intent ?? ''}`}
        initialProjectId={projectId ?? ''}
        focusCreation={intent === 'create'}
        onOpenEditor={(productionId) => {
          void navigate({
            to: '/productions/$productionId/editor',
            params: {
              productionId
            }
          });
        }}
      />
    );
  }
});
