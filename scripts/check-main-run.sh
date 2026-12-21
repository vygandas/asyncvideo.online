#!/usr/bin/env bash
set -euo pipefail

runs="repos/$GITHUB_REPOSITORY/actions/workflows/check.yml/runs"
for attempt in {1..12}; do
  id=$(gh api "$runs?event=push&branch=main&head_sha=$GITHUB_SHA" |
    jq -r 'first(.workflow_runs[] | select(
      .head_repository.full_name == env.GITHUB_REPOSITORY and
      .head_sha == env.GITHUB_SHA and .head_branch == "main" and .event == "push"
    ) | .id) // empty')
  if [[ -n "$id" ]]; then break; fi
  sleep 5
done
if [[ -z "$id" ]]; then
  echo "No main push check for $GITHUB_SHA" >&2
  exit 1
fi

run="repos/$GITHUB_REPOSITORY/actions/runs/$id"
while true; do
  result=$(gh api "$run" --jq '.conclusion // .status')
  if [[ "$result" == success ]]; then break; fi
  if [[ ! "$result" =~ ^(queued|waiting|pending|requested|in_progress)$ ]]; then
    echo "Main check $id ended with $result" >&2
    exit 1
  fi
  echo "Waiting for main check $id on $GITHUB_SHA"
  sleep 20
done
printf 'run-id=%s\n' "$id" >> "$GITHUB_OUTPUT"
