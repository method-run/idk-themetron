// Make a release pull request: a branch with the new version, its notes, and the contract files.
// When it is merged, the release workflow publishes the package and makes the tag and the
// GitHub release. See "Publish a new version" in the README.
// Usage: npm run release:prepare -- <patch|minor|major|prerelease|preminor|version> [--contract <version>] [--no-push]
//   --contract  the new contract version, when the contract changed since its last release.
//               Only a person can decide it. See "Versions" in spec/consumers.md.
//   --no-push   stop after the commit, to look at it first.
// Start on main, up to date with GitHub, with no changes. Pre-releases are alphas.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { releaseFiles, CONTRACT_VERSION } from '../src/manifest.js';
import { releasedVersions, isPrerelease, moveUnreleased, unreleasedNotes, nameContractNotes } from './releases.js';

const root = new URL('../', import.meta.url);
const read = (file) => readFile(new URL(file, root), 'utf8');
const write = (file, text) => writeFile(new URL(file, root), text);
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const step = (cmd, ...args) => { console.log(`\n> ${cmd} ${args.join(' ')}`); execFileSync(cmd, args, { cwd: root, stdio: 'inherit' }); };
const stop = (message) => { console.error(message); process.exit(1); };

const { values, positionals } = parseArgs({ allowPositionals: true, options: { contract: { type: 'string' }, 'no-push': { type: 'boolean' } } });
const [bump] = positionals;
if (!bump) stop('Name the release: patch, minor, major, prerelease, preminor, or a version such as 0.6.0.');

// Check the start before changing anything.
if (run('git', 'status', '--porcelain', '--untracked-files=no')) stop('Commit or put away your changes first.');
run('git', 'fetch', '--quiet', 'origin', 'main');
if (run('git', 'rev-parse', 'HEAD') !== run('git', 'rev-parse', 'origin/main')) stop('Start from main, up to date with origin/main.');
const changelog = await read('CHANGELOG.md');
if (!unreleasedNotes(changelog)) stop('CHANGELOG.md has no Unreleased notes. List the changes first.');

// The contract changed since its release when its released files differ from the code.
const released = await releasedVersions();
const looksCss = await read('components/looks.css');
const files = releaseFiles({ looksCss });
const contractChanged = released.includes(CONTRACT_VERSION)
  && (await Promise.all(Object.entries(files).map(async ([file, text]) => existsSync(new URL(file, root)) && (await read(file)) !== text))).some(Boolean);
if (contractChanged && !values.contract) {
  stop(`The contract changed since ${CONTRACT_VERSION} was released. Pick its new version (see "Versions" in spec/consumers.md), and run again with --contract <version>.`);
}

// The version, in package.json and package-lock.json.
const willBeAlpha = /^pre/.test(bump) || isPrerelease(bump);
if (!willBeAlpha && isPrerelease(CONTRACT_VERSION) && !values.contract) {
  stop(`The contract is still an alpha, ${CONTRACT_VERSION}. Add its release version: --contract ${CONTRACT_VERSION.replace(/-.*$/, '')}.`);
}

run('npm', 'version', bump, '--no-git-tag-version', '--ignore-scripts', '--preid', 'alpha');
const { version } = JSON.parse(await read('package.json'));
console.log(`Preparing ${version}.`);
const undo = `To start again: git checkout . && git clean -fd spec/versions && git switch main`;
try {
  run('git', 'switch', '--quiet', '-c', `release/${version}`);
  await write('CHANGELOG.md', moveUnreleased(changelog, version));
  const contract = values.contract ?? (released.includes(CONTRACT_VERSION) ? null : CONTRACT_VERSION);
  if (values.contract) {
    const manifest = await read('src/manifest.js');
    await write('src/manifest.js', manifest.replace(/export const CONTRACT_VERSION = '[^']+';/, `export const CONTRACT_VERSION = '${values.contract}';`));
  }
  // An alpha keeps the contract notes under Unreleased, until the release.
  if (contract && !isPrerelease(version)) await write('spec/consumers.md', nameContractNotes(await read('spec/consumers.md'), contract, version));
  step('npm', 'run', 'spec');
  step('npm', 'run', 'examples');
  step('npm', 'run', 'spec:release');
  step('npm', 'run', 'docs:fix');
  step('npm', 'test');
  step('npm', 'run', 'docs:check');
  step('npm', 'pack', '--dry-run');
  run('git', 'add', '--update');
  run('git', 'add', 'spec/versions');
  run('git', 'commit', '--quiet', '-m', `Release ${version}`);
} catch (error) {
  stop(`${error.message}\nThe release stopped, and nothing is committed. ${undo}`);
}
if (values['no-push']) {
  console.log(`\nCommitted "Release ${version}" on release/${version}. To open the pull request: git push -u origin release/${version}, then gh pr create.`);
  process.exit(0);
}
step('git', 'push', '--quiet', '-u', 'origin', `release/${version}`);
const notes = run('node', 'scripts/release-notes.js', version);
step('gh', 'pr', 'create', '--title', `Release ${version}`, '--body', `${notes}\n\nMerge this to publish ${version}: the release workflow tests the package, publishes it to npm, and makes the tag and the GitHub release.`);
