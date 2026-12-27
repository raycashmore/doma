'use client';

import clsx from 'clsx';
import { Home, LogOut, Settings } from 'lucide-react';

import { type AppDescriptor, type AppId, APPS, getAppHref } from './apps';
import { useUrlAuth } from './auth';
import { useNavLink } from './navLink';

const homeApp = APPS.find((a) => a.id === 'home')!;
const settingsPath = '/settings/notifications';

export type SidebarProps = {
  activeAppId: AppId;
  isDev: boolean;
  onSignOut?: () => void;
};

export function Sidebar({ activeAppId, isDev, onSignOut }: SidebarProps) {
  const urlAuth = useUrlAuth();
  const NavLink = useNavLink();
  const isHomeActive = activeAppId === 'home';
  const buildHref = (app: AppDescriptor) => {
    const href = getAppHref(app, isDev);
    return urlAuth && href.startsWith('http') ? urlAuth(href) : href;
  };
  const settingsHref = isDev ? `http://localhost:${homeApp.devPort}${settingsPath}` : settingsPath;
  const settingsLinkHref = urlAuth && settingsHref.startsWith('http') ? urlAuth(settingsHref) : settingsHref;

  return (
    <nav aria-label="App navigation" className="hidden md:flex flex-col items-end w-14 py-6 text-warm-text-on-dark">
      <NavLink
        href={buildHref(homeApp)}
        aria-label="Home"
        aria-current={isHomeActive ? 'page' : undefined}
        className={clsx(
          'flex items-center justify-center w-12 h-12 rounded-xl transition-colors',
          isHomeActive
            ? 'bg-warm-accent text-warm-bg'
            : 'text-warm-text-tertiary hover:bg-warm-bg-dark-muted hover:text-warm-text-on-dark'
        )}
      >
        <Home size={22} aria-hidden="true" />
      </NavLink>

      <div className="h-6" aria-hidden />

      <ul className="flex flex-col items-end gap-[18px] flex-1 w-full">
        {APPS.filter((app) => app.id !== 'home' && app.enabled).map((app) => {
          const Icon = app.icon;
          const isActive = activeAppId === app.id;
          return (
            <li key={app.id}>
              <NavLink
                href={buildHref(app)}
                aria-label={app.label}
                aria-current={isActive ? 'page' : undefined}
                className={clsx(
                  'flex items-center justify-center w-12 h-12 rounded-[14px] transition-colors',
                  isActive
                    ? 'bg-warm-accent text-warm-bg'
                    : 'text-warm-text-tertiary hover:bg-warm-bg-dark-muted hover:text-warm-text-on-dark'
                )}
              >
                <Icon size={20} aria-hidden="true" />
              </NavLink>
            </li>
          );
        })}
      </ul>

      <NavLink
        href={settingsLinkHref}
        aria-label="Notification settings"
        className="flex items-center justify-center w-12 h-12 rounded-[14px] text-warm-text-tertiary transition-colors hover:bg-warm-bg-dark-muted hover:text-warm-text-on-dark"
      >
        <Settings size={20} aria-hidden="true" />
      </NavLink>

      {onSignOut ? (
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Log out"
          className="flex flex-col items-center gap-1.5 mt-2 text-warm-text-tertiary hover:text-warm-text-on-dark"
        >
          <span className="flex items-center justify-center w-10 h-10 rounded-xl bg-warm-bg-dark-muted">
            <LogOut size={18} aria-hidden="true" />
          </span>
          <span className="text-[11px]">Log Out</span>
        </button>
      ) : null}
    </nav>
  );
}
