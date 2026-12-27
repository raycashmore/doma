import { URL, fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { nitro } from 'nitro/vite';

import { apiForwarding } from './src/config/apiForwarding';

export default defineConfig(({ command }) => ({
  // A name no other zone uses, so Home can send these files here while it still serves its own /assets.
  build: { assetsDir: '_web' },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  plugins: [
    nitro({ routeRules: apiForwarding(command, process.env) }),
    tailwindcss(),
    tanstackStart(),
    viteReact({
      babel: {
        plugins: ['babel-plugin-react-compiler']
      }
    })
  ]
}));
