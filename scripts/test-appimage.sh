#!/bin/sh
set -eu
version=$(node -p "require('./apps/desktop/package.json').version")
if [ "${GITHUB_REF_TYPE:-}" = tag ]; then version=${GITHUB_REF_NAME#v}; fi
image="$PWD/apps/desktop/dist/Asyncvideo-$version.AppImage"
folder=$(mktemp -d)
trap 'rm -rf "$folder"' EXIT
(cd "$folder" && "$image" --appimage-extract >/dev/null)
bundle="$folder/squashfs-root"
entry="$bundle/online.asyncvideo.recorder.desktop"
desktop-file-validate "$entry"
grep -Fx 'Exec=AppRun %U' "$entry"
cmp LICENSE "$bundle/resources/LICENSE.asyncvideo.txt"
LINUX_RECORDER="$bundle/asyncvideo" pnpm test:launcher
export LINUX_RECORDER="$bundle/AppRun"
pnpm test:launcher
pnpm test:native
