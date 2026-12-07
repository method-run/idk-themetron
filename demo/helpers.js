// Theme helpers for the playground: start from one color, pick a few choices, or roll dice.
// They only write ordinary inputs (colors, fonts, feels), so the engine and the exports do not
// know about them. A prototype.
//
// - Harmony: the set's colors on a wheel (OKLCH hue around, saturation out), at the angles that a
//   rule sets from the primary. More themes than the rule has colors make fans on its spokes.
// - Neutral: the base color, as a gray with a little of a hue.
// - Pairing: a heading font and a body font from two groups of the font list.
import { parseHex, toHex, srgbToOklch, oklchToSrgb, maxChroma } from '../src/color.js';
import { SEMANTIC_THEMES, GRADIENT_DEFAULTS } from '../src/inputs.js';

// ---- Harmony rules: hue offsets from the primary color, in degrees, one for each spoke.
// `spread` is the angle that analogous and split rules use, and it also sets how wide fans are.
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

// ---- Fans: when the set has more themes than the rule has spokes, the next themes branch the
// spokes, clockwise from the primary's spoke, again and again. A spoke with several themes is a
// fan around the spoke. The rule places the fans' centers. The primary stays where it is, at the
// first place of its fan, and the fan opens clockwise from it.
// A fan's themes are `share * room / size` apart, where room is the angle to the nearest other
// spoke (all the way around for one spoke). So a fan is narrower than `share * room`, and two
// neighbor fans never overlap. The share grows with the spread.
const FAN = { min: 0.25, max: 0.9 };
const fanShare = (spread) => FAN.min + (FAN.max - FAN.min) * clamp((spread - SPREAD.min) / (SPREAD.max - SPREAD.min), 0, 1);
const spreadOfShare = (share) => SPREAD.min + (SPREAD.max - SPREAD.min) * clamp((share - FAN.min) / (FAN.max - FAN.min), 0, 1);

// The places on the wheel for `count` themes, or for each spoke when there are fewer: the primary
// first, then clockwise around the spokes. Each place has its hue, its spoke, its place in the fan
// (branch), the fan's size, and the angle between the fan's themes (step).
export function wheelNodes(rule, primaryHue, spread, count) {
  const offsets = HARMONIES[rule].offsets(spread).map(wrap);
  const n = offsets.length;
  const total = Math.max(count, n);
  const sizes = offsets.map((_, k) => Math.ceil((total - k) / n));
  const room = offsets.map((o, k) => (n === 1 ? 360 : Math.min(...offsets.filter((_, i) => i !== k).map((q) => Math.abs(turn(o, q))))));
  const share = fanShare(spread);
  const steps = sizes.map((size, k) => (share * room[k]) / size);
  const center = primaryHue + ((sizes[0] - 1) / 2) * steps[0];
  return Array.from({ length: total }, (_, i) => {
    const spoke = i % n;
    const branch = Math.floor(i / n);
    const size = sizes[spoke];
    const step = steps[spoke];
    return { hue: wrap(center + offsets[spoke] + (branch - (size - 1) / 2) * step), spoke, branch, size, step, room: room[spoke] };
  });
}

// Drag the theme at place `i` to a hue. In the primary's fan, a drag changes how wide the fans
// are, so it changes the spread. On another spoke, it moves that spoke's fan as dragRule does.
export function dragNode(rule, nodes, i, hue, primaryHue, spread) {
  const node = nodes[i];
  if (node.spoke === 0) {
    const step = Math.max(0, turn(primaryHue, hue)) / node.branch;
    return { primaryHue, spread: Math.round(spreadOfShare((step * node.size) / node.room)) };
  }
  const first = nodes[0];
  const center = primaryHue + ((first.size - 1) / 2) * first.step;
  const spokeHue = hue - (node.branch - (node.size - 1) / 2) * node.step;
  const next = dragRule(rule, node.spoke, spokeHue, center, spread);
  return { primaryHue: wrap(next.primaryHue - ((first.size - 1) / 2) * first.step), spread: next.spread };
}

// ---- Status themes: danger, warning, success, and info, by name or by an alias. Each has its
// usual hue, and an arc around it that the wheel shows.
export const STATUS_SLOTS = ['danger', 'warning', 'success', 'info'];
const STATUS_ARC = 15;
export const STATUS_HUES = Object.fromEntries(SEMANTIC_THEMES.filter((s) => STATUS_SLOTS.includes(s.name)).map((s) => [s.name, hueOf(s.color)]));
export const statusArc = (name) => [STATUS_HUES[name] - STATUS_ARC, STATUS_HUES[name] + STATUS_ARC];
const STATUS_NAMES = Object.fromEntries(SEMANTIC_THEMES.filter((s) => STATUS_SLOTS.includes(s.name)).flatMap((s) => [s.name, ...s.aliases].map((n) => [n, s.name])));
export const statusSlotOf = (name) => STATUS_NAMES[name] ?? null;

