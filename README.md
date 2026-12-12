# idk-themetron

<!-- idk-plans:progress:start (generated) -->
● 100% (42/42) · 10 deferred · 9 dropped
<!-- idk-plans:progress:end -->

idk-themetron (themetron for short) makes design-token themes from a few inputs that people understand: a base color, an action color (one color, or a two-color gradient), fonts, icons, and "feels" such as roundness, depth, and shininess. Themes form a tree: a child, such as a danger theme, changes a few settings of its parent. Every text and background pair in the theme passes the contrast standard that you choose: WCAG 2, or APCA with the WCAG 2 minimums as a floor.

- **For:** people who make a site and want a theme with character, without hand-tuning hundreds of tokens.
- **For:** component libraries and theming tools. A library that reads the [Token spec](./spec/tokens.md "tokens") works with every theme that themetron makes. [Using themetron in a site or library](./spec/consumers.md "consumers") is the contract for sites and libraries.
- **Status:** 0.2 draft. The input format and the token names can change.
- **AI use:** this project was made with the help of an AI coding assistant (Claude). AI wrote much of the code and the docs. Themetron itself does not use AI.

```mermaid
flowchart LR
  you([You]) -->|choose| inputs[Inputs: a tree of themes, each with a color, fonts, icons, feels, contrast]
  inputs --> engine[Engine]
  engine -->|makes| tokens[(Tokens: CSS, DTCG JSON, Tailwind)]
  tokens --> components[Components]
  tokens --> other[Other libraries]
  playground[Playground] -->|edits| inputs
  playground -->|shows| components
```

<!-- idk-plans:zoom:start (generated) -->
Zoom in: [Inputs](./spec/inputs.md "inputs") · [Engine](./src/README.md "engine") · [Tokens](./spec/tokens.md "tokens") · [Components](./components/README.md "components") · [Playground](./demo/README.md "playground")
<!-- idk-plans:zoom:end -->

## Install

```sh
npm install @method-run/idk-themetron
```

Use it from code:

```js
import { buildThemes, toCss } from '@method-run/idk-themetron';

const built = buildThemes({
  themes: {
    default: { color: '#2456e8', font: 'Figtree', headingFont: 'Fraunces', preset: 'glossy' },
    danger: { parent: 'default', color: '#d6336c' },
    airy: { parent: 'default', feel: { spaciousness: 'relaxed', roundness: 'pill' } },
  },
});
const css = toCss(built);   // one rule for each theme: :root and .theme-default, .theme-danger, .theme-airy
const small = toCss(built, { compact: true });   // the same CSS, without comments, indents, or blank lines
```

Then add the components stylesheet, and put `class="tm-theme"` on the element that holds your page. `class="theme-danger"` on a part, or around it, gives it the danger theme. With a bundler, import the stylesheet from the package:

```js
import '@method-run/idk-themetron/components.css';
```

To give your own elements the look of themetron's parts, without their layout, add a look instead, such as `class="my-button tm-look-fill"`. Import `@method-run/idk-themetron/looks.css`, or use the Sass mixins (`/looks.scss`) or Tailwind utilities (`/looks.tailwind.css`). See [Looks](./components/README.md#looks "components").

To serve smaller files, use `/components.min.css` and `/looks.min.css`. They are the same CSS, without comments or extra whitespace: looks.min.css is about 3 KB gzipped, not 9 KB. components.min.css imports looks.min.css. In the CLI, `--compact` does the same for the css, stylesheet, and looks formats.

To import only one part, use its subpath. Each name is in the root and in one subpath:

- `@method-run/idk-themetron/engine`: `buildThemes`, the inputs and their checks, the palettes, the contrast functions, and motion.
- `@method-run/idk-themetron/export`: `toCss` and the other formats, and the looks.
- `@method-run/idk-themetron/contract`: the contract version, `tokenManifest`, and `inputsSchema`.

Themetron is one package. A part gets a package of its own only when it needs a dependency that other users must not get, such as a Vite plugin or React components.

