#!/usr/bin/env bash
# Build the Open VSX .vsix from an upstream tag. Usage: scripts/build.sh <tag e.g. v1.24.0> [workdir] [buildPatch]
# Output: <workdir>/drawio-openvsx-build-<version>.vsix. Needs git, node >= 20, unzip.
set -euo pipefail
TAG="$1"; WORK="${2:-$(mktemp -d)}"; PATCH="${3:-0}"
HERE="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$WORK/upstream"
rm -rf "$SRC"
git -c advice.detachedHead=false clone -q --depth 1 --branch "$TAG" --recurse-submodules --shallow-submodules \
  https://github.com/hediet/vscode-drawio.git "$SRC"
node "$HERE/scripts/rebrand.mjs" "$SRC" "$PATCH"
cd "$SRC"
if ! command -v yarn >/dev/null; then  # vsce --yarn calls `yarn` itself
  mkdir -p "$WORK/bin"; printf '#!/bin/sh\nexec npx -y yarn@1.22.22 "$@"\n' > "$WORK/bin/yarn"; chmod +x "$WORK/bin/yarn"
  export PATH="$WORK/bin:$PATH"
fi
YARN=yarn
$YARN install --frozen-lockfile --ignore-engines
$YARN test-unit
$YARN build-extension
$YARN build-plugins
VER=$(node -p "require('./package.json').version")
OUT="$WORK/drawio-openvsx-build-$VER.vsix"
# Relative README links/images resolve to the upstream tag (our repo holds no docs/).
npx -y @vscode/vsce@3 package --yarn --out "$OUT" \
  --baseContentUrl "https://github.com/hediet/vscode-drawio/blob/$TAG/" \
  --baseImagesUrl "https://github.com/hediet/vscode-drawio/raw/$TAG/"
node "$HERE/scripts/check-vsix.mjs" "$OUT"
echo "$OUT"
