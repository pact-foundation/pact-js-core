#!/bin/bash -eu
# Succeeds when the commit range <base>..HEAD can change the native prebuilds,
# or how they are built and packed.
#
# Usage: native-changed.sh <base>
BASE="$1"

if ! git diff --quiet "$BASE" HEAD -- \
  .github/workflows/prebuild.yml \
  binding.gyp \
  native \
  package.json.tmpl \
  script/ci/build-opt-dependencies.sh \
  script/ci/package.sh \
  script/ci/prebuild.sh \
  script/ci/prebuild-alpine.sh \
  script/download-libs.sh \
  script/lib; then
  exit 0
fi

# These files change often for other reasons, so only the relevant lines count.
git diff --unified=0 "$BASE" HEAD -- src/ffi/index.ts package.json |
  grep -E '^[+-].*(PACT_FFI_VERSION = |"node-addon-api":)' >/dev/null
