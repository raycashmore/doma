#!/usr/bin/env bash
# Sends one simulated notice alert, presses its banner at once, saves a screenshot and fails if
# Doma left a new crash report. The app must be installed and have permission to notify.
# The state is where Doma is when the alert arrives: open, background (behind Settings) or closed.
# A banner lasts seconds, so keep the push and the press together. DOMA_BANNER_POINT is where to
# press; the default suits the iPhone 17e.
# Usage: AGENT_DEVICE=<command> tap-alert.sh <bundle id> <open|background|closed> <out.png> [board item id]
set -euo pipefail

bundle_id="${1:?bundle id required}"
state="${2:?state required: open, background or closed}"
out="${3:?screenshot path required}"
item="${4:-webhookNotice:simulated}"
device="${AGENT_DEVICE:?set AGENT_DEVICE to the device command}"
read -r x y <<<"${DOMA_BANNER_POINT:-195 73}"
reports="$HOME/Library/Logs/DiagnosticReports"

case "$state" in
  open | background | closed) ;;
  *)
    echo "state must be open, background or closed" >&2
    exit 2
    ;;
esac

"$device" open "$bundle_id" >/dev/null
[[ "$state" == closed ]] && "$device" close "$bundle_id" >/dev/null
# A press first brings forward the app the session last opened, so after only going Home it would
# tap inside Doma and look like a pass. Settings goes in front instead.
[[ "$state" == open ]] || "$device" open com.apple.Preferences --relaunch >/dev/null
sleep 2

marker="$(mktemp)"
trap 'rm -f "$marker"' EXIT
payload="{\"aps\":{\"alert\":{\"title\":\"Pack the sports bag tonight\",\"body\":\"Needed for tomorrow morning.\"},\"sound\":\"default\"},\"boardItemId\":\"$item\"}"
"$device" push "$bundle_id" "$payload" >/dev/null
sleep 1
"$device" press "$x" "$y" >/dev/null
# Long enough for a cold launch, and for macOS to write a crash report.
sleep 8
"$device" screenshot "$out" >/dev/null

crashes="$(find "$reports" -name 'Doma-*.ips' -newer "$marker" 2>/dev/null || true)"
if [[ -n "$crashes" ]]; then
  echo "Doma crashed after the tap:" >&2
  echo "$crashes" >&2
  exit 1
fi
echo "No new crash report. That is not yet a pass: look at $out."
if [[ "$state" == open ]]; then
  echo "With Doma open, a miss can look like a hit: pass a real card's id and check that card opened."
else
  echo "A hit shows Doma (its app lock after closed); a miss leaves Settings."
fi
