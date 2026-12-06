// Theme helpers for the playground: start from one color, pick a few choices, or roll dice.
// They only write ordinary inputs (colors, fonts, feels), so the engine and the exports do not
// know about them. A prototype.
//
// - Harmony: the set's brand colors on a wheel (OKLCH hue around, saturation out), at the angles
//   that a rule sets from the primary, and the status colors, each in its own arc of hues.
// - Neutral: the base color, as a gray with a little of a hue.
// - Pairing: a heading font and a body font from two groups of the font list.
import { parseHex, toHex, srgbToOklch, oklchToSrgb, maxChroma } from '../src/color.js';
import { SEMANTIC_THEMES } from '../src/inputs.js';

// ---- Harmony rules: hue offsets from the primary color, in degrees, one for each brand slot
// (primary, secondary, accent). `spread` is the angle that analogous and split rules use.
// Frameworks have at most three brand slots, so no rule has more than three colors.
export const HARMONIES = {
  single: { label: 'Single', offsets: () => [0] },
  complementary: { label: 'Complementary', offsets: () => [0, 180] },
  analogous: { label: 'Analogous', offsets: (s) => [0, s, -s] },
  split: { label: 'Split', offsets: (s) => [0, 180 - s, 180 + s] },
  triad: { label: 'Triad', offsets: () => [0, 120, 240] },
};
export const SPREAD = { min: 15, max: 75, default: 30 };
export const usesSpread = (rule) => ['split', 'analogous'].includes(rule);

const wrap = (h) => ((h % 360) + 360) % 360;
const lch = (hex) => srgbToOklch(parseHex(hex));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// The signed angle from a to b, from -180 to 180.
const turn = (a, b) => wrap(b - a + 180) - 180;

// A color at this lightness and hue, with the chroma lowered until it fits in sRGB.
export function fitted(L, C, h) {
  const c = Math.min(C, maxChroma(L, wrap(h)));
  return toHex(oklchToSrgb([L, c, wrap(h)]));
}

// Saturation: a color's share of the most chroma that fits in sRGB at its lightness and hue,
// as in OKHSL. 0 is gray, 1 is as vivid as the hue gets.
const saturation = ([L, C, h]) => Math.min(1, C / Math.max(1e-6, maxChroma(L, h)));
export const saturationOf = (hex) => saturation(lch(hex));
export const hueOf = (hex) => lch(hex)[2];
export const lightnessOf = (hex) => lch(hex)[0];
export const atSaturation = (L, s, h) => fitted(L, clamp(s, 0, 1) * maxChroma(L, wrap(h)), h);

// The rule's hues, from the primary hue: primary first, then secondary and accent.
export const ruleHues = (rule, hue, spread = SPREAD.default) => HARMONIES[rule].offsets(spread).map((o) => wrap(hue + o));

// Drag one of the rule's other colors to a hue. A rule with a spread changes its spread, and the
// primary stays. A fixed rule turns as a whole, so the primary moves.
export function dragRule(rule, slot, hue, primaryHue, spread) {
  const offset = turn(primaryHue, hue);
  if (!usesSpread(rule)) return { primaryHue: wrap(hue - HARMONIES[rule].offsets(spread)[slot]), spread };
  const s = rule === 'analogous' ? (slot === 1 ? offset : -offset) : (slot === 1 ? 180 - wrap(offset) : wrap(offset) - 180);
  return { primaryHue, spread: Math.round(clamp(s, SPREAD.min, SPREAD.max)) };
}

// A color moved to a new hue and saturation, with a gradient's far end moved by the same turn,
// so the gradient keeps its shape. `action` is a hex color or a gradient input.
export function moveAction(action, hex) {
  if (!action || typeof action === 'string') return hex;
  const [, , h0] = lch(action.color);
  const ds = saturationOf(hex) - saturationOf(action.color);
  const [Lt, , ht] = lch(action.to);
  return { ...action, color: hex, to: atSaturation(Lt, saturationOf(action.to) + ds, ht + turn(h0, hueOf(hex))) };
}

