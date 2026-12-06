import { createRootRoute } from '@tanstack/react-router';
import { NotFoundPage } from '@/components/errors/not-found-page';
import { AppShell } from '@/components/layout/app-shell';

export const Route = createRootRoute({
  component: AppShell,
  notFoundComponent: NotFoundPage
});
