import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { buildThemes, tokenManifest } from '../src/index.js';
import { agentGuide, GUIDE_FORMATS, GUIDE_INPUTS } from '../src/guide.js';

// The agent guide, spec/llms.txt. The spec test checks that the file matches the code.
const manifest = tokenManifest();
const guide = agentGuide(manifest);

test('the agent guide names only real tokens, looks, and theme classes', () => {
  const tokens = [...guide.matchAll(/--tm-([a-z0-9-]+)/g)].map((m) => m[1]).filter((name) => !name.endsWith('-'));
  assert.ok(tokens.length > 3);
  assert.deepEqual(tokens.filter((name) => !(name in manifest.tokens)), []);
  // Each name in backticks that looks like a token, in the token and pair sections, is one.
  const sections = guide.slice(guide.indexOf('## 5.'), guide.indexOf('## 7.'));
  const named = [...sections.matchAll(/`([a-z][a-z0-9-]*)`/g)].map((m) => m[1]);
  assert.deepEqual(named.filter((name) => !(name in manifest.tokens)), []);
  const looks = [...guide.matchAll(/\btm-(?:look|enter)-[a-z-]+\b/g)].map((m) => m[0]);
  assert.deepEqual(looks.filter((name) => !(name in manifest.looks)), []);
  assert.deepEqual(Object.keys(manifest.looks).filter((name) => !looks.includes(name)), [], 'every look is in the guide');
  assert.match(guide, new RegExp(`^Token contract ${manifest.contract.replace(/\./g, '\\.')}\\.`, 'm'));
});

test('the agent guide\'s formats are the CLI\'s, and its inputs build', async () => {
  const cli = new URL('../bin/themetron.js', import.meta.url).pathname;
  const { stderr } = await promisify(execFile)(process.execPath, [cli, 'build', 'missing.json', '--format', 'nope']).catch((error) => error);
  const formats = stderr.match(/use one of ([a-z, -]+), not/)[1].split(', ');
  assert.deepEqual(GUIDE_FORMATS.map(([, format]) => format).filter((format) => !formats.includes(format)), []);
  assert.ok(buildThemes(GUIDE_INPUTS).themes.danger);
});
