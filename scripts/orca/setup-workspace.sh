#!/usr/bin/env bash
# Prepares a fresh Orca workspace (git worktree) of theo-games so it can run right away.
# Orca runs it from orca.yaml (`scripts.setup`) with:
#   ORCA_ROOT_PATH     - the main checkout of the repo
#   ORCA_WORKTREE_PATH - the new worktree (also the cwd)
#
# Steps:
#   1. Copy git-ignored local files (Claude local settings, tts-proxy/.env) from a source checkout.
#      Source: $THEO_ENV_SOURCE if set, else $ORCA_ROOT_PATH. Existing files are never overwritten.
#   2. Install the tts-proxy's npm packages (the games themselves are static and need none).
#   3. Check that python3 is there to serve the games (.claude/launch.json: python3 -m http.server 8788).
#
# Can also be run by hand from any worktree: scripts/orca/setup-workspace.sh
set -euo pipefail

WORKTREE="${ORCA_WORKTREE_PATH:-$(git rev-parse --show-toplevel)}"
SOURCE="${THEO_ENV_SOURCE:-${ORCA_ROOT_PATH:-}}"

# Git-ignored files a workspace may need locally.
LOCAL_FILES=(
  .claude/settings.local.json
  tts-proxy/.env
)

warnings=()
warn() {
  echo "!!  $*"
  warnings+=("$*")
}

cd "$WORKTREE"
echo "==> Setting up theo-games workspace: $WORKTREE"

# 1. Local files
if [[ -z "$SOURCE" || "$(cd "$SOURCE" 2>/dev/null && pwd -P)" == "$(pwd -P)" ]]; then
  echo "==> No separate source checkout (set THEO_ENV_SOURCE); skipping local files"
else
  echo "==> Copying local files from $SOURCE"
  copied=0
  for rel in "${LOCAL_FILES[@]}"; do
    if [[ -e "$SOURCE/$rel" && ! -e "$WORKTREE/$rel" ]]; then
      mkdir -p "$(dirname "$WORKTREE/$rel")"
      cp -R "$SOURCE/$rel" "$WORKTREE/$rel"
      echo "    + $rel"
      copied=$((copied + 1))
    fi
  done
  echo "    $copied copied"
fi

# 2. tts-proxy dependencies. package-lock.json is git-ignored, so `npm install`, not `npm ci`.
if command -v npm >/dev/null 2>&1; then
  echo "==> npm install in tts-proxy"
  if ! (cd tts-proxy && npm install --prefer-offline --no-audit --no-fund --loglevel=error) 2>&1 |
    sed 's|^|[tts-proxy] |'; then
    warn "npm install failed in tts-proxy"
  fi
else
  warn "npm not found: install Node 18+ to run tts-proxy"
fi

# 3. Static server for the games
if command -v python3 >/dev/null 2>&1; then
  echo "==> python3 found: serve the games with  python3 -m http.server 8788  (then open http://localhost:8788)"
else
  warn "python3 not found: needed to serve the games locally (.claude/launch.json)"
fi

if ((${#warnings[@]})); then
  echo "==> Workspace set up with warnings:"
  printf '    - %s\n' "${warnings[@]}"
  exit 1
fi
echo "==> Workspace ready"
