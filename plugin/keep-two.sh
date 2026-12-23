#!/bin/sh
# Keeps only two installers: the current version and the previous one, renamed gato_dev_vN_old.
# Older ones are deleted. Usage: ./keep-two.sh <folder> <current version>
set -eu
cd "$1"
CURRENT=$2
END=.streamDeckPlugin

numbers() {
  for file in gato_dev_v*"$END"; do
    number=${file#gato_dev_v}
    number=${number%"$END"}
    number=${number%_old}
    case $number in '' | *[!0-9]*) continue ;; esac
    echo "$number"
  done | sort -rnu
}

PREVIOUS=$(numbers | awk -v current="$CURRENT" '$1 < current { print; exit }')
[ -n "$PREVIOUS" ] || exit 0
if [ -f "gato_dev_v$PREVIOUS$END" ]; then
  mv -f "gato_dev_v$PREVIOUS$END" "gato_dev_v${PREVIOUS}_old$END"
fi
for number in $(numbers); do
  if [ "$number" -lt "$PREVIOUS" ]; then
    rm -f "gato_dev_v$number$END" "gato_dev_v${number}_old$END"
  fi
done
