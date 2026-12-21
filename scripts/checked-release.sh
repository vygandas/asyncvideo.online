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
runs="repos/$GITHUB_REPOSITORY/actions/workflows/check.yml/runs"
id=$(gh api "$runs?event=push&branch=main&status=success&head_sha=$GITHUB_SHA" |
  jq -er 'first(.workflow_runs[] | select(
    .head_repository.full_name == env.GITHUB_REPOSITORY and
    .head_sha == env.GITHUB_SHA and .head_branch == "main" and
    .event == "push" and .status == "completed" and .conclusion == "success"
  ) | .id)')
printf 'run-id=%s\ntag=%s\n' "$id" "$tag" >> "$GITHUB_OUTPUT"
