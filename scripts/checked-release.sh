#!/usr/bin/env bash
set -euo pipefail

tag="v$(node -p "require('./apps/desktop/package.json').version")"
if [[ "$GITHUB_REF_TYPE" == tag ]]; then
  test "$tag" = "$GITHUB_REF_NAME"
  node -e "require('./apps/desktop/src/release-manifest.cjs').releaseVersion(process.env.GITHUB_REF_NAME)"
elif [[ "$GITHUB_REF" != refs/heads/main || ! "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+-preview\.[1-9][0-9]*$ ]]; then
  echo 'A preview requires main and a vX.Y.Z-preview.N desktop version.' >&2
  exit 1
fi
grep -q '[^[:space:]]' "docs/releases/$tag.md"
bash scripts/check-main-run.sh
printf 'tag=%s\n' "$tag" >> "$GITHUB_OUTPUT"
