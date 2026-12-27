import { createContext, use, useEffect } from 'react';
import type { ReactNode } from 'react';

export const HeaderActionsContext = createContext<((actions: ReactNode) => void) | null>(null);

/** Shows controls beside the page title for as long as the calling screen is open. Pass a stable element. */
export function useHeaderActions(actions: ReactNode) {
  const setActions = use(HeaderActionsContext);

  useEffect(() => {
    setActions?.(actions);
    return () => setActions?.(null);
  }, [actions, setActions]);
}
