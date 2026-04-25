#!/usr/bin/env bash
set -euo pipefail

# Publish docx-viewer to the VS Code Marketplace
#
# Two ways to publish:
#
#   1. Manual upload (no PAT needed):
#      Run ./publish.sh --package-only
#      Then drag the .vsix into https://marketplace.visualstudio.com/manage
#
#   2. CLI publish (needs a PAT):
#      Create a PAT at https://dev.azure.com
#        - Organization: All accessible organizations
#        - Scope: Marketplace > Manage
#      Run: npx vsce login TyltLLC
#      Then: ./publish.sh
#
# Usage:
#   ./publish.sh                # build + publish via CLI
#   ./publish.sh --package-only # build + package .vsix only (for manual upload)
#   ./publish.sh patch          # bump patch, build, publish
#   ./publish.sh minor          # bump minor, build, publish
#   ./publish.sh major          # bump major, build, publish

cd "$(dirname "$0")"

echo ":: installing deps"
bun install --frozen-lockfile

echo ":: building"
bun run build

if [[ "${1:-}" == "--package-only" ]]; then
  echo ":: packaging"
  npx vsce package --allow-missing-repository
  echo ""
  echo ":: done — upload the .vsix at https://marketplace.visualstudio.com/manage"
  exit 0
fi

if [[ "${1:-}" =~ ^(patch|minor|major)$ ]]; then
  echo ":: bumping version ($1)"
  npx vsce publish "$1" --allow-missing-repository
else
  echo ":: publishing"
  npx vsce publish --allow-missing-repository
fi

echo ":: done"
