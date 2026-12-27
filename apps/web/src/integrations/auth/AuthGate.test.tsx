import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { AuthGate } from './AuthGate';

vi.mock('@/components/AppShell', () => ({ AppShell: ({ children }: { children: React.ReactNode }) => children }));
// Clerk's own state when its script cannot be loaded: neither loading nor loaded.
vi.mock('@clerk/clerk-react', () => ({
  ClerkProvider: ({ children }: { children: React.ReactNode }) => children,
  ClerkLoading: () => null,
  ClerkLoaded: () => null,
  SignedIn: () => null,
  SignedOut: () => null,
  SignIn: () => null,
  ClerkFailed: ({ children }: { children: React.ReactNode }) => children
}));

it('explains and offers a retry when sign-in cannot load', () => {
  render(
    <AuthGate publishableKey="pk_test_example" loading="Opening">
      Household data
    </AuthGate>
  );
  expect(screen.getByRole('alert').textContent).toContain('Unable to reach sign-in');
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  expect(screen.queryByText('Household data')).toBeNull();
});
