#!/usr/bin/env node
// themetron build <inputs.json>: make the tokens from an inputs file, in one export format, to
// stdout or to --out <file>. Exits 1 when the inputs have problems, and prints each one. The CSS
// flags are options of the export functions.
// themetron check <file.css>...: list the themetron tokens that a stylesheet reads. Exits 1
// when it reads a token that the contract does not have. --strict also fails on experimental
// tokens. --prefix <p> is for CSS made with another prefix than "tm".
// Both commands stop at a flag that they do not know. A build flag that the chosen format does
// not use gets a warning, and the build goes on without it.
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { buildThemes, toCss, toDtcg, toTailwind, toShadcn, toBootstrapSass, toMui, toDaisyui, toBootstrapCss, toBootstrapLooks, toMuiLooks, InputError } from '../src/index.js';
import { checkCss, CONTRACT_VERSION } from '../src/manifest.js';
import { withLooks } from '../src/looks.js';
import { minifyCss } from '../src/minify.js';

const USAGE = `Usage:
  themetron build <inputs.json> [--format css] [--out <file>]
                  [--prefix tm] [--class-prefix theme-] [--no-root] [--no-more] [--more]
                  [--no-icons] [--looks] [--compact] [--set <name>]
  themetron check <file.css>... [--strict] [--prefix tm]

A flag that the command does not know stops it. A build flag that the format does not use, such
as --prefix with dtcg, prints a warning, and the build goes on without it.

build formats:
  css         The tokens as CSS custom properties, one rule for each theme. The default.
  stylesheet  The tokens and the components in one file.
  looks       The tokens and the looks in one file: the tm-look-* classes, which give any
              element a themetron appearance.
  dtcg        Design Tokens Community Group JSON.
  tailwind    A Tailwind CSS v4 theme. Add the CSS tokens too.
  shadcn      Variables for shadcn/ui's globals.css.
  bootstrap   Bootstrap 5 Sass variables. Import the file before Bootstrap.
  bootstrap-css
              Bootstrap 5.3 CSS variables. Load the file after bootstrap.css.
  mui         A Material UI theme for the root theme, as JSON, for createTheme() in MUI v6
              or later.
  daisyui     Two daisyUI 5 themes, light and dark. Add the CSS tokens too.

  With --looks, each framework format also gets themetron's tokens and looks, so the
  framework's buttons, cards, and fields look like themetron's parts. For bootstrap and mui,
  --looks makes a CSS file of its own, to load after Bootstrap or next to the MUI theme.

build flags:
  --prefix p          Token names start with --p-. The default is tm. For css, tailwind, and
                      daisyui.
  --class-prefix c    Theme classes are .c<name>. The default is theme-. For css, stylesheet,
                      shadcn, bootstrap-css, and daisyui.
  --no-root           The root theme's rule leaves out :root. For css and stylesheet.
  --no-more           Leave out the more-contrast rules. For css and stylesheet.
  --more              Make the more-contrast version, which your app or page loads for readers
                      who ask for more contrast. For mui and bootstrap.
  --no-icons          Leave out the @import of the icon font, for pages without icons, or a
                      site that loads the font itself. For css and stylesheet.
  --looks             Add themetron's tokens and looks to the framework's parts. For
                      tailwind, shadcn, bootstrap, bootstrap-css, mui, and daisyui. The looks
                      read --tm-* tokens, so it takes no --prefix.
  --compact           Leave out comments, indents, and blank lines, for a smaller file. The
                      first line and each @import keep their own lines. For css, stylesheet,
                      and looks.
  --set <name>        The theme set's name, such as "Admin app". The first line of the file
                      names it, as admin-app, with the token contract version. It is also the
                      daisyUI theme's name. For every format but mui.

Every format but mui starts with a line that names the token contract that made it.`;

// The same formats as the playground's download, except "inputs". `flags` lists the build flags
// that each format uses. The components and looks read --tm-* tokens, so stylesheet and looks
// take no --prefix.
const file = (name) => readFile(new URL(`../components/${name}`, import.meta.url), 'utf8');
// The components or the looks after the tokens: minified, with --compact.
const after = (o, title, css) => (o.compact ? `${minifyCss(css)}\n` : `\n/* ---- themetron ${title} */\n\n${css}`);
// The options with looksCss, the text of looks.css, when --looks is on.
const withLooksCss = async (o) => ({ ...o, looksCss: o.looks ? await file('looks.css') : undefined });
const FORMATS = {
  css: { flags: ['prefix', 'class-prefix', 'no-root', 'no-more', 'no-icons', 'compact', 'set'], make: (built, o) => toCss(built, o) },
  stylesheet: { flags: ['class-prefix', 'no-root', 'no-more', 'no-icons', 'compact', 'set'], make: async (built, o) => `${toCss(built, o)}${after(o, 'components', withLooks(await file('components.css'), await file('looks.css')))}` },
  looks: { flags: ['class-prefix', 'no-root', 'no-more', 'no-icons', 'compact', 'set'], make: async (built, o) => `${toCss(built, o)}${after(o, 'looks', await file('looks.css'))}` },
  dtcg: { flags: ['set'], make: (built, o) => `${JSON.stringify(toDtcg(built, o), null, 2)}\n` },
  tailwind: { flags: ['prefix', 'looks', 'set'], make: async (built, o) => toTailwind(built, await withLooksCss(o)) },
  shadcn: { flags: ['class-prefix', 'looks', 'set'], make: async (built, o) => toShadcn(built, await withLooksCss(o)) },
  bootstrap: { flags: ['more', 'looks', 'set'], make: async (built, o) => (o.looks ? toBootstrapLooks(built, await withLooksCss(o)) : toBootstrapSass(built, { more: o.variant, set: o.set })) },
  'bootstrap-css': { flags: ['class-prefix', 'looks', 'set'], make: async (built, o) => toBootstrapCss(built, await withLooksCss(o)) },
  mui: { flags: ['more', 'looks'], make: async (built, o) => (o.looks ? toMuiLooks(built, await withLooksCss(o)) : `${JSON.stringify(toMui(built, { more: o.variant }), null, 2)}\n`) },
  daisyui: { flags: ['prefix', 'class-prefix', 'looks', 'set'], make: async (built, o) => toDaisyui(built, await withLooksCss(o)) },
};
const BUILD_FLAGS = {
  prefix: { type: 'string' },
  'class-prefix': { type: 'string' },
  'no-root': { type: 'boolean' },
  'no-more': { type: 'boolean' },
  more: { type: 'boolean' },
  'no-icons': { type: 'boolean' },
  looks: { type: 'boolean' },
  compact: { type: 'boolean' },
  set: { type: 'string' },
};

