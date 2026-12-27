import { defineConfig } from '@playwright/test';

// Runs the dev server with sign-in off, so the app uses its sample data and needs no Convex backend.
export default defineConfig({
  testDir: './tests',
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:3418', browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: {
    // Vite allows one dev server per app unless told otherwise, and someone may be running theirs.
    command: 'vite dev --host 127.0.0.1 --port 3418 --strictPort --bypass-lock',
    env: { VITE_CLERK_PUBLISHABLE_KEY: '' },
    url: 'http://127.0.0.1:3418/lists',
    reuseExistingServer: false
  }
});
