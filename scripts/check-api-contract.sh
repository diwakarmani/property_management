#!/usr/bin/env bash
# API contract checks (ADR-0011).
# 1. Generated types must match the vendored spec (fails).
# 2. The vendored spec should match the backend's (warns): a sibling checkout, or UPSTREAM_SPEC_URL.
set -euo pipefail
cd "$(dirname "$0")/.."
SPEC=contracts/openapi.json
OUT=src/api/generated/api.d.ts
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

npx openapi-typescript "$SPEC" -o "$TMP/api.d.ts" >/dev/null
if ! diff -q "$OUT" "$TMP/api.d.ts" >/dev/null; then
  echo "FAIL: $OUT is out of date with $SPEC. Run: npm run api:types" >&2
  exit 1
fi
echo "OK: generated types match $SPEC"

UPSTREAM=""
if [ -n "${UPSTREAM_SPEC_URL:-}" ]; then
  if curl -fsSL "$UPSTREAM_SPEC_URL" -o "$TMP/upstream.json"; then UPSTREAM="$TMP/upstream.json"; fi
elif [ -f ../property-management-system/contracts/openapi.json ]; then
  UPSTREAM=../property-management-system/contracts/openapi.json
fi
if [ -z "$UPSTREAM" ]; then
  echo "WARN: no backend spec reachable; upstream drift not checked"
elif ! diff -q "$SPEC" "$UPSTREAM" >/dev/null; then
  echo "WARN: $SPEC differs from the backend's spec. Copy it in and run: npm run api:types"
else
  echo "OK: $SPEC matches the backend's spec"
fi
