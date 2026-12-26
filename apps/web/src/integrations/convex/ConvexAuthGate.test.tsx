import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConvexAuthGate } from './ConvexAuthGate';

const auth = vi.hoisted(() => ({ isLoading: true, isAuthenticated: false }));

vi.mock('@clerk/clerk-react', () => ({ useClerk: () => ({ signOut: vi.fn() }) }));
vi.mock('convex/react', () => ({ useConvexAuth: () => auth }));

afterEach(cleanup);

function renderGate(state: typeof auth) {
  Object.assign(auth, state);
  render(
    <ConvexAuthGate loading={<p>Opening</p>}>
      <p>Household data</p>
    </ConvexAuthGate>
  );
}

describe('ConvexAuthGate', () => {
  it('holds the page back until Convex has the sign-in token', () => {
    renderGate({ isLoading: true, isAuthenticated: false });
    expect(screen.getByText('Opening')).toBeTruthy();
    expect(screen.queryByText('Household data')).toBeNull();
  });

  it('shows the page once Convex accepts the token', () => {
    renderGate({ isLoading: false, isAuthenticated: true });
    expect(screen.getByText('Household data')).toBeTruthy();
  });

  it('explains the problem when Convex rejects the token', () => {
    renderGate({ isLoading: false, isAuthenticated: false });
    expect(screen.getByRole('alert').textContent).toContain('sign in again');
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
    expect(screen.queryByText('Household data')).toBeNull();
  });
});
