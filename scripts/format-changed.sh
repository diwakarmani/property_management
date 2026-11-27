#!/usr/bin/env bash
# Prettier as a ratchet (ADR-0013): only files changed against the base branch are checked,
# so old code is formatted when someone touches it, never in one big rewrite.
# Usage: scripts/format-changed.sh [--write]   BASE defaults to origin/main.
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${BASE:-origin/main}"
MODE="--check"
[ "${1:-}" = "--write" ] && MODE="--write"
FILES=$( { git diff --name-only --diff-filter=ACMR "$BASE" -- '*.ts' '*.tsx' '*.js' '*.json'; \
           git ls-files --others --exclude-standard -- '*.ts' '*.tsx' '*.js' '*.json'; } | sort -u \
         | grep -v -E '^(package-lock\.json|contracts/|src/api/generated/)' || true)
if [ -z "$FILES" ]; then
  echo "No changed files to check."
  exit 0
fi
echo "$FILES" | xargs npx prettier $MODE
