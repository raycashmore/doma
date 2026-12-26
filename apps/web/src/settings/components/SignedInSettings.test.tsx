import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SignedInSettings } from './SignedInSettings';

const clerk = vi.hoisted(() => ({ getToken: () => Promise.resolve('session-token'), signOut: vi.fn() }));

vi.mock('@clerk/clerk-react', () => ({ useAuth: () => clerk, useClerk: () => clerk }));

const LINKED = { pairingEnabled: true, linked: true, provider: 'telegram', displayLabel: 'household_user' };
const NOT_LINKED = { pairingEnabled: true, linked: false };

/** Answers each request in turn. An Error stands for a request that never arrived. */
function renderSettings(...answers: Array<object>) {
  const fetch = vi.fn();
  for (const answer of answers) {
    if (answer instanceof Error) fetch.mockRejectedValueOnce(answer);
    else fetch.mockResolvedValueOnce(Response.json(answer));
  }
  vi.stubGlobal('fetch', fetch);
  render(<SignedInSettings />);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe('SignedInSettings', () => {
  it('shows a linked Telegram account and disconnects it', async () => {
    const fetch = renderSettings(LINKED, { status: 'unlinked' });
    expect(await screen.findByText('Linked account: @household_user')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Disconnect Telegram' }));
    expect(await screen.findByRole('button', { name: 'Create code' })).toBeTruthy();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('creates a pairing link', async () => {
    renderSettings(NOT_LINKED, { deepLink: 'https://t.me/example_bot?start=generic', expiresAt: Date.now() + 60_000 });
    fireEvent.click(await screen.findByRole('button', { name: 'Create code' }));
    const link = await screen.findByRole('link', { name: 'Open Telegram' });
    expect(link.getAttribute('href')).toBe('https://t.me/example_bot?start=generic');
  });

  it('recovers from a failed load', async () => {
    renderSettings(new Error('Connection interrupted'), NOT_LINKED);
    expect((await screen.findByRole('alert')).textContent).toContain('Connection interrupted');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh status' }));
    expect(await screen.findByText('Not connected')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('explains that pairing works only in production', async () => {
    renderSettings({ pairingEnabled: false, linked: false });
    expect(await screen.findByText('Unavailable outside production')).toBeTruthy();
  });

  it('signs out', async () => {
    renderSettings(NOT_LINKED);
    await screen.findByText('Not connected');
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(clerk.signOut).toHaveBeenCalledWith({ redirectUrl: '/' });
  });
});
