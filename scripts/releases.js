// Read the released contracts in spec/versions/. Node only.
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';

const DIR = new URL('../spec/versions/', import.meta.url);

// The released versions, oldest first.
export async function releasedVersions() {
  if (!existsSync(DIR)) return [];
  return (await readdir(DIR)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

// The token manifest of the newest release, or null when nothing is released.
export async function newestReleasedManifest() {
  const version = (await releasedVersions()).at(-1);
  return version ? JSON.parse(await readFile(new URL(`${version}/tokens.manifest.json`, DIR), 'utf8')) : null;
}

// A pre-release version, such as 0.2.0-alpha.1. It never gets a copy in spec/versions/.
export const isPrerelease = (version) => /-/.test(version);

// What `npm run spec:release` does for a package version, a contract version, and the released
// versions: { snapshot: true } copies the contract, { snapshot: false } is an alpha, and
// { error } stops it. An alpha package with a changed contract needs an alpha contract too,
// so that a plain version always means a released copy.
export function releasePlan(packageVersion, contractVersion, released) {
  const alpha = isPrerelease(packageVersion);
  if (isPrerelease(contractVersion) && !alpha) {
    return { error: `The package ${packageVersion} is a release, but the contract ${contractVersion} is an alpha. Set CONTRACT_VERSION in src/manifest.js to ${contractVersion.replace(/-.*$/, '')}.` };
  }
  if (alpha && !isPrerelease(contractVersion) && !released.includes(contractVersion)) {
    return { error: `The package ${packageVersion} is an alpha, but the contract ${contractVersion} is not released. Give CONTRACT_VERSION in src/manifest.js an alpha version too, such as ${contractVersion}-alpha.0.` };
  }
  return { snapshot: !alpha };
}

// The message for stable tokens that went away without a breaking bump.
export const removedMessage = (released, removed, breaking) =>
  `These stable tokens went away since contract ${released}: ${removed.join(', ')}. That is a breaking change. Raise CONTRACT_VERSION in src/manifest.js past ${breaking}, and list the change under Unreleased in spec/consumers.md.`;

// Compare two versions, such as 0.6.0 and 0.6.0-alpha.2: below 0, 0, or above 0. A pre-release
// comes before its release.
export function compareVersions(a, b) {
  const split = (v) => {
    const [core, pre] = v.split('-');
    return { core: core.split('.').map(Number), pre: pre ? pre.split('.') : [] };
  };
  const x = split(a);
  const y = split(b);
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i];
  if (!x.pre.length || !y.pre.length) return y.pre.length - x.pre.length;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    if (x.pre[i] === undefined || y.pre[i] === undefined) return x.pre.length - y.pre.length;
    const [m, n] = [Number(x.pre[i]), Number(y.pre[i])];
    const diff = Number.isNaN(m) || Number.isNaN(n) ? x.pre[i].localeCompare(y.pre[i]) : m - n;
    if (diff) return diff;
  }
  return 0;
}

// The notes under "## Unreleased" in CHANGELOG.md, without the blank lines around them.
export function unreleasedNotes(changelog) {
  const lines = changelog.split('\n');
  const start = lines.indexOf('## Unreleased');
  if (start < 0) return null;
  const end = lines.findIndex((line, i) => i > start && line.startsWith('## '));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim();
}

// CHANGELOG.md with the Unreleased notes moved under "## <version>". Unreleased stays, empty.
export function moveUnreleased(changelog, version) {
  const notes = unreleasedNotes(changelog);
  if (notes === null) throw new Error('CHANGELOG.md has no "## Unreleased" heading.');
  if (!notes) throw new Error('CHANGELOG.md has no Unreleased notes. List the changes first.');
  if (changelog.split('\n').includes(`## ${version}`)) throw new Error(`CHANGELOG.md already has a "## ${version}" section.`);
  const lines = changelog.split('\n');
  const start = lines.indexOf('## Unreleased');
  const end = lines.findIndex((line, i) => i > start && line.startsWith('## '));
  const rest = end < 0 ? [] : lines.slice(end);
  return [...lines.slice(0, start), '## Unreleased', '', `## ${version}`, '', notes, '', ...rest].join('\n').replace(/\n*$/, '\n');
}

// spec/consumers.md for a new contract version: the "**Unreleased:**" note of the contract
// changelog takes the version, and the status line names it and the package version.
export function nameContractNotes(consumers, contract, version) {
  if (!consumers.includes('- **Unreleased:**')) throw new Error('spec/consumers.md has no "- **Unreleased:**" note in its changelog. List the contract changes first.');
  return consumers
    .replace('- **Unreleased:**', `- **${contract}:**`)
    .replace(/(\*\*Status:\*\* contract )[^,]+(, released with package )\S+?\.(?= )/, `$1${contract}$2${version}.`);
}

// What a pull request must have when its version is not on npm yet: a version above every
// published one, and its own changelog section. Returns the problems, or none.
export function releaseProblems(version, published, changelog) {
  if (published.includes(version)) return [];
  const problems = [];
  const higher = published.filter((v) => compareVersions(v, version) >= 0);
  if (higher.length) problems.push(`The version ${version} is not above ${higher.sort(compareVersions).at(-1)}, which npm already has.`);
  const lines = changelog.split('\n');
  const start = lines.indexOf(`## ${version}`);
  const end = lines.findIndex((line, i) => i > start && line.startsWith('## '));
  if (start < 0 || !lines.slice(start + 1, end < 0 ? undefined : end).join('').trim()) problems.push(`CHANGELOG.md has no notes under "## ${version}". Run npm run release:prepare, or move the Unreleased notes there.`);
  return problems;
}
