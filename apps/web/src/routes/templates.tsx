import { createFileRoute } from '@tanstack/react-router';
import { TemplatesPage } from '@/pages/module-pages';

export const Route = createFileRoute('/templates')({
  component: TemplatesPage
});