// A problem that the user can fix: print the message and exit 1, without a stack trace.
// A UsageError also prints the usage.
class Problem extends Error {}
class UsageError extends Problem {}

// Read the arguments of a command. A flag that the command does not know, or a flag with a
// missing or extra value, is an error. Not strict, parseArgs does not check these itself, but
// its own messages are long, so this gives short ones.
function parse(args, options) {
  const { values, positionals, tokens } = parseArgs({ args, allowPositionals: true, strict: false, tokens: true, options });
  for (const token of tokens) {
    if (token.kind !== 'option') continue;
    const option = options[token.name];
    if (!option) throw new UsageError(`${token.rawName}: unknown flag.`);
    if ((option.type === 'string') !== (typeof token.value === 'string')) {
      throw new UsageError(option.type === 'string' ? `${token.rawName} needs a value.` : `${token.rawName} takes no value.`);
    }
  }
  return { values, positionals };
}

async function build(args) {
  const { values, positionals } = parse(args, {
    format: { type: 'string', short: 'f', default: 'css' },
    out: { type: 'string', short: 'o' },
    ...BUILD_FLAGS,
  });
  if (positionals.length !== 1) throw new UsageError('build needs one inputs file.');
  const format = FORMATS[values.format];
  if (!format) throw new UsageError(`--format: use one of ${Object.keys(FORMATS).join(', ')}, not "${values.format}".`);
  for (const flag of Object.keys(BUILD_FLAGS)) {
    if (flag in values && !format.flags.includes(flag)) console.error(`Warning: skipped --${flag}: it does nothing with --format ${values.format}.`);
  }
  const options = {
    prefix: format.flags.includes('prefix') ? values.prefix : undefined,
    classPrefix: format.flags.includes('class-prefix') ? values['class-prefix'] : undefined,
    root: !(format.flags.includes('no-root') && values['no-root']),
    more: !(format.flags.includes('no-more') && values['no-more']),
    variant: format.flags.includes('more') && Boolean(values.more),
    icons: !(format.flags.includes('no-icons') && values['no-icons']),
    looks: format.flags.includes('looks') && Boolean(values.looks),
    compact: format.flags.includes('compact') && Boolean(values.compact),
    set: format.flags.includes('set') ? values.set : undefined,
  };
  if (options.looks && options.prefix !== undefined && options.prefix !== 'tm') throw new UsageError('--looks: the looks read --tm-* tokens, so leave out --prefix.');
  if (options.looks && options.variant) console.error(`Warning: skipped --more: the looks file of --format ${values.format} has both contrast levels.`);
  const [file] = positionals;
  let inputs;
  try {
    inputs = JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Problem(`${file}: ${error.code === 'ENOENT' ? 'no such file' : error.message}.`);
  }
  const text = await format.make(buildThemes(inputs), options);
  if (values.out) await writeFile(values.out, text);
  else process.stdout.write(text);
}

async function check(args) {
  const { values, positionals: files } = parse(args, {
    strict: { type: 'boolean', default: false },
    prefix: { type: 'string', default: 'tm' },
  });
  if (!files.length) throw new UsageError('check needs one or more CSS files.');
  const { strict, prefix } = values;
  let failed = false;
  for (const file of files) {
    const { unknown, experimental, stable } = checkCss(await readFile(file, 'utf8'), { prefix });
    console.log(`${file}: ${stable.length} stable, ${experimental.length} experimental, ${unknown.length} unknown tokens (contract ${CONTRACT_VERSION}).`);
    for (const name of unknown) console.log(`  ✕ --${prefix}-${name}: not in the contract.`);
    for (const name of experimental) console.log(`  ${strict ? '✕' : '!'} --${prefix}-${name}: experimental. It can change in any version.`);
    if (unknown.length || (strict && experimental.length)) failed = true;
  }
  return failed ? 1 : 0;
}

const [command, ...rest] = process.argv.slice(2);
if (!command || command === '--help' || command === '-h' || rest.includes('--help') || rest.includes('-h')) {
  console.log(USAGE);
  process.exit(0);
}
const commands = { build, check };
try {
  if (!commands[command]) throw new UsageError(`Unknown command "${command}".`);
  process.exitCode = (await commands[command](rest)) ?? 0;
} catch (error) {
  // parseArgs throws TypeErrors with a code, such as ERR_PARSE_ARGS_UNKNOWN_OPTION.
  if (error instanceof InputError || (error instanceof Problem && !(error instanceof UsageError))) console.error(error.message);
  else if (error instanceof UsageError || error.code?.startsWith('ERR_PARSE_ARGS')) console.error(`${error.message}\n\n${USAGE}`);
  else throw error;
  process.exitCode = 1;
}
