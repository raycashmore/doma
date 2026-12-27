import { describe, expect, it } from 'vitest';

import { resolveRuntime } from './runtime';

describe('resolveRuntime', () => {
  it('uses sample data only in development without a sign-in key', () => {
    expect(resolveRuntime({ isDev: true })).toEqual({ mode: 'fixture' });
    expect(resolveRuntime({ isDev: false, convexUrl: 'https://example.convex.cloud' }).mode).toBe('misconfigured');
  });

  it('refuses to start signed in without a data URL', () => {
    expect(resolveRuntime({ isDev: true, clerkKey: 'pk_test_example' }).mode).toBe('misconfigured');
  });
});
