<img src="https://raw.githubusercontent.com/pact-foundation/pact-logo/master/media/logo-black.png" width="200">

# Releasing

To release, merge the release PR. GitHub Actions does the rest.

1. **Draft.** Every push to `master` regenerates a draft PR from the branch
   `release/pact-core`. It holds the next version and its changelog, both taken
   from the commits since the last tag. There is no PR until a commit is worth a
   release note. Only the static checks run on the draft.
2. **Ready.** Mark the PR as ready for review. The `Release` workflow builds
   every package and runs the full test matrix. The PR is no longer regenerated, so edit
   `CHANGELOG.md` or the version now.
3. **Merge.** The `Release PR` workflow tags the merge commit with the version
   in `package.json`.
4. **Publish.** The tag starts the `Release` workflow again. It rebuilds
   the packages, publishes the platform packages and then the main package to
   npm, and creates the GitHub release from `CHANGELOG.md`.

## Changing the version

The version comes from the commit types: a breaking change is a major release,
`feat` is a minor release, and anything else is a patch. To pick another
version, mark the PR as ready and then edit `package.json`, `package-lock.json`
and the heading in `CHANGELOG.md`.

## If `master` moves while the PR is ready

The release will include the new commits, but its changelog will not mention
them. A comment on the PR lists the missing entries. Either add them by hand, or
convert the PR to a draft to regenerate it, which discards your edits.

## Updating the FFI library

Renovate opens a `fix` PR for each `pact_ffi` release. CI builds and tests the
new version there, and the update then appears in the next release PR.

## If publishing fails

Re-run the failed jobs, or run the `Release` workflow on the tag.
Packages which are already on npm are skipped.
