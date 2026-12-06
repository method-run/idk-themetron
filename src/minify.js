// Smaller CSS: no comments, and no whitespace that the CSS does not need. It reads no rules, so
// it works on any CSS, new syntax too: it keeps strings as they are, takes out comments, makes
// each run of whitespace one space, and takes out the spaces around { } ; and , and the last ;
// in a block. A space between two words or values stays, because it can mean something there,
// as in `a :hover`, `0 0 1px`, or `calc(1px + 2px)`.

export function minifyCss(css) {
  // Strings wait outside, so the spaces in them stay.
  const strings = [];
  let out = '';
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '"' || c === "'") {
      // A string, with its escapes, as it is.
      let j = i + 1;
      while (j < css.length && css[j] !== c && css[j] !== '\n') j += css[j] === '\\' ? 2 : 1;
      strings.push(css.slice(i, j + 1));
      out += `\0${strings.length - 1}\0`;
      i = j;
    } else if (c === '/' && css[i + 1] === '*') {
      // A comment goes, with nothing in its place: CSS reads `.a/**/.b` as `.a.b`.
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 1;
    } else out += /\s/.test(c) ? ' ' : c;
  }
  return out
    .replace(/ {2,}/g, ' ')
    .replace(/ ?([{};,]) ?/g, '$1')
    .replace(/;}/g, '}')
    .trim()
    .replace(/\0(\d+)\0/g, (_, n) => strings[n]);
}

// The minified looks.css and components.css, by path. components.min.css imports looks.min.css.
export function minFiles({ components, looks }) {
  const header = (file) => `/* themetron ${file}, minified. Made from components/${file} by npm run looks: do not edit. */\n`;
  return {
    'components/looks.min.css': `${header('looks.css')}${minifyCss(looks)}\n`,
    'components/components.min.css': `${header('components.css')}${minifyCss(components.replace('@import "./looks.css";', '@import "./looks.min.css";'))}\n`,
  };
}
