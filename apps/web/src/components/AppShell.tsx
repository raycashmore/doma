import { APPS, AppFrame, getActiveAppId } from '@repo/shell';
import { useLocation } from '@tanstack/react-router';
import type { ReactNode } from 'react';

/** The household navigation around every area. Links stay on this origin, so `isDev` ports never apply. */
export function AppShell({ children }: { children: ReactNode }) {
  const appId = useLocation({ select: (location) => getActiveAppId(location.pathname) });
  const title = APPS.find((app) => app.id === appId)?.label ?? 'Doma';

  return (
    <AppFrame appId={appId} title={title} isDev={false}>
      {children}
    </AppFrame>
  );
}
