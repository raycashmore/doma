import { APPS, AppFrame, NavLinkProvider, getActiveAppId } from '@repo/shell';
import { useLocation } from '@tanstack/react-router';
import { useState } from 'react';

import { AreaLink } from './AreaLink';
import { HeaderActionsContext } from './headerActionsContext';
import type { ReactNode } from 'react';

/** The household navigation around every area. Links stay on this origin, so `isDev` ports never apply. */
export function AppShell({ children }: { children: ReactNode }) {
  const [actions, setActions] = useState<ReactNode>(null);
  const appId = useLocation({ select: (location) => getActiveAppId(location.pathname) });
  const title = APPS.find((app) => app.id === appId)?.label ?? 'Doma';

  return (
    <NavLinkProvider link={AreaLink}>
      <HeaderActionsContext value={setActions}>
        <AppFrame appId={appId} title={title} isDev={false} actions={actions}>
          {children}
        </AppFrame>
      </HeaderActionsContext>
    </NavLinkProvider>
  );
}
