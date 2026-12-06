// Theme helpers for the playground: start from one color, pick a few choices, or roll dice.
// They only write ordinary inputs (colors, fonts, feels), so the engine and the exports do not
// know about them. A prototype.
//
// - Harmony: the action color on a wheel (OKLCH hue around, saturation out), and the colors that a
//   rule puts at fixed angles from it. Apply gives them to the theme's children.
// - Mood: how vivid the colors are, and which hues the dice like.
// - Neutral: the base color, as a gray with a little of a hue.
// - Pairing: a heading font and a body font from two groups of the font list.
import { parseHex, toHex, srgbToOklch, oklchToSrgb, maxChroma } from '../src/color.js';

// ---- Harmony rules: hue offsets from the action color, in degrees. `spread` is the angle that
// split, analogous, and rectangle rules use.
export const HARMONIES = {
  complementary: { label: 'Complementary', offsets: () => [0, 180] },
  split: { label: 'Split', offsets: (s) => [0, 180 - s, 180 + s] },
  triad: { label: 'Triad', offsets: () => [0, 120, 240] },
  square: { label: 'Square', offsets: () => [0, 90, 180, 270] },
  rectangle: { label: 'Rectangle', offsets: (s) => [0, s, 180, 180 + s] },
  analogous: { label: 'Analogous', offsets: (s) => [0, s, 2 * s, -s] },
};
export const SPREAD = { min: 15, max: 75, default: 30 };
export const usesSpread = (rule) => ['split', 'rectangle', 'analogous'].includes(rule);

const wrap = (h) => ((h % 360) + 360) % 360;
const lch = (hex) => srgbToOklch(parseHex(hex));

// A color at this lightness and hue, with the chroma lowered until it fits in sRGB.
export function fitted(L, C, h) {
  const c = Math.min(C, maxChroma(L, wrap(h)));
  return toHex(oklchToSrgb([L, c, wrap(h)]));
}

// Saturation: a color's share of the most chroma that fits in sRGB at its lightness and hue,
// as in OKHSL. 0 is gray, 1 is as vivid as the hue gets.
const saturation = ([L, C, h]) => Math.min(1, C / Math.max(1e-6, maxChroma(L, h)));
const atSaturation = (L, s, h) => fitted(L, s * maxChroma(L, wrap(h)), h);

// The rule's colors: the action color first, then the others, at its lightness and saturation.
// Same saturation, not same chroma, so each hue is as vivid as the action color, for that hue.
export function harmony(actionHex, rule, spread = SPREAD.default) {
  const lchA = lch(actionHex);
  const s = saturation(lchA);
  return HARMONIES[rule].offsets(spread).map((o, i) => (i === 0 ? actionHex : atSaturation(lchA[0], s, lchA[2] + o)));
}

// ---- The wheel: hue clockwise from the top, and saturation out to the rim. It shows at one
// lightness that reads well, so every point is a color in sRGB. The action color keeps its own
// lightness: the ramps set each grade's anyway.
export const WHEEL = { size: 220, r: 100, L: 0.72 };

let wheelCache = null;
export function wheelImage() {
  if (wheelCache) return wheelCache;
  const { size, r, L } = WHEEL;
  const rim = Array.from({ length: 360 }, (_, h) => maxChroma(L, h));
  const img = new ImageData(size, size);
  const mid = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - mid;
      const dy = y - mid;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.5) continue;
      const h = wrap((Math.atan2(dx, -dy) * 180) / Math.PI);
      const rgb = oklchToSrgb([L, Math.min(1, d / r) * rim[Math.floor(h) % 360], h]);
      const i = 4 * (y * size + x);
      for (let ch = 0; ch < 3; ch++) img.data[i + ch] = Math.round(Math.min(1, Math.max(0, rgb[ch])) * 255);
      img.data[i + 3] = 255;
    }
  }
  wheelCache = img;
  return img;
}

// Where a color sits on the wheel, in pixels from the top left.
export function wheelPoint(hex) {
  const c = lch(hex);
  const d = saturation(c) * WHEEL.r;
  const a = (c[2] * Math.PI) / 180;
  return [WHEEL.size / 2 + d * Math.sin(a), WHEEL.size / 2 - d * Math.cos(a)];
}
// The color at a point on the wheel, at the action color's lightness.
export function wheelColor(x, y, L) {
  const dx = x - WHEEL.size / 2;
  const dy = y - WHEEL.size / 2;
  return atSaturation(L, Math.min(WHEEL.r, Math.hypot(dx, dy)) / WHEEL.r, (Math.atan2(dx, -dy) * 180) / Math.PI);
}
export const lightnessOf = (hex) => lch(hex)[0];

