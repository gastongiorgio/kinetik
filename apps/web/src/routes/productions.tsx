import { createFileRoute } from '@tanstack/react-router';
import { ProductionsPage } from '@/pages/productions-page';

export const Route = createFileRoute('/productions')({
  component: ProductionsPage
});