// Which place each theme takes. `names` starts with the primary, which always takes the first
// place. Status themes then take the free places nearest their usual hues, one at a time, in
// STATUS_SLOTS order: danger first, because a danger that is not red misleads the most. The other
// themes then take the free places in order.
export function assignNodes(nodes, names) {
  const at = { [names[0]]: 0 };
  const free = new Set(nodes.map((_, i) => i).slice(1));
  const rank = (n) => STATUS_SLOTS.indexOf(statusSlotOf(n));
  const status = names.slice(1).filter((n) => statusSlotOf(n)).sort((a, b) => rank(a) - rank(b));
  for (const n of status) {
    if (!free.size) break;
    const ideal = STATUS_HUES[statusSlotOf(n)];
    let best = null;
    for (const i of free) {
      const d = Math.abs(turn(ideal, nodes[i].hue));
      if (!best || d < best.d) best = { i, d };
    }
    at[n] = best.i;
    free.delete(best.i);
  }
  for (const n of names.slice(1)) {
    if (n in at || !free.size) continue;
    const i = Math.min(...free);
    at[n] = i;
    free.delete(i);
  }
  return at;
}

// ---- A theme's own wheel: its action color, its gradient's far end, and its base. The rule
// places the base from the action: on the same hue, opposite, or Spread away. A gradient is a fan
// on the action's spoke: its far end turns Spread degrees, either way, for every rule. The base's
// saturation is a share of the action's, so it stays muted, but follows a vivid action.
export const THEME_RULES = {
  single: { label: 'Single', offset: () => 0 },
  complementary: { label: 'Complementary', offset: () => 180 },
  analogous: { label: 'Analogous', offset: (s) => s },
};
// How far a gradient's far end turns from the action, in degrees. `sign` is 1 for clockwise, and
// -1 for the other way.
export const gradientTurn = (spread, sign = 1) => sign * spread;
// The hues of the gradient's far end and the base, from the action's hue. `sign` is 0 when the
// action is solid. With a gradient, the rule measures from the middle of the fan.
export function themeHues(rule, spread, actionHue, sign) {
  const t = sign ? gradientTurn(spread, sign) : 0;
  return { to: wrap(actionHue + t), base: wrap(actionHue + t / 2 + THEME_RULES[rule].offset(spread)) };
}
// The spread that turns a gradient's far end this far from the action.
export const spreadForTurn = (angle) => Math.round(clamp(Math.abs(angle), SPREAD.min, SPREAD.max));
// Drag the base to a hue. Analogous changes the spread, and the action stays. A fixed rule turns
// as a whole, so the action moves.
export function dragBase(rule, spread, actionHue, sign, hue) {
  const t = sign ? gradientTurn(spread, sign) : 0;
  if (rule === 'analogous') return { actionHue, spread: Math.round(clamp(turn(actionHue + t / 2, hue), SPREAD.min, SPREAD.max)) };
  return { actionHue: wrap(hue - THEME_RULES[rule].offset(spread) - t / 2), spread };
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

// Sometimes a gradient: the turn from a gradient's first color to its far end, or null for none.
const GRADIENT_CHANCE = 0.35;
const rollGradient = (rnd) => (rnd() < GRADIENT_CHANCE ? (rnd() < 0.5 ? -1 : 1) * between([30, 90], rnd) : null);
// An action color as a solid, or as a gradient that turns this far. A gradient keeps the gradient
// settings of `action`, when it has them.
export function shapeAction(action, hex, gradientTurn) {
  if (gradientTurn === null) return hex;
  const [L, , h] = lch(hex);
  const settings = action && typeof action === 'object' ? action : GRADIENT_DEFAULTS;
  return { ...settings, color: hex, to: atSaturation(L, saturationOf(hex), h + gradientTurn) };
}

// The set's colors: a primary, a rule, a spread, and a gradient turn (or null), which every theme
// on the wheel takes. Rules with more colors come up more often.
export function rollSet(rnd = Math.random) {
  return {
    action: rollAction(rnd),
    rule: pick(['complementary', 'analogous', 'analogous', 'split', 'split', 'triad', 'triad'], rnd),
    spread: Math.round(between([20, 50], rnd) / 5) * 5,
    gradientTurn: rollGradient(rnd),
  };
}

// A theme wheel's rule, spread, and the base's share of the action's saturation.
export const rollThemeWheel = (rnd = Math.random) => ({ rule: pick(Object.keys(THEME_RULES), rnd), spread: Math.round(between([SPREAD.min, SPREAD.max], rnd) / 5) * 5, baseShare: between([0.075, 0.525], rnd) });

// One theme's colors: an action, sometimes as a gradient, and a neutral base.
export function rollTheme(action, rnd = Math.random) {
  const next = rollAction(rnd);
  return { action: shapeAction(action, next, rollGradient(rnd)), base: NEUTRALS[pick(Object.keys(NEUTRALS), rnd)].base(next) };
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
