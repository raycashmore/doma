#!/usr/bin/env bash
# Creates the release signing key and adds its path and alias to the ignored local.properties. Prints
# only the key's public fingerprints and puts the generated password on the clipboard (macOS), for
# 1Password, before it creates the key: no file keeps it. Refuses to replace an existing key or signing values.
# Usage: scripts/create-release-key.sh [key path outside the repo, default ~/.android/doma-release.jks]
set -euo pipefail

android_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
key="${1:-$HOME/.android/doma-release.jks}"
props="$android_dir/local.properties"

if ! command -v pbcopy > /dev/null; then
  echo "pbcopy is needed to hand over the password. Nothing changed." >&2
  exit 1
fi
if [[ -e "$key" ]]; then echo "A key already exists at $key. Nothing changed." >&2; exit 1; fi
if grep -q '^domaRelease' "$props" 2>/dev/null; then
  echo "local.properties already has signing values. Nothing changed." >&2
  exit 1
fi

mkdir -p "$(dirname "$key")"
chmod 700 "$(dirname "$key")"
DOMA_PW="$(openssl rand -hex 24)"
export DOMA_PW
printf '%s' "$DOMA_PW" | pbcopy
echo "The new password is on the clipboard and nowhere else. Save it as ANDROID_RELEASE_PASSWORD in the"
read -r -p "doma item of the 1Password Dev vault, then press Return to create the key. "
keytool -genkeypair -keystore "$key" -storetype PKCS12 -alias doma -keyalg RSA -keysize 4096 \
  -validity 10000 -dname "CN=Doma" -storepass:env DOMA_PW -keypass:env DOMA_PW
chmod 600 "$key"
printf '\ndomaReleaseStoreFile=%s\ndomaReleaseKeyAlias=doma\n' "$key" >> "$props"

echo
keytool -list -v -keystore "$key" -storepass:env DOMA_PW | grep -E 'SHA1:|SHA256:'
echo
echo "Done. Keep a copy of $key in 1Password too."
