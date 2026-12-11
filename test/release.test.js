import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareVersions, unreleasedNotes, moveUnreleased, nameContractNotes, releaseProblems } from '../scripts/releases.js';

// The release pull request and its check in CI.
const CHANGELOG = '# Changelog\n\nIntro.\n\n## Unreleased\n\n- New thing.\n- Fix.\n\n## 0.5.1\n\n- Old thing.\n';

test('versions sort as npm sorts them, with an alpha before its release', () => {
  const sorted = ['0.6.0', '0.5.1', '0.6.0-alpha.10', '0.6.0-alpha.2', '1.0.0', '0.10.0'].sort(compareVersions);
  assert.deepEqual(sorted, ['0.5.1', '0.6.0-alpha.2', '0.6.0-alpha.10', '0.6.0', '0.10.0', '1.0.0']);
  assert.equal(compareVersions('0.6.0', '0.6.0'), 0);
});

test('the Unreleased notes move under the new version, and Unreleased stays, empty', () => {
  assert.equal(unreleasedNotes(CHANGELOG), '- New thing.\n- Fix.');
  const moved = moveUnreleased(CHANGELOG, '0.6.0');
  assert.equal(moved, '# Changelog\n\nIntro.\n\n## Unreleased\n\n## 0.6.0\n\n- New thing.\n- Fix.\n\n## 0.5.1\n\n- Old thing.\n');
  assert.equal(unreleasedNotes(moved), '');
  assert.throws(() => moveUnreleased(moved, '0.6.1'), /no Unreleased notes/);
  assert.throws(() => moveUnreleased(CHANGELOG, '0.5.1'), /already has a "## 0\.5\.1" section/);
});

test('the contract notes take the new contract version, and the status line names both versions', () => {
  const consumers = '> **Status:** contract 0.5.1, released with package 0.5.1. Until 1.0, more.\n\n## Changelog\n\n- **Unreleased:** a new token.\n- **0.5.1:** older.\n';
  const named = nameContractNotes(consumers, '0.6.0', '0.6.0');
  assert.match(named, /^> \*\*Status:\*\* contract 0\.6\.0, released with package 0\.6\.0\. Until 1\.0, more\.$/m);
  assert.match(named, /^- \*\*0\.6\.0:\*\* a new token\.$/m);
  assert.throws(() => nameContractNotes(named, '0.7.0', '0.7.0'), /no "- \*\*Unreleased:\*\*" note/);
});

test('a new version must be above npm\'s and have its notes; a published version passes', () => {
  const published = ['0.5.0', '0.5.1', '0.6.0-alpha.0'];
  const ready = moveUnreleased(CHANGELOG, '0.6.0');
  assert.deepEqual(releaseProblems('0.5.1', published, CHANGELOG), []);
  assert.deepEqual(releaseProblems('0.6.0', published, ready), []);
  assert.match(releaseProblems('0.6.0', published, CHANGELOG)[0], /no notes under "## 0\.6\.0"/);
  assert.match(releaseProblems('0.5.0-alpha.1', published, moveUnreleased(CHANGELOG, '0.5.0-alpha.1'))[0], /not above 0\.6\.0-alpha\.0/);
});
