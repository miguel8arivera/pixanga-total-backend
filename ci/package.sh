#!/usr/bin/env bash
# Builds the deployment package: pixanga-total-backend.<version>.zip
# It holds everything deploy.sh needs, so deploying installs nothing.
set -euo pipefail

version="${1:?Usage: ci/package.sh <version>}"
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

rm -rf package cdk.out
npm run synth
mkdir -p package/node_modules
npx esbuild src/adapters/persistence/migrate.ts \
  --bundle --platform=node --target=node24 --format=esm --outfile=package/migrate.mjs \
  --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"
cp -R cdk.out drizzle ci/deploy.sh package/
cp -R node_modules/aws-cdk package/node_modules/

zip="pixanga-total-backend.$version.zip"
rm -f "$zip"
(cd package && zip -qr "../$zip" .)
echo "Created $zip"
