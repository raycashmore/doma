import { createFileRoute } from '@tanstack/react-router';

import { SettingsScreen } from '@/settings/components/SettingsScreen';

export const Route = createFileRoute('/settings/notifications')({
  ssr: false,
  head: () => ({ meta: [{ title: 'Settings | Doma' }] }),
  component: SettingsScreen
});
