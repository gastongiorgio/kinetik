import { createFileRoute } from '@tanstack/react-router';
import { ProductionsPage } from '@/pages/module-pages';

export const Route = createFileRoute('/productions')({
  component: ProductionsPage
});
