import { createFileRoute } from '@tanstack/react-router';
import { ResourcesPage } from '@/pages/resources-page';

interface ResourcesSearch {
  intent?: 'import' | undefined;
}

export const Route = createFileRoute('/resources')({
  validateSearch: (search: Record<string, unknown>): ResourcesSearch => ({
    intent: search.intent === 'import' ? 'import' : undefined
  }),
  component: function ResourcesRoute() {
    const { intent } = Route.useSearch();
    return (
      <ResourcesPage
        key={intent ?? 'browse'}
        focusImport={intent === 'import'}
      />
    );
  }
});