The package has TypeScript types for the public functions and for the inputs, such as `Inputs` and `ThemeInput`. It also has the contract files: `@method-run/idk-themetron/spec/tokens.manifest.json` and `@method-run/idk-themetron/spec/inputs.schema.json`, and a guide for AI agents, `/spec/llms.txt`, also at [method-run.github.io/idk-themetron/llms.txt](https://method-run.github.io/idk-themetron/llms.txt). The engine has no dependencies. It runs in Node 20 or later, and in browsers.

## Work on themetron

```sh
npm install
npm run dev         # the playground on the Vite dev server, at http://localhost:4321/
npm run build       # the docs and the playground as one static site, in _site/
npm run preview     # serve the built site, at http://localhost:4321/
npm run plans:preview  # build, then serve: the plans site at /, the playground at /play/
npm test
npm run spec        # write spec/tokens.manifest.json, spec/inputs.schema.json, and spec/llms.txt from the code
npx themetron build inputs.json --format css --out tokens.css  # make the tokens from an inputs file
npm run looks       # write the Sass, Tailwind, and minified forms of the looks and components
npx themetron check site.css  # list the themetron tokens that a stylesheet reads
```

Turn on the git hooks once: `git config core.hooksPath .githooks`. Before a commit, the hook runs `idk-plans fix` and adds the files that it changed. Before a push, it runs `idk-plans check` and the tests. CI runs all the checks on each pull request, and again in the merge queue, on the pull request rebased onto main. A pull request lands only if that result passes.

<details>
<summary>Publish a new version (for the maintainer)</summary>

A release is a pull request. When it lands, `.github/workflows/release.yml` makes the tag and the GitHub release, and stages the version on npm. You approve the staged version, and npm publishes it. So each package comes from a reviewed commit on GitHub, with provenance, and no npm token can expire or leak.

```mermaid
flowchart LR
  prep["npm run release:prepare -- minor"] --> pr["Release PR: version and notes"]
  pr -->|merge queue| main[main]
  main --> check{"Tag for this version?"}
  check -->|yes| stop[Nothing to do]
  check -->|no| test["Test and pack"]
  test --> tag["Tag and GitHub release"]
  tag --> stage["npm stage publish, with provenance"]
  stage -->|you approve, with 2FA| npm[Published on npm]
```

You decide when to release, the kind of version, and the contract version when the contract changed. The rest is the script and the workflow.

1. List the changes under **Unreleased** in [CHANGELOG.md](./CHANGELOG.md "changelog"). If the token contract changed, list its changes as a `- **Unreleased:**` note in the [contract changelog](./spec/consumers.md#changelog "consumers") too.
2. On main, with no changes, run `npm run release:prepare -- minor`. Use `patch`, `minor`, `major`, `prerelease` (the next alpha), `preminor` (the first alpha of the next minor), or a version such as `0.6.0`.
   - If the contract changed since its release, the script stops before it changes anything. Pick the new contract version (see [Versions](./spec/consumers.md#versions "consumers")), and add it: `npm run release:prepare -- minor --contract 0.6.0`.
   - The script makes the branch `release/<version>`, sets the version, moves the notes under it, makes the spec and the examples, copies a released contract to `spec/versions/`, and runs the tests and the docs check. Then it commits, pushes, and opens the pull request, with the notes as its body.
   - Add `--no-push` to stop after the commit and look at it first.
3. Review the pull request. CI checks that the version is above every version on npm, and that `CHANGELOG.md` has its notes.
4. Merge it, with **Merge when ready**. The merge queue runs the checks again, and then the release workflow tests the package, makes the tag and the GitHub release, and stages the version on npm, with provenance. An alpha goes to the `next` dist-tag, and its GitHub release is a pre-release. If the `npm` environment asks for approval, approve the run in the Actions tab.
5. Approve the staged version on npmjs.com, with 2FA. Or run `npm stage list @method-run/idk-themetron`, then `npm stage approve <id>`. Until you approve it, the version is not public. The run's summary shows a reminder.

If a step of the workflow fails, fix the cause, and click **Re-run failed jobs** on that run. Each step checks first, so it does not tag or stage twice. A new run does not help: the tag exists, so it finds nothing to do.

<details>
<summary>The settings that this depends on</summary>

- **npmjs.com, Trusted publishing:** GitHub Actions, with the owner `method-run`, the repository `idk-themetron`, the workflow `release.yml`, and the environment `npm`. Its permission is staging only, npm's default since September 2026: the workflow can stage a version, and only you can publish it.
- **npmjs.com, Publishing access:** two-factor authentication required, and tokens not allowed.
- **GitHub, the `npm` environment:** the publish job runs in it. Give it a required reviewer to approve each run as well. Only that job has `contents: write` and `id-token: write`.
- **GitHub, the "Main" ruleset:** pull requests only, rebase only, the six CI checks, and the merge queue. Repository admins can bypass it.
- **The workflow** installs the newest npm 11, for trusted publishing and `npm stage`.

</details>

**When CI is down,** publish by hand from a clean main, as a repository admin, because the ruleset blocks direct pushes to main: run steps 1 and 2 with `--no-push`, then `git switch main && git merge --ff-only release/<version>`, `npm publish`, `git tag -a v<version> -m v<version>`, `git push --follow-tags`, and `gh release create v<version> --title v<version> --notes "$(npm run -s release:notes)"`. For an alpha, add `--tag next` to `npm publish` and `--prerelease` to `gh release create`. With trusted publishing only, `npm publish` from a laptop fails: first allow tokens again in the package settings on npmjs.com.

</details>

## Parts

<!-- idk-plans:children:start (generated) -->
- [How it works](./docs/how-it-works.md "how-it-works"): What themetron does with your inputs, step by step, from a tree of themes to CSS that components read. The engine is deterministic, and it uses no network.
- [Inputs](./spec/inputs.md "inputs"): A theme set is a tree of themes. Each theme has a base color and an action color, and the root theme also has a font. Each child theme changes some fields of its parent and takes the rest from it. ● 100% (6/6) · 7 deferred · 4 dropped
- [Tokens](./spec/tokens.md "tokens"): The design tokens that themetron makes, their names, and their formats. Each theme in the tree becomes one CSS rule. A component library that reads only these tokens works with every themetron theme. ● 100% (11/11) · 3 deferred · 1 dropped
- [Using themetron in a site or library](./spec/consumers.md "consumers"): The contract between themetron and the sites and libraries that use its stylesheets. Which tokens are stable, which color pairs pass, how theme classes and modes work, and how to check a stylesheet. Written so that a tool such as idk-plans can adopt themetron themes with little work. ● 100% (6/6)
- [Components](./components/README.md "components"): A small CSS component library that reads only themetron tokens. It shows how each feel changes real parts, such as buttons, fields, and cards. ● 100% (4/4) · 4 dropped
- [Examples](./examples/README.md "examples"): A small theme tree, and the file that each pipeline level makes from it, up to a page that reads the tokens. Each level names its spec.
- [Engine](./src/README.md "engine"): The JavaScript that turns inputs into a theme, and a theme into CSS, DTCG JSON, Tailwind, or the theme formats of UI libraries. It has no dependencies and runs in Node and in browsers. ● 100% (1/1)
- [Playground](./demo/README.md "playground"): A web page where you change the inputs and see the components, palettes, tokens, and contrast audit change at once, in light and dark mode. ● 100% (8/8)
- [Changelog](./CHANGELOG.md "changelog"): What changed in each version of the npm package. The token contract has its own changelog, in the consumers spec.
<!-- idk-plans:children:end -->

## Tasks

- [x] Read the two older projects, and plan how to join them
- [x] Write the first specs: inputs, tokens, grades, and components
- [x] Make a playground that shows the theme change as you change the inputs
- [x] Publish the repository: [github.com/method-run/idk-themetron](https://github.com/method-run/idk-themetron)
- [x] Publish the package on npm: [@method-run/idk-themetron](https://www.npmjs.com/package/@method-run/idk-themetron)
- [x] Host the playground: [method-run.github.io/idk-themetron](https://method-run.github.io/idk-themetron/), built by GitHub Pages on each push to main
