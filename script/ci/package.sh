#!/bin/bash -eu
# Packs every npm package into tarballs/, and lists them in publish order in
# tarballs/order.txt. Needs the prebuilds of every platform in prebuilds/.
set -o pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")"; pwd)"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

rm -rf @pact-foundation tarballs
mkdir tarballs

pack() {
  npm pack "$1" --ignore-scripts --silent --pack-destination "$2"
}

"$SCRIPT_DIR"/build-opt-dependencies.sh build
for package in @pact-foundation/*/; do
  pack "./$package" tarballs >>tarballs/order.txt
done

npm ci --ignore-scripts
npm run build

# The committed manifest leaves out the platform packages, because npm cannot
# lock a version which is not published yet.
tar -xzf "$WORK_DIR/$(pack . "$WORK_DIR")" -C "$WORK_DIR"
PLATFORMS="$(jq -s 'map({(.name): .version}) | add' @pact-foundation/*/package.json)"
jq --argjson platforms "$PLATFORMS" '.optionalDependencies = $platforms' \
  package.json >"$WORK_DIR/package/package.json"

# Last, so that it is never published before the packages it depends on.
pack "$WORK_DIR/package" tarballs >>tarballs/order.txt
cat tarballs/order.txt
