#!/usr/bin/env bash
set -euo pipefail

tag=$1
folder=$2
prerelease=$3
draft=$(gh api "repos/$GITHUB_REPOSITORY/releases?per_page=100" |
  jq -ec --arg tag "$tag" --argjson preview "$prerelease" '
    first(.[] | select(.tag_name == $tag and .draft and .prerelease == $preview and
      .target_commitish == env.GITHUB_SHA))')
jq -er '.assets[] | select(.state == "uploaded" and .size > 0) |
  [(.digest | ltrimstr("sha256:")), .name] | join("  ")' <<< "$draft" | sort > "$RUNNER_TEMP/uploaded.sha256"
cd "$folder"
sha256sum -- * | sort > "$RUNNER_TEMP/local.sha256"
diff -u "$RUNNER_TEMP/local.sha256" "$RUNNER_TEMP/uploaded.sha256"
jq -e --argjson count "$(wc -l < "$RUNNER_TEMP/local.sha256")" '
  $count > 0 and (.assets | length) == $count' <<< "$draft"
