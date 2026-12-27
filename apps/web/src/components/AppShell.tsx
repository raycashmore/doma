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

/** Installed on an iPhone, iOS blurs whatever is just under the clock unless something solid sticks to the top. */
const HEADER_CLASS = 'sticky top-0 bg-warm-bg-dark';

/** The household navigation around every area. Links stay on this origin, so `isDev` ports never apply. */
export function AppShell({ children }: { children: ReactNode }) {
  const [actions, setActions] = useState<ReactNode>(null);
  const pathname = useLocation({ select: (location) => location.pathname });
  const appId = getActiveAppId(pathname);

  return (
    <NavLinkProvider link={AreaLink}>
      <HeaderActionsContext value={setActions}>
        <AppFrame
          appId={appId}
          title={areaTitle(pathname, appId)}
          isDev={false}
          actions={actions}
          headerClassName={HEADER_CLASS}
        >
          {children}
        </AppFrame>
      </HeaderActionsContext>
    </NavLinkProvider>
  );
}
