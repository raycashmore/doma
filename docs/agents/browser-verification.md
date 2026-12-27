# Browser Verification

If local Playwright or browser verification is blocked by Clerk sign-in, use the `dev:no-auth` scripts:

```bash
pnpm --filter home dev:no-auth
pnpm --filter budget dev:no-auth
pnpm --filter meals dev:no-auth
pnpm --filter web dev:no-auth
```

These scripts start the apps with `VITE_CLERK_PUBLISHABLE_KEY` unset, which skips the sign-in gate in local development. Budget, Meals and the new web app then show generic fixture data, not the local database.

Another app may already hold a port, and Vite then picks the next free one. Open the `Local:` URL the
server prints, not the port in the script.

Vite allows one dev server per app. A second `dev` stops and prints the running one's address. The
`dev:no-auth` scripts and the browser suites skip that check, so they run alongside it.
