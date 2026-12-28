# Commands

Run commands from the repository root unless a command includes `--filter`.

## Root Commands

```bash
pnpm ci:local     # Run the local CI sequence with install and pnpm version guard
pnpm ci:checks    # Run CI checks without install, bypassing local Turbo cache
pnpm dev           # Start all apps with Turbo
pnpm build         # Build all apps
pnpm lint          # Lint all apps
pnpm check-types   # TypeScript type checking
pnpm test          # Run tests across packages that define them
pnpm gate          # Pre-commit gate: format check, lint, types and tests; prints failures only
pnpm evals         # Run the local eval harness demo
pnpm evals:test    # Run the local eval harness tests
pnpm evals:weekly-meals # Run live weekly-meals agent evals (model credentials required)
pnpm format        # Format with Prettier
pnpm format:check  # Check formatting without writing (used in CI)
npx prettier --write <paths>  # Format only the files you changed; `pnpm format` rewrites the whole repo
pnpm bot           # Start the bot gateway on :3002
pnpm agent         # Start the agent API on :3006
pnpm bot:test      # Run bot gateway tests
pnpm convex        # Start Convex dev for @repo/convex
pnpm convex:env-names [--prod]     # Convex env var names only; `convex env list` prints secret values
pnpm seed          # Seed Convex data
pnpm seed:clear    # Clear seeded Convex data
pnpm seed:home     # Fill the local noticeboard with placeholder cards
pnpm seed:url -- <convex-url>       # Seed a specific Convex deployment
pnpm seed:url:clear -- <convex-url> # Clear seeded data from a specific Convex deployment
pnpm prod:status <module>...       # Read-only: is this Convex function on production?
pnpm prod:runs <module>            # Read-only: recent production runs, with trigger and result
pnpm --filter lists test:browser   # Real-pointer drag test on the preview store; no backend needed
pnpm gate:android  # Android tests, lint and build; prints failures only. pnpm gate skips Android
```

## Package Manager

Use the pnpm version declared in `package.json`. If `pnpm --version` does not
match that declaration, run `corepack enable pnpm` before running repo commands.

`pnpm ci:local` checks the pnpm version first, installs with the frozen
lockfile, installs Playwright's Chromium, then runs `pnpm ci:checks`. `pnpm ci:checks` is the same format, lint,
typecheck, test, build and browser-test sequence (guide, Lists and web) used by CI, and it forces Turbo tasks so a
warm local cache cannot hide missing dependencies or broken scripts. It also fails if verification changes tracked files relative to the starting diff. Before running checks without installation, install Chromium once with `pnpm --filter design-guide exec playwright install chromium`.

Schedule intentionally builds with `next build --webpack`. Next 16 defaults
production builds to Turbopack, which currently spawns/binds an internal worker
endpoint that restricted agent sandboxes deny. Do not remove the webpack build
flag unless sandboxed `pnpm ci:checks` has been verified with the replacement.

## Local secrets

