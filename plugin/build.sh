#!/bin/sh
# Creates releases/gato_dev_vN.streamDeckPlugin with the number in version.txt.
# Usage: ./build.sh
# Only two installers are kept: this version and the previous one, renamed gato_dev_vN_old.
set -eu
cd "$(dirname "$0")"

PLUGIN=com.gm24labs.panorama.sdPlugin
APP=$PLUGIN/bin/Panorama.app
BINARY=$APP/Contents/MacOS/Panorama
CANVAS=1.2.1
VERSION=$(cat version.txt)
NAME=gato_dev_v$VERSION
TEMP=$(mktemp -d)
trap 'rm -rf "$TEMP"' EXIT

# Dependencies, with the binary for each architecture.
[ -d "$PLUGIN/node_modules/@napi-rs/canvas" ] || npm ci --prefix "$PLUGIN" --no-audit --no-fund --ignore-scripts
for arch in x64 arm64; do
  [ -d "$PLUGIN/node_modules/@napi-rs/canvas-darwin-$arch" ] || {
    npm install --prefix "$PLUGIN" --no-save --force --no-audit --no-fund --ignore-scripts \
      "@napi-rs/canvas-darwin-x64@$CANVAS" "@napi-rs/canvas-darwin-arm64@$CANVAS"
    break
  }
done

python3 src/profile.py "$VERSION" "$PLUGIN"

# The helper is only rebuilt if it changed: rebuilding makes macOS ask for the permissions again.
if [ ! -f "$BINARY" ] || [ -n "$(find src/helper -name '*.swift' -newer "$BINARY")" ]; then
  mkdir -p "$APP/Contents/MacOS"
  for arch in arm64 x86_64; do
    swiftc -O -suppress-warnings -swift-version 5 -target "$arch-apple-macos14.2" \
      src/helper/*.swift -o "$TEMP/$arch"
  done
  lipo -create "$TEMP/arm64" "$TEMP/x86_64" -output "$BINARY"
  codesign -s - -f "$APP"
fi

npx -y @elgato/cli@1.10.7 pack "$PLUGIN" --output "$TEMP" --force
mkdir -p ../releases
mv -f "$TEMP"/*.streamDeckPlugin "../releases/$NAME.streamDeckPlugin"
./keep-two.sh ../releases "$VERSION"
echo "Created: releases/$NAME.streamDeckPlugin"
