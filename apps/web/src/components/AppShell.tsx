import { APPS, AppFrame, NavLinkProvider, getActiveAppId } from '@repo/shell';
import { useLocation } from '@tanstack/react-router';
import { useState } from 'react';

import { AreaLink } from './AreaLink';
import { HeaderActionsContext } from './headerActionsContext';
import type { AppId } from '@repo/shell';
import type { ReactNode } from 'react';

function areaTitle(pathname: string, appId: AppId) {
  if (pathname.startsWith('/settings')) return 'Settings';
  if (appId === 'home') return 'Noticeboard';
  return APPS.find((app) => app.id === appId)?.label ?? 'Doma';
}

/** The household navigation around every area. Links stay on this origin, so `isDev` ports never apply. */
export function AppShell({ children }: { children: ReactNode }) {
  const [actions, setActions] = useState<ReactNode>(null);
  const pathname = useLocation({ select: (location) => location.pathname });
  const appId = getActiveAppId(pathname);

  return (
    <NavLinkProvider link={AreaLink}>
      <HeaderActionsContext value={setActions}>
        <AppFrame appId={appId} title={areaTitle(pathname, appId)} isDev={false} actions={actions}>
          {children}
        </AppFrame>
      </HeaderActionsContext>
    </NavLinkProvider>
  );
}
