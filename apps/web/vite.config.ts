import { URL, fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { nitro } from 'nitro/vite';

export default defineConfig({
  // A name no other zone uses, so Home can send these files here while it still serves its own /assets.
  build: { assetsDir: '_web' },
  server: {
    proxy: {
      '/api/agent': {
        target: process.env.AGENT_SERVICE_DEV_ORIGIN ?? 'http://localhost:3006',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/agent/, '') || '/'
      },
      '/api/bot': {
        // eslint-disable-next-line turbo/no-undeclared-env-vars
        target: process.env.BOT_GATEWAY_DEV_ORIGIN ?? 'http://localhost:3002',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/bot/, '') || '/'
      }
    }
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  plugins: [
    nitro(),
    tailwindcss(),
    tanstackStart(),
    viteReact({
      babel: {
        plugins: ['babel-plugin-react-compiler']
      }
    })
  ]
});
