#!/bin/bash -eu
# Installs the packed tarballs for this platform into an empty project, and
# checks that the native library loads with the expected version.
ROOT="$(pwd)"
PLATFORM="$(script/ci/build-opt-dependencies.sh determine_platform)"
VERSION="$(jq -r .version package.json)"

cd "$(mktemp -d)"
npm init --yes >/dev/null
npm install --no-audit --no-fund \
  "$ROOT/tarballs/pact-foundation-pact-core-${VERSION}.tgz" \
  "$ROOT/tarballs/pact-foundation-pact-core-${PLATFORM}-${VERSION}.tgz"
node -e '
  const { getFfiLib, PACT_FFI_VERSION } = require("@pact-foundation/pact-core/dist/ffi");
  require("node:assert").strictEqual(getFfiLib().pactffiVersion(), PACT_FFI_VERSION);
'
echo "Loaded the native library from the packed ${PLATFORM} package"
