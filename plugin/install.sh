#!/bin/sh
# ./install.sh                      builds and installs the current version
# ./install.sh new "what changed"   moves to the next one, notes it in docs/CHANGELOG.md, updates the download
#                                   links and installs it
set -eu
cd "$(dirname "$0")"

if [ "${1:-}" = new ]; then
  if [ -z "${2:-}" ]; then
    echo 'Say what changed: ./install.sh new "text"' >&2
    exit 1
  fi
  VERSION=$(($(cat version.txt) + 1))
  echo "$VERSION" >version.txt
  # The new version goes first, before the first version heading.
  python3 - "gato_dev_v$VERSION ($(date +%d/%m/%Y))" "$2" <<'PY'
import re
import sys
from pathlib import Path

path = Path("../docs/CHANGELOG.md")
before, heading, rest = path.read_text(encoding="utf-8").partition("\n## ")
path.write_text(f"{before}\n## {sys.argv[1]}\n\n- {sys.argv[2]}\n{heading}{rest}", encoding="utf-8")

name = sys.argv[1].split()[0]
for file in ("README.md", "README.es.md", "docs/MANUAL.md"):
    page = Path("..", file)
    page.write_text(re.sub(r"gato_dev_v\d+", name, page.read_text(encoding="utf-8")), encoding="utf-8")
PY
fi

./build.sh
open "../releases/gato_dev_v$(cat version.txt).streamDeckPlugin"
