#!/bin/bash
set -euo pipefail
cd apps/desktop/dist
version="${GITHUB_REF_NAME#v}"
for arch in x64 arm64; do
  base="Asyncvideo-$version-$arch"
  folder="$(mktemp -d)"
  ditto -x -k "$base.zip" "$folder"
  app="$folder/Asyncvideo.app"
  codesign --verify --deep --strict --verbose=2 "$app"
  codesign --display --verbose=4 "$app" 2>&1 | grep -F 'Authority=Developer ID Application:'
  codesign --display --verbose=4 "$app" 2>&1 | grep -Fx "TeamIdentifier=$APPLE_TEAM_ID"
  xcrun stapler validate "$app"
  spctl --assess --type execute --verbose "$app"
  codesign --verify --strict "$base.dmg"
  xcrun notarytool submit "$base.dmg" --wait --apple-id "$APPLE_ID" --team-id "$APPLE_TEAM_ID" --password "$APPLE_APP_SPECIFIC_PASSWORD"
  xcrun stapler staple "$base.dmg"
  xcrun stapler validate "$base.dmg"
  spctl --assess --type open --context context:primary-signature --verbose "$base.dmg"
done
