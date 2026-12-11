---
id: plan-releases
title: "Plan: release from CI"
summary: Release a new version by merging a pull request. Then GitHub Actions tests the package, makes the tag and the GitHub release, and stages the version on npm for the maintainer to approve.
parent: idk-themetron
kind: plan
aliases: ["Plan: release from CI"]
tags: [system/plan-releases]
---
# Plan: release from CI

<!-- idk-plans:progress:start (generated) -->
● 100% (6/6)
<!-- idk-plans:progress:end -->

Today the maintainer releases from a laptop, with nine steps by hand. This plan moves the release to GitHub Actions:

1. **A release pull request.** One command makes a branch with the new version and its notes. The maintainer reviews it and merges it, as with any other change.
2. **Stage on merge.** When the version in `package.json` on main has no tag yet, a workflow tests the package, makes the tag and the GitHub release, and stages the version on npm. The maintainer approves it on npmjs.com, and npm publishes it.
3. **No npm token.** The workflow stages with npm's trusted publishing. GitHub proves to npm which repository and workflow run it is. No login expires, and each version gets a provenance statement that links it to its commit.

## The problem

The 0.3.0 release showed the weak points:

- **No review.** The release commit went to main without a pull request.
- **The package comes from a laptop.** `npm publish` packs the working tree, not the commit on GitHub. A file that is not committed can go into the package.
- **The login expires.** The publish failed with `E404` until the maintainer logged in again.
- **Easy to miss a step.** `git push --follow-tags` does not push a lightweight tag, so the tag stayed on the laptop, and `gh release create` stopped.
- **A failed step stops the rest, but only if you notice.** The tests failed in `prepublishOnly`, and the push ran anyway.

## How a release works

```mermaid
flowchart LR
  prep["npm run release:prepare minor"] --> pr["Release PR: version and notes"]
  pr -->|review, merge| main[main]
  main --> wf["Release workflow"]
  wf --> check{"Tag for this version?"}
  check -->|yes| stop[Nothing to do]
  check -->|no| test["Test and pack"]
  test --> tag["Tag and GitHub release"]
  tag --> stage["npm stage publish, with provenance"]
  stage -->|maintainer approves, with 2FA| npm[Published on npm]
```

<details>
<summary>1. The release pull request</summary>

A new script, `npm run release:prepare -- <patch|minor|major|prerelease|preminor|version> [--contract <version>] [--no-push]`:

1. Makes the branch `release/<version>` from main.
2. Sets the version in `package.json` and `package-lock.json`, with `npm version --no-git-tag-version`.
3. Moves the **Unreleased** notes in `CHANGELOG.md` under `## <version>`.
4. If the contract changed, it stops and asks for the new `CONTRACT_VERSION`, with `--contract`. Only a person can decide that. Then it gives the `- **Unreleased:**` contract note in `spec/consumers.md` the new version too.
5. Runs `npm run spec`, `npm run examples`, `npm run spec:release`, `npm test`, and `npm run docs:check`.
6. Commits "Release <version>", pushes, and opens the pull request with the notes as its body.

CI on the pull request also checks that the version is higher than the newest one on npm, and that `CHANGELOG.md` has its section.

</details>

<details>
<summary>2. The release workflow</summary>

`.github/workflows/release.yml` runs on each push to main. It has two jobs:

1. **Find a new version** reads the version from `package.json`. If the tag `v<version>` exists, it stops. So most pushes do nothing.

Then **Publish a new version**:

1. Installs the newest npm 11, for trusted publishing and `npm stage`.
2. Runs `npm ci`, `npm test`, `npm run docs:check`, and `npm pack --dry-run`.
3. Makes an annotated tag `v<version>` on the commit, and the GitHub release with `npm run -s release:notes`. An alpha is a pre-release.
4. If npm does not have the version yet, runs `npm stage publish --provenance`. An alpha, such as `0.4.0-alpha.0`, goes to the `next` dist-tag, not `latest`.

Then the maintainer approves the staged version on npmjs.com, with 2FA, and npm publishes it. A staged version is not public. The trusted publisher allows only staging, so the workflow alone cannot publish.

Each step checks first, so a run that failed halfway can run again with **Re-run failed jobs**. The tag and the release come before the stage, because npm cannot stage a version twice.

Only the publish job has `permissions: { contents: write, id-token: write }`, and runs in a GitHub environment named `npm`. The environment can require the maintainer's approval before the job runs, as a last check. Because the first job decides, a push without a new version asks for no approval.

</details>

<details>
<summary>3. Trusted publishing on npm</summary>

Set up once:

1. On npmjs.com, open the package settings for `@method-run/idk-themetron`, then **Trusted publishing**. Add GitHub Actions: the owner `method-run`, the repository `idk-themetron`, the workflow `release.yml`, and the environment `npm`.
2. In the workflow, use npm 11.5.1 or newer. Trusted publishing needs it. Leave the publisher's permission at staging only (the default since September 2026): the workflow runs `npm stage publish`, and the maintainer approves each version.
3. After the first release works, set **Publishing access** to require two-factor authentication and to not allow tokens. Then only the workflow can publish.

</details>

## What stays by hand

- Deciding to release, and the kind of version.
- The contract version, when the contract changed.
- Reviewing and merging the release pull request.

The README's "Publish a new version" steps become these steps, with the old ones kept as a fallback for when CI is down.

## Tasks

- [x] Write `scripts/release-prepare.js`, and add `npm run release:prepare`
- [x] Check the version and the changelog section in CI on release pull requests
- [x] Write `.github/workflows/release.yml`, with the `npm` environment
- [x] Add the trusted publisher on npmjs.com, and make the first release from CI
- [x] Turn off token publishing on npmjs.com
- [x] Update "Publish a new version" in the README
