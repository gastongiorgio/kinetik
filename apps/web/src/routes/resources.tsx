import { createFileRoute } from '@tanstack/react-router';
import { ResourcesPage } from '@/pages/module-pages';

export const Route = createFileRoute('/resources')({
  component: ResourcesPage
});
