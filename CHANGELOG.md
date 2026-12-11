---
id: changelog
title: Changelog
summary: What changed in each version of the npm package. The token contract has its own changelog, in the consumers spec.
parent: idk-themetron
kind: reference
order: 9
aliases: [Changelog]
tags: [system/changelog]
---
# Changelog

This file lists the changes to the npm package, `@method-run/idk-themetron`. The token contract has a version of its own, and its own [changelog](./spec/consumers.md#changelog "consumers"). The package version goes up each time the contract version goes up. It can also go up alone, for example for a bug fix or a new export.

Each version has a git tag, such as `v0.2.0`, and a GitHub release with these notes. List new changes under **Unreleased**. At a release, move them under the new version. See "Publish a new version" in the [README](./README.md "idk-themetron").

## Unreleased

- **Components: a table, a tooltip, and a fuller toast.** `tm-table` has rows on the rhythm grid, a muted head, numbers on the right (`tm-num`), stripes (`--striped`), a hover tint (`--hover`), and the action tint for a chosen row. `tm-table-wrap` scrolls a wide table. It resets the capitals and lines that a page's own `th` and `td` rules often set. `tm-tooltip` is a popover that anchors above its trigger with CSS anchor positioning. `tm-toast` gets a title, text, and action and close buttons, and `tm-toasts` stacks several. They read only contract tokens, so the token contract does not change.

## 0.6.0

- **Bootstrap CSS: no stock blue.** The export now sets the parts that Bootstrap colors from Sass: the active item of a list group, a page, a pill, and a menu, the progress bar, checks, the range thumb, and focus rings. They take the theme's primary fill, and a theme class changes them too. Bootstrap still draws the check mark and the switch knob white. The Sass export already did this.
- **Subpath exports.** `@method-run/idk-themetron/engine`, `/export`, and `/contract` each export a part of the root, with types. Each name of the root is in exactly one of them, and the root still exports every name. Additions only: the token contract does not change.
- **Releases come from CI.** `npm run release:prepare -- minor` makes a release pull request: the version, the notes, and the contract files. CI checks that its version is above npm's and has notes. When it is merged, the release workflow publishes the package with provenance, and makes the tag and the GitHub release. The package does not change.
- **A guide for AI agents.** `spec/llms.txt`, in the package and at the site root, says how to theme a site with themetron, in order: the format to build, the rules, the theme names, the looks, the stable tokens, the pairs that pass, and the check. `npm run spec` makes it from the token manifest, so it stays current, and a test checks that it names only real tokens, looks, and formats. The token contract does not change.

## 0.5.1

- **More contrast makes edges and subtle parts stronger, with WCAG 2 too.** In the more-contrast variant, `fg-base-subtle`, `border-base-strong`, `border-base-field`, and `border-action` now pass 4.5:1, not 3:1. WCAG 2 asks 3:1 for parts that are not text at every level, so before, they did not change. APCA already asked more (Lc 60). The token names stay the same: a patch to the contract.
- **Smaller CSS.** `components/looks.min.css` and `components/components.min.css`, exported as `@method-run/idk-themetron/looks.min.css` and `/components.min.css`, are the same CSS without comments or extra whitespace. looks.min.css is about 3 KB gzipped, not 9 KB. `npm run looks` writes them, with no new dependency, and a test fails when they are out of date. `npm run looks:check` also checks a page made from looks.min.css and compact tokens against the readable one, in every state. `toCss(built, { compact: true })` and `--compact` in the CLI (for css, stylesheet, and looks) leave out comments, indents, and blank lines. The first line, which names the token contract, and each `@import` keep their own lines. Additions only: the token contract does not change.
- **Playground: theme helpers (a prototype).** A Set colors wheel above the themes: drag the primary, and a harmony rule moves the secondary and accent themes with it, live, while status themes stay in their own hues. A wheel in each theme's Colors for its action color, gradient, and base. Pairing choices for fonts. A die on each section and on Set colors, and one for a whole theme. Undo and redo. They set ordinary inputs, so the exports do not change.
- **Faster builds.** `buildThemes` keeps each color pair's contrast, so it measures each pair once. A set of seven themes builds in about a third of the time. The output does not change.
- **Playground: new tabs.** The tabs are Preview, Downloads, and Review. Downloads was Tokens. Review has the ramps, with the accessibility audit under them. The old links still open the right tab. In Downloads, the Format list starts with Frameworks, then Themetron CSS, then Other formats, and Copy, with its name, is in a bar above the code.
- **Playground: the framework previews start with Themetron looks, and open.** Downloads starts on Tailwind. A framework format shows and downloads its export with the looks, and **Themetron looks** comes first in the switch. Pick **Colors only** for the colors alone. The preview is open at first.
- **Playground: a round handle on the divider.** Drag it to resize the inputs, or click it to hide or show them. With the inputs hidden, half of it shows at the left edge. On narrow screens, where the output is under the inputs, up and down buttons at the bottom right jump to the top of the inputs, the top of the output, and the bottom of the page.
- **Playground: with All on in the preview, a new child shows at once,** and the preview scrolls to it.
- **Playground: your own photo for the backdrop.** With Photo backdrop on, Upload… uses your own photo, kept in this browser only. "Light and dark apart" gives each mode its own photo and sliders.
- **Playground: no Debug switch in the View menu.** The color-model tools still turn on with a localStorage flag; see `demo/demo.js`.
- **Playground: a menu of theme sets.** The Theme set button opens a menu with a row for each set, with icons to copy or delete it, and New set at the bottom. Beside the button, icons load a set from a file and download the open set.
- **Playground: three sections in each theme.** Colors (base, action, and contrast), Type and icons, and Feel. Animation is Motion, an axis of the spider chart and a slider, between Clear and Play, with three stops: None, Fade, and Move. With None, the Play and Energy feels hide. A link switches the feels between the spider chart and the sliders. New sets start with WCAG 2 and OKHSL, and each switch lists its default first. The contrast notes are shorter.
- **Fix: the Palettes view showed "null"** under the swatch compare bar.

## 0.5.0

Contract 0.5.0.

- **Fix: an inverted card had a double edge.** Its edge took the other mode's `panel-border`, so a dark card on a light page had a light edge between its dark fill and its dark shadow. It shows most with a hard edge and shadow, as in the Brutalist feel. Now an inverted card, dialog, menu, or toast draws its edge in the page's mode, like its shadow. New experimental tokens: `panel-border-normal` and `panel-border-flipped`.
- **Fix: shadcn/ui rounded buttons and fields as panels.** With colors only, they took `--radius`, which is the panel radius. Now the export rounds buttons with the control radius, at each `data-size`, and inputs, text areas, and selects with the field radius. Cards keep `--radius`.
- **Fix: in a pill theme, the daisyUI text area was a pill.** daisyUI rounds `.textarea` with `--radius-field`, which is `full` in a pill theme. Now the export rounds it with the field radius, so it is a rounded box, as with looks.

## 0.4.0

Contract 0.4.0.

- **New: looks.** A look gives your own element the appearance of a themetron part, without its layout: `class="my-button tm-look-fill"`. Nine looks: `fill`, `tint`, `quiet`, `outline`, `ghost`, `surface`, `field`, `gradient-text`, and `ring`, with the theme's shine, gradients, clarity, and states. Three motion looks: `tm-enter-pop`, `tm-enter-arrive`, and `tm-enter-fade`. They play when a part appears or is hidden, with no script. See [Looks](./components/README.md#looks "components").
- **New files:** `components/looks.css` (`@method-run/idk-themetron/looks.css`), and the same looks as Sass mixins (`/looks.scss`) and Tailwind CSS v4 utilities (`/looks.tailwind.css`). `components.css` imports `looks.css`, and the components look the same as before.
- **New export format: `looks`.** The tokens and the looks in one file, in the CLI and the playground. The `stylesheet` format includes the looks.
- **The token manifest lists the looks**, with the tokens that each one reads. Contract 0.4.0.
- **Engine:** `LOOKS`, `looksScss()`, `looksTailwind()`, and `withLooks()`.
- **Playground: preview the Bootstrap CSS export.** In the Tokens view, "Preview on Bootstrap 5.3" shows Bootstrap's stock parts with the export, in both modes.
- **Looks on Bootstrap.** `build --format bootstrap-css --looks` adds the tokens and the looks on Bootstrap's classes: the solid buttons get the fill, `.btn-secondary` the quiet look, the outline buttons the outline, `.btn-link` the ghost, `.card` the surface, and the form fields the field. Each status button wears its status theme. In the playground, pick **Themetron looks** next to the format to see it in the preview and download it. Engine: `toBootstrapCss(built, { looksCss })` and `looksOn()`.
- **Looks on every framework.** `--looks` now works with `tailwind`, `shadcn`, `daisyui`, `bootstrap`, and `mui` too. For `bootstrap` (Sass) and `mui`, it makes a CSS file of looks to load with the colors-only file. Engine: `looksCss` in `toTailwind()`, `toShadcn()`, and `toDaisyui()`, and new `toBootstrapLooks()` and `toMuiLooks()`. See [Looks](./components/README.md#looks "components").
- **Playground: a preview for each framework.** The Tokens view previews Tailwind CSS, shadcn/ui, daisyUI, Bootstrap (Sass and CSS), and Material UI on their own stock parts, with **Colors only** or **Themetron looks**. Each framework compiles in the browser, and loads only when you open its preview. The code shows 15 lines until you expand it, and Copy and Download are icon buttons.
- **Fix: looks on a framework kept some of the framework's state colors.** On Bootstrap, the label and edge took Bootstrap's hover, press, and focus colors, and MUI's focus style removed the focus ring. Now these targets are as specific as the framework's state rules.
- **Fix: a see-through fill showed the button color under it.** Looks and buttons now set `background-color: transparent`, so the page shows through, not the browser's or a framework's button color.
- **The looks are stable.** Within a major version of the contract, each look keeps its class, Sass mixin, Tailwind utility, what it gives, and its states. The tokens that a look reads, and its exact values, can change.
- **Secondary is the quiet button on every framework.** daisyUI's `.btn-secondary` and MUI's secondary buttons had the tint. Now they have the quiet look, and with colors only, the quiet fill. daisyUI's `.btn-soft` keeps the tint.
- **Fix: a pill theme's buttons were not pills on other frameworks.** A control radius was half of themetron's own control height, 18px, and Bootstrap's and MUI's buttons are taller. Now at full roundness, `radius-control`, `-sm`, and `-lg` are `full`, so a control of any height is a pill, also when its label wraps. Fields stay no rounder than half their height, so a text area stays a box.
- **Fix: Bootstrap CSS and MUI rounded buttons and fields as panels.** With colors only, they took `radius-md`. Now buttons take the control radius, and fields the field radius, at each size. shadcn/ui has one `--radius` for every part, so with colors only, its buttons stay rounded as panels. With looks, they are rounded as controls.
- **Fix: a status outline lost its edge in a gradient theme.** In a page with an action gradient, an outline that wears a solid status theme of its own, such as `.btn-outline-danger` or `tm-look-outline theme-danger`, had no edge. Outline badges too.
- **New check: `npm run looks:check`.** In headless Chrome, it checks that the looks on each framework match plain looks, in each state, for a solid and a gradient theme. It takes about 15 seconds, and CI runs it on each pull request. On a failure, CI keeps a contact sheet of the parts.
- **Playground: a Format list in the Tokens view.** The formats are now a dropdown, grouped as Themetron CSS, Frameworks, and Data. Before, the buttons wrapped onto several rows.

## 0.3.0

Contract 0.3.0.

- **Motion now comes from the theme.** Two new feels set it: `playfulness` (Play: sober, calm, casual, fun, giddy) and `energy` (Energy: slow, relaxed, brisk, snappy, zippy). The defaults, casual and brisk, are like the average of the modern web. Bigger parts take a little longer. Playful themes travel farther, grow from smaller, bounce, and stagger lists. See [Motion](./spec/inputs.md#motion "inputs").
- **New input: `animation`.** `none` turns motion off, `fade` keeps fades only, and `move` (the default) lets parts travel. Presets can set it: `brutalist` has none, and `neumorphic` fades. The playground has an Animation section between Icons and Feel.
- **New motion tokens.** Durations by size (`duration-xs` to `duration-lg`; `fast`, `base`, and `slow` stay), a `fade` curve, two springs as CSS `linear()` curves (`ease-pop` and `ease-arrive`, with their own durations), and `motion-distance`, `motion-scale`, `motion-press`, `motion-stagger`, `motion-shake`, `motion-weight`, and `motion-travel`. In DTCG, the springs' terms are in `$extensions.themetron`. See [Tokens](./spec/tokens.md "tokens").
- **The components use the theme's motion.** Dialogs pop, drawers arrive with a spring, and the button press and the switch knob spring back. New helpers: `tm-pop`, `tm-toast`, `tm-stagger`, `tm-shake`, and `tm-tabs-indicator`.
- **Fix: gradient text over photos.** In `tm-over-media`, links, field errors, and the selected tab of a theme with an action gradient showed the halo in place of their letters: pale in light mode, and dark in dark mode. Their halo is now a `drop-shadow()` filter, behind the letters.
- **New color model: `okhsl`.** Set `contrast.model` to `okhsl`, and each grade keeps the key color's share of the most color that fits, with true OKLCH hues. A muted key color gives a muted ramp from light to dark. Contrast does not change: each grade keeps its luminance. The playground shows OKLCH and OKHSL, and HSL only in debug mode or for a theme that uses it. See [Grades and contrast](./spec/grades.md "grades").
- **Playground: import a set.** "Import a set…", under the theme sets, opens an inputs file, such as a download from the Inputs view, as a new set. The open set stays. So a set can move to another browser.

## 0.2.2

Contract 0.2.0, unchanged.

- **Exports name their token contract.** Every export but MUI starts with a line such as `/* Made by themetron, token contract 0.2.0: <manifest URL> */`, so a tool can tell which contract made a theme. DTCG JSON has it in `$extensions.themetron`.
- **New option: `set`.** The theme set's name, such as `"Admin app"`. The first line names it as `admin-app`, and it is the daisyUI theme's name unless `name` sets one. The CLI flag is `--set <name>`.
- **New option: `icons: false`** for `toCss`, and `--no-icons` for the CLI. It leaves out the `@import` of the icon font, for pages without icons, or a site that loads the font itself. The icon tokens stay.
- **New page: [Recipes for common parts](./spec/recipes.md "recipes").** CSS for buttons, badges, cards, fields, and other parts, so that a site takes the theme's feels and not only its colors.

## 0.2.1

Contract 0.2.0, unchanged.

- **Fix: label text shadows over media.** In `tm-over-media`, a button label in a `<span>` took the page's halo instead of the button's own text shadow, so its edge line went away. Elements inside buttons, badges, avatars, and pressed segmented buttons now inherit the part's text shadow.
- **New export: `SEMANTIC_THEMES`.** The child themes that most theme systems have, in the order to add them: `danger`, `warning`, `success`, `info`, and `secondary`. Each has other systems' names for the same job, a suggested color, and its use. See [Theme names to start with](./spec/inputs.md#theme-names-to-start-with "inputs").
- **New icon: `drag_indicator`.** The six-dot grip joins the icons that the CSS loads.

## 0.2.0

Contract 0.2.0.

- **Icons.** A theme's new `icons` input sets the style (sharp, standard, or rounded), the fill, and the line weight of Material Symbols icons. New experimental tokens: `font-icon`, `icon-fill`, and `icon-weight`. The CSS loads the icon font with a second `@import`. Components have a `tm-icon` class.
- **Action gradients.** A theme's `action` input can be a two-color gradient: `{ color, to, solid, angle }`. Fills, tints, text, and edges of the action color use it, at the same grades as the solid tokens, so they pass contrast as the solid tokens do. New experimental tokens for the gradient's ends, `-image` tokens, `action-angle`, and `action-gradient`. Without a gradient, the ends are the solid color.
- See the [contract changelog](./spec/consumers.md#changelog "consumers") for every new token.

## 0.1.0

Contract 0.1.0. The first release.

- **The engine.** `buildThemes` makes a tree of themes from a few inputs: a base color, an action color, fonts, feels, presets, and a contrast standard (WCAG 2, or APCA with the WCAG 2 minimums as a floor). Every text and background pair passes, and an audit lists each pair.
- **Exports.** CSS custom properties, DTCG JSON, Tailwind, shadcn/ui, Bootstrap (Sass and CSS), Material UI, and daisyUI.
- **The CLI.** `npx themetron build` makes the tokens from an inputs file.
- **Components.** `components/components.css`, a set of parts that read only the tokens.
- **The spec.** The token contract, the inputs schema, and the token manifest, with types for TypeScript.
