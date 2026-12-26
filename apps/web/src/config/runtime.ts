type RuntimeInput = {
  isDev: boolean;
  clerkKey?: string;
  convexUrl?: string;
};

export type Runtime =
  | { mode: 'fixture' }
  | { mode: 'authenticated'; clerkKey: string; convexUrl: string }
  | { mode: 'misconfigured'; message: string };

/** Fixtures are for local development only: a deployed app without its keys must stop, not show sample data. */
export function resolveRuntime({ isDev, clerkKey, convexUrl }: RuntimeInput): Runtime {
  if (isDev && !clerkKey) return { mode: 'fixture' };
  if (!clerkKey) return { mode: 'misconfigured', message: 'VITE_CLERK_PUBLISHABLE_KEY is required.' };
  if (!convexUrl) return { mode: 'misconfigured', message: 'VITE_CONVEX_URL is required.' };
  return { mode: 'authenticated', clerkKey, convexUrl };
}

export const RUNTIME = resolveRuntime({
  // eslint-disable-next-line turbo/no-undeclared-env-vars
  isDev: import.meta.env.DEV,
  clerkKey: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
  convexUrl: import.meta.env.VITE_CONVEX_URL
});

export const FIXTURE_MODE = RUNTIME.mode === 'fixture';