The root `.env.schema` declares the local variables of the bot gateway, Agent API, evals and scripts.
[varlock](https://varlock.dev) reads its stored secrets, the `op://` ones, from the `doma` item in the
1Password `Dev` vault. Other local values stay in the ignored root `.env.local`. A value there overrides
1Password, so never add a stored secret to it. Declare every key it holds in the schema. The web apps and `pnpm convex` need no stored secret and read `.env.local` directly.

On a fresh checkout, create `.env.development.local` at the root containing `OP_TOKEN=varlock(prompt)`.
Run `pnpm exec varlock load` and enter the read-only 1Password service account token in the dialog;
varlock replaces the placeholder with an encrypted value.

`pnpm bot`, `pnpm agent`, `pnpm dev`, `pnpm evals:weekly-meals`, `device-login:keys`, the live iOS and
Android tests, simulator sign-in and signed Android releases use varlock. Decrypting the token can need
Touch ID: the command waits, looking hung, and fails after 60 seconds, so agents tell the owner first.

CI and Vercel do not use 1Password. Convex functions read their own deployment's variables, so when
`BOT_SERVICE_TOKEN`, `AGENT_SERVICE_TOKEN`, `CLERK_SECRET_KEY`, `OPENAI_API_KEY` or `LANGFUSE_SECRET_KEY`
changes, update the local deployment too.

## Local Convex

After adding a Convex module, run `pnpm --filter @repo/convex codegen` and commit the
refreshed `convex/_generated/`. Codegen uploads functions to the deployment it targets, so the
script refuses unless the root env file names a `local:` deployment.

To run one function or read a table by hand, use `npx convex run <module>:<function>` or
`npx convex data <table>` in `packages/convex`. There the CLI reads `packages/convex/.env.local`,
not the root file the repo scripts load, so first confirm that one is local
(`~/.claude/bin/env-prefix packages/convex/.env.local CONVEX_DEPLOYMENT` starts `local:`, or ask
the owner to check) and that `CONVEX_DEPLOY_KEY` is unset. Leave env files out of the command
itself: the secret guard rejects the whole command, including its other steps. Don't print rows
that hold tokens or household data.

`pnpm convex` starts `convex-local-backend` on port 3210 and pushes functions to it. Stop it with
Ctrl-C. Killing only the `convex dev` process leaves the backend running old code, and the next
`pnpm convex` refuses to start ("A local backend is still running on port 3210"). Stop the stray
`convex-local-backend` process, then start again. Function logs, including `console.error`, print
in the `pnpm convex` output. From another terminal, `npx convex logs --history 20` in `packages/convex`
shows them too, including the error behind a client's "Server Error".

`convex dev` watches the checkout, so switching branches pushes that branch's functions to the
local backend. Before switching, check for a running watcher (`ps -ax | grep "convex dev"`).

## Convex Seeding

Seed scripts run from the local machine and read a local excel spreadsheet. That
workbook is ignored by git and must exist locally before seeding.

Use `pnpm seed` for the local Convex deployment configured by `.env.local`.
The seed script clears seedable tables before inserting workbook data.

The seed functions are internal, so the scripts call them through `convex run`,
which acts as an admin of the deployment. A signed-out HTTP call cannot reach
them. Seeding a cloud deployment needs a Convex CLI login with access to it.

Use `pnpm seed:url` for another deployment. Pass its Convex cloud URL, deployment
name or reference (such as `prod`) as the first argument:

```bash
pnpm seed:url -- https://dynamic-kingfisher-926.convex.cloud
```

To clear a target deployment without re-seeding it:

```bash
pnpm seed:url:clear -- https://dynamic-kingfisher-926.convex.cloud
```

`pnpm seed:home` gives the local deployment a full noticeboard for checking Home on
the web, iOS or Android: today's briefing, an overdue school email notice and last month's
spending insight, all placeholder content. It refuses any deployment that is not
local and needs `pnpm convex` running. It keeps rows that already exist, except
calendar events: it replaces all of them with placeholders. Run it before taking
screenshots of a local board, and see
[local calendar syncing](../schedule-ingestion-setup.md#local-backends).

Before running any seed command against a shared or remote deployment, confirm
the target URL with the user. Seeding replaces the existing seedable finance
tables on that deployment.

## App Commands

```bash
pnpm --filter home dev          # Home app on :3000
pnpm --filter home dev:no-auth  # Home app on :3000 without Clerk auth
pnpm --filter budget dev        # Budget app on :3001
pnpm --filter budget dev:no-auth # Budget app on :3001 with generic fixture data and no Clerk auth
pnpm --filter budget test       # Budget app Vitest suite
pnpm --filter schedule dev      # Schedule app on :3003
pnpm --filter schedule dev:no-auth # Schedule app on :3003 with generic fixture data and no Clerk auth
pnpm --filter schedule build    # Verify Schedule route/UI/build changes
pnpm --filter api-bot dev       # Bot gateway on :3002
pnpm --filter api-bot test      # Bot gateway Vitest suite
pnpm --filter api-bot check-types # Bot gateway TypeScript check
pnpm --filter api-agent dev     # Agent API on :3006
pnpm --filter web dev           # The single web app on :3008 (every area)
pnpm --filter web dev:no-auth   # The single web app on :3008 with sample data and no Clerk auth
pnpm --filter web test:browser  # Its mouse, touch and keyboard checks in Chromium
pnpm --filter api-agent test    # Agent unit tests
pnpm --filter home build        # Verify Home route/UI/build changes
```

## Pattern guide

```bash
pnpm --filter design-guide dev       # Local pattern guide on 127.0.0.1:3007
pnpm --filter design-guide build     # Validate, assemble and render the static guide
pnpm --filter design-guide preview   # Browse the built guide on 127.0.0.1:3007
pnpm --filter @repo/tokens generate        # Explicitly update CSS/Kotlin/Swift/desired Pencil outputs
pnpm --filter @repo/tokens check           # Non-mutating validation/staleness check
pnpm --filter @repo/tokens pencil:prepare  # Print a live API apply snippet; see design/README.md
pnpm --filter @repo/design-system generate # Explicitly update committed catalogs
pnpm --filter @repo/design-system check    # Non-mutating validation/staleness check
```
