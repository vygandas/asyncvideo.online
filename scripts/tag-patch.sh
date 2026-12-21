#!/usr/bin/env bash
set -euo pipefail

test "$GITHUB_REF" = refs/heads/main
test "$(git rev-parse HEAD)" = "$GITHUB_SHA"
result=$(mktemp)
GITHUB_OUTPUT="$result" node scripts/plan-patch.mjs
grep -Fxq "tag=$RELEASE_TAG" "$result"
grep -Fxq "previous_tag=$PREVIOUS_TAG" "$result"
grep -Fxq "pr_number=$PR_NUMBER" "$result"

repo="repos/$GITHUB_REPOSITORY"
object=$(gh api --method POST "$repo/git/tags" -f tag="$RELEASE_TAG" \
  -f message="Asyncvideo $RELEASE_TAG · PR #$PR_NUMBER" -f object="$GITHUB_SHA" -f type=commit --jq .sha)
gh api --method POST "$repo/git/refs" -f ref="refs/tags/$RELEASE_TAG" -f sha="$object" --silent
test "$(gh api "$repo/git/tags/$object" --jq .object.sha)" = "$GITHUB_SHA"
