#!/usr/bin/env bash
# Runs Gradle with the local Convex backend and Clerk development instance from the repository's
# .env.local, for an emulator. The app installs as com.doma.app.local, beside any other build.
# Refuses anything but a local backend and a development key.
set -euo pipefail

android_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
read_env() { grep -E "^$1=" "$android_dir/../../.env.local" | head -1 | cut -d= -f2-; }

convex_url="$(read_env VITE_CONVEX_URL)"
publishable_key="$(read_env VITE_CLERK_PUBLISHABLE_KEY)"

if [[ "$convex_url" != http://127.0.0.1:* && "$convex_url" != http://localhost:* ]]; then
  echo "Refusing: VITE_CONVEX_URL in .env.local is not a local Convex backend." >&2
  exit 1
fi
if [[ "$publishable_key" != pk_test_* ]]; then
  echo "Refusing: VITE_CLERK_PUBLISHABLE_KEY in .env.local is not a Clerk development key." >&2
  exit 1
fi

adb="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb"
port="${convex_url##*:}"
"$adb" -s "${ANDROID_SERIAL:-emulator-5554}" reverse "tcp:$port" "tcp:$port" >/dev/null

cd "$android_dir"
# The emulator reaches this port on the computer through `adb reverse`. On Android 17 an app
# cannot connect to 10.0.2.2, the usual address for the computer.
./gradlew \
  -PdomaDebugIdSuffix=.local \
  -PdomaConvexUrl="http://127.0.0.1:$port" \
  -PdomaClerkPublishableKey="$publishable_key" \
  -PdomaFirebaseApplicationId= -PdomaFirebaseProjectId= -PdomaFirebaseApiKey= -PdomaFirebaseSenderId= \
  "$@"
