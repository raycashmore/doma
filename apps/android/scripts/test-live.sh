#!/usr/bin/env bash
# Runs the live contract tests on an emulator against the local Convex backend (`pnpm convex`).
# They touch only the personal fixture lists they create and delete, and a fixture note they archive.
# Usage: scripts/test-live.sh [emulator serial]
set -euo pipefail

android_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
serial="${1:-emulator-5554}"
adb="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb"

ANDROID_SERIAL="$serial" "$android_dir/scripts/local-gradle.sh" -q :app:installDebug :app:installDebugAndroidTest
ticket="$("$android_dir/../ios/scripts/mint-test-sign-in-ticket.sh")"
output="$("$adb" -s "$serial" shell am instrument -w -e ticket "$ticket" \
  com.doma.app.local.test/androidx.test.runner.AndroidJUnitRunner)"
echo "$output"
# am instrument exits 0 even when a test fails.
grep -q '^OK (' <<<"$output"
