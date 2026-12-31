#!/usr/bin/env bash
# Uploads the package to Octopus, deploys it to PROD and waits for the result.
# Needs OCTOPUS_URL, OCTOPUS_SPACE and OCTOPUS_API_KEY.
set -euo pipefail

version="${1:?Usage: ci/release.sh <version>}"
project=pixanga-total-backend
cd "$(dirname "$0")/.."

octopus package upload --package "$project.$version.zip" --no-prompt
octopus release create --project "$project" --version "$version" --package-version "$version" --no-prompt
task="$(octopus release deploy --project "$project" --version "$version" --environment PROD \
  --output-format basic --no-prompt)"
octopus task wait "$task" --timeout 900 --no-prompt
