#!/usr/bin/env bash
# Builds a signed release APK for installing directly on a phone. Signs with the key named in
# local.properties and its password from 1Password (see README "Signed release"). The version code defaults to minutes since
# 2026-01-01 UTC, which always rises, so each build installs over the last and keeps its data.
# Pass a number to override it.
# Usage: scripts/release-apk.sh [version code]
set -euo pipefail

android_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$android_dir"

if ! grep -qE '^domaReleaseStoreFile=.+' local.properties 2>/dev/null; then
  echo "Add the release signing values to local.properties first (see README)." >&2
  exit 1
fi

if [[ -n "$(git status --porcelain -- . ../../packages/tokens)" ]]; then
  echo "Commit or stash your changes first: a release builds exactly what is committed." >&2
  exit 1
fi

# Open Spending opens this page, and nothing else checks the real address before a phone does.
# The path is checked too: Home's domain answers any unknown path with Home itself.
budget_url="$(sed -n 's/^domaBudgetUrl=//p' local.properties)"
if [[ -n "$budget_url" ]]; then
  if [[ ! "$budget_url" =~ ^https://[^/]+/budget/?$ ]] ||
    ! curl --fail --silent --location --max-time 20 --output /dev/null "$budget_url"; then
    echo "domaBudgetUrl in local.properties must be a page that loads, like https://doma.example.com/budget." >&2
    echo "If it is right, check the connection." >&2
    exit 1
  fi
fi

password="$(cd ../.. && pnpm exec varlock printenv ANDROID_RELEASE_PASSWORD)"
if [[ -z "$password" ]]; then
  echo "ANDROID_RELEASE_PASSWORD is missing from 1Password (see README)." >&2
  exit 1
fi

version_code="${1:-$(( ($(date -u +%s) - 1767225600) / 60 ))}"

./gradlew -q :app:testDebugUnitTest
# Gradle reads ORG_GRADLE_PROJECT_<name> as the property <name>, ahead of local.properties.
ORG_GRADLE_PROJECT_domaReleaseStorePassword="$password" \
ORG_GRADLE_PROJECT_domaReleaseKeyPassword="$password" \
  ./gradlew -q :app:assembleRelease -PdomaVersionCode="$version_code"

apk="app/build/outputs/apk/release/app-release.apk"
if [[ ! -f "$apk" ]]; then
  echo "No signed APK at $apk. Check the signing values (see README)." >&2
  exit 1
fi

echo "Built version code $version_code: $android_dir/$apk"
echo "Install it with: adb install -r \"$android_dir/$apk\""
