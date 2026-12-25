#!/bin/bash -eu
# Tags the version in package.json, unless it already has a tag. The version
# only changes when a release PR merges, so a new tag means a new release.
VERSION="$(jq -r .version package.json)"
TAG="v${VERSION}"

if git rev-parse --quiet --verify "refs/tags/${TAG}" >/dev/null; then
  echo "${TAG} already exists"
  exit 0
fi

# Later commits may have landed already, so find the merge that set the version.
COMMIT="$(git log -1 --first-parent --diff-merges=first-parent --no-patch --format=%H \
  -G "^  \"version\": \"${VERSION//./\\.}\"" -- package.json)"

git tag --annotate "$TAG" --message "$TAG" "${COMMIT:?no commit sets version ${VERSION}}"
git push origin "refs/tags/${TAG}"
