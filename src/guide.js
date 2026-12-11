// The agent guide, llms.txt: how to theme a site with themetron, in order, for an AI agent or a
// person in a hurry. It is made from the token manifest, so its tokens, looks, and pairs stay
// current. `npm run spec` writes it to spec/llms.txt, and the site serves it at its root.
import { SEMANTIC_THEMES } from './inputs.js';

const SITE = 'https://method-run.github.io/idk-themetron/';
const REPO = 'https://github.com/method-run/idk-themetron/blob/main/';

// Which build format to use, by kind of site. Each is a format of `themetron build`.
export const GUIDE_FORMATS = [
  ['Plain CSS, or any site', 'css', 'The tokens, one rule for each theme. Add the looks or the components for parts.'],
  ['A site with no parts of its own', 'stylesheet', 'The tokens and the components in one file.'],
  ['A site with its own parts', 'looks', 'The tokens and the tm-look-* classes in one file.'],
  ['Tailwind CSS v4', 'tailwind', 'A Tailwind theme. Add the css format too, or use --looks.'],
  ['shadcn/ui', 'shadcn', "Variables for globals.css. Use --looks for themetron's look on its parts."],
  ['daisyUI 5', 'daisyui', 'Light and dark daisyUI themes. Add the css format too, or use --looks.'],
  ['Bootstrap 5.3, compiled CSS', 'bootstrap-css', 'CSS variables to load after bootstrap.css.'],
  ['Bootstrap 5, Sass', 'bootstrap', 'Sass variables to import before Bootstrap.'],
  ['Material UI v6 or later', 'mui', 'A theme for createTheme(), as JSON.'],
  ['Design tools', 'dtcg', 'Design Tokens Community Group JSON.'],
];

// A small inputs file for step 1. A test builds it.
export const GUIDE_INPUTS = {
  version: 2,
  themes: {
    default: { base: '#6b7280', action: '#2456e8', font: 'Figtree', preset: 'glossy' },
    danger: { parent: 'default', color: '#d6336c' },
  },
};

const code = (names) => names.map((name) => `\`${name}\``).join(', ');

export function agentGuide(manifest) {
  const { prefix, contract, tokens, pairs, looks = {} } = manifest;
  const v = (name) => `--${prefix}-${name}`;
  const stable = (tier) => Object.keys(tokens).filter((name) => tokens[name].stability === 'stable' && tokens[name].tier === tier);
  const grades = stable('primitive').filter((name) => /^(base|action)-\d+$/.test(name));
  const lines = [
    '# themetron',
    '',
    '> Make an accessible design-token theme from a few inputs: colors, a font, and feels. themetron makes CSS custom properties for each theme in light and dark mode, and checks that their color pairs pass contrast. This guide says how to theme a site with it, in order.',
    '',
    `Token contract ${contract}. Made from the token manifest by \`npm run spec\`. Do not edit.`,
    '',
    '## 1. Make the theme',
    '',
    'Write an inputs file, such as `inputs.json`, or make one in the playground and download it. Each theme is a class. A child theme takes its parent\'s fields, and changes some:',
    '',
    '```json',
    JSON.stringify(GUIDE_INPUTS, null, 2),
    '```',
    '',
    'Then build the format for your site:',
    '',
    '```sh',
    'npm install @method-run/idk-themetron',
    'npx themetron build inputs.json --format css --out theme.css',
    '```',
    '',
    '| Site | Format | What you get |',
    '|---|---|---|',
    ...GUIDE_FORMATS.map(([site, format, what]) => `| ${site} | \`${format}\` | ${what} |`),
    '',
    'From code: `import { buildThemes, toCss } from \'@method-run/idk-themetron\'`, then `toCss(buildThemes(inputs))`.',
    '',
    '## 2. Follow the rules',
    '',
    '1. Load the theme stylesheet, then your own.',
    `2. Read tokens only with \`var()\`. Do not set a \`--${prefix}-*\` property yourself.`,
    `3. Read stable tokens. Give an experimental token a fallback: \`var(${v('glow-action')}, transparent)\`.`,
    `4. Take colors from semantic tokens, such as \`${v('fg-base')}\`. They hold both modes and pass contrast.`,
    '5. Use the action role (`*-action`) for parts that you act on, or that show a state. Use the base role for the rest.',
    '6. Put a text token only on a background that "Pairs that pass" lists for it.',
    '7. Change color with a theme class, such as `class="theme-danger"`, and read the normal tokens inside it. Put one theme class on an element.',
    '8. Leave the mode to the stylesheet. `data-tm-mode="dark"` forces a mode, and `tm-invert` flips one part.',
    `9. Work without a theme: a theme class that the set does not define does nothing. A fallback, such as \`var(${v('bg-canvas')}, Canvas)\`, works with no stylesheet at all.`,
    '',
    '## 3. Name the themes',
    '',
    'Each theme is a class, `theme-<name>`. The root theme, `default`, is also on `:root`. Use these names when they fit, so one theme set works with many sites:',
    '',
    ...SEMANTIC_THEMES.map(({ name, use }) => `- \`theme-${name}\`: ${use}`),
    '',
    '## 4. Give parts a look',
    '',
    "A look class gives your own element the appearance of themetron's parts, with no layout. Load `@method-run/idk-themetron/looks.css`, or use the Sass mixins (`/looks.scss`) or the Tailwind utilities (`/looks.tailwind.css`). Looks are stable.",
    '',
    ...Object.entries(looks).map(([name, look]) => `- \`${name}\`: ${look.summary} Example: \`${look.example}\``),
    '',
    '## 5. Read stable tokens',
    '',
    `Semantic, both modes: ${code(stable('semantic'))}.`,
    '',
    `Primitive, one value: ${code(stable('primitive').filter((name) => !grades.includes(name)))}.`,
    '',
    `Ramp grades, one value for both modes: \`base-0\` to \`base-100\` and \`action-0\` to \`action-100\`, in steps of 5. Check their pairs yourself with \`gap-text\`, \`gap-large\`, and \`gap-ui\`.`,
    '',
    `Every name is a custom property with the prefix \`--${prefix}-\`, such as \`${v('fg-base')}\`. The other tokens are experimental.`,
    '',
    '## 6. Pairs that pass',
    '',
    'These pairs pass the theme\'s contrast setting, in both modes and in every theme. "text" passes for body text, and "ui" for controls and their edges. The action, fill, and tint tokens in them are experimental, but while a token exists, its pairs pass.',
    '',
    ...pairs.map(({ fg, bg, purpose }) => `- ${code(fg)} on ${code(bg)}: ${purpose}`),
    '',
    '## 7. Check the result',
    '',
    '```sh',
    'npx themetron check site.css            # list the tokens that a stylesheet reads, and fail on unknown ones',
    'npx themetron check site.css --strict   # fail on experimental tokens too',
    '```',
    '',
    '## Docs',
    '',
    `- [Using themetron in a site or library](${REPO}spec/consumers.md): the full contract.`,
    `- [Token manifest](${SITE}schema/tokens.manifest.json): every token, its type, its stability, and its meaning.`,
    `- [Inputs schema](${SITE}schema/inputs.schema.json): every input, for editors.`,
    `- [Inputs](${REPO}spec/inputs.md): what each input does.`,
    `- [Looks](${REPO}components/README.md#looks): each look, its states, and its tokens.`,
    `- [Playground](${SITE}play/): change the inputs, and see the theme.`,
    '',
  ];
  return lines.join('\n');
}
