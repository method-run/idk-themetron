// Check a pull request that changes the version: the version must be above every version on npm,
// and CHANGELOG.md must have its section. A version that npm already has passes, so most pull
// requests pass at once. CI runs this on each pull request.
// Usage: npm run release:check
import { readFile } from 'node:fs/promises';
import { releaseProblems } from './releases.js';

const root = new URL('../', import.meta.url);
const { name, version } = JSON.parse(await readFile(new URL('package.json', root), 'utf8'));
const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2f')}`);
if (!response.ok) {
  console.error(`The npm registry answered ${response.status} for ${name}.`);
  process.exit(1);
}
const published = Object.keys((await response.json()).versions ?? {});
const problems = releaseProblems(version, published, await readFile(new URL('CHANGELOG.md', root), 'utf8'));
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(published.includes(version) ? `${version} is on npm already: no release in this change.` : `${version} is ready to release.`);
