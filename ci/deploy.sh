#!/usr/bin/env bash
# Runs in Octopus, from the extracted package, with AWS credentials already set.
set -euo pipefail

: "${FRONTEND_ORIGIN:?FRONTEND_ORIGIN is required.}"
export AWS_REGION=us-east-1 AWS_DEFAULT_REGION=us-east-1
cd "$(dirname "$0")"
# Octopus marks anything on stderr as an error, and both tools log progress there.
exec 2>&1

# Migrations go first, so each one must also work with the version already running.
echo "Applying database migrations"
DATABASE_URL="$(aws ssm get-parameter --name /pixanga/prod/database-url \
  --with-decryption --query Parameter.Value --output text)"
export DATABASE_URL
node migrate.mjs
unset DATABASE_URL

echo "Deploying"
node node_modules/aws-cdk/bin/cdk deploy PixangaBackendProd --app cdk.out \
  --require-approval never --progress events --outputs-file outputs.json \
  --parameters "FrontendOrigin=$FRONTEND_ORIGIN"

echo "Checking the API"
# IPv4 only: the hosted worker waits about 5s per request otherwise.
url="$(node -p "require('./outputs.json').PixangaBackendProd.ApiUrl")"
for path in /health /fields; do
  curl --ipv4 --fail --silent --show-error --max-time 30 --retry 3 --output /dev/null "$url$path"
done
status="$(curl --ipv4 --silent --max-time 30 --output /dev/null --write-out '%{http_code}' "$url/admin/fields")"
if [ "$status" != 401 ]; then
  echo "Anonymous admin request returned $status instead of 401"
  exit 1
fi
echo "Deployed"
