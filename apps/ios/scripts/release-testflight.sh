#!/usr/bin/env bash
# Archives the Doma scheme as a Release build and uploads it to App Store Connect, where it
# appears in TestFlight once processed. Signs with the team in Config/Device.xcconfig and the
# Apple ID signed in to Xcode (Settings > Apple Accounts), so no API key is needed.
# The build number defaults to a UTC timestamp, which always rises and is passed on the command
# line, so the committed project is never edited. Pass a number to override it.
# Usage: scripts/release-testflight.sh [build number]
set -euo pipefail

ios_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ios_dir"

device_config="Config/Device.xcconfig"
team="$(sed -nE 's/^DEVELOPMENT_TEAM *= *([A-Z0-9]+).*/\1/p' "$device_config" 2>/dev/null || true)"
if [[ -z "$team" ]]; then
  echo "Set DEVELOPMENT_TEAM in $device_config first (see DEVICE.md)." >&2
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  echo "Commit or stash your changes first: a release archives exactly what is committed." >&2
  exit 1
fi

build="${1:-$(date -u +%Y%m%d%H%M)}"
work_dir="$(mktemp -d "${TMPDIR:-/tmp}/doma-ios-release.XXXXXX")"
archive="$work_dir/Doma.xcarchive"
log="$work_dir/release.log"

scripts/check.sh

cat >"$work_dir/ExportOptions.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$team</string>
  <key>signingStyle</key><string>automatic</string>
</dict>
</plist>
PLIST

echo "Archiving build $build (log: $log)"
xcodebuild archive -project Doma.xcodeproj -scheme Doma -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$archive" -allowProvisioningUpdates \
  CURRENT_PROJECT_VERSION="$build" >"$log" 2>&1 || { grep -E 'error:' "$log" | sort -u; echo "Archive failed. Full log: $log" >&2; exit 1; }

echo "Uploading to App Store Connect"
xcodebuild -exportArchive -archivePath "$archive" -exportOptionsPlist "$work_dir/ExportOptions.plist" \
  -allowProvisioningUpdates >>"$log" 2>&1 || { grep -E 'error:|Error' "$log" | sort -u; echo "Upload failed. Full log: $log" >&2; exit 1; }

echo "Uploaded build $build. It appears in TestFlight once App Store Connect finishes processing it."