// ---- Status colors: each stays in an arc of hues around its usual color, so danger stays red.
// By default, their saturation follows the primary's, so a soft brand gets soft status colors.
// It never goes below a floor, so the colors still read as red, yellow, green, and blue.
export const STATUS_SLOTS = ['danger', 'warning', 'success', 'info'];
const STATUS_ARC = 15;
const STATUS_FLOOR = 0.4;
export const STATUS_HUES = Object.fromEntries(SEMANTIC_THEMES.filter((s) => STATUS_SLOTS.includes(s.name)).map((s) => [s.name, hueOf(s.color)]));
export const statusArc = (name) => [STATUS_HUES[name] - STATUS_ARC, STATUS_HUES[name] + STATUS_ARC];
export const inArc = (name, h) => wrap(STATUS_HUES[name] + clamp(turn(STATUS_HUES[name], h), -STATUS_ARC, STATUS_ARC));
export function statusColor(name, hex, primarySaturation) {
  const [L, , h] = lch(hex);
  return atSaturation(L, Math.max(STATUS_FLOOR, primarySaturation), inArc(name, h));
}

// ---- The wheel: hue clockwise from the top, and saturation out to the rim. It shows at one
// lightness that reads well, so every point is a color in sRGB. Each color keeps its own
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

// Where a hue and saturation sit on the wheel, in pixels from the top left.
export function wheelAt(h, s, r = WHEEL.r) {
  const a = (h * Math.PI) / 180;
  return [WHEEL.size / 2 + s * r * Math.sin(a), WHEEL.size / 2 - s * r * Math.cos(a)];
}
export const wheelPoint = (hex) => wheelAt(hueOf(hex), saturationOf(hex));
// The hue and saturation at a point on the wheel.
export function wheelPolar(x, y) {
  const dx = x - WHEEL.size / 2;
  const dy = y - WHEEL.size / 2;
  return { h: wrap((Math.atan2(dx, -dy) * 180) / Math.PI), s: Math.min(1, Math.hypot(dx, dy) / WHEEL.r) };
}

// ---- Neutrals: the base color. Its lightness does not matter: the ramp sets each grade's.
export const NEUTRALS = {
  gray: { label: 'Gray', base: () => '#808080' },
  cool: { label: 'Cool', base: () => fitted(0.6, 0.02, 250) },
  warm: { label: 'Warm', base: () => fitted(0.6, 0.02, 70) },
  tinted: { label: 'Tinted', base: (action) => fitted(0.6, 0.035, lch(action)[2]) },
};

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
const between = ([a, b], rnd) => a + (b - a) * rnd();

// A random action color: any hue, vivid enough to act on, at a lightness that reads.
export const rollAction = (rnd = Math.random) => atSaturation(between([0.45, 0.72], rnd), between([0.35, 1], rnd), rnd() * 360);

// The set's colors: a primary, a rule, and a spread. Rules with more colors come up more often.
export function rollSet(rnd = Math.random) {
  return {
    action: rollAction(rnd),
    rule: pick(['complementary', 'analogous', 'analogous', 'split', 'split', 'triad', 'triad'], rnd),
    spread: Math.round(between([20, 50], rnd) / 5) * 5,
  };
}

// One theme's colors: an action, a gradient's far end when it has a gradient, and a neutral base.
export function rollTheme(action, rnd = Math.random) {
  const next = rollAction(rnd);
  const out = { action: next, base: NEUTRALS[pick(Object.keys(NEUTRALS), rnd)].base(next) };
  if (action && typeof action === 'object') {
    const [L, , h] = lch(next);
    out.action = { ...action, color: next, to: atSaturation(L, saturationOf(next), h + (rnd() < 0.5 ? -1 : 1) * between([30, 90], rnd)) };
  }
  return out;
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
