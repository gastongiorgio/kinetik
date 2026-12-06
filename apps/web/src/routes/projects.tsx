import { createFileRoute } from '@tanstack/react-router';
import { ProjectsPage } from '@/pages/module-pages';

export const Route = createFileRoute('/projects')({
  component: ProjectsPage
});
