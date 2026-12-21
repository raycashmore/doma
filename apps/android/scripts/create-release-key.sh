#!/usr/bin/env bash
# Creates the release signing key and adds its values to the ignored local.properties. Prints only
# the key's public fingerprints and puts the generated password on the clipboard (macOS), for the
# password manager. Refuses to replace an existing key or signing values.
# Usage: scripts/create-release-key.sh [key path outside the repo, default ~/doma-keys/doma-release.jks]
set -euo pipefail

android_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
key="${1:-$HOME/doma-keys/doma-release.jks}"
props="$android_dir/local.properties"

if [[ -e "$key" ]]; then echo "A key already exists at $key. Nothing changed." >&2; exit 1; fi
if grep -q '^domaRelease' "$props" 2>/dev/null; then
  echo "local.properties already has signing values. Nothing changed." >&2
  exit 1
fi

mkdir -p "$(dirname "$key")"
chmod 700 "$(dirname "$key")"
DOMA_PW="$(openssl rand -hex 24)"
export DOMA_PW
keytool -genkeypair -keystore "$key" -storetype PKCS12 -alias doma -keyalg RSA -keysize 4096 \
  -validity 10000 -dname "CN=Doma" -storepass:env DOMA_PW -keypass:env DOMA_PW
chmod 600 "$key"
printf '\ndomaReleaseStoreFile=%s\ndomaReleaseStorePassword=%s\ndomaReleaseKeyAlias=doma\ndomaReleaseKeyPassword=%s\n' \
  "$key" "$DOMA_PW" "$DOMA_PW" >> "$props"

echo
keytool -list -v -keystore "$key" -storepass:env DOMA_PW | grep -E 'SHA1:|SHA256:'
echo
if command -v pbcopy > /dev/null; then
  printf '%s' "$DOMA_PW" | pbcopy
  echo "Done. The password is on the clipboard: save it and a copy of $key in your password manager."
else
  echo "Done. Save the password (domaReleaseStorePassword in local.properties) and a copy of $key in your password manager."
fi
