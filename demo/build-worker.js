// Builds the themes and their CSS away from the page, so the wheels and sliders stay smooth while
// a build runs. demo.js sends the raw inputs and gets back the built themes and the CSS, or the
// message of an input error.
import { buildThemes, toCss, InputError } from '../src/index.js';

onmessage = ({ data: { id, inputs } }) => {
  try {
    const built = buildThemes(inputs);
    postMessage({ id, built, css: toCss(built, { root: false }) });
  } catch (err) {
    if (!(err instanceof InputError)) throw err;
    postMessage({ id, error: err.message });
  }
};
