#!/usr/bin/env bash
set -euo pipefail

root="$GITHUB_SERVER_URL/$GITHUB_REPOSITORY"
work=$(mktemp -d)
download() {
  curl -q --proto '=https' --proto-redir '=https' --fail --silent --show-error \
    --location --retry 4 --retry-all-errors --output "$work/file" "$1"
}

download "$root/releases/tag/$RELEASE_TAG"
for asset in builds/*; do
  name=${asset##*/}
  download "$root/releases/download/$RELEASE_TAG/$name"
  cmp "$asset" "$work/file"
  echo "Verified public download $name"
done

for attempt in {1..12}; do
  download "$root/releases/latest/download/updates.json"
  if cmp -s builds/updates.json "$work/file"; then break; fi
  sleep 5
done
cmp builds/updates.json "$work/file"
download "$root/archive/refs/tags/$RELEASE_TAG.zip"
unzip -z "$work/file" | grep -Fx "$GITHUB_SHA"

mkdir "$work/docker"
docker --config "$work/docker" pull "$SERVER_IMAGE"
docker image inspect "$SERVER_IMAGE" --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' |
  grep -Fx "$GITHUB_SHA"
