// Write the Sass and Tailwind forms of the looks, from components/looks.css, and the minified
// looks.css and components.css.
// Usage: npm run looks
import { readFile, writeFile } from 'node:fs/promises';
import { lookFiles } from '../src/looks.js';
import { minFiles } from '../src/minify.js';

const read = (file) => readFile(new URL(`../components/${file}`, import.meta.url), 'utf8');
const css = await read('looks.css');
const files = { ...lookFiles(css), ...minFiles({ components: await read('components.css'), looks: css }) };
for (const [file, text] of Object.entries(files)) {
  await writeFile(new URL(`../${file}`, import.meta.url), text);
  console.log(`Wrote ${file}`);
}
