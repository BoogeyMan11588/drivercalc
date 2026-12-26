#!/usr/bin/env bash
set -Eeuo pipefail

readonly PROXY_FILE="proxy.ts"
readonly DISABLED_PROXY_FILE="proxy.ts.static-export-disabled"

if [[ -e "$DISABLED_PROXY_FILE" ]]; then
  echo "Refusing to build: $DISABLED_PROXY_FILE already exists." >&2
  exit 1
fi

restore_proxy() {
  if [[ -e "$DISABLED_PROXY_FILE" ]]; then
    mv "$DISABLED_PROXY_FILE" "$PROXY_FILE"
  fi
}
trap restore_proxy EXIT

if [[ -f "$PROXY_FILE" ]]; then
  mv "$PROXY_FILE" "$DISABLED_PROXY_FILE"
fi

npm run build
