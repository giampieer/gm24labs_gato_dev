#!/bin/sh
# Publishes the current version in GitHub Releases, with its notes from docs/CHANGELOG.md.
# It uploads the installer as it is: one file, with its version in the name.
set -eu
cd "$(dirname "$0")"

NAME=gato_dev_v$(cat version.txt)
FILE=../releases/$NAME.streamDeckPlugin
fail() {
  echo "$1" >&2
  exit 1
}

[ -f "$FILE" ] || fail "Missing $FILE: run ./build.sh first"
[ -z "$(git status --porcelain)" ] || fail "There are changes without a commit"
git fetch -q
[ "$(git rev-parse HEAD)" = "$(git rev-parse '@{u}')" ] || fail "Push your commits first"

TEMP=$(mktemp -d)
trap 'rm -rf "$TEMP"' EXIT
awk -v name="$NAME" '/^## /{on = ($2 == name); next} on' ../docs/CHANGELOG.md >"$TEMP/notes.md"
[ -s "$TEMP/notes.md" ] || fail "docs/CHANGELOG.md has no notes for $NAME"

gh release create "$NAME" "$FILE" \
  --title "$NAME" --notes-file "$TEMP/notes.md" --target "$(git rev-parse HEAD)"
