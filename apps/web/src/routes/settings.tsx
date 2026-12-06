import { createFileRoute } from '@tanstack/react-router';
import { SettingsPage } from '@/pages/module-pages';

export const Route = createFileRoute('/settings')({
  component: SettingsPage
});
