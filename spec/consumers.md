---
id: consumers
title: Using themetron in a site or library
summary: The contract between themetron and the sites and libraries that use its stylesheets. Which tokens are stable, which color pairs pass, how theme classes and modes work, and how to check a stylesheet. Written so that a tool such as idk-plans can adopt themetron themes with little work.
parent: idk-themetron
kind: reference
order: 3.5
code: [src/manifest.js, bin/themetron.js, spec/tokens.manifest.json]
tags: [system/consumers]
aliases: [Using themetron in a site or library]
---
# Using themetron in a site or library

<!-- idk-plans:progress:start (generated) -->
● 100% (17/17) · 1 dropped
<!-- idk-plans:progress:end -->

> **Status:** contract 0.5.1, released with package 0.5.1. Until 1.0, a minor version can change stable tokens. Each change is listed in the [changelog](#changelog).

A **consumer** is a site, a doc generator, or a component library that reads a themetron stylesheet. This page says what a consumer can depend on, and what it must do. If a consumer follows it, every themetron theme set works with it, and you can change themes without changing the consumer.

The contract is in three files. The code makes them, and a test fails when they differ from the code.

| File | What it holds |
|---|---|
| [`spec/tokens.manifest.json`](./tokens.manifest.json) | Every CSS token: its tier, type, whether it holds both modes, its role, whether it is stable, and what it means. Also the color pairs that pass, the classes and attributes, and the looks. |
| [`spec/inputs.schema.json`](./inputs.schema.json) | The JSON Schema of the inputs. A draft. See [Inputs](./inputs.md "inputs"). |
| [`components/components.css`](../components/components.css) | The reference components. They follow this contract. |
| [`components/looks.css`](../components/looks.css) | The looks: the appearance of the components, for your own elements, such as `tm-look-fill`. Also as Sass mixins and Tailwind utilities. See [Looks](../components/README.md#looks "components"). |

**For AI agents:** [`spec/llms.txt`](./llms.txt) is a short guide to this contract, in order: the format to build, the rules, the theme names, the looks, the stable tokens, the pairs that pass, and the check. `npm run spec` makes it from the manifest. The site serves it at [method-run.github.io/idk-themetron/llms.txt](https://method-run.github.io/idk-themetron/llms.txt).

From the package: `@method-run/idk-themetron/spec/llms.txt`, `@method-run/idk-themetron/spec/tokens.manifest.json`, `@method-run/idk-themetron/spec/inputs.schema.json`, `@method-run/idk-themetron/components.css`, and the looks: `/looks.css`, `/looks.scss`, and `/looks.tailwind.css`. `/components.min.css` and `/looks.min.css` are the same CSS, minified, for sites that serve the files as they are.

The site also publishes them at fixed URLs:

- **Latest:** <https://method-run.github.io/idk-themetron/schema/tokens.manifest.json> and <https://method-run.github.io/idk-themetron/schema/inputs.schema.json>. These always hold the files from `main`.
- **One released version:** put the contract version in the path, such as `https://method-run.github.io/idk-themetron/schema/0.1.0/inputs.schema.json`. Use this URL to pin a version. These files never change. A version gets its folder when it is released. Contracts 0.1.0 and 0.2.0 have one.

Each schema's URL is also its `$id`. The repository keeps each released version's files in `spec/versions/`.

## The rules

1. **Load the theme stylesheet, then your own.** The theme stylesheet holds only custom properties, the mode rules, and a font `@import`. It does not style elements. `toCss(built, { compact: true })`, or `--compact` in the CLI, makes it without comments, indents, or blank lines. Its first line, which names the token contract, and each `@import` still have their own lines.
2. **Read tokens only with `var()`.** Do not define a `--tm-*` property yourself. The theme rules would fight yours.
3. **Read stable tokens.** Experimental tokens can change in any version. If you read one, give it a fallback: `var(--tm-glow-action, transparent)`.
4. **Take colors from semantic tokens when one fits.** Semantic tokens such as `--tm-fg-base` hold both modes and pass contrast. A ramp grade such as `--tm-base-90` is stable too, but it holds one value for both modes, and you must check its pairs yourself with the `gap-*` tokens. See [Grades and contrast](./grades.md "grades").
5. **Choose a role for each part.** Use the action role (`*-action`) for parts that you act on, or that show their state: links, primary buttons, checks, selected tabs. Use the base role for everything else. The theme chooses the colors. See [Roles](#roles).
6. **Use only the pairs that pass.** Put a text token only on a background that the pair table lists for it. See [Pairs that pass](#pairs-that-pass).
7. **Change color with theme classes.** Put `class="theme-success"` on the element, and read the normal tokens inside it. Do not read a theme's colors from outside its class. Put one theme class on an element.
8. **Leave the mode to the stylesheet.** Do not set `color-scheme` on a theme class. Use `data-tm-mode` to force a mode, and `tm-invert` to flip one.
9. **Work without a theme.** A theme class that the theme set does not define does nothing, so the element keeps the colors around it. A site with no themetron stylesheet at all can work too, with fallbacks: `var(--tm-bg-canvas, Canvas)`.

## Stable tokens

The manifest marks each token `stable` or `experimental`. These groups are stable:

| Group | Tokens | Type |
|---|---|---|
| Backgrounds | `bg-canvas`, `bg-surface`, `bg-sunken`, `bg-field` | color, both modes |
| Text | `fg-base`, `fg-base-muted`, `fg-base-subtle` | color, both modes |
| Borders | `border-base`, `border-base-strong`, `border-base-field`, `border-focus` | color, both modes |
| Ramp grades | `base-0` … `base-100`, `action-0` … `action-100`: 21 grades each, 5 apart | color, one value |
| Gaps | `gap-text`, `gap-large`, `gap-ui`: the grade distance that each use needs | number |
| Shadows | `elevation-1`, `elevation-2`, `elevation-3`, `elevation-inset`, `elevation-field` | shadow, both modes |
| Fonts | `font-body`, `font-heading`, `font-mono`, `font-size-*`, `font-weight-*` | font family, dimension, number |
| Rhythm | `rhythm`, `leading-*`, `leading-tight-*`, `space-*` | dimension |
| Controls | `control-height`, `control-height-sm`, `control-height-lg`, `control-padding-x`, `control-padding-y` | dimension |
| Shape | `radius-*`, `border-width`, `focus-width` | dimension |

Each name has the prefix `--tm-` in CSS. The font size, leading, and space scales are `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, and `3xl`. The manifest has the full list, and what each color is for.

Experimental tokens include the action set (`fg-action`, `border-action`, the `fill`, `tint`, `on-fill`, and `on-tint` tokens of both roles, the exact button's tokens, and `base-key` and `action-key`), the heading colors (`fg-base-heading-*`), motion (`duration-*`, `ease-*`), `line-height-*`, the gloss, `highlight-*`, `glow-*`, `text-shadow-*`, and `shine-*` tokens, `text-halo`, the panel tokens, `lift`, and the opacity tokens (`fill-alpha`, `tint-alpha`, `field-alpha`, and their twins). The reference components use some of them, because they ship with themetron and change with it.

The looks are stable too, under `looks` in the manifest: within a major version, each look keeps its class, Sass mixin, Tailwind utility, what it gives, and its states. A look reads experimental tokens, but it ships with them, so a site that uses a look does not read them itself. See [Looks](../components/README.md#looks "components").

<details>
<summary>Why the fills and tints are experimental</summary>

The names and the jobs of the fill and tint tokens can change when colors for each part of a control come. See the [Components](../components/README.md "components") tasks. Until then, read them with a fallback, such as `var(--tm-fg-action, LinkText)`. The pairs below still pass, and the test suite still checks them.

</details>

## Pairs that pass

These pairs pass the theme's contrast setting, in both modes and in every theme. The action, fill, and tint tokens in them are experimental, but while a token exists, its pairs pass. The test suite checks them for every preset, contrast setting, and label color. "Text" passes for body text (4.5:1 in WCAG 2 at the standard level). "UI" passes for controls and their edges (3:1 in WCAG 2 at the standard level, and 4.5:1 at the enhanced level).

| Foreground | On | Passes for |
|---|---|---|
| `fg-base`, `fg-base-muted`, `fg-action` | `bg-canvas`, `bg-surface`, `bg-sunken`, `bg-field` | text |
| `fg-base-subtle`, `border-base-strong`, `border-base-field`, `border-action` | `bg-canvas`, `bg-surface`, `bg-sunken`, `bg-field` | UI |
| `fill-action` | `bg-canvas` | UI: a solid button's shape shows on the page |
| `on-fill-action`, `on-fill-action-hover` | `fill-action`, `fill-action-hover` (each label on its own state) | text |
| `on-fill-quiet`, `on-fill-quiet-hover` | `fill-quiet`, `fill-quiet-hover` | text |
| `on-tint-base`, `on-tint-action`, and their `-hover` forms | `tint-base`, `tint-action`, and their `-hover` forms (each label on its own role and state) | text |

Other pairs can pass, but the contract does not promise it. `border-base` is decoration: it can be too faint for a control's edge. The exact button's pair (`on-fill-action-exact` on `fill-action-exact`) is the one checked pair without a promise: it uses the key color exactly, and a mid-tone key color has no partner that passes every setting. The audit marks it "warn" where it misses. The `*-active` fills show for a moment while you press, so their pairs are not promised: the audit warns where a label has no room left to follow its fill.

The pairs are in the manifest as `pairs`, so a tool can check its own pairs.

## Roles

Each theme has a color for each of two roles. A component chooses the role, and the theme chooses the color.

| Role | For | Tokens |
|---|---|---|
| **Base** | Backgrounds, body text, borders, and quiet controls, such as a secondary button or a tag | `bg-*`, `fg-base*`, `border-base*`, `fill-quiet*`, `tint-base*` |
| **Action** | Parts that you act on, or that show their state: links, primary buttons, checks, switches, selected tabs, focus rings | `fg-action`, `border-action`, `border-focus`, `fill-action*`, `tint-action*` |

In a gray theme with a blue action color, links and primary buttons are blue, and everything else is gray. In a theme that sets one color for both roles, such as a danger theme, everything is that color: a pink box, dark red text, a red link, and a red button.

<details>
<summary>Why roles, and not single tokens or elements</summary>

- **Not single tokens.** If a part takes one token, such as `fill`, from another theme, it breaks that token's pairs: the engine chose the label for a different fill.
- **Not elements.** Tokens by element, such as `link` or `button`, would put the list of components in the contract.
- **Roles.** A role is the smallest group that keeps its pairs together. The component chooses the role.

</details>

## Theme classes and theme names

Each theme in the tree is a class, `theme-<name>`. The root theme, `default`, is also on `:root`. Custom properties inherit, so the nearest theme class around an element wins. Each theme class sets every token, from the theme's place in the tree, so a theme looks the same in any section of a page.

themetron has no built-in theme names. A consumer chooses the names it uses, says so in its docs, and keeps working when a name is missing. Use these names when they fit, so that one theme set works with many consumers:

| Name | Use |
|---|---|
| `default` | Everything. Always present. |
| `success` | Done, passed, saved |
| `warning` | In progress, needs attention |
| `danger` | Blocked, failed, destructive actions |
| `info` | Notes and highlights |

<details>
<summary>Why a theme's colors come only from inside its class</summary>

A theme class sets the normal token names, such as `--tm-fg-action`, on its element. So the success color is `--tm-fg-action` inside `class="theme-success"`, and there is no `--tm-success-text` at the top level.

This keeps one set of names for every theme, so a component that reads `--tm-fill-action` works in every theme with no changes.

To show a status color in a small part, such as a dot or a badge, put the class on that part:

```html
<span class="status theme-success">Done</span>
```

```css
.status { color: var(--tm-fg-action, currentColor); }
```

</details>

## More contrast

Every theme ships a more-contrast variant at the enhanced level, with the same token names. The reader's `prefers-contrast: more` setting turns it on. A switch on the page uses `data-tm-contrast="more"` or `"base"` on `<html>`. A consumer needs to do nothing else. A consumer must not read a different token for more contrast. The tokens already change: text, edges, and subtle parts get stronger, unless they already pass the enhanced level.

## Light and dark mode

Every color token holds both modes, with `light-dark()`. The browser picks one from the `color-scheme` where the token is used.

- `:root` gets `color-scheme: light dark`, so a page follows the system setting.
- `data-tm-mode="light"` or `"dark"` on an element forces that mode on it and everything in it. Put it on `<html>` for a mode switch.
- `class="tm-invert"` shows an element, and everything in it, in the other mode. Use it for chrome, such as a dark sidebar beside light content. An invert inside an invert is not supported. One exception in the reference components: a button with `tm-invert` stays in the page's mode and exchanges its fill and label, so it reads as the same button turned inside out (a white button with an action-colored label in light mode). For the exact button that is the same as the other mode's button. Quiet and soft buttons are not meant to be inverted.

A consumer must not set `color-scheme` on a theme class, or on an element that holds theme classes, except through these selectors.

## Shine

The stylesheet defines one shine gradient, `--tm-shine-image`, on every element. Each element builds it from four colors that it sets itself. To give a part the theme's shine:

```css
.my-chip[aria-selected="true"] {
  --tm-shine-rim: var(--tm-gloss-action-rim);
  --tm-shine-top: var(--tm-gloss-action-top);
  --tm-shine-shadow: var(--tm-gloss-action-shadow);
  --tm-shine-bottom: var(--tm-gloss-action-bottom);
  background: var(--tm-shine-image), var(--tm-fill-action);
}
```

- Use the gloss grades of the part's fill: `gloss-action-rim` on an action fill, `gloss-tint-<role>-rim` on a tint, and so on. Tints have grades for each state, such as `gloss-tint-action-hover-rim`. Action fills, quiet buttons, and exact buttons have resting grades only.
- The four colors are registered with `@property`, so add them to the part's `transition` and the shine fades with the fill.
- The opacity is `--tm-shininess`, times `--tm-shine-strength` (1 unless you set it; tints look right at 0.5). At shininess 0 the gradient is clear.
- An element that sets no colors has a clear gradient. Children inherit the colors, so a nested part sets its own.
- The reference buttons do not paint `shine-image`. They shade their top and bottom with filters that the `shine-backdrop-*`, `shine-filter-*`, and `shine-paint` tokens pick. See [Components](../components/README.md "components").

For a whole part, such as a button, a badge, or a card, see [Recipes for common parts](./recipes.md "recipes"). They show how a part takes each feel, not only the colors.

## Fonts

The theme stylesheet starts with an `@import` from Google Fonts when a theme names a web font. A font with its own `src` files gets `@font-face` rules instead. The functions `fontImport()` and `fontFaces()` give the same import URL and rules, if you write your own stylesheet. Read the fonts with `var(--tm-font-body)`, `var(--tm-font-heading)`, and `var(--tm-font-mono)`. Each one ends with a CSS generic family, so text shows before the font loads, and without it.

## Check a stylesheet

`themetron check` lists the tokens that a stylesheet reads. It ignores token definitions, so you can run it on a file that holds the theme too.

```sh
npx themetron check site.css            # fails on tokens that the contract does not have
npx themetron check site.css --strict   # also fails on experimental tokens
```

Add `--prefix <p>` for CSS made with another prefix. An unknown flag stops the command. From code, `checkCss(css)` in `src/manifest.js` returns the same lists.

## A worked example: idk-plans

idk-plans makes doc sites with its own variables. This is a mapping that follows the contract. On idk-plans' `site.css`, `themetron check` gives 42 stable tokens, 48 experimental, and 0 unknown. Most of the experimental tokens are ones that the looks read, such as the fills, the shine, and the motion. In the table, `fg-action` and `tint-action` are experimental, and each has a fallback.

| idk-plans variable | themetron token | Notes |
|---|---|---|
| `--bg` | `--tm-bg-canvas` | |
| `--bg-raised` | `--tm-bg-surface` | |
| `--bg-sunken` | `--tm-bg-sunken` | |
| `--text` | `--tm-fg-base` | |
| `--text-muted` | `--tm-fg-base-muted` | |
| `--text-faint` | `--tm-fg-base-subtle` | Passes for UI only. idk-plans uses it only for parts that are not text: the tree twisty, the task checkboxes and check marks, and the fallback for `--border-strong`. Its text uses `--text-muted`. |
| `--border` | `--tm-border-base` | |
| `--accent` | `--tm-fg-action` | |
| `--accent-soft` | `--tm-tint-action` | |
| `--radius` | `--tm-radius-md` | |
| `--font`, `--mono` | `--tm-font-body`, `--tm-font-mono` | Headings: `--tm-font-heading`. |
| `--done`, `--doing`, `--blocked` | `--tm-fg-action`, inside `theme-success`, `theme-warning`, and `theme-danger` | Put the class on the status element. See [Theme classes and theme names](#theme-classes-and-theme-names). |
| `--todo` | `--tm-border-base-strong` | |

For a dark sidebar beside light content, put `tm-invert` on the sidebar. In dark mode, the sidebar turns light, so a site that wants it dark in both modes uses `data-tm-mode="dark"` on the sidebar instead.

This mapping gives the theme's colors and fonts. For its feels, such as roundness, depth, and clarity, the site's parts also follow the [recipes](./recipes.md "recipes"). To make this easier, see [Plan: make themes easier to use](../docs/plan-consumers.md "plan-consumers").

Map the variables with fallbacks, so the site still works without a theme:

```css
:root {
  --bg: var(--tm-bg-canvas, #fff);
  --text: var(--tm-fg-base, #1b1d22);
  --accent: var(--tm-fg-action, #0b57d0);
}
```

## Versions

The contract has its own version, `contract` in the manifest. It is not the package version.

- **Major:** a stable token is removed or renamed, or its type or meaning changes. Before 1.0, a minor version can do this too.
- **Minor:** a token is added, or an experimental token becomes stable.
- **Patch:** values change, but the names, types, and meanings stay the same. For example, better grades or new feels.

The package version goes up each time the contract version goes up, by at least as much. A breaking change to the contract is a breaking change to the package. The package can also go up alone, for example for a bug fix or a new export.

Change the versions only when you publish: a release, or an alpha. Until then, list the changes under **Unreleased** in the changelog.

An alpha is a test version of the next release, such as `0.2.0-alpha.1`. It goes to npm under the `next` tag, so `npm install` still gets the last release. An alpha makes no promise: the next alpha can break it. `spec/versions/` keeps a copy of each release only, never of an alpha.

The breaking part of a version is the major version from 1.0. Before 1.0, it is the minor version: `0.1`.

A test compares the stable tokens with the newest release in `spec/versions/`. It fails when a stable token from that release went away and the breaking part of the version stays the same. `npm run spec:release` does the same check. Before the first release, nothing is checked. To remove or rename a stable token after a release:

1. Raise `CONTRACT_VERSION` in `src/manifest.js` past the breaking part of the newest release, for example from `0.1.0` to `0.2.0`. Do this once for each release, even when you remove more tokens.
2. List the change under **Unreleased** in the changelog.

Release with `npm run release:prepare`. It makes a release pull request, and the release workflow publishes the package when you merge it. See "Publish a new version" in the [README](../README.md "idk-themetron").

- **A release:** `npm run release:prepare -- minor`, or `-- 0.2.0` after alphas. If the contract changed since its release, or it is still an alpha, add the new contract version: `--contract 0.2.0`. The script sets `CONTRACT_VERSION`, gives the `- **Unreleased:**` contract note the new version, and `npm run spec:release` copies the contract files to `spec/versions/<contract version>/`.
- **An alpha:** `npm run release:prepare -- preminor` for the first alpha of the next minor, and `-- prerelease` for the next ones. If the contract changed since the last release or alpha, add an alpha contract version, such as `--contract 0.2.0-alpha.0`. The contract notes stay under **Unreleased** until the release, and `spec/versions/` gets no copy.

`npm run spec:release` stops when:

- The files of a released version would change. Then the contract changed since that release, and it needs a new version.
- The package is an alpha, and the contract has a new version that is not an alpha. Give the contract the alpha version too.
- The package is a release, and the contract is still an alpha.

## Changelog

This is the changelog of the token contract. The npm package has its own: [CHANGELOG.md](../CHANGELOG.md "changelog").

- **0.5.1:** in the more-contrast variant, the UI tokens get stronger with WCAG 2 too: `fg-base-subtle`, `border-base-strong`, `border-base-field`, and `border-action` now pass 4.5:1 there, not 3:1. WCAG 2 asks 3:1 for non-text parts at every level, so before, these tokens did not change under more contrast. `gap-ui` at the enhanced level is 50, not 40. Values only, so a patch version.
- **0.5.0:** new experimental tokens `panel-border-normal` and `panel-border-flipped`: twins of `panel-border` for `tm-invert`, as `elevation-1` to `-3` have. An inverted card draws its edge in the page's mode, like its shadow. Additions only, so a minor version.
- **0.4.0:** the manifest lists the looks under `looks`: each look's class, what it gives, its states, the components that wear it, its Sass mixin and Tailwind utility, and the tokens it reads. The looks are stable: within a major version, each look keeps its class, Sass mixin, Tailwind utility, what it gives, and its states. The tokens that a look reads, and its exact values, can change. At full roundness, the control radii are now `full` (9999px), so a control of any height is a pill. Below full roundness, they are the same. Additions and new values, so a minor version.
- **0.3.0:** a new color model, `okhsl`, for `contrast.model` in the inputs. New inputs: the `playfulness` and `energy` feels, and `animation` (`none`, `fade`, or `move`). New experimental motion tokens: `duration-xs`, `-sm`, `-md`, and `-lg`, `ease-fade`, the springs `ease-pop` and `ease-arrive` (CSS `linear()` curves) with `duration-pop-*` and `duration-arrive-*`, and `motion-distance`, `-scale`, `-press`, `-stagger`, `-shake`, `-weight`, and `-travel`. Durations and curves now change with the theme. Additions only, so a minor version.
- **0.2.0:** icons and action gradients, in package 0.2.0. New experimental tokens `font-icon`, `icon-fill`, and `icon-weight`, for Material Symbols icons. A theme's new `icons` input sets them. The CSS loads the icon font with a second `@import`. New experimental tokens for the action gradient, which a theme's `action` input can now set: `action-angle`, the `-from` and `-to` ends of each `fill-action`, `fill-action-exact`, and `tint-action` state, and an `-image` for each. Without a gradient, the ends are the solid color. Themes with a gradient also have the ramps `action-from-*` and `action-to-*`. Action text, edges, and labels on tints have ends too: `fg-action-from` and `-to`, `border-action-from` and `-to`, and `on-tint-action-from` and `-to` for each state. `action-gradient` is `on` or `off`, for a style query.
- **0.1.0:** the first contract, in package 0.1.0.

The contract started again at 0.1.0. The versions before it were drafts, and no one used them. Their notes are in the git history of this file.

## Tasks

- [x] A token manifest made from the code, with a test that keeps it current
- [x] The color pairs that pass, in the manifest, with a test for every preset
- [x] `themetron check`, for consumers
- [x] A test that fails when a stable token goes away and the major version stays the same
- [x] Publish the manifest and the schema at a fixed URL, so `$schema` links work in editors
- [x] Change idk-plans to read themetron tokens, with the mapping above
