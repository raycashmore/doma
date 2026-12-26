#!/usr/bin/env bash
# Vercel's build for the single web app. A preview deploys its own Convex backend, then builds against it.
# Production only builds: Schedule's project deploys production Convex.
set -euo pipefail

if [[ "${VERCEL_ENV:-}" == production ]]; then
  exec pnpm build
fi

# `convex deploy` targets production when it has no preview key, so stop here instead.
if [[ "${CONVEX_DEPLOY_KEY:-}" != preview:*:*"|"* ]]; then
  echo "CONVEX_DEPLOY_KEY must be the Convex project's preview deploy key." >&2
  exit 1
fi

# Set by Convex's Vercel integration, it would make the CLI swap that key for another.
export CONVEX_DEPLOY_CONFIG=

exec pnpm --dir ../.. --filter @repo/convex exec convex deploy \
  --cmd-url-env-var-name VITE_CONVEX_URL --cmd 'pnpm --dir ../.. --filter web build'
