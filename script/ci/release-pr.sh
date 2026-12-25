#!/bin/bash -eu
# Opens or updates the draft release PR from the commits since the last tag.
#
# A release PR which is ready for review belongs to its reviewers. It is left
# alone, apart from a comment listing the changes its changelog lacks.
#
# With DRY_RUN=true, updates the local files and prints what would be sent.
set -o pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")"; pwd)"

BRANCH=release/pact-core
BASE=master

npx commit-and-tag-version --skip.commit --skip.tag
VERSION="$(jq -r .version package.json)"
NOTES="$("$SCRIPT_DIR"/changelog-section.sh "$VERSION")"

if ! grep -q '^\* ' <<<"$NOTES"; then
  echo "Nothing to release"
  exit 0
fi

if [[ ${DRY_RUN:-} == true ]]; then
  printf 'Would release v%s:\n%s\n' "$VERSION" "$NOTES"
  exit 0
fi

PR="$(gh pr list --head "$BRANCH" --base "$BASE" --state open \
  --json number,isDraft,isCrossRepository \
  --jq 'map(select(.isCrossRepository | not)) | .[0] // empty | "\(.number) \(.isDraft)"')"
read -r PR_NUMBER PR_IS_DRAFT <<<"$PR" || true

if [[ ${PR_IS_DRAFT:-} == false ]]; then
  git fetch --quiet origin "$BRANCH"
  PR_CHANGELOG="$(git show FETCH_HEAD:CHANGELOG.md)"
  PR_VERSION="$(git show FETCH_HEAD:package.json | jq -r .version)"

  MISSING=""
  while IFS= read -r entry; do
    [[ $entry =~ commit/([0-9a-f]{40}) ]] || continue
    if ! grep -qF "${BASH_REMATCH[1]}" <<<"$PR_CHANGELOG"; then
      MISSING+="${entry}"$'\n'
    fi
  done <<<"$NOTES"

  if [[ -z $MISSING ]]; then
    echo "PR #${PR_NUMBER} is ready for review and up to date"
    exit 0
  fi

  gh pr comment "$PR_NUMBER" --edit-last --create-if-none --body-file - <<EOF
This release will include changes which its changelog does not mention, as of $(git rev-parse HEAD):

${MISSING}
A fresh release PR would release v${VERSION}; this one releases v${PR_VERSION}.

Add the entries by hand, or convert this PR to a draft to regenerate it. Regenerating discards any edits.
EOF
  exit 0
fi

TITLE="chore(release): v${VERSION}"
git switch --quiet --force-create "$BRANCH"
git add package.json package-lock.json CHANGELOG.md
git commit --quiet --message "$TITLE"
git push --force origin "$BRANCH"

BODY="${NOTES}

---

Mark this PR as ready to run the full CI and stop it from being regenerated. Edit \`CHANGELOG.md\` after that. Merging it tags and publishes v${VERSION}."

if [[ -n ${PR_NUMBER:-} ]]; then
  gh pr edit "$PR_NUMBER" --title "$TITLE" --body "$BODY"
else
  gh pr create --draft --head "$BRANCH" --base "$BASE" --title "$TITLE" --body "$BODY"
fi
