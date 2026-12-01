#!/usr/bin/env bash
# Fails when a notification centre delegate method is nonisolated. An async delegate method reports
# completion on the actor it ran on, and UIKit aborts the app if a tap completes off the main thread.
# Unit tests and strict warnings pass such code, so only this check catches it before a tap does.
set -euo pipefail

app="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/Doma"

# Either keyword, on the method or on the type or extension that adopts the delegate, with any
# other modifiers or attributes between.
off_main='(nonisolated|@concurrent)([[:space:]]+[@A-Za-z_]+)*[[:space:]]+'
method="${off_main}func[[:space:]]+userNotificationCenter"
type="${off_main}(class|extension)[[:space:]][^{]*UNUserNotificationCenterDelegate"

# Comments dropped and lines joined first, so a modifier on its own line is still seen.
offending="$(find "$app" -name '*.swift' -print0 | while IFS= read -r -d '' file; do
  if sed 's|//.*||' "$file" | tr '\n' ' ' | grep -qE "$method|$type"; then
    echo "$file"
  fi
done)"

if [[ -n "$offending" ]]; then
  echo "Keep userNotificationCenter methods on the main actor (use @preconcurrency on the conformance):" >&2
  echo "$offending" >&2
  exit 1
fi
