// Decides which prebuild and test jobs a CI run needs, and writes the answer
// to $GITHUB_OUTPUT.
//
// Usage: node script/ci/plan.mjs <light|native|full>
//
// - light: tests only, against the prebuilds of the latest release
// - native: `light` plus macOS on Intel, against freshly built prebuilds
// - full: every platform on every Node version, against fresh prebuilds
import { appendFileSync } from 'node:fs';

const SCOPES = ['light', 'native', 'full'];
const NODE_VERSIONS = [22, 24, 26];

// `light` and `native` list the Node versions tested in that scope.
const PLATFORMS = [
  { name: 'linux-x64', os: 'ubuntu-latest', light: NODE_VERSIONS },
  { name: 'linux-arm64', os: 'ubuntu-24.04-arm', light: [24] },
  { name: 'linux-x64-musl', os: 'ubuntu-latest', alpine: true, light: [24] },
  {
    name: 'linux-arm64-musl',
    os: 'ubuntu-24.04-arm',
    alpine: true,
    light: [24],
  },
  { name: 'windows-x64', os: 'windows-latest', light: [24] },
  { name: 'macos-arm64', os: 'macos-15', light: [24] },
  { name: 'macos-x64', os: 'macos-15-intel', light: [], native: [24] },
];

const scope = process.argv[2];
if (!SCOPES.includes(scope)) {
  console.error(`Unknown scope '${scope}', expected one of: ${SCOPES}`);
  process.exit(1);
}

const tests = PLATFORMS.flatMap(
  ({ name, os, alpine = false, light, native = light }) =>
    ({ light, native, full: NODE_VERSIONS })[scope].map((node) => ({
      name,
      os,
      alpine,
      node,
    })),
);

const output = [
  `prebuild=${scope !== 'light'}`,
  `tests=${JSON.stringify({ include: tests })}`,
].join('\n');

console.log(output);
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `${output}\n`);
}
