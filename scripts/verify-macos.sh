#!/bin/bash
set -euo pipefail

verify_publisher() {
  local details
  details=$(codesign --display --verbose=4 "$1" 2>&1)
  grep -qF 'Authority=Developer ID Application:' <<< "$details"
  grep -qxF "TeamIdentifier=$APPLE_TEAM_ID" <<< "$details"
}

cd apps/desktop/dist
version="${GITHUB_REF_NAME#v}"
for arch in x64 arm64; do
  base="Asyncvideo-$version-$arch"
  folder="$(mktemp -d)"
  ditto -x -k "$base.zip" "$folder"
  app="$folder/asyncvideo.app"
  expected="${arch/x64/x86_64}"
  test "$(lipo -archs "$app/Contents/MacOS/asyncvideo")" = "$expected"
  codesign --verify --deep --strict --verbose=2 "$app"
  verify_publisher "$app"
  codesign --display --entitlements - --xml "$app" > "$folder/entitlements.plist"
  for device in audio-input camera; do
    test "$(/usr/libexec/PlistBuddy -c "Print :com.apple.security.device.$device" "$folder/entitlements.plist")" = true
  done
  xcrun stapler validate "$app"
  spctl --assess --type execute --verbose "$app"
  echo "Verified $expected app signature, media entitlements and Gatekeeper assessment."
  codesign --verify --strict "$base.dmg"
  verify_publisher "$base.dmg"
  xcrun notarytool submit "$base.dmg" --wait --apple-id "$APPLE_ID" --team-id "$APPLE_TEAM_ID" --password "$APPLE_APP_SPECIFIC_PASSWORD" --output-format json > "$folder/notary.json"
  jq -er '.status' "$folder/notary.json"
  jq -e '.status == "Accepted"' "$folder/notary.json" > /dev/null
  xcrun stapler staple "$base.dmg"
  xcrun stapler validate "$base.dmg"
  spctl --assess --type open --context context:primary-signature --verbose "$base.dmg"
  echo "Verified $expected disk image signature, stapled ticket and Gatekeeper assessment."
done
