import { describe, expect, it } from 'vitest';

import { apiForwarding } from './apiForwarding';

describe('apiForwarding', () => {
  it('sends the production app to the live bot', () => {
    expect(apiForwarding('build', { VERCEL_ENV: 'production' })).toEqual({
      '/api/bot/**': { proxy: 'https://bot.rayandromana.com/**' }
    });
  });

  it.each(['preview', undefined])('keeps a %s build away from the live bot', (VERCEL_ENV) => {
    expect(apiForwarding('build', { VERCEL_ENV })).toEqual({});
  });

  it('keeps local development on local services', () => {
    expect(apiForwarding('serve', {})).toEqual({
      '/api/bot/**': { proxy: 'http://localhost:3002/**' },
      '/api/agent/**': { proxy: 'http://localhost:3006/**' }
    });
  });

  it('follows the development overrides', () => {
    const rules = apiForwarding('serve', {
      BOT_GATEWAY_DEV_ORIGIN: 'http://localhost:4002',
      AGENT_SERVICE_DEV_ORIGIN: 'http://localhost:4006'
    });

    expect(rules['/api/bot/**']).toEqual({ proxy: 'http://localhost:4002/**' });
    expect(rules['/api/agent/**']).toEqual({ proxy: 'http://localhost:4006/**' });
  });
});
