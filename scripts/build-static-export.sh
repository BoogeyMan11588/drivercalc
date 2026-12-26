#!/usr/bin/env bash
set -Eeuo pipefail

readonly PROXY_FILE="proxy.ts"
readonly DISABLED_PROXY_FILE="proxy.ts.static-export-disabled"
readonly SIGN_IN_FILE="app/sign-in/page.tsx"
readonly DISABLED_SIGN_IN_FILE="app/sign-in/page.tsx.static-export-disabled"

if [[ -e "$DISABLED_PROXY_FILE" || -e "$DISABLED_SIGN_IN_FILE" ]]; then
  echo "Refusing to build: a static-export-disabled source file already exists." >&2
  exit 1
fi

restore_sources() {
  if [[ -e "$DISABLED_PROXY_FILE" ]]; then
    mv "$DISABLED_PROXY_FILE" "$PROXY_FILE"
  fi
  if [[ -e "$DISABLED_SIGN_IN_FILE" ]]; then
    mv "$DISABLED_SIGN_IN_FILE" "$SIGN_IN_FILE"
  fi
}
trap restore_sources EXIT

if [[ -f "$PROXY_FILE" ]]; then
  mv "$PROXY_FILE" "$DISABLED_PROXY_FILE"
fi

# The Next.js Clerk sign-in route uses server-side functionality that static
# export cannot render. GitHub Pages retains the client-side sign-in gate.
if [[ -f "$SIGN_IN_FILE" ]]; then
  mv "$SIGN_IN_FILE" "$DISABLED_SIGN_IN_FILE"
fi

npm run build
