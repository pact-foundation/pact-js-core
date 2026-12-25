#!/bin/bash -eu
# Publishes the tarballs from package.sh, skipping any already on npm so that a
# failed release can be retried.
while IFS= read -r tarball; do
  manifest="$(tar -xOzf "tarballs/$tarball" package/package.json)"
  package="$(jq -r '"\(.name)@\(.version)"' <<<"$manifest")"
  if npm view "$package" version >/dev/null 2>&1; then
    echo "$package is already published"
    continue
  fi
  npm publish "./tarballs/$tarball" --access public --tag latest --provenance
done <tarballs/order.txt
