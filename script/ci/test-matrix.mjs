// Prints the GitHub Actions test matrix for a scope.
//
// Usage: node script/ci/test-matrix.mjs <light|native|full>
//
// - light, native: what a pull request needs; the two differ only in which
//   prebuilds the tests use
// - full: every platform on every Node version
const SCOPES = ['light', 'native', 'full'];
const NODE_VERSIONS = [22, 24, 26];
const OLDEST = NODE_VERSIONS.slice(0, 1);

// `pr` lists the Node versions tested outside of the `full` scope.
const PLATFORMS = [
  { name: 'linux-x64', os: 'ubuntu-latest', pr: NODE_VERSIONS },
  { name: 'linux-arm64', os: 'ubuntu-24.04-arm', pr: OLDEST },
  { name: 'linux-x64-musl', os: 'ubuntu-latest', alpine: true, pr: OLDEST },
  {
    name: 'linux-arm64-musl',
    os: 'ubuntu-24.04-arm',
    alpine: true,
    pr: OLDEST,
  },
  { name: 'windows-x64', os: 'windows-latest', pr: OLDEST },
  { name: 'macos-arm64', os: 'macos-15', pr: OLDEST },
  { name: 'macos-x64', os: 'macos-15-intel', pr: [] },
];

const scope = process.argv[2];
if (!SCOPES.includes(scope)) {
  console.error(`Unknown scope '${scope}', expected one of: ${SCOPES}`);
  process.exit(1);
}

const tests = PLATFORMS.flatMap(({ name, os, alpine = false, pr }) =>
  (scope === 'full' ? NODE_VERSIONS : pr).map((node) => ({
    name,
    os,
    alpine,
    node,
  })),
);

console.log(JSON.stringify({ include: tests }));
