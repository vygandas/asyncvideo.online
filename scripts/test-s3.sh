#!/bin/sh
set -eu
export AWS_ACCESS_KEY_ID=test-account
export AWS_SECRET_ACCESS_KEY="$(node -p "require('node:crypto').randomUUID()")"
export AWS_REGION=us-east-1
export S3_PATH_STYLE=true
export S3_ENDPOINT=http://127.0.0.1:18338
container=$(docker run --rm -d -p 127.0.0.1:18338:8333 -e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY chrislusf/seaweedfs:4.51 mini -dir=/tmp -bucket=asyncvideo-test)
trap 'docker stop "$container" >/dev/null' EXIT
curl -s -o /dev/null --retry 20 --retry-delay 1 --retry-all-errors "$S3_ENDPOINT"
RUN_S3=1 pnpm test:integration
