#!/usr/bin/env bash
# Installs the APK from scripts/release-apk.sh on the one paired phone reachable over Wi-Fi or USB, keeping
# its data. Installing on someone's phone needs their go-ahead.
# Runs its own adb server: macOS can refuse the local network to one started by another app, and
# restarting that one would cut off whoever is using it.
# Usage: scripts/install-phone.sh
set -euo pipefail

android_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
apk="$android_dir/app/build/outputs/apk/release/app-release.apk"
adb="${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb"
export ANDROID_ADB_SERVER_PORT=5038

if [[ ! -f "$apk" ]]; then
  echo "No signed APK. Run scripts/release-apk.sh first." >&2
  exit 1
fi

# adb's own Wi-Fi discovery misses the phone here, so ask macOS. dns-sd never exits by itself.
browse() {
  dns-sd "$@" 2>/dev/null &
  local pid=$!
  sleep 5
  kill "$pid"
  wait "$pid" 2>/dev/null || true
}
connect_over_wifi() {
  local name target host address
  name="$(browse -B _adb-tls-connect._tcp local | awk '$2 == "Add" { print $NF; exit }')"
  [[ -n "$name" ]] || return 0
  target="$(browse -L "$name" _adb-tls-connect._tcp local | sed -nE 's/.*can be reached at ([^ ]+).*/\1/p' | head -1)"
  host="${target%:*}"
  address="$(browse -G v4 "$host" | awk '$2 == "Add" { for (i = 3; i <= NF; i++) if ($i ~ /^[0-9]+(\.[0-9]+){3}$/) { print $i; exit } }')"
  [[ -n "$address" ]] || return 0
  "$adb" connect "$address:${target##*:}" >/dev/null || true
  sleep 2
}
connected() { "$adb" devices | awk '$2 == "device" && $1 !~ /^emulator-/ { print $1 }'; }

trap '"$adb" kill-server >/dev/null 2>&1 || true' EXIT
"$adb" start-server >/dev/null 2>&1

phones="$(connected)"
if [[ -z "$phones" ]]; then
  connect_over_wifi
  phones="$(connected | grep -v _adb-tls-connect || true)"
fi

if [[ -z "$phones" ]]; then
  echo "No phone found. Unlock it, join this Wi-Fi and turn on Developer options > Wireless debugging." >&2
  exit 1
fi
if [[ "$(wc -l <<<"$phones")" -gt 1 ]]; then
  echo "More than one phone is connected. Leave only the one to update." >&2
  exit 1
fi

"$adb" -s "$phones" install -r "$apk"
"$adb" -s "$phones" shell dumpsys package com.doma.app | grep -E "versionCode|lastUpdateTime"
