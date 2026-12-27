type ForwardingRules = Record<string, { proxy: string }>;

/**
 * Sends the app's API paths to the services that answer them. Only the production build reaches the live bot;
 * the dev server uses local services. These are server rules because Vite's own `server.proxy` never sees a
 * request: the app server answers first.
 */
export function apiForwarding(command: 'build' | 'serve', env: Record<string, string | undefined>): ForwardingRules {
  if (command === 'serve') {
    return {
      '/api/bot/**': { proxy: `${env.BOT_GATEWAY_DEV_ORIGIN ?? 'http://localhost:3002'}/**` },
      '/api/agent/**': { proxy: `${env.AGENT_SERVICE_DEV_ORIGIN ?? 'http://localhost:3006'}/**` }
    };
  }

  return env.VERCEL_ENV === 'production' ? { '/api/bot/**': { proxy: 'https://bot.rayandromana.com/**' } } : {};
}
