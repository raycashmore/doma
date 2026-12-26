# Browser Verification

If local Playwright or browser verification is blocked by Clerk sign-in, use the `dev:no-auth` scripts:

```bash
pnpm --filter home dev:no-auth
pnpm --filter budget dev:no-auth
pnpm --filter meals dev:no-auth
pnpm --filter web dev:no-auth
```

These scripts start the apps with `VITE_CLERK_PUBLISHABLE_KEY` unset, which makes `@repo/shell`'s `AuthGate` pass through in local development. Budget, Meals and the new web app then show generic fixture data, not the local database.

Another dev server may already hold an app's port, and Vite then picks the next free one. Open the
`Local:` URL the server prints, not the port in the script.
