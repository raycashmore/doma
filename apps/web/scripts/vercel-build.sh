#!/usr/bin/env bash
# Vercel's build for the single web app: builds the app, then deploys the Convex functions it was built with.
# A preview gets its own Convex backend. Production is the only thing that deploys production Convex.
set -euo pipefail

if [[ "${VERCEL_ENV:-}" == production ]]; then
  # "Promote to Production" can build any branch, which would put its functions on live data.
  if [[ "${VERCEL_GIT_COMMIT_REF:-}" != main ]]; then
    echo "Production builds only from main." >&2
    exit 1
  fi
  if [[ "${CONVEX_DEPLOY_KEY:-}" != prod:*"|"* ]]; then
    echo "CONVEX_DEPLOY_KEY must be the Convex production deploy key." >&2
    exit 1
  fi
elif [[ "${CONVEX_DEPLOY_KEY:-}" != preview:*:*"|"* ]]; then
  echo "CONVEX_DEPLOY_KEY must be the Convex project's preview deploy key." >&2
  exit 1
fi

# Set by Convex's Vercel integration, it would make the CLI swap that key for another.
export CONVEX_DEPLOY_CONFIG=

exec pnpm --dir ../.. --filter @repo/convex exec convex deploy \
  --cmd-url-env-var-name VITE_CONVEX_URL --cmd 'pnpm --dir ../.. --filter web build'