// ---- Moods: ranges for the dice. Chroma is OKLCH chroma; lightness is the key color's, which
// the ramps keep. Hues are the arcs that the mood picks from.
export const MOODS = {
  any: { label: 'Any', C: [0.06, 0.24], L: [0.45, 0.75], hues: [[0, 360]] },
  vivid: { label: 'Vivid', C: [0.18, 0.3], L: [0.5, 0.7], hues: [[0, 360]] },
  soft: { label: 'Soft', C: [0.06, 0.12], L: [0.68, 0.82], hues: [[0, 360]] },
  earthy: { label: 'Earthy', C: [0.05, 0.13], L: [0.45, 0.65], hues: [[20, 110], [120, 160]] },
  cool: { label: 'Cool', C: [0.1, 0.22], L: [0.45, 0.7], hues: [[170, 300]] },
  warm: { label: 'Warm', C: [0.12, 0.24], L: [0.5, 0.75], hues: [[0, 90], [330, 360]] },
};

// ---- Neutrals: the base color. Its lightness does not matter: the ramp sets each grade's.
export const NEUTRALS = {
  gray: { label: 'Gray', base: () => '#808080' },
  cool: { label: 'Cool', base: () => fitted(0.6, 0.02, 250) },
  warm: { label: 'Warm', base: () => fitted(0.6, 0.02, 70) },
  tinted: { label: 'Tinted', base: (action) => fitted(0.6, 0.035, lch(action)[2]) },
};

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
const between = ([a, b], rnd) => a + (b - a) * rnd();

// A random color for a mood.
export function moodColor(mood, rnd = Math.random) {
  const m = MOODS[mood];
  const arcs = m.hues;
  const total = arcs.reduce((sum, [a, b]) => sum + (b - a), 0);
  let t = rnd() * total;
  let h = 0;
  for (const [a, b] of arcs) { if (t <= b - a) { h = a + t; break; } t -= b - a; }
  return fitted(between(m.L, rnd), between(m.C, rnd), h);
}

// Colors for a theme, from a mood: an action color, a rule and spread, and a neutral. The rule
// has at least `need` other colors, when one does, so each child gets one.
export function rollColors(mood = 'any', need = 0, rnd = Math.random) {
  const action = moodColor(mood, rnd);
  const enough = Object.keys(HARMONIES).filter((k) => HARMONIES[k].offsets(SPREAD.default).length - 1 >= need);
  const rule = pick(enough.length ? enough : Object.keys(HARMONIES), rnd);
  const spread = Math.round(between([20, 50], rnd) / 5) * 5;
  const neutral = pick(Object.keys(NEUTRALS), rnd);
  return { action, rule, spread, neutral, base: NEUTRALS[neutral].base(action) };
}

// ---- Pairings: groups from the font list for the heading and the body, and a type variance.
export const PAIRINGS = {
  any: { label: 'Any' },
  modern: { label: 'Modern', heading: ['Sans serif'], body: ['Sans serif'], variance: [0.3, 0.55] },
  classic: { label: 'Classic', heading: ['Serif'], body: ['Sans serif'], variance: [0.45, 0.7] },
  editorial: { label: 'Editorial', heading: ['Serif'], body: ['Serif', 'Business'], variance: [0.6, 0.9] },
  friendly: { label: 'Friendly', heading: ['Cute', 'Happy', 'Childlike'], body: ['Sans serif'], variance: [0.4, 0.7] },
  technical: { label: 'Technical', heading: ['Stiff', 'Futuristic', 'Monospace'], body: ['Sans serif'], variance: [0.2, 0.45] },
  expressive: { label: 'Expressive', heading: ['Artistic', 'Rugged', 'Calligraphy'], body: ['Sans serif', 'Serif'], variance: [0.7, 1] },
};

// Fonts for a theme, from a pairing: heading, body, mono, a type variance, and icons.
export function rollType(pairing, groups, rnd = Math.random) {
  const key = pairing === 'any' ? pick(Object.keys(PAIRINGS).filter((k) => k !== 'any'), rnd) : pairing;
  const p = PAIRINGS[key];
  const from = (names) => pick(groups.filter((g) => names.includes(g.label)).flatMap((g) => g.fonts), rnd).family;
  const body = from(p.body);
  let heading = from(p.heading);
  // Half the time, a plain pairing uses one font for both.
  if (key === 'modern' && rnd() < 0.5) heading = body;
  return {
    pairing: key,
    font: body,
    headingFont: heading === body ? undefined : heading,
    monoFont: from(['Monospace']),
    typeVariance: Math.round(between(p.variance, rnd) * 100) / 100,
    icons: { style: pick(['sharp', 'standard', 'rounded'], rnd), fill: rnd() < 0.3, weight: pick([300, 400, 500], rnd) },
  };
}

// Feels for a theme: a preset's feels, each moved a little, and an animation.
export function rollFeel(presets, feels, rnd = Math.random) {
  const key = pick(Object.keys(presets), rnd);
  const p = presets[key];
  const feel = Object.fromEntries(Object.entries(feels).map(([k, spec]) => {
    const v = (p.feel[k] ?? spec.default) + (rnd() - 0.5) * 0.24;
    return [k, Math.round(Math.min(1, Math.max(0, v)) * 100) / 100];
  }));
  const animation = rnd() < 0.15 ? 'none' : rnd() < 0.3 ? 'fade' : p.animation ?? 'move';
  return { preset: key, feel, animation };
}
