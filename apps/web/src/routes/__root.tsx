import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router';
import appCss from '../styles.css?url';
import type { ReactNode } from 'react';

import { AppShell } from '@/components/AppShell';
import { MessagePanel } from '@/components/MessagePanel';
import { RUNTIME } from '@/config/runtime';
import { AuthGate } from '@/integrations/auth/AuthGate';
import { ConvexAuthGate } from '@/integrations/convex/ConvexAuthGate';
import { ConvexClientProvider } from '@/integrations/convex/ConvexClientProvider';
import { ConnectionNotice } from '@/integrations/convex/ConnectionNotice';
import { StartupPlaceholder } from '@/components/StartupPlaceholder';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#2d2d2d' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-title', content: 'Doma' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      { title: 'Doma' }
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', type: 'image/svg+xml', href: '/icons/icon.svg' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/icons/apple-touch-icon.png' }
    ]
  }),
  shellComponent: RootDocument,
  component: Root
});

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function Root() {
  if (RUNTIME.mode === 'misconfigured') {
    return (
      <AppShell>
        <MessagePanel title="Doma is not configured" role="alert">
          <p>{RUNTIME.message}</p>
        </MessagePanel>
      </AppShell>
    );
  }

  if (RUNTIME.mode === 'fixture') {
    return (
      <AppShell>
        <Outlet />
      </AppShell>
    );
  }

  const loading = <StartupPlaceholder message="Opening Doma…" />;
  return (
    <AuthGate publishableKey={RUNTIME.clerkKey} loading={<AppShell>{loading}</AppShell>}>
      <ConvexClientProvider url={RUNTIME.convexUrl}>
        <AppShell>
          <ConnectionNotice />
          <ConvexAuthGate loading={loading}>
            <Outlet />
          </ConvexAuthGate>
        </AppShell>
      </ConvexClientProvider>
    </AuthGate>
  );
}
