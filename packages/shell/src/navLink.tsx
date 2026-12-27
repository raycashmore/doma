'use client';

import { type ComponentPropsWithoutRef, type ComponentType, createContext, type ReactNode, useContext } from 'react';

export type NavLinkProps = ComponentPropsWithoutRef<'a'> & { href: string };

type NavLinkComponent = ComponentType<NavLinkProps> | 'a';

const NavLinkContext = createContext<NavLinkComponent>('a');

/** The link the navigation renders: a plain one, unless the app supplies its router's. */
export function useNavLink(): NavLinkComponent {
  return useContext(NavLinkContext);
}

export function NavLinkProvider({ link, children }: { link: ComponentType<NavLinkProps>; children: ReactNode }) {
  return <NavLinkContext.Provider value={link}>{children}</NavLinkContext.Provider>;
}
