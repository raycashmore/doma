#!/usr/bin/env bash
# Runs every static check iOS CI runs. None needs Xcode's build or a simulator; scripts/test.sh
# runs the tests. Reports all failures, not just the first.
set -euo pipefail

scripts="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
failed=()

for check in project-signing theme generated-tokens live-queries notification-delegate; do
  "$scripts/check-$check.sh" || failed+=("check-$check.sh")
done

if ((${#failed[@]})); then
  echo "iOS checks failed: ${failed[*]}" >&2
  exit 1
fi
echo "iOS checks passed"
