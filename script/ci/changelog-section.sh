#!/bin/bash -eu
# Prints the entry for a version from a changelog, without its heading.
#
# Usage: changelog-section.sh <version> [changelog]
awk -v version="$1" '
  /^#+ \[?[0-9]+\.[0-9]+\.[0-9]+/ {
    if (found) exit
    heading = $2
    sub(/^\[/, "", heading)
    sub(/\].*$/, "", heading)
    found = heading == version
    next
  }
  found { print }
' "${2:-CHANGELOG.md}"
