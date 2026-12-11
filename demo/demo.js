// The playground: a tree of themes on the left, the selected theme live on the right.
import '../components/components.css';
// The same file as text, for the Stylesheet download.
import componentsCss from '../components/components.css?raw';
import looksCss from '../components/looks.css?raw';
import { combobox } from './combobox.js';
import { HARMONIES, SPREAD, usesSpread, wheelNodes, dragNode, assignNodes, moveAction, STATUS_SLOTS, statusArc, statusSlotOf, saturationOf, hueOf, lightnessOf, atSaturation, WHEEL, wheelImage, wheelAt, wheelPoint, wheelPolar, PAIRINGS, rollSet, rollTheme, rollType, rollFeel, shapeAction, THEME_RULES, themeHues, spreadForTurn, dragBase, rollThemeWheel } from './helpers.js';
import { parseHex, toHex, srgbToOklch, oklchToSrgb } from '../src/color.js';
import fontChoices from './font-choices.json';
import { buildThemes, toCss, toDtcg, toTailwind, toShadcn, toBootstrapSass, toMui, toDaisyui, toBootstrapCss, toBootstrapLooks, toMuiLooks, FEELS, TYPE_VARIANCE, PRESETS, GRADES, THRESHOLDS, ROOT, INHERIT, SEMANTIC_THEMES, INPUTS_VERSION, INPUTS_SCHEMA_URL, themeName, defaultLabel, measure, feelWord, gradeGaps, contrastTest, InputError, turnOldFeels, FONT_URL, FONT_WEIGHT, ICONS, ICON_STYLES, ICON_WEIGHT, GRADIENT_DEFAULTS, ROOT_DEFAULTS, COLOR_MODELS, makePalette, withLooks } from '../src/index.js';

// Debug mode shows tools for comparing color models: HSL in the Color model menu, and every
// model side by side on the Review tab. It has no switch on the page. To turn it on, run
// localStorage.setItem('themetron-playground-debug', '1') in the console, and reload.
const DEBUG_KEY = 'themetron-playground-debug';
let debug = false;
try { debug = localStorage.getItem(DEBUG_KEY) === '1'; } catch { /* storage is optional */ }

const $ = (sel) => document.querySelector(sel);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined));
  return node;
};

const ANIMATION_NOTES = {
  none: 'Nothing animates. Parts appear and go at once.',
  fade: 'Parts fade in and out where they are. Buttons and fields still give feedback.',
  move: 'Parts move in and out: a drawer slides, a dialog pops.',
};
const FEEL_HINTS = {
  roundness: 'Corners, as a share of the most a part can round.',
  spaciousness: 'Padding, gaps, and line height.',
  depth: 'Soft shadows, and how far buttons rise on hover.',
  softness: 'How blurry shadows are, and how far edges fade. At the top, a light shadow too, for a neumorphic look.',
  thinness: 'How thick edges are: 4 px at the left, a hairline at the default, none at the right. Fields, checks, outline buttons, and focus rings keep a hairline.',
  shininess: 'Gloss on buttons, thumbs, and bars.',
  clarity: 'How see-through cards, tints, fields, and fills are.',
  playfulness: 'How much moves, how far, and how much it bounces.',
  energy: 'How quick motion is, and how hard it starts and stops.',
};

// The Google fonts that the font menus suggest, in groups. npm run fonts writes the file
// from the filters on fonts.google.com. Any other Google font works too: type its name.
const FONT_FALLBACKS = new Map(fontChoices.groups.flatMap((g) => g.fonts.map((f) => [f.family, f.fallback])));
const FONT_FIELDS = [['font', 'Body'], ['headingFont', 'Heading'], ['monoFont', 'Mono']];
const fallbackFor = (family, field) => (field === 'monoFont' ? 'monospace' : FONT_FALLBACKS.get(family) ?? 'sans-serif');

const START = {
  selected: ROOT,
  themes: { [ROOT]: { action: '#0000ee', contrast: { method: 'wcag', model: 'okhsl' } } },
  wheel: { rule: 'complementary', spread: SPREAD.default },
};

const STORE_KEY = 'themetron-playground-v2';
let state = tidy(load(STORE_KEY));

// A saved state, made current: older saves get today's fields. Used at start, and for each saved
// theme set that you open.
function tidy(saved) {
  let s = saved ?? structuredClone(START);
  if (!s.themes?.[ROOT]) s = structuredClone(START);
  if (!s.themes[s.selected]) s.selected = ROOT;
  // The set wheel's rule. Older saves have none.
  s.wheel = { ...START.wheel, ...s.wheel };
  if (!HARMONIES[s.wheel.rule]) s.wheel.rule = START.wheel.rule;
  delete s.wheel.follow; // status colors no longer have their own switch
  // The playground keeps base and action apart. A saved state with `neutral` or `color` is from
  // version 1 of the inputs, where `color` was the action color only.
  toRoles(s.themes, 1);
  // Presets are a one-time stamp in the playground: a saved preset becomes the theme's own feels.
  expandPresets(s.themes);
  // CIE LCh is gone. Themes that used it go back to the default model.
  for (const t of Object.values(s.themes)) if (t.contrast?.model === 'lch') delete t.contrast.model;
  // The OKHSL previews were "okhsl" (with a taper) and "okhsl-flat". The flat one is now "okhsl".
  for (const t of Object.values(s.themes)) if (t.contrast?.model === 'okhsl-flat') t.contrast.model = 'okhsl';
  // "Both" is gone: APCA now keeps the WCAG 2 minimums as a floor.
  for (const t of Object.values(s.themes)) if (t.contrast?.method === 'both') t.contrast.method = 'apca';
  // The icon style "outlined" is now "standard": fill is a setting of its own.
  for (const t of Object.values(s.themes)) if (t.icons?.style === 'outlined') t.icons.style = 'standard';
  return s;
}

// Saved theme sets: each one is a whole tree of themes, with a name, so you can work on a few
// before you download any. They are in this browser's localStorage: small JSON, read at once at
// start. The open set is also under STORE_KEY, as before. Each change saves both.
const SETS_KEY = 'themetron-playground-sets';
let sets = load(SETS_KEY);
if (!sets?.list?.[sets.current]) {
  const id = newSetId();
  sets = { current: id, list: { [id]: { name: 'My themes', state } } };
}
function newSetId() { return `set-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; }
function saveSets() {
  sets.list[sets.current].state = state;
  store(SETS_KEY, sets);
}
// ?preset=glass opens the playground with a preset on the root theme, for links and screenshots.
const askedPreset = new URLSearchParams(location.search).get('preset');
if (PRESETS[askedPreset]) { state.themes[ROOT].preset = askedPreset; delete state.themes[ROOT].feel; }
let ui = { view: 'preview', mode: 'both', contrast: 'base', format: 'tailwind', looks: true, pickA: null, pickB: null };
let built = null;

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is optional */ }
}

// The raw inputs for buildThemes. The UI keeps fonts as family names.
function rawInputs(themes = state.themes) {
  const out = {};
  for (const [name, own] of Object.entries(themes)) {
    const t = { ...own };
    for (const [field] of FONT_FIELDS) {
      if (typeof t[field] === 'string') {
        if (t[field].trim()) t[field] = { family: t[field].trim(), fallback: fallbackFor(t[field].trim(), field) };
        else delete t[field];
      }
    }
    out[name] = t;
  }
  return { themes: out };
}

const own = () => state.themes[state.selected];
const selected = () => built.themes[state.selected];
const isRoot = () => state.selected === ROOT;

// ---- Rebuild

// A worker builds the themes and their CSS, so the page stays free while you drag. The first
// build after the page loads, or after you open a set, runs on the page, so it does not wait for the
// worker to start.
// One build runs at a time. Changes during a build wait, then build together from the newest state.
const builder = new Worker(new URL('./build-worker.js', import.meta.url), { type: 'module' });
let building = null; // { id, laps } of the build in the worker
let buildAgain = false;
let buildId = 0;
// How long the page was busy with the last update, in ms, with the browser's work after it, less
// one idle frame: the wheels use it to choose how often to update during a drag.
let updateCost = 0;
let queued = false;
function update() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; startBuild(); });
}
function startBuild() {
  if (!built) {
    building = null; // a build from before is out of date
    buildAgain = false;
    try { built = buildThemes(rawInputs()); } catch (err) { showBuild({ error: err }); return; }
    showBuild({ css: toCss(built, { root: false }) });
    return;
  }
  if (building) { buildAgain = true; return; }
  const t = performance.now();
  building = { id: ++buildId, moves: wheelRest.moves, laps: PERF && { t } };
  builder.postMessage({ id: building.id, inputs: rawInputs() });
}
builder.onmessage = ({ data }) => {
  if (data.id !== building?.id) return; // from before a set opened
  const { laps, moves } = building;
  lap(laps, 'worker');
  building = null;
  const show = () => {
    if (data.error) showBuild({ error: new InputError(data.error), laps });
    else { built = data.built; showBuild({ css: data.css, laps }); }
  };
  if (!wheelRest.on) show();
  else if (moves === wheelRest.moves) showAtRest(show);
  if (buildAgain) { buildAgain = false; startBuild(); }
};

// A slow wheel drag shows a build only when the wheel rests, so the browser's restyle never stops
// the wheel while it moves. The drag starts a build after a short rest (SETTLE_MS). The build
// shows once the wheel has rested for REST_MS. A move before then drops it.
const SETTLE_MS = 40;
const REST_MS = 120;
const wheelRest = { on: false, moves: 0, last: 0, held: null, timer: 0 };
function showAtRest(show) {
  const wait = REST_MS - (performance.now() - wheelRest.last);
  if (wait <= 0) { show(); return; }
  wheelRest.held = show;
  wheelRest.timer = setTimeout(() => { wheelRest.held = null; show(); }, wait);
}
function wheelMoved() {
  wheelRest.moves++;
  wheelRest.last = performance.now();
  clearTimeout(wheelRest.timer);
  wheelRest.held = null;
}
// When the drag ends, a held build shows at once. A build of the last position shows when it
// arrives. Otherwise the drag builds again.
function wheelLetGo() {
  wheelRest.on = false;
  clearTimeout(wheelRest.timer);
  const held = wheelRest.held;
  wheelRest.held = null;
  if (held) held();
  else if (!(building && building.moves === wheelRest.moves)) update();
}
const lap = (laps, name) => { if (!laps) return; const now = performance.now(); laps[name] = Math.round(now - laps.t); laps.t = now; };
// Shows a finished build: saves the state, then writes the CSS and draws the controls and view.
// A newer change that waits for the worker saves the state itself.
function showBuild({ css, error, laps }) {
  if (error) {
    if (!(error instanceof InputError)) throw error;
    $('#error').textContent = error.message;
    $('#error').hidden = false;
    return;
  }
  const t0 = performance.now();
  // The next frame starts once the browser has styled, laid out, and painted this one. The frame
  // after it also waits for browser work that runs as a task of its own, between frames.
  requestAnimationFrame(() => {
    lap(laps, 'browser');
    requestAnimationFrame(() => {
      updateCost = performance.now() - t0 - 1000 / 60;
      if (laps) { lap(laps, 'after'); perfLog(laps, updateCost); }
    });
  });
  $('#error').hidden = true;
  if (!buildAgain) {
    store(STORE_KEY, state);
    saveSets();
    remember();
  }
  lap(laps, 'save');
  $('#theme-css').textContent = withUploads(css);
  lap(laps, 'css');
  renderControlsState();
  renderView();
  lap(laps, 'render');
}

// Timing logs for slow updates, with ?perf in the URL. Each update logs its steps, in ms: our
// code (build, save, css, render), then the browser's style, layout, and paint until the next
// frame (browser). Long frames log too, so browser work in a separate task after the update shows.
const PERF = new URLSearchParams(location.search).has('perf');
function perfLog(laps, total) {
  const stages = [...document.querySelectorAll('#previews .stages > .stage')];
  const near = stages.filter((s) => { const r = s.getBoundingClientRect(); return r.bottom > -innerHeight / 2 && r.top < innerHeight * 1.5; });
  const { t, ...steps } = laps;
  console.log(`[perf] update ${Math.round(total)} ms: ${Object.entries(steps).map(([k, v]) => `${k} ${v}`).join(', ')} | ${document.querySelectorAll('#previews .theme-preview').length} theme sections, ${stages.length} sample pages, ${near.length} near the screen, ${document.querySelectorAll('*').length} elements, view: ${ui.view}`);
}
if (PERF && PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')) {
  new PerformanceObserver((list) => {
    for (const f of list.getEntries()) {
      if (f.duration < 50) continue;
      const script = f.scripts.reduce((sum, s) => sum + s.duration, 0);
      const style = f.styleAndLayoutStart ? f.startTime + f.duration - f.styleAndLayoutStart : 0;
      console.log(`[perf] long frame ${Math.round(f.duration)} ms: scripts ${Math.round(script)}, style+layout+paint ${Math.round(style)}, blocking ${Math.round(f.blockingDuration)} | ${f.scripts.map((s) => `${s.invoker} ${Math.round(s.duration)}`).join(', ')}`);
    }
  }).observe({ type: 'long-animation-frame', buffered: false });
}

// ---- The theme tree: one card for each theme. The open card edits that theme.

// Theme names as a tree: each theme, then its children and their children, depth first.
function treeOrder() {
  const order = [];
  const visit = (n) => {
    if (order.includes(n)) return;
    order.push(n);
    for (const [child, t] of Object.entries(state.themes)) if (t.parent === n) visit(child);
  };
  visit(ROOT);
  // Themes that the tree does not reach, such as ones in a loop, go last.
  for (const n of Object.keys(state.themes)) visit(n);
  return order;
}
const depthOf = (name) => { let d = 0; for (let p = state.themes[name]?.parent; p; p = state.themes[p]?.parent) d++; return d; };

// Themes that can be the parent of `name`: all but itself and its descendants.
function possibleParents(name) {
  const isBelow = (n) => { for (let p = n; p; p = state.themes[p]?.parent) if (p === name) return true; return false; };
  return treeOrder().filter((n) => !isBelow(n));
}

// The sections of a theme, in order, and the fields that each one sets.
// Every theme shows Colors. In Colors, a child's base and contrast each have a × to use the
// parent's.
const SECTIONS = [
  ['colors', 'Colors', ['base', 'action', 'contrast']],
  ['type', 'Type and icons', ['font', 'headingFont', 'monoFont', 'typeVariance', 'icons']],
  ['feel', 'Feel', ['preset', 'feel', 'animation']],
];
// Sections that the playground does not show for now. Their values still load and apply.
const HIDDEN_SECTIONS = [];
// Sections that a child shows: the ones it overrides, and the ones you just added.
const added = {};
const shows = (name, key) => name === ROOT || key === 'colors' || (added[name]?.has(key) ?? false) || SECTIONS.find((s) => s[0] === key)[2].some((f) => f in state.themes[name]);

let openCard = state.selected;

function renderThemes() {
  $('#themes').replaceChildren(...treeOrder().map((name) => {
    const t = state.themes[name];
    const root = name === ROOT;
    const open = name === openCard;
    return el('div', { class: `card ${themeClass(name)} ${open ? 'open' : ''} ${lifted === name ? 'lifted' : ''}`, style: `--depth: ${depthOf(name)}`, 'data-card': name },
      el('div', { class: `card-bar ${root ? 'fixed' : ''}`, draggable: root ? null : 'true', ...dragHandlers(name), onclick: (e) => { if (e.target === e.currentTarget) toggleCard(name); } },
        el('button', { class: 'card-toggle', type: 'button', 'aria-expanded': String(open), onclick: () => toggleCard(name) },
          el('span', { class: 'chev', 'aria-hidden': 'true' }, caret()),
          el('span', { class: 'title' }, el('i', { class: 'dot', 'data-dot': name }), labelOf(name)),
          el('span', { class: 'color-meta', 'data-meta': name }),
        ),
        // The grip: six dots, to drag the card, or to move it from the keyboard. Not a <button>:
        // Firefox does not start a drag from a button. The root does not move, so it has no grip,
        // and its toggle takes the whole bar.
        root ? null : el('span', { class: 'grip', role: 'button', tabindex: '0', 'aria-label': `Move ${labelOf(name)}`, 'aria-describedby': 'move-help', title: 'Drag to move', onkeydown: (e) => gripKey(e, name) },
          el('span', { class: 'tm-icon', 'aria-hidden': 'true' }, 'drag_indicator')),
      ),
      open ? cardBody(name) : null,
      el('button', { class: 'add-child', type: 'button', onclick: () => addChild(name) }, '+ Add a child of ', el('b', {}, labelOf(name))),
    );
  }));
  if (built?.themes[state.selected]) renderControlsState();
}

function toggleCard(name) {
  $('#controls').style.paddingBottom = '';
  openCard = openCard === name ? null : name;
  if (openCard) state.selected = name;
  renderThemes();
  update();
}

// The controls of one theme. Ids are unique, because only one card is open.
function cardBody(name) {
  const root = name === ROOT;
  const t = state.themes[name];
  const parts = [];
  // The Name field shows the label. The hint shows the class that the name makes.
  const nameField = el('div', { class: 'field' }, el('label', { for: 'theme-name' }, 'Name'),
    el('input', { id: 'theme-name', value: labelOf(name), spellcheck: 'false', onchange: (e) => rename(name, e.target.value) }));
  const classHint = el('div', { class: 'fader-hint' }, 'Class: ', el('code', {}, `theme-${name}`), root ? '. The root theme is always "default" in code.' : '. Made from the name.');
  const diceAll = el('button', { class: 'small-btn dice-all', type: 'button', onclick: () => randomizeTheme(name) }, die(), root ? 'Randomize the whole set' : 'Randomize this theme');
  if (root) parts.push(el('div', { class: 'group' }, nameField, classHint, diceAll));
  else {
    parts.push(el('div', { class: 'group' },
      nameField,
      classHint,
      el('div', { class: 'field' }, el('label', { for: 'theme-parent' }, 'Parent'),
        el('select', { id: 'theme-parent', onchange: (e) => { t.parent = e.target.value; renderThemes(); update(); } },
          ...possibleParents(name).map((p) => el('option', { value: p, selected: p === t.parent }, labelOf(p))))),
      el('div', { class: 'fader-hint', id: 'theme-kind' }),
      diceAll,
    ));
  }
  const missing = [];
  for (const [key, label] of SECTIONS) {
    if (HIDDEN_SECTIONS.includes(key)) continue;
    if (!shows(name, key)) { missing.push([key, label]); continue; }
    const closed = pane.closedSections.includes(key);
    const head = el('div', { class: 'group-head' },
      el('button', { class: 'section-toggle', type: 'button', 'aria-expanded': String(!closed), onclick: () => toggleSection(key) },
        el('span', { class: 'chev', 'aria-hidden': 'true' }, caret()), el('h2', {}, label)),
      el('button', { class: 'x dice', type: 'button', 'aria-label': `Randomize ${label.toLowerCase()}`, title: `Randomize ${label.toLowerCase()}`, onclick: () => RANDOMIZE[key](name) }, die()),
      root || key === 'colors' ? null : el('button', { class: 'x', type: 'button', 'aria-label': `Stop overriding ${label.toLowerCase()}`, title: `Use the parent's ${label.toLowerCase()}`, onclick: () => removeSection(name, key) }, '×'));
    parts.push(el('section', { class: `group ${closed ? 'collapsed' : ''}`, 'data-section': key }, head, ...SECTION_CONTROLS[key]()));
  }
  if (missing.length) {
    parts.push(el('div', { class: 'overrides' }, 'Override:',
      ...missing.map(([key, label]) => el('button', { class: 'small-btn', type: 'button', onclick: () => addSection(name, key) }, `+ ${label}`))));
  }
  // A rule between sections.
  // Delete is not a main action, so it is last, inside the open card.
  if (!root) {
    parts.push(el('div', { class: 'group card-delete' },
      el('button', { class: 'small-btn delete-btn', type: 'button', onclick: () => removeTheme(name) }, el('span', { class: 'tm-icon', 'aria-hidden': 'true' }, 'delete'), `Delete ${labelOf(name)}`),
      el('div', { class: 'fader-hint' }, 'Its children move up to its parent.')));
  }
  return el('div', { class: 'card-body' }, ...parts.flatMap((p, i) => (i ? [el('hr'), p] : [p])));
}

// Add an override section, open it, and scroll it to the top of the inputs pane, after it draws.
function addSection(name, key) {
  (added[name] ??= new Set()).add(key);
  pane.closedSections = pane.closedSections.filter((k) => k !== key);
  applyPane();
  renderThemes();
  requestAnimationFrame(() => requestAnimationFrame(() => scrollToSection(name, key)));
}
// A section near the end of the pane has too little below it to reach the top, so the pane gets
// that much room at the bottom, until a card opens or closes. On narrow screens, the page scrolls.
function scrollToSection(name, key) {
  const section = document.querySelector(`[data-card="${name}"] [data-section="${key}"]`);
  if (!section) return;
  if (NARROW.matches) { section.scrollIntoView({ block: 'start' }); return; }
  const box = $('#controls');
  const top = Math.round(section.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 8);
  const short = top - (box.scrollHeight - box.clientHeight);
  if (short > 0) box.style.paddingBottom = `${parseFloat(getComputedStyle(box).paddingBottom) + short}px`;
  box.scrollTo({ top });
}

// Sections open and close from their heading, for every theme at once.
function toggleSection(key) {
  pane.closedSections = pane.closedSections.includes(key) ? pane.closedSections.filter((k) => k !== key) : [...pane.closedSections, key];
  applyPane();
  for (const section of document.querySelectorAll(`[data-section="${key}"]`)) {
    const closed = pane.closedSections.includes(key);
    section.classList.toggle('collapsed', closed);
    section.querySelector('.section-toggle').setAttribute('aria-expanded', String(!closed));
  }
}

// Turn each theme's preset into its own feels, the preset's values under any it already sets.
// "inherit" means the parent's value, which in this model is simply a feel that is not set.
// Each theme's colors as `base` and `action`, never `color`, so that each picker edits one role.
// In version 1 of the inputs, `neutral` was base, `color` was action only, and `fillLabel`
// flipped the fills. Version 2 has no fillLabel.
function toRoles(themes, version) {
  for (const t of Object.values(themes)) {
    delete t.fillLabel;
    // Every theme now ships both contrast levels, so a saved level goes away.
    if (t.contrast) delete t.contrast.level;
    // Removed feels stay in the saved themes, so they come back on a branch that has them.
    // The engine skips them.
    if (version === 1 && 'neutral' in t) { t.base ??= t.neutral; delete t.neutral; }
    // Solidity is now clarity, and thickness thinness, the other way round.
    if (t.feel) t.feel = turnOldFeels(t.feel);
    if ('color' in t) {
      if (version !== 1) t.base ??= t.color;
      t.action ??= t.color;
      delete t.color;
    }
  }
  return themes;
}

function expandPresets(themes) {
  for (const t of Object.values(themes)) {
    if (!t.preset) continue;
    const full = Object.fromEntries(Object.entries(FEELS).map(([k, spec]) => [k, PRESETS[t.preset]?.feel[k] ?? spec.default]));
    const feel = { ...full, ...t.feel };
    for (const [k, v] of Object.entries(feel)) if (v === INHERIT) delete feel[k];
    t.feel = feel;
    delete t.preset;
  }
  return themes;
}

function removeSection(name, key) {
  added[name]?.delete(key);
  for (const field of SECTIONS.find((s) => s[0] === key)[2]) delete state.themes[name][field];
  renderThemes();
  update();
}

// What people see for a theme: its label, or one made from its name, such as "Warning".
const labelOf = (name) => state.themes[name]?.label ?? defaultLabel(name);
const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The Name field sets the label, any text, and makes the theme name from it: "Big Sale" is
// big-sale. The root keeps the name "default". If the name is taken, the theme keeps its old one.
function rename(from, raw) {
  const label = raw.trim();
  if (!label) { renderThemes(); return; }
  const wanted = from === ROOT ? ROOT : themeName(label) || from;
  const to = wanted !== from && state.themes[wanted] ? from : wanted;
  const t = state.themes[from];
  if (label === defaultLabel(to)) delete t.label; else t.label = label;
  if (to === from) { renderThemes(); update(); return; }
  state.themes = Object.fromEntries(Object.entries(state.themes).map(([k, v]) => [k === from ? to : k, v]));
  for (const t of Object.values(state.themes)) if (t.parent === from) t.parent = to;
  if (added[from]) { added[to] = added[from]; delete added[from]; }
  if (state.selected === from) state.selected = to;
  if (openCard === from) openCard = to;
  renderThemes();
  update();
}

function removeTheme(name) {
  const { parent } = state.themes[name];
  for (const t of Object.values(state.themes)) if (t.parent === name) t.parent = parent;
  delete state.themes[name];
  delete added[name];
  if (state.selected === name) state.selected = parent;
  if (openCard === name) openCard = parent;
  renderThemes();
  update();
}

// The caret, the same everywhere: right on a closed card or section (CSS turns it down when it
// opens), and down on a button that opens a menu. The preview's summaries draw the same shape in
// CSS (see .theme-preview), and the View button has it in the HTML.
const CARET_PATHS = { right: 'M6 3.5 10.5 8 6 12.5', down: 'M3.5 6 8 10.5 12.5 6' };
const caret = (dir = 'right') => svg('svg', { class: 'caret', width: 12, height: 12, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, svg('path', { d: CARET_PATHS[dir] }));

// ---- Moving themes. Drag a card by its bar or its grip onto another: onto the top quarter of its bar to put it
// before that theme, onto the bottom quarter to put it after, and onto the middle to make it a
// child. Its children move with it. A theme cannot go into itself or its own children, and the
// root stays first. Sibling order is the order of the keys in state.themes, so a move rebuilds it.
function moveTheme(name, target, where) {
  if (!possibleParents(name).includes(target)) return;
  const parent = where === 'inside' ? target : state.themes[target].parent;
  if (!parent) return;
  const t = { ...state.themes[name], parent };
  const rest = Object.entries(state.themes).filter(([k]) => k !== name);
  const at = where === 'inside' ? rest.length : rest.findIndex(([k]) => k === target) + (where === 'after' ? 1 : 0);
  rest.splice(at, 0, [name, t]);
  state.themes = Object.fromEntries(rest);
  renderThemes();
  update();
}

// Where a drop on a card's bar would put the theme: before, after, or inside. Only inside the root.
const dropPlace = (e, target) => {
  if (target === ROOT) return 'inside';
  const r = e.currentTarget.getBoundingClientRect();
  const y = (e.clientY - r.top) / r.height;
  return y < 0.25 ? 'before' : y > 0.75 ? 'after' : 'inside';
};
const lastDescendant = (name) => {
  const order = treeOrder();
  let last = name;
  for (const n of order.slice(order.indexOf(name) + 1)) {
    let p = state.themes[n].parent;
    while (p && p !== name) p = state.themes[p]?.parent;
    if (p !== name) break;
    last = n;
  }
  return last;
};
let dragging = null;
const clearDrop = () => document.querySelectorAll('[data-drop]').forEach((n) => n.removeAttribute('data-drop'));
const dragHandlers = (name) => ({
  ondragstart: (e) => {
    dragging = name;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', labelOf(name));
    // The drag image is the bar, as the bar is what drags. The card itself folds while it moves,
    // so an open card does not push the drop targets away. Not at once: a change to the dragged
    // element during dragstart can cancel the drag.
    const card = e.currentTarget.closest('.card');
    setTimeout(() => card.classList.add('dragging'));
  },
  ondragend: (e) => { dragging = null; clearDrop(); e.currentTarget.closest('.card').classList.remove('dragging'); },
  ondragover: (e) => {
    if (!dragging || !possibleParents(dragging).includes(name)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const place = dropPlace(e, name);
    // A theme dropped after another goes after that theme's children too, so the line goes under
    // the last of them.
    const below = place === 'after' ? lastDescendant(name) : name;
    const card = document.querySelector(`[data-card="${below}"]`);
    if (card.dataset.drop !== place) { clearDrop(); card.dataset.drop = place; }
  },
  ondragleave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) clearDrop(); },
  ondrop: (e) => {
    e.preventDefault();
    const from = dragging;
    clearDrop();
    if (from) moveTheme(from, name, dropPlace(e, name));
  },
});

// From the keyboard, on a grip, as in most sortable lists: Space or Enter lifts the theme, Up and
// Down move it past its siblings, Right nests it in the theme above it, and Left moves it out, after
// its parent. Space or Enter drops it, and Escape puts it back. A live region says each step. Tab,
// or a click anywhere, drops it where it is.
let lifted = null;
let liftedFrom = null;
const announce = (text) => { $('#move-status').textContent = text; };
const siblingsOf = (name) => treeOrder().filter((n) => n !== ROOT && state.themes[n].parent === state.themes[name].parent);
const placeOf = (name) => {
  const siblings = siblingsOf(name);
  return `${labelOf(name)} is ${siblings.indexOf(name) + 1} of ${siblings.length} in ${labelOf(state.themes[name].parent)}.`;
};
const focusGrip = (name) => document.querySelector(`[data-card="${name}"] .grip`)?.focus();
function liftTheme(name) {
  lifted = name;
  liftedFrom = structuredClone(state.themes);
  renderThemes();
  focusGrip(name);
  announce(`Lifted ${labelOf(name)}. ${placeOf(name)} Up and Down move it. Right puts it in the theme above, and Left moves it out. Space drops it, and Escape puts it back.`);
}
function dropTheme() {
  const name = lifted;
  lifted = null;
  liftedFrom = null;
  renderThemes();
  focusGrip(name);
  announce(`Dropped. ${placeOf(name)}`);
}
function cancelMove() {
  const name = lifted;
  state.themes = liftedFrom;
  lifted = null;
  liftedFrom = null;
  renderThemes();
  update();
  focusGrip(name);
  announce(`Moved back. ${placeOf(name)}`);
}
function gripKey(e, name) {
  if (e.key === 'Tab') { if (lifted) dropTheme(); return; }
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (lifted === name) dropTheme(); else liftTheme(name); return; }
  if (lifted !== name) return;
  if (e.key === 'Escape') { e.preventDefault(); cancelMove(); return; }
  const siblings = siblingsOf(name);
  const i = siblings.indexOf(name);
  const parent = state.themes[name].parent;
  const move = {
    ArrowUp: siblings[i - 1] && [siblings[i - 1], 'before'],
    ArrowDown: siblings[i + 1] && [siblings[i + 1], 'after'],
    ArrowRight: siblings[i - 1] && [siblings[i - 1], 'inside'],
    ArrowLeft: parent !== ROOT && [parent, 'after'],
  };
  if (!(e.key in move)) return;
  e.preventDefault();
  if (!move[e.key]) { announce(`${labelOf(name)} cannot go that way. ${placeOf(name)}`); return; }
  moveTheme(name, ...move[e.key]);
  focusGrip(name);
  announce(placeOf(name));
}
document.addEventListener('pointerdown', (e) => { if (lifted && !e.target.closest(`[data-card="${lifted}"] .grip`)) dropTheme(); });

// A new child takes the first semantic theme name that is not taken yet, such as danger or
// warning, with its suggested color, so a theme set grows toward the themes that most systems
// need. When all of them are taken, it is child-1, child-2, and so on. Rename it at any time.
// With All on in the preview, a new theme shows too, and the preview scrolls to it.
function showNewTheme(name) {
  if (!preview.follow && built?.order.every((n) => preview.shown.includes(n))) {
    preview.shown = [...preview.shown, name];
    preview.scrollTo = name;
  }
}
const NEW_COLORS = ['#d6336c', '#0f9d8a', '#8a4fff', '#f2b705', '#2b8a3e', '#e8590c'];
function addChild(parent) {
  const taken = (n) => n in state.themes;
  const semantic = SEMANTIC_THEMES.find((s) => !taken(s.name) && !s.aliases.some(taken));
  let i = 1;
  while (!semantic && taken(`child-${i}`)) i++;
  const name = semantic?.name ?? `child-${i}`;
  showNewTheme(name);
  state.themes[name] = { parent, action: semantic?.color ?? NEW_COLORS[(i - 1) % NEW_COLORS.length] };
  state.selected = name;
  openCard = name;
  renderThemes();
  update();
}

// ---- The controls in each section. They change the open theme's own fields.

const FEEL_COUNT = Object.keys(FEELS).length;
// Set one feel as the open theme's own, from a slider or the chart.
const setOwnFeel = (name, value) => { own().feel = { ...own().feel, [name]: value }; update(); };

// The axes of the chart and the sliders: the feels, and Motion after Clear. Motion is the
// theme's animation, not a feel, so it has three stops: none, fade, and move. With none, Play
// and Energy hide, because they tune motion.
const MOTION = { label: 'Motion', stops: { none: 0, fade: 0.5, move: 1 } };
const ANIMATIONS = Object.keys(MOTION.stops);
const MOTION_FEELS = ['playfulness', 'energy'];
const AXES = Object.keys(FEELS).flatMap((k) => (k === 'clarity' ? [k, 'motion'] : [k]));
const axesFor = (animation) => AXES.filter((k) => animation !== 'none' || !MOTION_FEELS.includes(k));
const axisLabel = (name) => (name === 'motion' ? MOTION.label : FEELS[name].label);
const axisValue = (name, settings) => (name === 'motion' ? MOTION.stops[settings.animation] : settings.feel[name]);
const ownsAxis = (mine, name) => (name === 'motion' ? 'animation' in mine : ownsFeel(mine, name));
// The stop nearest a value from 0 to 1.
const toAnimation = (v) => ANIMATIONS.reduce((best, a) => (Math.abs(MOTION.stops[a] - v) < Math.abs(MOTION.stops[best] - v) ? a : best));
const axisWord = (name, v) => (name === 'motion' ? toAnimation(v) : feelWord(name, v));
function setAxis(name, value) {
  if (name !== 'motion') return setOwnFeel(name, value);
  const animation = toAnimation(value);
  if (own().animation === animation) return;
  own().animation = animation;
  update();
}

// ---- The feel chart: a spider chart of the feels that it shows, one spoke each, clockwise from
// the top in FEELS order. 0 is the middle and 1 the outer ring. Drag a node along its spoke to set that
// feel, or focus it and use the arrow keys. A filled node is the theme's own feel; a hollow
// one comes from the parent or the defaults.
const CHART = { r: 80, label: 100 };
const svg = (tag, attrs = {}, ...children) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  node.append(...children);
  return node;
};
// The spoke of the i-th of n feels: a unit vector, starting straight up.
const spoke = (i, n) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return [Math.cos(a), Math.sin(a)];
};
const at = (i, n, value, r = CHART.r) => spoke(i, n).map((u) => round2(u * value * r));
const round2 = (n) => Math.round(n * 100) / 100;
const ringPoints = (n, value) => Array.from({ length: n }, (_, i) => at(i, n, value).join(',')).join(' ');

function feelChart(names) {
  const n = names.length;
  const chart = svg('svg', { class: 'feel-chart', id: 'feel-chart', 'data-names': names.join(), viewBox: '-170 -118 340 236', role: 'group', 'aria-label': 'Feels chart' });
  for (const ring of [0.25, 0.5, 0.75, 1]) chart.append(svg('polygon', { class: 'feel-ring', points: ringPoints(n, ring) }));
  names.forEach((_, i) => chart.append(svg('line', { class: 'feel-spoke', x1: 0, y1: 0, x2: at(i, n, 1)[0], y2: at(i, n, 1)[1] })));
  chart.append(svg('polygon', { class: 'feel-shape', id: 'feel-shape' }));
  names.forEach((name, i) => {
    const [ux, uy] = spoke(i, n);
    const [lx, ly] = [ux * CHART.label, uy * CHART.label];
    const anchor = Math.abs(ux) < 0.2 ? 'middle' : ux > 0 ? 'start' : 'end';
    chart.append(svg('text', { class: 'feel-label', x: round2(lx), y: round2(ly + (uy > 0.5 ? 10 : uy < -0.5 ? -4 : 4)), 'text-anchor': anchor },
      axisLabel(name), svg('tspan', { class: 'feel-value', id: `chart-value-${name}`, dx: 4 })));
    // The node's value along its spoke, from a pointer position in the chart's units.
    const valueAt = (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(chart.getScreenCTM().inverse());
      return round2(Math.min(1, Math.max(0, (p.x * ux + p.y * uy) / CHART.r)));
    };
    const node = svg('g', {
      class: 'feel-node', id: `chart-node-${name}`, tabindex: 0, role: 'slider',
      'aria-label': axisLabel(name), 'aria-valuemin': 0, 'aria-valuemax': 1,
      onpointerdown: (e) => { node.setPointerCapture(e.pointerId); node.classList.add('dragging'); setAxis(name, valueAt(e)); e.preventDefault(); },
      onpointermove: (e) => { if (node.hasPointerCapture(e.pointerId)) { const v = valueAt(e); if (v !== node._value) setAxis(name, v); } },
      onpointerup: () => node.classList.remove('dragging'),
      onpointercancel: () => node.classList.remove('dragging'),
      onkeydown: (e) => {
        // Motion moves a whole stop at a time.
        const unit = name === 'motion' ? 0.5 : 0.01;
        const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key];
        const to = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : step === undefined ? undefined : round2(Math.min(1, Math.max(0, node._value + step * unit * (e.shiftKey && name !== 'motion' ? 10 : 1))));
        if (to === undefined) return;
        e.preventDefault();
        setAxis(name, to);
      },
    }, svg('circle', { class: 'feel-hit', r: 14 }), svg('circle', { class: 'feel-dot', r: 6 }));
    chart.append(node);
  });
  return chart;
}

// Move the shape and the nodes to the open theme's feels. A new chart takes the chart's place
// when the axes that it shows change.
function syncFeelChart(settings, mine, names) {
  const feel = Object.fromEntries(names.map((name) => [name, axisValue(name, settings)]));
  const n = names.length;
  if ($('#feel-chart').dataset.names !== names.join()) {
    const chart = feelChart(names);
    chart.toggleAttribute('hidden', $('#feel-chart').hasAttribute('hidden'));
    $('#feel-chart').replaceWith(chart);
  }
  $('#feel-shape').setAttribute('points', names.map((name, i) => at(i, n, feel[name]).join(',')).join(' '));
  names.forEach((name, i) => {
    const node = $(`#chart-node-${name}`);
    node._value = feel[name];
    node.setAttribute('transform', `translate(${at(i, n, feel[name]).join(' ')})`);
    node.setAttribute('aria-valuenow', feel[name]);
    node.setAttribute('aria-valuetext', name === 'motion' ? axisWord(name, feel[name]) : `${feelWord(name, feel[name])}, ${feel[name].toFixed(2)}`);
    node.classList.toggle('own', ownsAxis(mine, name));
    $(`#chart-value-${name}`).textContent = name === 'motion' ? axisWord(name, feel[name]) : feel[name].toFixed(2);
  });
}

// A part of a section: a small heading, an optional × at its right, and its controls.
const subgroup = (title, x, ...children) => el('div', { class: 'subgroup' }, el('div', { class: 'subgroup-head' }, el('h3', {}, title), x), ...children);
// A subgroup that opens and closes from its heading, like a section, for every theme at once.
const foldGroup = (key, title, ...children) => {
  const closed = pane.closedSections.includes(key);
  return el('div', { class: `subgroup ${closed ? 'collapsed' : ''}`, 'data-section': key },
    el('div', { class: 'subgroup-head' },
      el('button', { class: 'section-toggle', type: 'button', 'aria-expanded': String(!closed), onclick: () => toggleSection(key) },
        el('span', { class: 'chev', 'aria-hidden': 'true' }, caret()), el('h3', {}, title))),
    ...children);
};

const COLOR_CONTROLS = {
  contrast: () => [
    el('div', { class: 'model-row' }, el('span', { class: 'font-label' }, 'Method'),
      el('div', { class: 'tm-segmented tm-segmented--sm', id: 'method', role: 'group', 'aria-label': 'Contrast method' })),
    el('div', { class: 'fader-hint', id: 'contrast-note' }),
    el('div', { class: 'model-row' }, el('span', { class: 'font-label' }, 'Color model'),
      el('div', { class: 'tm-segmented tm-segmented--sm', id: 'model', role: 'group', 'aria-label': 'Color model' })),
    el('div', { class: 'fader-hint', id: 'model-note' }),
  ],
  action: () => [
    el('div', { class: 'color-row single' },
      el('input', { type: 'color', id: 'theme-color', 'aria-label': 'Action color', oninput: (e) => { own().action = e.target.value; update(); } }),
      el('span', { class: 'fader-hint', id: 'color-note' },
        el('span', { id: 'color-hex' }),
        el('button', { class: 'x', type: 'button', id: 'color-x', 'aria-label': "Use the parent's action color", title: "Use the parent's action color", onclick: () => { delete own().action; update(); } }, '×'))),
    // The gradient picker: the two ends' chips above the bar, and below it the solid chip, which
    // picks the one color for parts without the gradient. Shown when the action color is a gradient.
    el('div', { class: 'gradient-picker', id: 'gradient-picker' },
      el('div', { class: 'gp-ends' },
        el('input', { type: 'color', id: 'grad-from', 'aria-label': 'Gradient start color', oninput: (e) => setGradient('color', e.target.value) }),
        el('input', { type: 'color', id: 'grad-to', 'aria-label': 'Gradient end color', oninput: (e) => setGradient('to', e.target.value) })),
      el('div', { class: 'gp-bar', id: 'gp-bar' }),
      el('input', { type: 'range', class: 'gp-solid', id: 'grad-solid', min: 0, max: 100, step: 1, 'aria-label': 'Where the solid color sits on the gradient', oninput: (e) => setGradient('solid', Number(e.target.value) / 100) }),
      el('div', { class: 'fader-hint' }, 'The chip below the bar picks the solid color: for links, borders, focus rings, and other parts without the gradient.'),
      el('div', { class: 'fader', 'data-fader': 'gradientAngle' },
        el('div', { class: 'fader-head' }, el('label', { for: 'grad-angle' }, 'Angle'),
          el('span', { class: 'fader-right' }, el('output', { id: 'out-gradientAngle', for: 'grad-angle' }))),
        el('input', { type: 'range', id: 'grad-angle', min: 0, max: 355, step: 5, oninput: (e) => setGradient('angle', Number(e.target.value)) }))),
    el('div', { class: 'gradient-actions' },
      el('button', { class: 'small-btn', type: 'button', id: 'grad-on', onclick: startGradient }, '+ Gradient'),
      el('button', { class: 'small-btn', type: 'button', id: 'grad-off', onclick: () => { own().action = selected().settings.action; update(); } }, 'Make it solid')),
    el('div', { class: 'fader-hint' }, 'For links, buttons, checks, focus rings, and other parts that you act on, or that show their state.'),
    el('div', { class: 'fader-hint' }, 'Solid fills have light labels in light mode, and dark labels in dark mode, for every key color. To flip a part, give it the class tm-invert.'),
  ],
  base: () => [
    el('div', { class: 'color-row single' },
      el('input', { type: 'color', id: 'base-color', 'aria-label': 'Base color', oninput: (e) => { own().base = e.target.value; update(); } }),
      el('span', { class: 'fader-hint', id: 'base-note' },
        el('span', { id: 'base-hex' }),
        el('button', { class: 'x', type: 'button', id: 'base-x', 'aria-label': "Use the parent's base color", title: "Use the parent's base color", onclick: () => { delete own().base; update(); } }, '×'))),
    el('div', { class: 'fader-hint' }, 'For backgrounds, text, borders, and quiet buttons. A gray makes pure grays.'),
  ],
};

const SECTION_CONTROLS = {
  // From one color, then base, action, and contrast.
  colors: () => [
    foldGroup('theme-wheel', 'Color wheel', ...themeWheelControls()),
    subgroup('Base', null, ...COLOR_CONTROLS.base()),
    subgroup('Action', null, ...COLOR_CONTROLS.action()),
    subgroup('Contrast', el('button', { class: 'x', type: 'button', id: 'contrast-x', 'aria-label': "Use the parent's contrast", title: "Use the parent's contrast", onclick: () => { delete own().contrast; update(); } }, '×'), ...COLOR_CONTROLS.contrast()),
  ],
  type: () => [
    subgroup('Pairing', null, ...pairingControls()),
    subgroup('Type', null, ...TYPE_CONTROLS.fonts()),
    subgroup('Icons', null, ...TYPE_CONTROLS.icons()),
  ],
  feel: () => feelControls(),
};

// ---- Helpers: the wheels, the pairings, and the dice. They write ordinary inputs, so the
// exports do not change. The set wheel's rule is saved with the set, in this browser only. The
// pairing is the playground's own, for each theme, and is not saved.

const helperChoices = {};
const choices = (name = state.selected) => (helperChoices[name] ??= { pairing: null });
const die = () => svg('svg', { class: 'die', width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'aria-hidden': 'true' },
  svg('rect', { x: 2, y: 2, width: 12, height: 12, rx: 2.5 }),
  ...[[5.2, 5.2], [10.8, 5.2], [8, 8], [5.2, 10.8], [10.8, 10.8]].map(([cx, cy]) => svg('circle', { cx, cy, r: 1.1, fill: 'currentColor', stroke: 'none' })));
const chipRow = (id, label, options) => el('div', { class: 'helper-row' }, el('span', { class: 'font-label' }, label),
  el('div', { class: 'chips', id, role: 'group', 'aria-label': label }, ...Object.entries(options).map(([key, o]) => el('button', { class: 'chip', type: 'button', 'data-key': key }, o.label))));

// A theme's colors from the inputs, not from the build, so the wheels follow a drag at once.
// A theme without its own value takes its parent's, up to the root's default.
function inheritedRaw(name, field) {
  for (let n = name, i = 0; n && i < 50; n = state.themes[n]?.parent, i++) if (state.themes[n]?.[field]) return state.themes[n][field];
  return ROOT_DEFAULTS[field];
}
const solidOf = (action) => (typeof action === 'string' ? action : action.color);
const actionOf = (name) => solidOf(inheritedRaw(name, 'action'));
// Set a theme's action color, and keep its gradient's shape when it has one.
const setAction = (name, hex) => { state.themes[name].action = moveAction(inheritedRaw(name, 'action'), hex); };

// ---- The set wheel: one dot for each theme with its own action color. The rule's spokes start
// at the primary, the root theme. Themes fill the spokes clockwise, and more themes than spokes
// make fans: see wheelNodes. Status themes (danger, warning, success, info) take the free places
// nearest their usual hues first. The primary's place is always its own. Each theme keeps its own
// lightness and takes the primary's saturation.
// A spoke without a theme is a hollow dot, and so is a status theme that the set does not have, in
// its arc: drag it or click it to add the theme.
const SLOT_COLORS = Object.fromEntries(SEMANTIC_THEMES.map((s) => [s.name, s.color]));
const NEW_NAMES = ['secondary', 'accent', 'tertiary'];
const statusTheme = (slot) => Object.keys(state.themes).find((n) => statusSlotOf(n) === slot);
const wheelThemes = () => [ROOT, ...treeOrder().filter((n) => n !== ROOT && state.themes[n].action)];

// A new theme from the wheel. With All on in the preview, it shows there too.
function addWheelTheme(name, hex) {
  state.themes[name] = { parent: ROOT, action: hex };
  showNewTheme(name);
}

// Where each theme goes: the places, which place each theme takes, and the color at a place.
function setLayout() {
  const names = wheelThemes();
  const { rule, spread } = state.wheel;
  const primary = actionOf(ROOT);
  const nodes = wheelNodes(rule, hueOf(primary), spread, names.length);
  const at = assignNodes(nodes, names);
  const s = saturationOf(primary);
  const colorAt = (i, name) => (i === 0 ? primary : atSaturation(lightnessOf(name ? actionOf(name) : primary), s, nodes[i].hue));
  const taken = new Set(Object.values(at));
  return { names, nodes, at, colorAt, empty: nodes.map((_, i) => i).filter((i) => !taken.has(i)) };
}
// Give each theme the color at its place. A theme with its own theme wheel then moves its gradient's
// end and its base to follow.
function applySet() {
  const { names, at, colorAt } = setLayout();
  for (const n of names.slice(1)) setAction(n, colorAt(at[n], n));
  for (const n of names) if (state.wheel.themes?.[n]) applyThemeWheel(n);
}

// The set wheel's dots, from the bottom up. `key` is what a drag moves. A hollow dot has `add`,
// the name of the theme it adds.
function setDots() {
  const { names, nodes, at, colorAt, empty } = setLayout();
  const dots = [];
  for (const slot of STATUS_SLOTS) {
    if (!statusTheme(slot)) dots.push({ key: `add:${slot}`, add: slot, kind: 'status', hex: SLOT_COLORS[slot], hollow: true, label: defaultLabel(slot) });
  }
  const unused = NEW_NAMES.filter((n) => !(n in state.themes));
  empty.forEach((i, k) => {
    const name = unused[k] ?? `color-${i + 1}`;
    dots.push({ key: `add:${name}`, add: name, place: i, kind: 'brand', hex: colorAt(i), hollow: true, label: defaultLabel(name) });
  });
  for (const n of names.slice(1)) dots.push({ key: `theme:${n}`, theme: n, place: at[n], kind: statusSlotOf(n) ? 'status' : 'brand', hex: actionOf(n), label: labelOf(n) });
  dots.push({ key: 'primary', theme: ROOT, place: 0, kind: 'primary', hex: actionOf(ROOT), label: labelOf(ROOT) });
  return dots.map((d) => ({ ...d, spokeHex: d.place === undefined ? null : colorAt(d.place, d.theme) }));
}

// Move a dot on the set wheel to a point. The primary moves the whole rule, and every drag sets
// the primary's saturation, the distance from the center. Returns true when it added a theme.
function dragSetDot(key, x, y) {
  const { h, s } = wheelPolar(x, y);
  const w = state.wheel;
  const primary = actionOf(ROOT);
  if (key.startsWith('add:')) {
    const name = key.slice('add:'.length);
    if (!(name in state.themes)) {
      addWheelTheme(name, atSaturation(lightnessOf(primary), s, h));
      applySet();
      return true;
    }
    key = `theme:${name}`;
  }
  let hue = h;
  if (key !== 'primary') {
    const { nodes, at } = setLayout();
    const i = at[key.slice('theme:'.length)];
    if (i > 0) { const next = dragNode(w.rule, nodes, i, h, hueOf(primary), w.spread); hue = next.primaryHue; w.spread = next.spread; }
  }
  setAction(ROOT, atSaturation(lightnessOf(primary), s, hue));
  applySet();
  return false;
}

// A wheel: the canvas, the marks on top, and pointer drags. `dots()` lists what can move, and
// `move(key, x, y)` moves one. A press away from every dot moves `fallback`.
// The marks follow every move. When updates are quick, the preview rebuilds at most every
// REBUILD_MS, from the latest colors. When an update takes longer than SLOW_MS, as with many
// themes in the preview, the preview waits for the wheel to rest: see wheelRest.
const REBUILD_MS = 150;
// With ?live in the URL, the preview never waits for a rest, to compare.
const SLOW_MS = new URLSearchParams(location.search).has('live') ? Infinity : 50;
function wheelBox(id, { dots, move, fallback, sync }) {
  const box = el('div', { class: 'wheel', id, style: `width:${WHEEL.size}px;height:${WHEEL.size}px` },
    el('canvas', { width: WHEEL.size, height: WHEEL.size, 'aria-hidden': 'true' }),
    svg('svg', { class: 'wheel-marks', width: WHEEL.size, height: WHEEL.size, viewBox: `0 0 ${WHEEL.size} ${WHEEL.size}`, role: 'img', 'aria-label': 'Color wheel' }));
  box.querySelector('canvas').getContext('2d').putImageData(wheelImage(), 0, 0);
  const at = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let key = null;
  let lastBuild = 0;
  let pending = 0;
  const rebuild = () => { clearTimeout(pending); pending = 0; lastBuild = performance.now(); update(); };
  const drag = (e) => {
    const addedTheme = move(key, ...at(e));
    sync();
    if (addedTheme) renderThemes();
    if (wheelRest.on) { wheelMoved(); clearTimeout(pending); pending = setTimeout(update, SETTLE_MS); return; }
    const wait = REBUILD_MS - (performance.now() - lastBuild);
    if (wait <= 0) rebuild();
    else if (!pending) pending = setTimeout(rebuild, wait);
  };
  box.addEventListener('pointerdown', (e) => {
    const [x, y] = at(e);
    // The nearest dot within reach, and the top one when two overlap.
    let best = 14;
    key = fallback();
    for (const d of dots()) { const [dx, dy] = wheelPoint(d.hex); const dist = Math.hypot(dx - x, dy - y); if (dist <= best) { best = dist; key = d.key; } }
    box.setPointerCapture(e.pointerId);
    box.classList.add('dragging');
    holdStep(true);
    wheelRest.on = updateCost > SLOW_MS;
    if (PERF) console.log(`[perf] wheel drag: ${wheelRest.on ? 'waits for rests' : 'live'}, last update ${Math.round(updateCost)} ms`);
    drag(e);
    e.preventDefault();
  });
  box.addEventListener('pointermove', (e) => { if (box.hasPointerCapture(e.pointerId)) drag(e); });
  const end = () => {
    box.classList.remove('dragging');
    clearTimeout(pending);
    if (wheelRest.on) wheelLetGo();
    else if (pending) rebuild();
    pending = 0;
    holdStep(false);
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
  return box;
}

// Draw a wheel's marks: spokes, arcs at the rim, then the dots.
function drawMarks(box, { spokes = [], arcs = [], dots }) {
  const mid = WHEEL.size / 2;
  const R = WHEEL.r + 5;
  box.querySelector('.wheel-marks').replaceChildren(
    svg('circle', { class: 'wheel-rim', cx: mid, cy: mid, r: WHEEL.r }),
    ...arcs.map(({ from, to, hex }) => {
      const [x1, y1] = wheelAt(from, 1, R);
      const [x2, y2] = wheelAt(to, 1, R);
      return svg('path', { class: 'wheel-arc', d: `M${x1} ${y1}A${R} ${R} 0 0 1 ${x2} ${y2}`, stroke: hex });
    }),
    ...spokes.map((hex) => { const [x, y] = wheelPoint(hex); return svg('line', { class: 'wheel-spoke', x1: mid, y1: mid, x2: x, y2: y }); }),
    ...dots.map((d) => {
      const [x, y] = wheelPoint(d.hex);
      const r = { primary: 10, brand: 8, status: 7, base: 6 }[d.kind] ?? 8;
      const shape = d.kind === 'base'
        ? svg('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, rx: 3 })
        : svg('circle', { cx: x, cy: y, r });
      shape.setAttribute('class', `wheel-dot wheel-${d.kind}${d.hollow ? ' hollow' : ''}`);
      shape.setAttribute(d.hollow ? 'stroke' : 'fill', d.hex);
      shape.append(svg('title', {}, d.tip ?? (d.hollow ? `${d.label}: drag or click to add` : d.label)));
      return shape;
    }),
  );
}

function setWheelControls() {
  const box = wheelBox('set-wheel', { dots: setDots, move: dragSetDot, fallback: () => 'primary', sync: syncSetWheel });
  const rule = chipRow('set-rule', 'Rule', HARMONIES);
  rule.addEventListener('click', (e) => {
    const k = e.target.closest('[data-key]')?.dataset.key;
    if (!k) return;
    state.wheel.rule = k;
    applySet();
    syncSetWheel();
    update();
  });
  const spread = (v) => { state.wheel.spread = v; applySet(); syncSetWheel(); update(); };
  return [
    el('div', { class: 'group-head' },
      el('button', { class: 'section-toggle', type: 'button', 'aria-expanded': String(!pane.closedSections.includes('set-colors')), onclick: () => toggleSection('set-colors') },
        el('span', { class: 'chev', 'aria-hidden': 'true' }, caret()), el('h2', {}, 'Set colors')),
      el('button', { class: 'x dice', type: 'button', 'aria-label': 'Randomize the set colors', title: 'Randomize the set colors', onclick: randomizeSet }, die())),
    box,
    el('div', { class: 'wheel-legend', id: 'set-legend' }),
    rule,
    el('div', { class: 'fader', id: 'set-spread-row' },
      el('div', { class: 'fader-head' }, el('label', { for: 'set-spread' }, 'Spread'), el('output', { id: 'out-set-spread' })),
      el('input', { type: 'range', id: 'set-spread', min: SPREAD.min, max: SPREAD.max, step: 5, oninput: (e) => spread(Number(e.target.value)) })),
  ];
}

function syncSetWheel() {
  const box = $('#set-wheel');
  if (!box) return;
  const w = state.wheel;
  const dots = setDots();
  drawMarks(box, {
    spokes: dots.filter((d) => d.spokeHex).map((d) => d.spokeHex),
    arcs: STATUS_SLOTS.map((slot) => { const [from, to] = statusArc(slot); return { from, to, hex: SLOT_COLORS[slot] }; }),
    dots,
  });
  // Under the wheel: a button for each hollow dot, which adds its theme and opens it, like + Add a
  // child. Spokes first, then status themes.
  const adds = dots.filter((d) => d.hollow).sort((a, b) => (a.place ?? 1000) - (b.place ?? 1000));
  $('#set-legend').hidden = !adds.length;
  $('#set-legend').replaceChildren(...adds.map((d) => el('button', {
    class: 'legend-item hollow', type: 'button',
    onclick: () => {
      addWheelTheme(d.add, d.hex);
      applySet();
      state.selected = openCard = d.add;
      renderThemes();
      syncSetWheel();
      update();
    },
  }, el('i', { style: `--swatch: ${d.hex}` }), `+ ${d.label}`)));
  for (const b of document.querySelectorAll('#set-rule [data-key]')) b.setAttribute('aria-pressed', String(b.dataset.key === w.rule));
  $('#set-spread-row').hidden = !usesSpread(w.rule) && wheelThemes().length <= HARMONIES[w.rule].offsets(w.spread).length;
  $('#set-spread').value = w.spread;
  $('#out-set-spread').textContent = `${w.spread}°`;
}

// ---- The theme wheel: this theme's colors. The rule places the base from the action, and a
// gradient is a fan on the action's spoke: see THEME_RULES. Each theme keeps its own rule and
// spread, with the set. The root always has its base, the square. Another theme shows its
// parent's base as a hollow square until it sets its own. An action color from the parent is
// hollow too. A drag makes a hollow color the theme's own.
const THEME_WHEEL = { rule: 'single', spread: SPREAD.default };
const themeWheelOf = (name) => ({ ...THEME_WHEEL, ...state.wheel.themes?.[name] });
// The base's saturation, as a share of the action's. Until the theme has one, it is the share that
// its colors have now, so nothing moves.
function baseShareOf(name) {
  const own = state.wheel.themes?.[name]?.baseShare;
  if (own !== undefined) return own;
  return Math.min(1, saturationOf(inheritedRaw(name, 'base')) / Math.max(0.01, saturationOf(actionOf(name))));
}
const setThemeWheel = (name, next) => { state.wheel.themes = { ...state.wheel.themes, [name]: { ...themeWheelOf(name), ...next } }; };
// 1 when a gradient turns clockwise, -1 when it turns the other way, and 0 for a solid color.
const gradientSign = (action) => (typeof action === 'object' ? (turnOf(hueOf(action.color), hueOf(action.to)) < 0 ? -1 : 1) : 0);
const turnOf = (a, b) => ((b - a + 540) % 360) - 180;

// Put the theme's gradient end and base where its rule says. Each keeps its own lightness. The
// far end takes the action's saturation, and the base its share of it.
function applyThemeWheel(name) {
  const t = state.themes[name];
  const { rule, spread } = themeWheelOf(name);
  const action = inheritedRaw(name, 'action');
  const hex = solidOf(action);
  const hues = themeHues(rule, spread, hueOf(hex), gradientSign(action));
  if (t.action && typeof action === 'object') t.action = { ...action, to: atSaturation(lightnessOf(action.to), saturationOf(hex), hues.to) };
  if (t.base || name === ROOT) t.base = atSaturation(lightnessOf(inheritedRaw(name, 'base')), baseShareOf(name) * saturationOf(hex), hues.base);
}

function themeDots(name) {
  const t = state.themes[name];
  const action = inheritedRaw(name, 'action');
  const ownAction = !!t.action;
  const dots = [{ key: 'base', kind: 'base', hex: inheritedRaw(name, 'base'), hollow: name !== ROOT && !t.base, label: 'Base' }];
  if (typeof action === 'object') {
    dots.push({ key: 'to', kind: 'brand', hex: action.to, hollow: !ownAction, label: 'Gradient end' });
    dots.push({ key: 'from', kind: 'primary', hex: action.color, hollow: !ownAction, label: 'Action' });
  } else dots.push({ key: 'action', kind: 'primary', hex: action, hollow: !ownAction, label: 'Action' });
  return dots.map((d) => (d.hollow ? { ...d, tip: `${d.label}, from the parent: drag to make it this theme's own` } : d));
}
function dragThemeDot(key, x, y) {
  const name = state.selected;
  const { h, s } = wheelPolar(x, y);
  const t = state.themes[name];
  const { rule, spread } = themeWheelOf(name);
  const action = inheritedRaw(name, 'action');
  const hex = solidOf(action);
  if (key === 'base') {
    // The base's distance from the center sets its share of the action's saturation. With the
    // action from the parent, the base moves alone.
    const base = inheritedRaw(name, 'base');
    const share = Math.min(1, s / Math.max(0.01, saturationOf(hex)));
    setThemeWheel(name, { baseShare: share });
    let hue = h;
    if (t.action) {
      const next = dragBase(rule, spread, hueOf(hex), gradientSign(action), h);
      setThemeWheel(name, { spread: next.spread });
      setAction(name, atSaturation(lightnessOf(hex), saturationOf(hex), next.actionHue));
      hue = themeHues(rule, next.spread, next.actionHue, gradientSign(action)).base;
    }
    t.base = atSaturation(lightnessOf(base), share * saturationOf(hex), hue);
    applyThemeWheel(name);
    return false;
  }
  if (key === 'to') {
    // The far end sets the spread, and which way the gradient turns.
    const angle = turnOf(hueOf(hex), h);
    setThemeWheel(name, { spread: spreadForTurn(angle) });
    t.action = { ...action, to: atSaturation(lightnessOf(action.to), saturationOf(hex), hueOf(hex) + angle) };
  } else setAction(name, atSaturation(lightnessOf(hex), s, h));
  applyThemeWheel(name);
  return false;
}
function themeWheelControls() {
  const fallback = () => (typeof inheritedRaw(state.selected, 'action') === 'object' ? 'from' : 'action');
  const rule = chipRow('theme-rule', 'Rule', THEME_RULES);
  rule.addEventListener('click', (e) => {
    const k = e.target.closest('[data-key]')?.dataset.key;
    if (!k) return;
    setThemeWheel(state.selected, { rule: k });
    applyThemeWheel(state.selected);
    syncThemeWheel();
    update();
  });
  const spread = (v) => { setThemeWheel(state.selected, { spread: v }); applyThemeWheel(state.selected); syncThemeWheel(); update(); };
  return [
    wheelBox('theme-wheel', { dots: () => themeDots(state.selected), move: dragThemeDot, fallback, sync: syncThemeWheel }),
    rule,
    el('div', { class: 'fader', id: 'theme-spread-row' },
      el('div', { class: 'fader-head' }, el('label', { for: 'theme-spread' }, 'Spread'), el('output', { id: 'out-theme-spread' })),
      el('input', { type: 'range', id: 'theme-spread', min: SPREAD.min, max: SPREAD.max, step: 5, oninput: (e) => spread(Number(e.target.value)) })),
  ];
}
function syncThemeWheel() {
  const box = $('#theme-wheel');
  const name = state.selected;
  if (!box || !state.themes[name]) return;
  const dots = themeDots(name);
  drawMarks(box, { spokes: dots.map((d) => d.hex), dots });
  const w = themeWheelOf(name);
  for (const b of document.querySelectorAll('#theme-rule [data-key]')) b.setAttribute('aria-pressed', String(b.dataset.key === w.rule));
  $('#theme-spread-row').hidden = w.rule !== 'analogous' && typeof inheritedRaw(name, 'action') !== 'object';
  $('#theme-spread').value = w.spread;
  $('#out-theme-spread').textContent = `${w.spread}°`;
}

function pairingControls() {
  const row = chipRow('pairing', 'Fonts', PAIRINGS);
  row.addEventListener('click', (e) => { const k = e.target.closest('[data-key]')?.dataset.key; if (k) { choices().pairing = k; randomizeType(state.selected); } });
  return [el('div', { class: 'fader-hint' }, 'Pick a style, and the playground picks a heading font, a body font, and icons for it. Pick it again, or roll the die, for another.'), row];
}
function syncPairing() {
  const c = choices();
  for (const b of document.querySelectorAll('#pairing [data-key]')) b.setAttribute('aria-pressed', String(b.dataset.key === c.pairing));
}

// ---- Dice: the set's colors, each section of a theme, and a whole theme.

// The set: a primary, a rule, and a spread. The other themes follow the rule. Every theme on the
// wheel is solid, or every one is a gradient that turns the same way.
function randomizeSet() {
  const r = rollSet();
  Object.assign(state.wheel, { rule: r.rule, spread: r.spread });
  setAction(ROOT, r.action);
  applySet();
  for (const n of wheelThemes()) state.themes[n].action = shapeAction(state.themes[n].action, actionOf(n), r.gradientTurn);
  syncSetWheel();
  renderThemes();
  update();
}
// One theme: its action color (and gradient), and its base, when it sets its own or is the root.
function randomizeColors(name) {
  const t = state.themes[name];
  const r = rollTheme(inheritedRaw(name, 'action'));
  t.action = r.action;
  if (name === ROOT || t.base) t.base = r.base;
  // A rule and a spread for the theme wheel, which places the gradient's end and the base.
  setThemeWheel(name, rollThemeWheel());
  applyThemeWheel(name);
  renderThemes();
  update();
}
function randomizeType(name) {
  const r = rollType(choices(name).pairing ?? 'any', fontChoices.groups);
  const t = state.themes[name];
  Object.assign(t, { font: r.font, monoFont: r.monoFont, typeVariance: r.typeVariance, icons: r.icons });
  if (r.headingFont) t.headingFont = r.headingFont;
  else delete t.headingFont;
  (added[name] ??= new Set()).add('type');
  renderThemes();
  update();
}
function randomizeFeel(name) {
  const r = rollFeel(PRESETS, FEELS);
  const t = state.themes[name];
  const kept = Object.fromEntries(Object.entries(t.feel ?? {}).filter(([k]) => !FEELS[k]));
  t.feel = { ...kept, ...r.feel };
  t.animation = r.animation;
  delete t.preset;
  (added[name] ??= new Set()).add('feel');
  renderThemes();
  update();
}
const RANDOMIZE = { colors: randomizeColors, type: randomizeType, feel: randomizeFeel };
// A whole theme: colors, type, and feel. On the root, the colors are the whole set's, and the
// root's base. A child gets new colors only, unless it already sets its own type or feel.
function randomizeTheme(name) {
  if (name === ROOT) {
    randomizeSet();
    state.themes[ROOT].base = rollTheme(actionOf(ROOT)).base;
  } else randomizeColors(name);
  if (name === ROOT || shows(name, 'type')) randomizeType(name);
  if (name === ROOT || shows(name, 'feel')) randomizeFeel(name);
}

// ---- Undo and redo: snapshots of the set's themes and wheel. A drag on a wheel, or a run of
// quick changes such as a slider's, is one step. Opening another set starts a new history.
const HISTORY_MAX = 100;
const steps = { set: null, undo: [], redo: [], last: null, open: false, hold: false, timer: 0 };
const snapshot = () => JSON.stringify({ themes: state.themes, wheel: state.wheel });
function remember() {
  if (steps.set !== sets.current) {
    Object.assign(steps, { set: sets.current, undo: [], redo: [], last: snapshot(), open: false });
    return;
  }
  const now = snapshot();
  if (now === steps.last) return;
  if (!steps.open) {
    steps.undo.push(steps.last);
    if (steps.undo.length > HISTORY_MAX) steps.undo.shift();
    steps.redo = [];
    steps.open = true;
  }
  steps.last = now;
  clearTimeout(steps.timer);
  if (!steps.hold) steps.timer = setTimeout(closeStep, 600);
}
function closeStep() { clearTimeout(steps.timer); steps.open = false; }
// A drag holds its step open until the pointer lets go.
function holdStep(on) {
  steps.hold = on;
  if (on) return;
  remember();
  closeStep();
}
function travel(from, to) {
  remember();
  closeStep();
  if (!from.length) return;
  to.push(steps.last);
  const s = JSON.parse(from.pop());
  Object.assign(state, s);
  steps.last = snapshot();
  if (!state.themes[state.selected]) state.selected = ROOT;
  if (openCard && !state.themes[openCard]) openCard = state.selected;
  renderThemes();
  update();
}
const undo = () => travel(steps.undo, steps.redo);
const redo = () => travel(steps.redo, steps.undo);
// Cmd+Z and Shift+Cmd+Z (Ctrl on other systems), and Ctrl+Y. A text field keeps its own undo.
document.addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k !== 'z' && k !== 'y') return;
  const typing = e.target.closest?.('textarea, [contenteditable], input:not([type=range], [type=color], [type=checkbox], [type=radio], [type=button])');
  if (typing) return;
  e.preventDefault();
  if (k === 'y' || e.shiftKey) redo();
  else undo();
});

const TYPE_CONTROLS = {
  // Each role is a Google font picker. Empty means the font comes from the parent, or
  // for the root, the browser. "Browser default" turns a parent's web font off, and
  // "Your own font…" opens a dialog for a font file.
  fonts: () => {
    for (const menu of fontMenus) menu.destroy();
    fontMenus = [];
    return FONT_FIELDS.map(([field, label]) => {
      const input = el('input', {
        id: `font-${field}`, spellcheck: 'false', autocomplete: 'off',
        onchange: (e) => setFont(field, e.target.value.trim()),
      });
      fontMenus.push(combobox(input, {
        groups: () => fontGroups(field),
        onPick: (value) => {
          if (value !== OWN_FONT) return setFont(field, value);
          input.value = fontText(own()[field]);
          openOwnFont(field);
        },
        onOpen: themeMenu,
        onGroupShown: loadFontPreviews,
      }));
      return el('div', { class: 'font-field' },
        el('div', { class: 'font-row', 'data-font-row': field },
          el('label', { class: 'font-label', for: `font-${field}` }, label),
          input,
          el('button', { class: 'x', type: 'button', id: `font-x-${field}`, 'aria-label': `Clear the ${label.toLowerCase()} font`, title: 'Clear', onclick: () => setFont(field, '') }, '×')),
        el('div', { class: 'own-font-note fader-hint', id: `own-font-note-${field}`, hidden: true }));
    }).concat(varianceFader());
  },
  // The icons: corners from sharp to round, outlines or filled, and a line weight. Each one is
  // the theme's own once set.
  icons: () => [
    el('div', { class: 'fader', 'data-fader': 'iconStyle' },
      el('div', { class: 'fader-head' }, el('label', { for: 'icon-style' }, 'Corners'),
        el('span', { class: 'fader-right' }, el('output', { id: 'out-iconStyle', for: 'icon-style' }))),
      el('div', { class: 'fader-hint' }, 'From square corners and flat line ends to round ones.'),
      el('input', { type: 'range', id: 'icon-style', min: 0, max: ICON_CORNERS.length - 1, step: 1, oninput: (e) => setIcons('style', ICON_CORNERS[e.target.value][0]) }),
      el('div', { class: 'words' }, ...ICON_CORNERS.map(([style, word], i) => el('button', {
        type: 'button', style: `left: ${(i / (ICON_CORNERS.length - 1)) * 100}%`, 'data-word': style, onclick: () => setIcons('style', style),
      }, word)))),
    el('div', { class: 'model-row' }, el('span', { class: 'font-label' }, 'Fill'),
      el('div', { class: 'tm-segmented tm-segmented--sm', id: 'icon-fill', role: 'group', 'aria-label': 'Icon fill' })),
    el('div', { class: 'fader', 'data-fader': 'iconWeight' },
      el('div', { class: 'fader-head' }, el('label', { for: 'icon-weight' }, 'Weight'),
        el('span', { class: 'fader-right' }, el('output', { id: 'out-iconWeight', for: 'icon-weight' }))),
      el('div', { class: 'fader-hint' }, 'The line weight, like a font weight. Filled icons keep it for the parts that stay lines.'),
      el('input', { type: 'range', id: 'icon-weight', min: ICON_WEIGHT.min, max: ICON_WEIGHT.max, step: 50, oninput: (e) => setIcons('weight', Number(e.target.value)) }),
      el('div', { class: 'words' }, ...Object.entries(ICON_WEIGHT_WORDS).map(([word, value]) => el('button', {
        type: 'button', style: `left: ${((value - ICON_WEIGHT.min) / (ICON_WEIGHT.max - ICON_WEIGHT.min)) * 100}%`, 'data-word': word, onclick: () => setIcons('weight', value),
      }, word)))),
  ],
};

// The feels: a preset, then animation, then the feels as a spider chart or as sliders. The link
// under the preset swaps the two views.
function feelControls() {
  // Apply a preset: a one-time stamp. It sets every feel as the theme's own, and the theme
  // keeps no link to the preset. Then each feel can be changed or removed on its own.
  const stamp = (valueOf, animation) => {
    // Removed feels stay, so they come back on a branch that has them.
    const kept = Object.fromEntries(Object.entries(own().feel ?? {}).filter(([k]) => !FEELS[k]));
    own().feel = { ...kept, ...Object.fromEntries(Object.entries(FEELS).map(([k, spec]) => [k, valueOf(k, spec)])) };
    delete own().preset;
    if (animation) own().animation = animation;
    $('#preset-menu').open = false;
    update();
  };
  return [
  el('details', { class: 'preset-menu', id: 'preset-menu' },
    el('summary', { class: 'tm-button tm-button--outline tm-button--sm' }, 'Apply a preset ', caret('down')),
    el('div', { class: 'preset-list', role: 'menu', 'aria-label': 'Presets' },
      ...Object.entries(PRESETS).map(([key, p]) => el('button', {
        type: 'button',
        role: 'menuitem',
        'data-preset': key,
        onclick: () => stamp((k, spec) => p.feel[k] ?? spec.default, p.animation ?? 'move'),
      }, p.label)),
      // Every feel at random, in the sliders' steps of 0.01. A playground stamp only: the
      // engine has no random preset, so a saved theme always builds the same.
      el('button', { type: 'button', role: 'menuitem', class: 'preset-lucky', onclick: () => stamp(() => Math.round(Math.random() * 100) / 100) }, 'I feel lucky'))),
  el('div', { class: 'preset-note', id: 'preset-note' }),
  el('button', { class: 'link-btn', type: 'button', id: 'feel-view', onclick: () => { pane.feelView = pane.feelView === 'sliders' ? 'chart' : 'sliders'; applyPane(); renderFeelView(); } }),
  feelChart(AXES),
  el('div', { class: 'group feel-sliders', id: 'feel-sliders', style: 'gap: 16px' }, motionFader(), ...Object.entries(FEELS).map(([name, spec]) => {
    const setFeel = (v) => setOwnFeel(name, v);
    return el('div', { class: 'fader', 'data-fader': name },
      el('div', { class: 'fader-head' }, el('label', { for: `feel-${name}` }, spec.label),
        el('span', { class: 'fader-right' }, el('output', { id: `out-${name}`, for: `feel-${name}` }),
          el('button', { class: 'x', type: 'button', id: `feel-x-${name}`, 'aria-label': `Use the parent's ${spec.label.toLowerCase()}`, title: "Use the parent's value", onclick: () => unsetFeel(name) }, '×'))),
      el('div', { class: 'fader-hint' }, FEEL_HINTS[name]),
      el('input', { type: 'range', id: `feel-${name}`, min: 0, max: 100, step: 1, oninput: (e) => setFeel(Number(e.target.value) / 100) }),
      el('div', { class: 'words' }, ...Object.entries(spec.stops).map(([word, value]) => el('button', {
        type: 'button', style: `left: ${value * 100}%`, 'data-word': word, onclick: () => setFeel(value),
      }, word))),
    );
  })),
  ];
}

// Motion's slider: three stops, none, fade, and move. It goes after Clear: renderControlsState
// puts the sliders in the order of the axes.
function motionFader() {
  return el('div', { class: 'fader', 'data-fader': 'motion' },
    el('div', { class: 'fader-head' }, el('label', { for: 'feel-motion' }, MOTION.label),
      el('span', { class: 'fader-right' }, el('output', { id: 'out-motion', for: 'feel-motion' }),
        el('button', { class: 'x', type: 'button', id: 'feel-x-motion', 'aria-label': "Use the parent's motion", title: "Use the parent's value", onclick: () => { delete own().animation; update(); } }, '×'))),
    el('div', { class: 'fader-hint', id: 'animation-note' }),
    el('input', { type: 'range', id: 'feel-motion', min: 0, max: ANIMATIONS.length - 1, step: 1, oninput: (e) => setAxis('motion', MOTION.stops[ANIMATIONS[e.target.value]]) }),
    el('div', { class: 'words' }, ...ANIMATIONS.map((word) => el('button', {
      type: 'button', style: `left: ${MOTION.stops[word] * 100}%`, 'data-word': word, onclick: () => setAxis('motion', MOTION.stops[word]),
    }, word))));
}

// Show the spider chart or the sliders, and name the other one on the link.
function renderFeelView() {
  if (!$('#feel-view')) return;
  const sliders = pane.feelView === 'sliders';
  // An SVG element has no hidden property, so the chart takes the attribute.
  $('#feel-chart').toggleAttribute('hidden', sliders);
  $('#feel-sliders').hidden = !sliders;
  $('#feel-view').textContent = sliders ? 'Show spider chart' : 'Show sliders';
}

// A feel is the theme's own when it sets it.
const ownsFeel = (mine, name) => mine.feel?.[name] !== undefined && mine.feel[name] !== INHERIT;

// Remove one feel, so the parent's value (or for the root, the default) shows through.
function unsetFeel(name) {
  const mine = own();
  const feel = { ...mine.feel };
  delete feel[name];
  if (Object.keys(feel).length) mine.feel = feel;
  else delete mine.feel;
  update();
}

// The icon styles from square to round, and the words that the slider shows.
const ICON_CORNERS = ICON_STYLES.map((style) => [style, style]);
// The action gradient. A change starts from what the theme shows, its own or its parent's.
const gradientInput = () => {
  const g = selected().settings.gradient;
  return { color: g.from, to: g.to, solid: g.solid, angle: g.angle };
};
const setGradient = (key, value) => { own().action = { ...gradientInput(), [key]: value }; update(); };
// A new gradient runs from the action color to the same color turned 60 degrees round the hue
// circle, at the same lightness and chroma, so it starts as a gentle shift.
function startGradient() {
  const from = selected().settings.action;
  const [L, C, h] = srgbToOklch(parseHex(from));
  own().action = { color: from, to: toHex(oklchToSrgb([L, C, (h + 60) % 360])), ...GRADIENT_DEFAULTS };
  update();
}

const ICON_WEIGHT_WORDS = { thin: 100, light: 300, regular: 400, bold: 700 };
const setIcons = (key, value) => { own().icons = { ...own().icons, [key]: value }; update(); };

// The type variance: a slider like a feel's, in the typography section.
function varianceFader() {
  const spec = TYPE_VARIANCE;
  const setVariance = (v) => { own().typeVariance = v; update(); };
  return el('div', { class: 'fader', 'data-fader': 'typeVariance' },
    el('div', { class: 'fader-head' }, el('label', { for: 'type-variance' }, spec.label),
      el('span', { class: 'fader-right' }, el('output', { id: 'out-typeVariance', for: 'type-variance' }),
        el('button', { class: 'x', type: 'button', id: 'variance-x', 'aria-label': "Use the parent's type variance", title: "Use the parent's value", onclick: () => { delete own().typeVariance; update(); } }, '×'))),
    el('div', { class: 'fader-hint' }, 'How fast headings grow. Small and body text barely move.'),
    el('input', { type: 'range', id: 'type-variance', min: 0, max: 100, step: 1, oninput: (e) => setVariance(Number(e.target.value) / 100) }),
    el('div', { class: 'words' }, ...Object.entries(spec.stops).map(([word, value]) => el('button', {
      type: 'button', style: `left: ${value * 100}%`, 'data-word': word, onclick: () => setVariance(value),
    }, word))),
  );
}

const BROWSER_FONT = 'Browser default';

// ---- Font menus: each row shows its name in its own font.
let fontMenus = [];

// The mono field lists the monospace fonts first.
function fontGroups(field) {
  const groups = fontChoices.groups.map((g) => ({
    label: g.label,
    items: g.fonts.map((f) => ({ value: f.family, font: `"${PREVIEW_PREFIX}${f.family}", ${f.fallback}` })),
  }));
  if (field === 'monoFont') groups.sort((a, b) => (b.label === 'Monospace') - (a.label === 'Monospace'));
  return [{ label: null, items: [{ value: BROWSER_FONT }, { value: OWN_FONT }] }, ...groups];
}

// The menu shows in the selected theme and the preview's mode, so it is a live sample of
// the menu part too.
function themeMenu(menu) {
  menu.className = `tm-menu ${themeClass(state.selected)}`;
  if (ui.mode === 'both') menu.removeAttribute('data-tm-mode');
  else menu.setAttribute('data-tm-mode', ui.mode);
}

// Each group loads its fonts once, when it scrolls into view: one small request with only the
// letters of the names (Google's text= subsets). They load under another name, so they never
// stand in for the full fonts that a theme loads.
const PREVIEW_PREFIX = 'Preview ';
const previewsLoaded = new Set();
async function loadFontPreviews(group) {
  const families = group.items.map((i) => i.value).filter((f) => f !== BROWSER_FONT && f !== OWN_FONT && !previewsLoaded.has(f));
  if (!families.length) return;
  families.forEach((f) => previewsLoaded.add(f));
  const text = [...new Set(families.join(''))].join('');
  const url = `https://fonts.googleapis.com/css2?${families.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}`).join('&')}&text=${encodeURIComponent(text)}&display=swap`;
  try {
    const css = await (await fetch(url)).text();
    document.head.append(el('style', { 'data-font-previews': group.label ?? '' }, css.replace(/font-family: '([^']+)'/g, `font-family: '${PREVIEW_PREFIX}$1'`)));
  } catch {
    // Offline: the rows keep their fallback fonts. Try again next time.
    families.forEach((f) => previewsLoaded.delete(f));
  }
}

// The text that a font field shows for a theme's own font.
const fontText = (mine) => (mine === undefined ? '' : typeof mine === 'string' ? mine : mine.family ?? BROWSER_FONT);

// ---- Your own font: a font file from a link, or an upload. An upload stays in this browser,
// in IndexedDB, so that the preview can show it. The inputs name a path on your site instead,
// and the preview swaps that path for the file.
const OWN_FONT = 'Your own font…';
const uploads = new Map(); // path → { file, url }, where url is a blob: URL for the file
const fontStatus = new Map(); // font file URL → 'ok', 'failed', or a check that is still running

function fontDb(mode, run) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('themetron-playground-fonts', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'path' });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction('files', mode);
      const ask = run(tx.objectStore('files'));
      tx.oncomplete = () => resolve(ask.result);
      tx.onerror = () => reject(tx.error);
    };
  });
}

function addUpload(path, file) {
  if (uploads.has(path)) URL.revokeObjectURL(uploads.get(path).url);
  uploads.set(path, { file, url: URL.createObjectURL(file) });
  fontStatus.delete(path);
}

async function loadUploads() {
  try {
    for (const { path, file } of await fontDb('readonly', (s) => s.getAll())) addUpload(path, file);
    if (uploads.size) update();
  } catch { /* storage is optional */ }
}

// The CSS for the preview: uploaded files load from this browser, not from their paths.
// The paths have no quotes or spaces, so each one is in the CSS exactly as url("path").
const withUploads = (css) => [...uploads].reduce((out, [path, { url }]) => out.replaceAll(`url("${path}")`, `url("${url}")`), css);

// Check once that a font's file loads, and show the result in its note.
function checkFont(family, url) {
  if (fontStatus.has(url)) return;
  // An upload can come in while a check runs. Then a newer check owns the result.
  const check = Symbol('loading');
  fontStatus.set(url, check);
  requestAnimationFrame(() => document.fonts.load(`1em "${family}"`).then((faces) => (faces.length ? 'ok' : 'failed'), () => 'failed').then((status) => {
    if (fontStatus.get(url) !== check) return;
    fontStatus.set(url, status);
    if (built) renderControlsState();
  }));
}

function renderOwnFontNote(field, mine) {
  const note = $(`#own-font-note-${field}`);
  const src = typeof mine === 'object' && mine.family && mine.src?.[0];
  note.hidden = !src;
  if (!src) return;
  const upload = uploads.get(src.url);
  checkFont(mine.family, src.url);
  const failed = fontStatus.get(src.url) === 'failed';
  const text = upload
    ? `Uploaded ${upload.file.name}. The export loads it from ${src.url}, so put the file there on your site.${failed ? ' This file did not load: it may not be a font.' : ''}`
    : /^[a-z]+:|^\/\//i.test(src.url)
      ? `From ${new URL(src.url, location.href).host}.${failed ? ' It did not load. Check the link, and that its site lets other sites load the file (CORS).' : ''}`
      : `The export loads it from ${src.url}.${failed ? ' This browser does not have the file, so the preview shows the fallback font. Upload the file to see it.' : ''}`;
  note.title = src.url;
  note.replaceChildren(text, ' ', el('button', { class: 'small-btn', type: 'button', onclick: () => openOwnFont(field) }, 'Edit'));
}

// The dialog for your own font. It wears the selected theme, like the font menus, so it is a
// live sample of the dialog part, and of fields and buttons in it.
function openOwnFont(field) {
  const now = typeof own()[field] === 'object' ? own()[field] : {};
  const first = now.src?.[0];
  let file = first && uploads.get(first.url)?.file;
  let source = file ? 'upload' : 'link';
  const id = (part) => `own-font-${part}`;
  const text = (part, attrs) => el('input', { class: 'tm-input', id: id(part), type: 'text', spellcheck: 'false', autocomplete: 'off', ...attrs });
  const field_ = (part, label, control, hint) => el('div', { class: 'tm-field' }, el('label', { class: 'tm-label', for: id(part) }, label), control, hint && el('span', { class: 'tm-hint' }, hint));

  const family = text('family', { value: now.family ?? '', placeholder: 'My Font' });
  const link = text('link', { type: 'url', inputmode: 'url', value: (!file && first?.url) || '', placeholder: 'https://example.com/fonts/my-font.woff2' });
  const path = text('path', { value: (file && first.url) || '', placeholder: '/fonts/my-font.woff2' });
  // The browser names a file that you choose now. This names the one from before.
  const chosen = el('span', { class: 'tm-hint' }, file ? `Uploaded before: ${file.name}` : 'A .woff2, .woff, .ttf, or .otf file.');
  const picker = el('input', {
    class: 'tm-file', id: id('file'), type: 'file', accept: '.woff2,.woff,.ttf,.otf',
    onchange: (e) => {
      file = e.target.files[0];
      if (!file) return;
      chosen.hidden = true;
      path.value = `/fonts/${file.name.replace(/[^\w.-]+/g, '-')}`;
      if (!family.value.trim()) family.value = file.name.replace(/\.\w+$/, '').replace(/[-_]+/g, ' ');
    },
  });
  const generic = field === 'monoFont' ? 'monospace' : 'sans-serif';
  const fallback = el('select', { class: 'tm-select', id: id('fallback') }, ...[...new Set([now.fallback ?? generic, 'sans-serif', 'serif', 'monospace', 'cursive'])].map((f) => el('option', { value: f, selected: f === (now.fallback ?? generic) }, f)));
  const weight = text('weight', { inputmode: 'numeric', value: first?.weight ?? '', placeholder: '400, or 100 900' });
  const error = el('p', { class: 'tm-alert own-font-error', role: 'alert', hidden: true });

  const linkPart = field_('link', 'Link to the font file', link, 'A .woff2, .woff, .ttf, or .otf file. Its site must let other sites load it.');
  const uploadPart = el('div', { class: 'tm-stack' },
    field_('file', 'Font file', picker, null),
    chosen,
    field_('path', 'Path on your site', path, 'The file stays in this browser. The export loads it from this path, so put the file there.'));
  const seg = el('div', { class: 'tm-segmented', role: 'group', 'aria-label': 'Where the font file is' });
  const show = () => {
    seg.replaceChildren(...[['link', 'Link'], ['upload', 'Upload']].map(([value, label]) => el('button', {
      type: 'button', 'aria-pressed': String(value === source), onclick: () => { source = value; show(); },
    }, label)));
    linkPart.hidden = source !== 'link';
    uploadPart.hidden = source !== 'upload';
  };
  show();

  const dialog = el('dialog', { class: `tm-theme tm-dialog own-font-dialog ${themeClass(state.selected)}`, 'aria-labelledby': id('title') });
  if (ui.mode !== 'both') dialog.setAttribute('data-tm-mode', ui.mode);
  const label = FONT_FIELDS.find(([f]) => f === field)[1].toLowerCase();
  const save = () => {
    const url = (source === 'link' ? link : path).value.trim();
    const name = family.value.trim();
    const w = weight.value.trim();
    const problem = !name ? 'Give the font a name.'
      : source === 'upload' && !file ? 'Choose a font file.'
      : !FONT_URL.test(url) ? `The ${source === 'link' ? 'link' : 'path'} must end in .woff2, .woff, .ttf, or .otf, and have no spaces or quotes.`
      : w && !FONT_WEIGHT.test(w) ? 'The weight is a number from 1 to 1000, such as 400. For a variable font, give two, such as 100 900.'
      : '';
    error.textContent = problem;
    error.hidden = !problem;
    if (problem) return;
    if (source === 'upload') {
      addUpload(url, file);
      fontDb('readwrite', (s) => s.put({ path: url, file })).catch(() => { /* the preview works until a reload */ });
    }
    fontStatus.delete(url);
    own()[field] = { family: name, fallback: fallback.value, src: [{ url, ...(w && { weight: /^\d+$/.test(w) ? Number(w) : w }) }] };
    closeDialog(dialog);
    update();
  };

  dialog.append(el('form', { class: 'tm-stack', method: 'dialog', onsubmit: (e) => { e.preventDefault(); save(); } },
    el('h3', { class: 'tm-h3', id: id('title') }, `Your own ${label} font`),
    field_('family', 'Font name', family, null),
    seg, linkPart, uploadPart,
    el('div', { class: 'own-font-pair' },
      field_('fallback', 'Fallback', fallback, null),
      field_('weight', 'Weight', weight, 'Optional.')),
    error,
    el('div', { class: 'tm-row own-font-actions' },
      el('button', { class: 'tm-button tm-button--ghost', type: 'button', onclick: () => closeDialog(dialog) }, 'Cancel'),
      el('button', { class: 'tm-button', type: 'submit' }, 'Use this font'))));
  // Escape and a click on the backdrop close it with the exit motion. Closed, it goes away,
  // and the focus goes back to the font field.
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(dialog); });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) closeDialog(dialog); });
  dialog.addEventListener('close', () => { dialog.remove(); $(`#font-${field}`)?.focus({ preventScroll: true }); });
  document.body.append(dialog);
  openDialog(dialog);
  family.focus();
}

// Empty clears the theme's own font. "Browser default" sets the browser's font on
// purpose; on the root that is the same as empty.
function setFont(field, value) {
  if (!value || (value === BROWSER_FONT && isRoot())) delete own()[field];
  else own()[field] = value === BROWSER_FONT ? { family: null } : value;
  update();
}
function renderSegs() {
  const seg = (box, options, current, onPick) => box && box.replaceChildren(...options.map(([value, label]) => el('button', {
    type: 'button', 'aria-pressed': String(value === current), onclick: () => onPick(value),
  }, label)));
  const contrast = built?.themes[state.selected] ? selected().settings.contrast : { method: 'wcag', level: 'standard', model: 'okhsl' };
  const setContrast = (key, v) => { own().contrast = { ...own().contrast, [key]: v }; update(); };
  seg($('#method'), [['wcag', 'WCAG 2'], ['apca', 'APCA']], contrast.method, (v) => setContrast('method', v));
  // HSL is hidden unless the theme uses it, or debug mode is on. OKHSL does its job better.
  const models = [['okhsl', 'OKHSL'], ['oklch', 'OKLCH'], ...(debug || contrast.model === 'hsl' ? [['hsl', 'HSL']] : [])];
  seg($('#model'), models, contrast.model, (v) => setContrast('model', v));
  const icons = built?.themes[state.selected] ? selected().settings.icons : null;
  if (icons) {
    seg($('#icon-fill'), [[false, 'Outline'], [true, 'Filled']], icons.fill, (v) => setIcons('fill', v));
  }
  seg($('#mode'), [['light', 'Light'], ['dark', 'Dark'], ['both', 'Both']], ui.mode, (v) => { ui.mode = v; renderSegs(); renderView(); });
  seg($('#contrast-view'), [['base', 'Base'], ['more', 'More contrast']], ui.contrast, (v) => { ui.contrast = v; renderSegs(); renderControlsState(); renderView(); });
  const modeLabel = { light: 'Light', dark: 'Dark', both: 'Both modes' }[ui.mode];
  $('#view-summary').textContent = `· ${ui.view === 'downloads' ? 'Both modes' : modeLabel}${ui.contrast === 'more' && ui.view !== 'downloads' ? ' · More contrast' : ''}`;
  // The formats are a grouped dropdown, not buttons: there are too many to fit in a row.
  const format = $('#format');
  if (!format.options.length) format.replaceChildren(...[
    ['Frameworks', [['tailwind', 'Tailwind'], ['shadcn', 'shadcn/ui'], ['daisyui', 'daisyUI'], ['bootstrap', 'Bootstrap Sass'], ['bootstrap-css', 'Bootstrap CSS'], ['mui', 'MUI']]],
    ['Themetron CSS', [['stylesheet', 'Stylesheet'], ['looks', 'Looks'], ['css', 'CSS tokens']]],
    ['Other formats', [['dtcg', 'DTCG JSON'], ['inputs', 'Inputs']]],
  ].map(([group, options]) => el('optgroup', { label: group }, ...options.map(([value, label]) => el('option', { value }, label)))));
  format.value = ui.format;
  seg($('#format-looks'), [[true, 'Themetron looks'], [false, 'Colors only']], ui.looks, (v) => { ui.looks = v; renderSegs(); renderView(); });
}

const MODEL_NOTES = {
  okhsl: 'A muted color stays muted, and a vivid one stays vivid, at every grade.',
  oklch: 'Hues stay true, and each grade has an exact lightness.',
  hsl: 'As in themetron-3. Hues can shift, and mid grades can look dull or loud.',
};

// True when the feels are a preset's feels with no changes.
function isPresetAsIs({ preset, feel }) {
  const expected = { ...Object.fromEntries(Object.entries(FEELS).map(([k, s]) => [k, s.default])), ...PRESETS[preset].feel };
  return Object.keys(FEELS).every((k) => Math.abs(feel[k] - expected[k]) < 1e-9);
}

// Show the built values: in the title bars, and in the open card. Values that the
// open theme sets itself are bold. The rest say which parent they come from.
function renderControlsState() {
  for (const name of built.order) {
    const t = built.themes[name];
    const dot = document.querySelector(`[data-dot="${name}"]`);
    if (dot) dot.style.background = t.settings.gradient ? `linear-gradient(${t.settings.gradient.angle}deg in oklch, ${t.settings.gradient.from}, ${t.settings.gradient.to})` : t.settings.action;
    const meta = document.querySelector(`[data-meta="${name}"]`);
    if (meta) {
      meta.replaceChildren(
        el('span', {}, name === ROOT ? 'root' : `${t.kind} · ↳ ${labelOf(t.parent)}`),
        el('span', { class: 'strip' }, ...GRADES.slice(1, -1).map((g) => el('i', { style: `background:${t.palettes.action.steps[g]}` }))),
      );
    }
  }
  renderSegs();
  const fails = built.order.flatMap((n) => MODES().flatMap((m) => atLevel(built.themes[n]).modes[m].audit)).filter((a) => a.required && !a.pass).length;
  $('#audit-count').textContent = fails ? ` ${fails}✕` : ' ✓';
  // The set wheel is for every theme, so it shows whether a theme is open or not.
  syncSetWheel();

  if (openCard !== state.selected) return;
  const theme = selected();
  const { settings } = theme;
  const mine = own();
  const fromParent = isRoot() ? '' : ` (from ${theme.parent})`;

  const kind = $('#theme-kind');
  if (kind) kind.textContent = theme.kind === 'color' ? 'A color theme: it sets only colors. Its fonts and feels come from its parent. It looks the same wherever it is on a page.' : 'A full theme: it sets its own fonts or feels too. It looks the same wherever it is on a page.';

  if ($('#contrast-note')) {
    const t = THRESHOLDS;
    const { method } = settings.contrast;
    const pair = (level) => (method === 'wcag' ? `${t.wcag[level].text}:1 and ${t.wcag[level].ui}:1` : `Lc ${t.apca[level].text} and Lc ${t.apca[level].ui}`);
    // Every theme ships both levels: the standard one, and the enhanced one as its more-contrast variant.
    $('#contrast-note').textContent = `Text and controls: ${pair('standard')}. More contrast: ${pair('enhanced')}.${method === 'apca' ? ' Never below WCAG 2.' : ''}${'contrast' in mine || isRoot() ? '' : ` From ${theme.parent}.`}`;
    $('#model-note').textContent = MODEL_NOTES[settings.contrast.model];
    $('#contrast-x').hidden = isRoot() || !('contrast' in mine);
  }

  const color = $('#theme-color');
  if (color) {
    const g = settings.gradient;
    // With a gradient, the picker below takes the swatch's place, and the row keeps only its note
    // and ×, in one column.
    color.hidden = Boolean(g);
    color.closest('.color-row').classList.toggle('gradient', Boolean(g));
    $('#gradient-picker').hidden = !g;
    $('#grad-on').hidden = Boolean(g);
    $('#grad-off').hidden = !g;
    if (g) {
      const keep = (input, value) => { if (document.activeElement !== input) input.value = value; };
      keep($('#grad-from'), g.from);
      keep($('#grad-to'), g.to);
      keep($('#grad-solid'), Math.round(g.solid * 100));
      keep($('#grad-angle'), g.angle);
      $('#gp-bar').style.background = `linear-gradient(90deg in oklch, ${g.from}, ${g.to})`;
      $('#grad-solid').style.setProperty('--solid', settings.action);
      $('#out-gradientAngle').textContent = `${g.angle}°`;
    }
    if (document.activeElement !== color) color.value = settings.action;
    $('#color-hex').replaceChildren(el('span', { class: 'action' in mine ? 'own' : '' }, g ? `${g.from} → ${g.to}` : settings.action), 'action' in mine || isRoot() ? '' : fromParent);
    $('#color-x').hidden = isRoot() || !('action' in mine);
  }

  const base = $('#base-color');
  if (base) {
    if (document.activeElement !== base) base.value = settings.base;
    $('#base-hex').replaceChildren(el('span', { class: 'base' in mine ? 'own' : '' }, settings.base), 'base' in mine || isRoot() ? '' : fromParent);
    $('#base-x').hidden = isRoot() || !('base' in mine);
  }

  for (const [field] of FONT_FIELDS) {
    const input = $(`#font-${field}`);
    if (!input) continue;
    const font = settings[field];
    const mineFont = mine[field];
    const sameAsBody = field === 'headingFont' && font.family === settings.font.family && font.fallback === settings.font.fallback;
    if (document.activeElement !== input) {
      input.value = fontText(mineFont);
    }
    renderOwnFontNote(field, mineFont);
    const shown = sameAsBody ? 'Same as body' : font.family ? font.family : `Browser ${font.fallback}`;
    input.placeholder = shown + (isRoot() || sameAsBody ? '' : fromParent);
    $(`#font-x-${field}`).hidden = !(field in mine);
  }

  if ($('#type-variance')) {
    const value = settings.typeVariance;
    const word = feelWord('typeVariance', value);
    const size = theme.primitives.font.size;
    $('#type-variance').value = Math.round(value * 100);
    $('#out-typeVariance').textContent = `${word} · ${value.toFixed(2)} · h1 ${size['3xl']} px`;
    document.querySelector('[data-fader="typeVariance"]').classList.toggle('own-feel', 'typeVariance' in mine);
    $('#variance-x').hidden = !('typeVariance' in mine);
    for (const b of document.querySelectorAll('#type-variance ~ .words button')) b.setAttribute('aria-current', String(b.dataset.word === word));
  }

  if ($('#icon-style')) {
    const i = ICON_CORNERS.findIndex(([style]) => style === settings.icons.style);
    $('#icon-style').value = i;
    $('#out-iconStyle').textContent = ICON_CORNERS[i][1];
    document.querySelector('[data-fader="iconStyle"]').classList.toggle('own-feel', mine.icons?.style !== undefined);
    for (const b of document.querySelectorAll('#icon-style ~ .words button')) b.setAttribute('aria-current', String(b.dataset.word === settings.icons.style));
  }

  if ($('#icon-weight')) {
    const { weight } = settings.icons;
    $('#icon-weight').value = weight;
    $('#out-iconWeight').textContent = String(weight);
    document.querySelector('[data-fader="iconWeight"]').classList.toggle('own-feel', mine.icons?.weight !== undefined);
    for (const b of document.querySelectorAll('#icon-weight ~ .words button')) b.setAttribute('aria-current', String(ICON_WEIGHT_WORDS[b.dataset.word] === weight));
  }

  syncThemeWheel();
  syncPairing();

  if ($('#preset-menu')) {
    // The preset whose feels match these exactly, if any. The menu marks it.
    const match = Object.keys(PRESETS).find((p) => isPresetAsIs({ preset: p, feel: settings.feel }));
    for (const item of document.querySelectorAll('#preset-menu [data-preset]')) item.setAttribute('aria-current', String(item.dataset.preset === match));
    const mineCount = Object.keys(FEELS).filter((k) => ownsFeel(mine, k)).length;
    const rest = isRoot() ? 'the defaults' : theme.parent;
    $('#preset-note').textContent = `${match ? `Matches ${PRESETS[match].label}.` : 'Custom.'} ${
      mineCount === FEEL_COUNT ? 'Every feel is this theme\'s own.' : mineCount === 0 ? `All feels come from ${rest}.` : `${mineCount} of ${FEEL_COUNT} feels are this theme's own; the rest come from ${rest}.`}`;
    const names = axesFor(settings.animation);
    syncFeelChart(settings, mine, names);
    renderFeelView();
    // The sliders, in the order of the axes.
    $('#feel-sliders').append(...AXES.map((name) => document.querySelector(`[data-fader="${name}"]`)));
    const motion = $('[data-fader="motion"]');
    motion.classList.toggle('own-feel', 'animation' in mine);
    $('#feel-x-motion').hidden = !('animation' in mine);
    $('#feel-motion').value = ANIMATIONS.indexOf(settings.animation);
    $('#out-motion').textContent = settings.animation;
    $('#animation-note').textContent = ANIMATION_NOTES[settings.animation];
    for (const b of motion.querySelectorAll('.words button')) b.setAttribute('aria-current', String(b.dataset.word === settings.animation));
    for (const [name, value] of Object.entries(settings.feel)) {
      document.querySelector(`[data-fader="${name}"]`).hidden = !names.includes(name);
      $(`#feel-${name}`).value = Math.round(value * 100);
      const word = feelWord(name, value);
      $(`#out-${name}`).textContent = `${word} · ${value.toFixed(2)}`;
      document.querySelector(`[data-fader="${name}"]`).classList.toggle('own-feel', ownsFeel(mine, name));
      $(`#feel-x-${name}`).hidden = !ownsFeel(mine, name);
      for (const b of document.querySelectorAll(`#feel-${name} ~ .words button`)) b.setAttribute('aria-current', String(b.dataset.word === word));
    }
  }
}

const MODES = () => (ui.mode === 'both' ? ['light', 'dark'] : [ui.mode]);
// The theme at the contrast level that the view shows: its own, or the more-contrast variant.
const atLevel = (theme) => (ui.contrast === 'more' && theme.more ? { ...theme, ...theme.more } : theme);

// The theme class for an element that shows `name`. Each theme class sets every token, from the
// theme's place in the tree, so one class is enough.
const themeClass = (name) => `theme-${name}`;

// ---- Views

// Each view has a link: #preview, #downloads, or #review. The old links still open their view.
const VIEWS = ['preview', 'downloads', 'review'];
const OLD_VIEWS = { tokens: 'downloads', palettes: 'review', audit: 'review' };
function showView(view) {
  ui.view = view;
  for (const t of document.querySelectorAll('[role="tab"][data-view]')) t.setAttribute('aria-selected', String(t.dataset.view === view));
  for (const v of VIEWS) $(`#view-${v}`).hidden = v !== view;
  // Tokens hold both modes, so the mode switch does not apply there.
  $('#mode').hidden = view === 'downloads';
  $('#menu-contrast').hidden = view === 'downloads';
  $('#mode-note').hidden = view !== 'downloads';
  // What the preview shows applies to the Preview tab only.
  $('#preview-bar').hidden = view !== 'preview';
  $('#preview-note').hidden = view === 'preview';
  renderSegs();
  renderView();
}
for (const tab of document.querySelectorAll('[role="tab"][data-view]')) {
  tab.addEventListener('click', () => {
    showView(tab.dataset.view);
    try { history.replaceState(null, '', `#${tab.dataset.view}`); } catch { /* the frame can refuse this */ }
  });
}

// Stages show tm-over-media when the photo backdrop is on: see-through parts blur the photo, and
// text gets a halo, as on a page that opts in.
function applyMedia() {
  for (const stage of document.querySelectorAll('#previews .stage')) stage.classList.toggle('tm-over-media', pane.photo);
}

// The view menu opens under its button, at its right edge, but stays 16 px inside the window: on
// a narrow screen the button is at the left. The popover closes on Escape and on a click outside it.
$('#view-menu').addEventListener('toggle', (e) => {
  if (e.newState !== 'open') return;
  const menu = $('#view-menu');
  const r = $('#view-menu-btn').getBoundingClientRect();
  const left = Math.max(16, Math.min(r.right - menu.offsetWidth, innerWidth - 16 - menu.offsetWidth));
  Object.assign(menu.style, { top: `${r.bottom + 6}px`, left: `${left}px`, right: 'auto' });
});

function renderView() {
  if (!built) return;
  if (ui.view === 'preview') renderPreview();
  if (ui.view === 'downloads') renderDownloads();
  if (ui.view === 'review') { renderPalettes(); renderAudit(); }
}

// Which themes the preview shows. By default it follows the open theme. Picking
// themes yourself turns that off; "Follow" turns it on again.
const preview = { follow: true, shown: [], closed: new Set(), compare: 'side', details: { inverted: false, descendants: true }, scrollTo: null };
function shownThemes() {
  const picked = preview.follow ? [] : built.order.filter((n) => preview.shown.includes(n));
  // If the picked themes were removed or renamed, show the open theme.
  return picked.length ? picked : [state.selected];
}

function renderPreviewBar() {
  const shown = shownThemes();
  const chip = (label, pressed, onclick, swatch) => el('button', { class: 'chip', type: 'button', 'aria-pressed': String(pressed), onclick },
    swatch ? el('i', { style: `background:${swatch}` }) : null, label);
  const setShown = (names) => { preview.follow = false; preview.shown = names; renderView(); };
  $('#preview-bar').replaceChildren(
    'Show',
    chip('Follow the open theme', preview.follow, () => { preview.follow = !preview.follow; if (!preview.follow) preview.shown = [state.selected]; renderView(); }),
    el('span', { class: 'sep' }),
    ...built.order.map((n) => chip(labelOf(n), shown.includes(n), () => {
      const next = shown.includes(n) ? shown.filter((x) => x !== n) : [...shown, n];
      setShown(next.length ? next : [n]);
    }, built.themes[n].settings.action)),
    el('span', { class: 'sep' }),
    chip('All', !preview.follow && shown.length === built.order.length, () => setShown([...built.order])),
    el('span', { class: 'break' }),
    el('button', { class: 'chip', type: 'button', 'aria-pressed': String(pane.grid), title: 'Show the rhythm grid. Shortcut: the period key.', onclick: toggleGrid }, 'Grid ·'),
    el('button', { class: 'chip', type: 'button', 'aria-pressed': String(pane.photo), title: 'Show a photo behind the samples, colored with each theme\'s ramps.', onclick: () => { pane.photo = !pane.photo; applyPane(); renderPreviewBar(); paintPhotos(); applyMedia(); } }, 'Photo backdrop'),
    ...(pane.photo ? [el('span', { class: 'break' }), ...photoControls()] : []),
  );
}

let previewKey = '';
function renderPreview() {
  renderPreviewBar();
  const box = $('#previews');
  const shown = shownThemes();
  // Build the stages again only when their structure changes, so that form fields keep their state.
  // Labels are in the key too: the stages show them in headings, buttons, and descendant rows.
  const key = [MODES().join(), ui.contrast, ...shown.map((n) => `${themeClass(n)}:${built.themes[n].kind}`), JSON.stringify(built.order.map(labelOf))].join('|');
  if (key !== previewKey) {
    previewKey = key;
    for (const menu of iconMenus) menu.destroy();
    iconMenus = [];
    box.replaceChildren(shown.length > 1 ? compareStrip(shown) : '', ...shown.map((name) => {
      const t = built.themes[name];
      const section = el('details', {
        class: 'theme-preview', open: !preview.closed.has(name), 'data-preview': name,
        ontoggle: (e) => { if (e.target.open) preview.closed.delete(name); else preview.closed.add(name); },
      },
        el('summary', {}, labelOf(name), el('span', {}, `theme-${name} · ${name === ROOT ? 'root' : `${t.kind} theme · ↳ ${labelOf(t.parent)}`}`)),
        el('div', { class: `stages ${ui.mode === 'both' ? 'both' : ''}` }, ...MODES().map((mode) => stageFor(name, mode))),
      );
      return section;
    }));
  }
  paintPhotos();
  applyMedia();
  if (preview.scrollTo) {
    const section = box.querySelector(`[data-preview="${preview.scrollTo}"]`);
    preview.scrollTo = null;
    if (section) settleScroll(section);
  }
}
// Scroll a section to the top, and keep it there for a moment. Stages that come into view draw
// at their real height, not their placeholder's, so the page moves under the scroll for a few
// frames.
function settleScroll(section, ms = 600) {
  const end = performance.now() + ms;
  let want = null;
  const step = () => {
    const top = section.getBoundingClientRect().top;
    if (want === null || Math.abs(top - want) > 2) { section.scrollIntoView({ block: 'start' }); want = section.getBoundingClientRect().top; }
    if (section.isConnected && performance.now() < end) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---- Photo backdrop: a photo behind each stage, as a gradient map of that theme's ramps.
// Each pixel's lightness picks the grade with the same luminance, from the base ramp, the
// action ramp, or a mix of the two. Contrast and brightness change the lightness first.
// Each stage draws it on its own canvas. Blur is a CSS filter, so it needs no new image.
// The settings are the same for both modes, or, when split, one set for each mode. Each set can
// have its own photo, which you upload: it stays in this browser's localStorage, as a small JPEG.
// It is not in share links or downloads.
const PHOTO_DEFAULTS = { hue: 0, blur: 8, contrast: 1, target: 0.5 };
const PHOTO = { split: false, light: { ...PHOTO_DEFAULTS }, dark: { ...PHOTO_DEFAULTS } };
const PHOTO_KEY = (slot) => `themetron-playground-photo-${slot}`;
const DEFAULT_PHOTO = new URL('./backdrop.jpg', import.meta.url).href;
// The settings and photo slot of a mode: light's, unless the modes are split.
const photoSlot = (mode) => (PHOTO.split && mode === 'dark' ? 'dark' : 'light');
const photoSettings = (mode) => PHOTO[photoSlot(mode)];
const photoSrc = (slot) => load(PHOTO_KEY(slot)) ?? DEFAULT_PHOTO;
const photoPixels = new Map(); // photo source → its lightness, 0 to 1 (the cube root of its luminance)
const photoImages = new Map(); // photo, ramps, and settings → the colored photo, as ImageData

async function loadPhoto(src) {
  if (photoPixels.has(src)) return photoPixels.get(src);
  const img = new Image();
  await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = src; });
  const w = 960;
  const h = Math.round((img.height * w) / img.width);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const light = new Float32Array(w * h);
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  for (let i = 0; i < light.length; i++) light[i] = Math.cbrt(0.2126 * lin(data[4 * i]) + 0.7152 * lin(data[4 * i + 1]) + 0.0722 * lin(data[4 * i + 2]));
  // The average lightness, so a target can move the photo's middle where it should be.
  const pixels = { w, h, light, mean: light.reduce((sum, v) => sum + v, 0) / light.length };
  photoPixels.set(src, pixels);
  return pixels;
}

// Your own photo for a slot: made 960 px wide, and kept as a JPEG. If the browser has no room
// for it, it still shows until the page reloads.
async function uploadPhoto(slot, file) {
  const img = await createImageBitmap(file);
  const w = Math.min(960, img.width);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: Math.round((img.height * w) / img.width) });
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL('image/jpeg', 0.85);
  try { localStorage.setItem(PHOTO_KEY(slot), JSON.stringify(url)); } catch { uploadedOnly.set(slot, url); }
  return url;
}
const uploadedOnly = new Map(); // slot → a photo that did not fit in localStorage
function clearPhoto(slot) {
  uploadedOnly.delete(slot);
  try { localStorage.removeItem(PHOTO_KEY(slot)); } catch { /* storage is optional */ }
}
const slotSrc = (slot) => uploadedOnly.get(slot) ?? photoSrc(slot);

// 1024 colors, one for each lightness: the grade with that luminance, between ramp steps, in
// linear RGB. Grades of the same number have the same luminance in both ramps, so a linear mix
// of the two keeps it.
// The target is the photo's average lightness: 0 is black, 1 is white. Light mode uses it, and
// dark mode its mirror (1 − target), so a slider sets how far the photo sits from its mode's
// text, in either mode. Contrast spreads the photo around that average.
function photoLut(base, action, mean, target, { hue, contrast }) {
  const lin = (hex) => [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const enc = (c) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055));
  const ramps = [base, action].map((steps) => GRADES.map((g) => lin(steps[g])));
  const lut = new Uint8ClampedArray(1024 * 3);
  for (let i = 0; i < 1024; i++) {
    const l = Math.min(1, Math.max(0, ((i / 1023 - mean) * contrast) + target));
    const y = l ** 3;
    const grade = Math.min(100, Math.max(0, (-100 * Math.log((y + 0.05) / 1.05)) / Math.log(21)));
    const k = Math.min(GRADES.length - 2, Math.floor(grade / 5));
    const f = grade / 5 - k;
    const at = (ramp, ch) => ramp[k][ch] * (1 - f) + ramp[k + 1][ch] * f;
    for (let ch = 0; ch < 3; ch++) lut[3 * i + ch] = enc(at(ramps[0], ch) * (1 - hue) + at(ramps[1], ch) * hue);
  }
  return lut;
}

async function photoImage(name, mode) {
  const settings = photoSettings(mode);
  const src = slotSrc(photoSlot(mode));
  const target = mode === 'dark' ? 1 - settings.target : settings.target;
  const { base, action } = built.themes[name].palettes;
  const key = JSON.stringify([src.length, src.slice(-64), base.steps, action.steps, settings.hue, settings.contrast, target]);
  if (photoImages.has(key)) return photoImages.get(key);
  const { w, h, light, mean } = await loadPhoto(src);
  const lut = photoLut(base.steps, action.steps, mean, target, settings);
  const out = new ImageData(w, h);
  for (let i = 0; i < light.length; i++) {
    const j = 3 * Math.round(light[i] * 1023);
    out.data[4 * i] = lut[j]; out.data[4 * i + 1] = lut[j + 1]; out.data[4 * i + 2] = lut[j + 2]; out.data[4 * i + 3] = 255;
  }
  // Keep a few: old settings are rarely needed again.
  if (photoImages.size > 24) photoImages.clear();
  photoImages.set(key, out);
  return out;
}

let photoRun = 0;
async function paintPhotos() {
  for (const mode of ['light', 'dark']) $('#previews').style.setProperty(`--photo-blur-${mode}`, `${photoSettings(mode).blur}px`);
  if (!pane.photo) return;
  const run = ++photoRun;
  for (const stage of document.querySelectorAll('#previews .stage[data-stage-theme]')) {
    const name = stage.dataset.stageTheme;
    if (!built.themes[name]) continue;
    const image = await photoImage(name, stage.dataset.tmMode);
    if (run !== photoRun) return; // newer settings started painting
    let canvas = stage.querySelector(':scope > canvas.stage-photo');
    if (!canvas) { canvas = el('canvas', { class: 'stage-photo', 'aria-hidden': 'true' }); stage.prepend(canvas); }
    if (canvas.width !== image.width) Object.assign(canvas, { width: image.width, height: image.height });
    canvas.getContext('2d').putImageData(image, 0, 0);
  }
}

// The photo's controls: the same for both modes, or apart. Each set has a photo (the default,
// or your own) and sliders. Blur only changes CSS; the others color the photo again, at most
// once per frame while you drag.
let photoFrame = 0;
const savePhoto = () => { pane.photoSettings = PHOTO; store(PANE_KEY, pane); };
function photoControls() {
  const repaint = () => { cancelAnimationFrame(photoFrame); photoFrame = requestAnimationFrame(paintPhotos); };
  const slider = (slot, label, key, min, max, step, show) => {
    const out = el('output', {}, show(PHOTO[slot][key]));
    const input = el('input', { type: 'range', min, max, step, value: PHOTO[slot][key], 'aria-label': PHOTO.split ? `${label}, ${slot} mode` : label, oninput: (e) => {
      PHOTO[slot][key] = Number(e.target.value);
      out.textContent = show(PHOTO[slot][key]);
      savePhoto();
      repaint();
    } });
    return el('label', { class: 'photo-slider' }, el('span', {}, label), input, out);
  };
  const photoRow = (slot) => {
    const own = slotSrc(slot) !== DEFAULT_PHOTO;
    const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => {
      const picked = e.target.files[0];
      if (!picked) return;
      try { await uploadPhoto(slot, picked); } catch { $('#error').textContent = `${picked.name} is not an image that this browser can open.`; $('#error').hidden = false; return; }
      renderPreviewBar();
      paintPhotos();
    } });
    return el('div', { class: 'photo-row' }, el('span', {}, 'Photo'),
      el('button', { class: 'chip', type: 'button', onclick: () => file.click() }, own ? 'Change…' : 'Upload…'),
      own ? el('button', { class: 'chip', type: 'button', onclick: () => { clearPhoto(slot); renderPreviewBar(); paintPhotos(); } }, 'Use the default') : null,
      el('span', { class: 'photo-note' }, own ? 'Your photo, in this browser' : 'The default photo'),
      file);
  };
  const set = (slot) => [
    photoRow(slot),
    slider(slot, 'Hue', 'hue', 0, 1, 0.05, (v) => (v === 0 ? 'base' : v === 1 ? 'action' : `${Math.round(v * 100)}% action`)),
    slider(slot, 'Blur', 'blur', 0, 40, 1, (v) => `${v}px`),
    slider(slot, 'Contrast', 'contrast', 0.2, 2, 0.05, (v) => `${Math.round(v * 100)}%`),
    slider(slot, 'Brightness', 'target', 0, 1, 0.01, (v) => `${Math.round(v * 100)}%`),
  ];
  // Splitting copies the shared set to dark mode, photo too, so nothing changes until you do.
  const split = (on) => {
    if (on && !PHOTO.split) {
      PHOTO.dark = { ...PHOTO.light };
      clearPhoto('dark');
      const lightPhoto = uploadedOnly.get('light') ?? load(PHOTO_KEY('light'));
      if (lightPhoto) { try { localStorage.setItem(PHOTO_KEY('dark'), JSON.stringify(lightPhoto)); } catch { uploadedOnly.set('dark', lightPhoto); } }
    }
    PHOTO.split = on;
    savePhoto();
    renderPreviewBar();
    paintPhotos();
  };
  return [
    el('div', { class: 'seg photo-split', role: 'group', 'aria-label': 'Photo settings' },
      ...[[false, 'Same for both modes'], [true, 'Light and dark apart']].map(([v, label]) => el('button', { type: 'button', 'aria-pressed': String(PHOTO.split === v), onclick: () => split(v) }, label))),
    ...(PHOTO.split
      ? ['light', 'dark'].flatMap((slot) => [el('span', { class: 'photo-head' }, `${slot === 'light' ? 'Light' : 'Dark'} mode`), ...set(slot)])
      : set('light')),
  ];
}

// With more than one theme shown: each theme's button and a card, side by side,
// or nested, with each child's zone inside its parent's zone. One row for each mode.
function compareStrip(names) {
  const toggle = (value, label) => el('button', {
    type: 'button', 'aria-pressed': String(preview.compare === value),
    onclick: () => { preview.compare = value; previewKey = ''; renderView(); },
  }, label);
  return el('details', { class: 'theme-preview', open: !preview.closed.has('*compare'), ontoggle: (e) => { if (e.target.open) preview.closed.delete('*compare'); else preview.closed.add('*compare'); } },
    el('summary', {}, 'Compare', el('span', {}, `${names.length} themes`)),
    el('div', { class: 'seg compare-seg', role: 'group', 'aria-label': 'Compare layout' }, toggle('side', 'Side by side'), toggle('nested', 'Nested')),
    ...MODES().map((mode) => (preview.compare === 'nested'
      ? el('div', { class: 'nest-row' }, ...nestRoots(names).map((name) => zone(name, names, mode, true)))
      : el('div', { class: 'compare-row' }, ...names.map((name) => zone(name, [], mode, true))))),
  );
}

// The nearest shown parent of a theme, or null.
function shownParent(name, names) {
  for (let p = state.themes[name]?.parent; p; p = state.themes[p]?.parent) if (names.includes(p)) return p;
  return null;
}
const nestRoots = (names) => names.filter((n) => !shownParent(n, names));

// One theme's button and card, in the theme's class. Each zone paints its own canvas, so a
// theme with its own base color shows it.
function zone(name, names, mode, top) {
  const t = built.themes[name];
  const classes = top ? `stage tm-theme ${themeClass(name)}` : `nest-zone tm-theme ${themeClass(name)}`;
  const children = names.filter((n) => shownParent(n, names) === name);
  return el('div', { class: `${classes} compare-tile`, 'data-tm-mode': top ? mode : null, 'data-tm-contrast': top ? ui.contrast : null, 'data-stage-theme': name },
    el('span', { class: top ? 'stage-label' : 'zone-label' }, `${labelOf(name)}${top ? ` · ${mode}` : ` · ${t.kind}`}`),
    el('div', { class: 'tm-row' },
      el('button', { class: 'tm-button', type: 'button' }, `${labelOf(name)} button`),
      el('button', { class: 'tm-button tm-button--quiet', type: 'button' }, 'Quiet'),
      el('button', { class: 'tm-button tm-button--soft', type: 'button' }, 'Soft')),
    el('div', { class: 'tm-card' },
      el('h3', { class: 'tm-h3' }, `${labelOf(name)} card`),
      el('p', { class: 'tm-text tm-muted tm-small' }, 'A surface with its border, radius, and shadow.'),
      el('div', { class: 'tm-row' }, el('span', { class: 'tm-badge' }, 'Badge'), el('a', { class: 'tm-link', href: '#preview' }, 'Link'))),
    ...children.map((child) => zone(child, names, mode, false)),
  );
}

// The sample page in one theme and mode. The stage has the classes of the theme and
// all its parents, so a color theme shows its parent's look with its own color.
function stageFor(name, mode) {
  // NAME keeps ids unique on the page. {{theme}} names the parts after the theme, so each section is clear.
  const html = $('#sample').innerHTML.replaceAll('NAME', `${name}-${mode}`).replaceAll('{{theme}}', escapeHtml(labelOf(name)));
  const stage = el('div', { class: `stage tm-theme ${themeClass(name)}`, 'data-tm-mode': mode, 'data-tm-contrast': ui.contrast, 'data-stage-theme': name });
  stage.innerHTML = `<span class="stage-label">${escapeHtml(labelOf(name))} · ${mode}</span>${html}`;
  for (const play of stage.querySelectorAll('[data-play]')) play.addEventListener('click', () => stage.querySelector('[data-track]').classList.toggle('on'));
  // The motion looks play when their part is shown or hidden.
  for (const toggle of stage.querySelectorAll('[data-look-toggle]')) toggle.addEventListener('click', () => { const note = toggle.nextElementSibling; note.hidden = !note.hidden; });
  wireMotion(stage);
  // Every theme's button on this stage's background: the normal button, then the exact one.
  // Each theme class sets every token, so each button has its own theme's shape.
  // The buttons of this theme's descendants, in tree order, on this stage's background. A theme
  // with no children has no section.
  const isBelow = (n) => { for (let p = state.themes[n]?.parent; p; p = state.themes[p]?.parent) if (p === name) return true; return false; };
  const descendants = built.order.filter(isBelow);
  stage.querySelector('[data-descendant-buttons]').replaceChildren(...descendants.map((n) => el('button', { class: `tm-button theme-${n}`, type: 'button' }, labelOf(n))));
  stage.querySelector('[data-descendants-details]').hidden = !descendants.length;
  // Each collapsible section stays open or closed in every stage at once.
  for (const details of stage.querySelectorAll('[data-preview-details]')) {
    const key = details.dataset.previewDetails;
    details.open = preview.details[key];
    details.addEventListener('toggle', () => {
      preview.details[key] = details.open;
      for (const other of document.querySelectorAll(`[data-preview-details="${key}"]`)) other.open = details.open;
    });
  }
  for (const input of stage.querySelectorAll('[data-icon-search]')) iconMenus.push(iconSearch(input, name, mode));
  for (const button of stage.querySelectorAll('[data-open]')) button.addEventListener('click', () => openDialog(stage.querySelector(`#${button.dataset.open}`)));
  for (const dialog of stage.querySelectorAll('dialog')) {
    for (const button of dialog.querySelectorAll('[data-close]')) button.addEventListener('click', () => closeDialog(dialog));
    // Escape and a click on the backdrop close it with the exit motion too.
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(dialog); });
    dialog.addEventListener('click', (e) => {
      const r = dialog.getBoundingClientRect();
      const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (e.target === dialog && outside) closeDialog(dialog);
    });
  }
  return stage;
}

// The icon search: a combobox of every icon in ICONS, as the icon and its name. Typing filters
// them, and "thumb up" finds thumb_up. The menu shows in its stage's theme and mode.
let iconMenus = [];
function iconSearch(input, name, mode) {
  return combobox(input, {
    groups: () => [{ label: null, items: ICONS.map((icon) => ({ value: icon, icon, search: icon.replaceAll('_', ' ') })) }],
    onPick: () => {},
    onOpen: (menu) => {
      menu.className = `tm-menu ${themeClass(name)}`;
      menu.setAttribute('data-tm-mode', mode);
      menu.setAttribute('data-tm-contrast', ui.contrast);
    },
    empty: 'No icons match.',
  });
}

// Open: show it, then add .is-open on the next frame, so the move in can run.
function openDialog(dialog) {
  dialog.showModal();
  requestAnimationFrame(() => requestAnimationFrame(() => dialog.classList.add('is-open')));
}

// The motion examples: a toast, a menu that pops from its button, tabs with a sliding underline,
// a list that staggers in, and a field that shakes.
function wireMotion(stage) {
  // The toast is a popover, so it is fixed to the window. It shows for 2.5 s, then moves out, and
  // leaves the top layer when the move ends.
  const toast = stage.querySelector('[data-toast-el]');
  let toastTimer;
  const hideToast = () => {
    toast.classList.remove('is-open');
    const done = () => { clearTimeout(fallback); toast.removeEventListener('transitionend', onEnd); if (!toast.classList.contains('is-open') && toast.matches(':popover-open')) toast.hidePopover(); };
    const onEnd = (e) => { if (e.target === toast && OUT.includes(e.propertyName)) done(); };
    const fallback = setTimeout(done, 1500);
    toast.addEventListener('transitionend', onEnd);
    if (!moving(toast)) done();
  };
  stage.querySelector('[data-toast]')?.addEventListener('click', () => {
    if (!toast.matches(':popover-open')) toast.showPopover();
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('is-open')));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 2500);
  });
  for (const button of stage.querySelectorAll('[data-toast-close]')) button.addEventListener('click', () => { clearTimeout(toastTimer); hideToast(); });
  // A tooltip shows on hover and focus, and hides on leave, blur, or Escape. showPopover's source
  // anchors it to its button. Without anchor positioning, it goes above the button by hand.
  for (const trigger of stage.querySelectorAll('[data-tip]')) {
    const tip = stage.querySelector(`#${trigger.dataset.tip}`);
    const show = () => {
      if (tip.matches(':popover-open')) return;
      try { tip.showPopover({ source: trigger }); } catch { tip.showPopover(); }
      if (!CSS.supports('position-area: top')) {
        const box = trigger.getBoundingClientRect();
        tip.style.left = `${Math.max(8, box.left + box.width / 2 - tip.offsetWidth / 2)}px`;
        tip.style.top = `${Math.max(8, box.top - tip.offsetHeight - 6)}px`;
      }
    };
    const hide = () => { if (tip.matches(':popover-open')) tip.hidePopover(); };
    trigger.addEventListener('pointerenter', show);
    trigger.addEventListener('pointerleave', hide);
    trigger.addEventListener('focus', show);
    trigger.addEventListener('blur', hide);
    trigger.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  }
  const menuButton = stage.querySelector('[data-menu]');
  const menu = menuButton && stage.querySelector(`#${menuButton.getAttribute('aria-controls')}`);
  const setMenu = (open) => { menu.classList.toggle('is-open', open); menuButton.setAttribute('aria-expanded', String(open)); };
  menuButton?.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  menu?.addEventListener('click', () => setMenu(false));
  // The underline moves to the chosen tab. --distance is how far it goes, so a far tab takes longer.
  const tabs = stage.querySelector('[data-tabs]');
  if (tabs) {
    const bar = tabs.querySelector('.tm-tabs-indicator');
    const place = (tab) => {
      const x = tab.offsetLeft;
      bar.style.setProperty('--distance', Math.abs(x - (parseFloat(bar.style.getPropertyValue('--x')) || 0)));
      bar.style.setProperty('--x', x);
      bar.style.setProperty('--w', tab.offsetWidth);
    };
    for (const tab of tabs.querySelectorAll('[role="tab"]')) {
      tab.addEventListener('click', () => {
        for (const t of tabs.querySelectorAll('[role="tab"]')) t.setAttribute('aria-selected', String(t === tab));
        place(tab);
      });
    }
    requestAnimationFrame(() => place(tabs.querySelector('[aria-selected="true"]')));
  }
  const list = stage.querySelector('[data-list]');
  // Play: the items leave together, quickly, then arrive one after another.
  let replay;
  stage.querySelector('[data-stagger]')?.addEventListener('click', () => {
    clearTimeout(replay);
    list.classList.remove('is-in');
    const out = parseFloat(getComputedStyle(list).getPropertyValue('--tm-duration-sm')) * 0.8 || 150;
    replay = setTimeout(() => list.classList.add('is-in'), out + 60);
  });
  requestAnimationFrame(() => list?.classList.add('is-in'));
  const field = stage.querySelector('[data-shake-field]');
  stage.querySelector('[data-shake]')?.addEventListener('click', () => {
    const bad = !/^\d{4}$/.test(field.value);
    field.setAttribute('aria-invalid', String(bad));
    stage.querySelector('[data-shake-error]').hidden = !bad;
    if (!bad) return;
    field.classList.remove('tm-shake');
    field.offsetWidth;
    field.classList.add('tm-shake');
  });
  field?.addEventListener('animationend', () => field.classList.remove('tm-shake'));
}

// Close: move it out, then close it when the move ends (or after a time limit).
function closeDialog(dialog) {
  if (!dialog.open) return;
  dialog.classList.remove('is-open');
  const done = () => { clearTimeout(timer); dialog.removeEventListener('transitionend', onEnd); dialog.close(); };
  const onEnd = (e) => { if (e.target === dialog && OUT.includes(e.propertyName)) done(); };
  const timer = setTimeout(done, 1500);
  dialog.addEventListener('transitionend', onEnd);
  // A theme with no animation has nothing to wait for.
  if (!moving(dialog)) done();
}
// The transitions of a part that leaves: a move, a fade, or both. They end together.
const OUT = ['transform', 'opacity'];
// True when a part is still leaving.
const moving = (part) => part.getAnimations().some((a) => OUT.includes(a.transitionProperty));

function renderPalettes() {
  const view = $('#view-palettes');
  const theme = atLevel(selected());
  const { method, level } = theme.settings.contrast;
  // Every theme in tree order: its base ramp, when it has its own base color (the root always
  // does), then its action ramp. A theme that takes its parent's base shows its action ramp only.
  const ownBase = (n) => n === ROOT || built.themes[n].palettes.base.key !== built.themes[built.themes[n].parent]?.palettes.base.key;
  const rows = built.order.flatMap((n) => {
    const t = built.themes[n];
    const action = { id: n, label: `${labelOf(n)} action`, palette: t.palettes.action, note: `${t.kind} theme`, theme: atLevel(t), ramp: 'action' };
    return ownBase(n) ? [{ id: `${n}-base`, label: `${labelOf(n)} base`, palette: t.palettes.base, theme: atLevel(t), ramp: 'base' }, action] : [action];
  });
  // The tokens that use each grade of a row, in one mode.
  const usage = (row, mode) => {
    const used = {};
    for (const [token, t] of Object.entries(row.theme.modes[mode].tokens)) {
      const [ramp, g] = t.ref.split('.');
      if (ramp === row.ramp) (used[g] ??= []).push(token);
    }
    return used;
  };
  const byId = Object.fromEntries(rows.map((r) => [r.id, r.palette]));
  const gaps = gradeGaps(rows.map((r) => r.palette), contrastTest(theme.settings.contrast));
  const gap = (purpose, label) => el('span', {}, `${label} `, el('b', {}, gaps[purpose] ?? '—'));
  const swatch = (row, g, used) => {
    const hex = row.palette.steps[g];
    const id = `${row.id}.${g}`;
    const isKey = nearestGrade(row.palette.keyGrade) === g;
    const tokens = used[g] ?? [];
    return el('button', {
      type: 'button', class: `sw ${isKey ? 'key' : ''} ${ui.pickA === id ? 'pick-a' : ''} ${ui.pickB === id ? 'pick-b' : ''}`,
      style: `background:${hex};color:${g >= 50 ? '#fff' : '#000'}`,
      title: `${id} ${hex}${isKey ? ' (nearest to the key color)' : ''}${tokens.length ? `\nUsed by: ${tokens.join(', ')}` : ''}`,
      onclick: () => {
        if (!ui.pickA || ui.pickB) { ui.pickA = id; ui.pickB = null; } else ui.pickB = id;
        renderPalettes();
      },
    }, el('b', {}, g));
  };
  const hexOf = (id) => { const i = id.lastIndexOf('.'); return byId[id.slice(0, i)]?.steps[id.slice(i + 1)]; };
  const compare = () => {
    if (!ui.pickA) return el('div', { class: 'compare' }, el('span', { class: 'fader-hint' }, 'Select two swatches to compare them: text first, then background.'));
    const a = hexOf(ui.pickA);
    const b = ui.pickB ? hexOf(ui.pickB) : null;
    if (!a) { ui.pickA = null; return compare(); }
    // The hex codes are not on the chips, to keep each ramp on one row: copy them from here.
    const copy = (id, hex) => el('button', { type: 'button', class: 'small-btn', title: `Copy ${hex}`, onclick: (e) => { navigator.clipboard?.writeText(hex); e.currentTarget.textContent = 'Copied'; } }, `${id} ${hex} ⧉`);
    if (!b) return el('div', { class: 'compare' }, copy(ui.pickA, a), el('span', {}, 'Text. Now select a background.'));
    const m = measure(a, b);
    const grade = (id) => Number(id.slice(id.lastIndexOf('.') + 1));
    return el('div', { class: 'compare' },
      el('span', { class: 'demo-text', style: `color:${a};background:${b}` }, 'Field report'),
      copy(ui.pickA, a), el('span', {}, 'on'), copy(ui.pickB, b),
      el('span', { class: 'fader-hint' }, `grade difference ${Math.abs(grade(ui.pickA) - grade(ui.pickB))}`),
      el('b', {}, `${m.wcag}:1`), el('b', {}, `Lc ${m.apca}`),
      ...['text', 'large', 'ui'].map((p) => passPill(p, a, b)),
    );
  };
  view.replaceChildren(
    el('div', { class: 'gaps' },
      el('strong', {}, 'Grade gaps'), gap('text', 'text'), gap('large', 'large text'), gap('ui', 'controls'),
      el('p', {}, `Any two grades at least this far apart pass ${method === 'apca' ? 'APCA, with the WCAG 2 floor,' : 'WCAG 2'} (${level}, the setting of ${labelOf(state.selected)}), in every palette below, in both directions. Grades with the same number have the same luminance.`)),
    // One panel for each mode, on that mode's canvas.
    ...MODES().map((mode) => {
      const tokens = theme.modes[mode].tokens;
      return el('div', { class: 'pal-mode', style: `background:${tokens['bg.canvas'].value};color:${tokens['fg.base'].value}` },
        el('h3', {}, `${mode} mode`),
        ...rows.map((row) => el('div', { class: 'pal' },
          el('div', { class: 'pal-head' }, el('h3', {}, row.label), el('span', {}, `key ${row.palette.key} · grade ${row.palette.keyGrade}`), row.note ? el('span', {}, row.note) : null),
          el('div', { class: 'swatches' }, ...GRADES.map((g) => swatch(row, g, usage(row, mode)))))));
    }),
    compare(),
    ...(debug ? [modelComparison(rows)] : []),
  );
}

// Debug: each ramp's key color in every model, one strip each, grades 0 to 100. Same grade, same
// luminance, so only the hue and chroma differ.
// After the theme's own ramps come a few sample hues whose gamut is lopsided.
const SAMPLE_KEYS = ['#ffcc00', '#22aa44', '#00c2c2', '#7a5cff', '#e0115f'];
function modelComparison(rows) {
  const models = Object.keys(COLOR_MODELS);
  const keys = [...rows.map((row) => [row.label, row.palette.key]), ...SAMPLE_KEYS.map((k) => ['Sample', k])];
  return el('div', { class: 'model-compare' },
    el('h3', {}, 'Debug: the same key colors in each color model'),
    ...keys.map(([label, key]) => el('div', { class: 'pal' },
      el('div', { class: 'pal-head' }, el('h3', {}, label), el('span', {}, `key ${key}`)),
      ...models.map((m) => el('div', { class: 'model-strip' },
        el('span', {}, COLOR_MODELS[m].label),
        el('div', { class: 'swatches' }, ...GRADES.map((g) => {
          const hex = makePalette(key, m).steps[g];
          return el('div', { class: 'sw', title: `${m} ${g} ${hex}`, style: `background:${hex};color:${g >= 50 ? '#fff' : '#000'};cursor:default` }, el('b', {}, g));
        })))))));
}

function passPill(purpose, fg, bg) {
  const { method, level } = selected().settings.contrast;
  const m = measure(fg, bg);
  // WCAG 2 always applies. APCA mode adds the APCA threshold on top.
  const ok = m.wcag >= THRESHOLDS.wcag[level][purpose] && (method !== 'apca' || Math.abs(m.apca) >= THRESHOLDS.apca[level][purpose]);
  return el('span', { class: `pill ${ok ? 'pass' : 'fail'}` }, `${purpose} ${ok ? 'pass' : 'fail'}`);
}

const nearestGrade = (g) => GRADES.reduce((best, x) => (Math.abs(x - g) < Math.abs(best - g) ? x : best));

// Each format, and a line that says how to use it.
const FORMAT_NOTES = {
  stylesheet: 'Ready to use: the tokens and the components in one file. Link it, then use class="tm-button", class="theme-danger", and the other classes.',
  looks: 'The tokens and the looks in one file. Add a look to your own elements, such as class="my-button tm-look-fill", for the theme\'s fill, shine, gradients, and states without its layout.',
  css: 'The tokens as CSS custom properties, one rule for each theme. Use them with your own CSS.',
  dtcg: 'The tokens as Design Tokens Community Group JSON, for design tools and token pipelines such as Style Dictionary.',
  tailwind: 'A Tailwind CSS v4 theme. Add the CSS tokens too: these names point at them.',
  shadcn: 'For shadcn/ui: paste into globals.css in place of its :root and .dark blocks. Child themes become classes, such as .theme-danger.',
  bootstrap: 'Bootstrap 5 Sass variables: import this file before Bootstrap. Sass is fixed when it compiles, so these are the root theme\'s light values, and the *-dark variables hold its dark values.',
  mui: 'A Material UI theme for the root theme, in both modes: pass it to createTheme() (MUI v6 or later). The shadows are the light-mode ones.',
  daisyui: 'Two daisyUI 5 themes, light and dark, for your Tailwind CSS. Add the CSS tokens too: these colors point at them.',
  'bootstrap-css': 'Bootstrap 5.3 CSS variables, for light and [data-bs-theme=dark]. Load them after bootstrap.css. Child themes become classes. Buttons are recolored too.',
  inputs: 'Your themes as inputs. Open this file again here, or build the tokens from it with the engine.',
};
// Each framework format with themetron looks on: the tokens and the looks are in the file, so
// the framework's own parts get the theme's shine, gradients, and depth.
const LOOKS_NOTES = {
  tailwind: 'A Tailwind CSS v4 theme, with the tokens, and the looks as utilities: class="tm-look-fill", or @apply tm-look-fill in your own classes.',
  shadcn: 'For shadcn/ui: paste into globals.css in place of its :root and .dark blocks. The tokens and the looks follow, on the parts\' data-slot and data-variant: Button, Card, Input, Textarea, and Select. The destructive button wears the danger theme.',
  daisyui: 'Two daisyUI 5 themes, with the tokens, and the looks on daisyUI\'s classes: .btn and its colors and styles, .card, and the fields. Each status button wears its status theme.',
  bootstrap: 'The looks for a Bootstrap built from Sass, as CSS: load it after Bootstrap. Get the Sass variables from Colors only.',
  'bootstrap-css': 'Bootstrap 5.3 CSS variables, then the tokens, and the looks on Bootstrap\'s classes: buttons, cards, and fields. Load the file after bootstrap.css. Each status button wears its status theme.',
  mui: 'The looks for Material UI, as CSS: load it next to the MUI theme from Colors only. Buttons and Card get the looks. The mode follows the system setting, or data-tm-mode.',
};

// The open theme set's name. Exports name it in their first line, and downloads take it as the
// file name, both as a name for code: "Admin app" is admin-app.
const setName = () => sets.list[sets.current].name;
const fileStem = () => themeName(setName()) || 'themetron';

function tokenText() {
  const set = setName();
  if (ui.format === 'stylesheet') return `${toCss(built, { set })}\n/* ---- themetron components */\n\n${withLooks(componentsCss, looksCss)}`;
  if (ui.format === 'looks') return `${toCss(built, { set })}\n/* ---- themetron looks */\n\n${looksCss}`;
  const looks = withLooksOn() ? looksCss : undefined;
  if (ui.format === 'shadcn') return toShadcn(built, { set, looksCss: looks });
  if (ui.format === 'css') return toCss(built, { set });
  if (ui.format === 'dtcg') return JSON.stringify(toDtcg(built, { set }), null, 2);
  if (ui.format === 'tailwind') return toTailwind(built, { set, looksCss: looks });
  // Bootstrap Sass and MUI's theme load before the framework, and the looks after it, so their
  // looks are a CSS file of their own.
  if (ui.format === 'bootstrap') return looks ? toBootstrapLooks(built, { set, looksCss: looks }) : toBootstrapSass(built, { set });
  if (ui.format === 'mui') return looks ? toMuiLooks(built, { set, looksCss: looks }) : JSON.stringify(toMui(built), null, 2);
  if (ui.format === 'daisyui') return toDaisyui(built, { set, looksCss: looks });
  if (ui.format === 'bootstrap-css') return toBootstrapCss(built, { set, looksCss: looks });
  return JSON.stringify(inputsFile(), null, 2);
}

// The framework formats. Each has a preview, and a switch for themetron's looks.
const FRAMEWORKS = ['tailwind', 'shadcn', 'daisyui', 'bootstrap', 'bootstrap-css', 'mui'];
const withLooksOn = () => FRAMEWORKS.includes(ui.format) && ui.looks;

// The preview: the format on its framework's own stock parts, in an iframe. previews.js and each
// framework load when you first open it.
const loadPreviews = (() => { let p; return () => (p ??= import('./previews.js').then((m) => m.PREVIEWS)); })();
let previewRun = 0;
async function renderFormatPreview() {
  const box = $('#format-preview');
  box.hidden = !FRAMEWORKS.includes(ui.format);
  if (box.hidden) return;
  const previews = await loadPreviews();
  const preview = previews[ui.format];
  $('#format-preview-label').textContent = `Preview on ${preview.label}${withLooksOn() ? ', with themetron looks' : ''}`;
  if (!box.open) return;
  // A newer call wins: the inputs or the format can change while a framework compiles.
  const run = ++previewRun;
  const frame = $('#format-frame');
  let result;
  try {
    result = await preview.frame({ built, set: setName(), looksCss: withLooksOn() ? looksCss : undefined });
  } catch (err) {
    result = { srcdoc: `<!doctype html><meta charset="utf-8"><p style="font: 14px system-ui; padding: 16px">The preview failed: ${String(err.message).replace(/</g, '&lt;')}</p>` };
  }
  if (run !== previewRun) return;
  if (result.srcdoc !== undefined) {
    // Only when it changed: a new srcdoc loads the page again.
    if (frame.srcdoc !== result.srcdoc) frame.srcdoc = result.srcdoc;
    return;
  }
  frame.removeAttribute('srcdoc');
  pendingMessage = result.message;
  if (frame.getAttribute('src') !== result.src) frame.src = result.src;
  else frame.contentWindow?.postMessage(pendingMessage, location.origin);
}
// The MUI page asks for its message when it is ready.
let pendingMessage = null;
addEventListener('message', (e) => {
  if (e.origin === location.origin && e.data?.muiPreviewReady && pendingMessage) e.source.postMessage(pendingMessage, location.origin);
});
$('#format-preview').addEventListener('toggle', renderFormatPreview);
$('#format').addEventListener('change', (e) => { ui.format = e.target.value; renderSegs(); renderView(); });

// The code shows 15 lines until you expand it.
const CODE_LINES = 15;
let codeOpen = false;
function renderCode(text) {
  $('#code').textContent = text;
  const lines = text.split('\n').length;
  const more = $('#code-more');
  more.hidden = lines <= CODE_LINES;
  $('#code-wrap').classList.toggle('clamped', !more.hidden && !codeOpen);
  more.textContent = codeOpen ? 'Show fewer lines' : `Show all ${lines.toLocaleString()} lines`;
  more.setAttribute('aria-expanded', String(codeOpen));
}
$('#code-more').addEventListener('click', () => { codeOpen = !codeOpen; renderCode($('#code').textContent); });

function renderDownloads() {
  renderFormatPreview();
  $('#format-note').textContent = (withLooksOn() ? LOOKS_NOTES : FORMAT_NOTES)[ui.format];
  $('#format-looks').hidden = !FRAMEWORKS.includes(ui.format);
  const inputs = ui.format === 'inputs';
  $('#code-wrap').hidden = inputs;
  $('#io').hidden = !inputs;
  if (inputs) {
    if (document.activeElement !== $('#io-text')) $('#io-text').value = tokenText();
  } else {
    renderCode(tokenText());
  }
}

$('#copy').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  const text = ui.format === 'inputs' ? $('#io-text').value : tokenText();
  try {
    await navigator.clipboard.writeText(text);
    button.classList.add('done');
    $('#copy-status').textContent = 'Copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(ui.format === 'inputs' ? $('#io-text') : $('#code'));
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    $('#copy-status').textContent = 'Selected. Press Ctrl+C or ⌘C';
  }
  setTimeout(() => { button.classList.remove('done'); $('#copy-status').textContent = ''; }, 1800);
});

// ---- Import and export: the inputs as JSON text, a file, or a link.

// Load inputs ({ themes }) in place of the current ones. Throws if they are not valid.
// Without a version, inputs are the current version.
// The inputs as a file, for the Inputs view, downloads, and share links. The $schema link lets an
// editor check the file. It names the latest schema, the one that matches this playground.
function inputsFile() {
  return { $schema: INPUTS_SCHEMA_URL, version: INPUTS_VERSION, ...rawInputs() };
}

function loadInputs(next, version = next?.version ?? INPUTS_VERSION) {
  if (!next || typeof next !== 'object' || typeof next.themes !== 'object') throw new Error('Use an object with a "themes" field, as in the Inputs view.');
  buildThemes({ version, ...rawInputs(next.themes) });
  state = { selected: ROOT, wheel: structuredClone(START.wheel), themes: expandPresets(toRoles({ [ROOT]: {}, ...structuredClone(next.themes) }, version)) };
  renderAll();
}
const loadMessage = (err) => (err instanceof SyntaxError ? `The JSON is not valid: ${err.message}` : err.message);

$('#io-apply').addEventListener('click', () => {
  try {
    loadInputs(JSON.parse($('#io-text').value));
    $('#io-note').textContent = 'Applied.';
  } catch (err) {
    $('#io-note').textContent = loadMessage(err);
  }
});

$('#io-open').addEventListener('click', () => $('#io-file').click());
$('#io-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    loadInputs(JSON.parse(await file.text()));
    $('#io-note').textContent = `Opened ${file.name}.`;
  } catch (err) {
    $('#io-note').textContent = `${file.name}: ${loadMessage(err)}`;
  }
});

// Download the format on screen as a file.
const DOWNLOADS = {
  stylesheet: ['themetron.bundle.css', 'text/css'],
  looks: ['themetron.looks.css', 'text/css'],
  shadcn: ['themetron.shadcn.css', 'text/css'],
  css: ['themetron.css', 'text/css'],
  dtcg: ['themetron.tokens.json', 'application/json'],
  tailwind: ['themetron.tailwind.css', 'text/css'],
  bootstrap: ['_themetron.scss', 'text/x-scss'],
  mui: ['themetron.mui.json', 'application/json'],
  daisyui: ['themetron.daisyui.css', 'text/css'],
  'bootstrap-css': ['themetron.bootstrap.css', 'text/css'],
  inputs: ['themetron-inputs.json', 'application/json'],
};
// With looks on, a framework's download. Bootstrap Sass and MUI give a CSS file of looks, to add
// to the colors-only file.
const LOOKS_DOWNLOADS = {
  tailwind: ['themetron.tailwind-looks.css', 'text/css'],
  shadcn: ['themetron.shadcn-looks.css', 'text/css'],
  daisyui: ['themetron.daisyui-looks.css', 'text/css'],
  bootstrap: ['themetron.looks-for-bootstrap.css', 'text/css'],
  'bootstrap-css': ['themetron.bootstrap-looks.css', 'text/css'],
  mui: ['themetron.looks-for-mui.css', 'text/css'],
};
function saveFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('#download').addEventListener('click', () => {
  const [file, type] = (withLooksOn() ? LOOKS_DOWNLOADS : DOWNLOADS)[ui.format];
  saveFile(file.replace(/^themetron/, fileStem()), ui.format === 'inputs' ? $('#io-text').value : tokenText(), type);
});

// A share link holds the inputs, compressed, in ?t=. Opening it loads them.
const toBase64Url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
async function shareLink() {
  const bytes = await pipe(new TextEncoder().encode(JSON.stringify(inputsFile())), new CompressionStream('deflate-raw'));
  const url = new URL(location.href);
  url.search = `?t=${toBase64Url(bytes)}`;
  url.hash = ui.view === 'preview' ? '' : ui.view;
  return url.href;
}
$('#share').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  const url = await shareLink();
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = 'Link copied';
  } catch {
    prompt('Copy this link:', url);
  }
  setTimeout(() => { button.textContent = 'Copy share link'; }, 1800);
});

// Open inputs as a new set, so they do not replace the open one. Throws if they are not valid,
// and then the open set stays.
function openNewSet(next, name, version) {
  saveSets();
  const was = sets.current;
  const id = newSetId();
  sets.list[id] = { name: freeSetName(name), state };
  sets.current = id;
  try { loadInputs(next, version); } catch (err) { delete sets.list[id]; sets.current = was; throw err; }
  renderSets();
}

async function loadSharedLink() {
  const t = new URLSearchParams(location.search).get('t');
  if (!t) return;
  try {
    const json = new TextDecoder().decode(await pipe(fromBase64Url(t), new DecompressionStream('deflate-raw')));
    // Links from before version 2 have no version.
    const next = JSON.parse(json);
    // The link's themes open as a new set, so they do not replace the open one.
    openNewSet(next, 'Shared themes', next.version ?? 1);
  } catch (err) {
    $('#error').textContent = `The link's themes could not load: ${loadMessage(err)}`;
    $('#error').hidden = false;
  }
  // Take the themes out of the address, so a reload keeps your later changes.
  try { history.replaceState(null, '', location.pathname + location.hash); } catch { /* the frame can refuse this */ }
}

function renderAudit() {
  const view = $('#view-audit');
  const theme = atLevel(selected());
  const { method, level } = theme.settings.contrast;
  const all = MODES().flatMap((m) => theme.modes[m].audit);
  const fails = all.filter((a) => a.required && !a.pass);
  const std = `${method === 'apca' ? 'APCA, with the WCAG 2 floor,' : 'WCAG 2'} (${level})`;
  // Rows over a white or black backdrop depend on what the page puts behind a see-through part,
  // so they get their own tables, after the rows that the theme controls.
  const table = (mode, rows) => {
    const { tokens } = theme.modes[mode];
    return el('div', { class: 'tablewrap' }, el('table', {},
      el('thead', {}, el('tr', {}, ...[`${mode} mode`, 'Text or part', 'On', 'Purpose', 'WCAG', 'APCA', 'Result'].map((h) => el('th', {}, h)))),
      el('tbody', {}, ...rows.map((a) => el('tr', {},
        // Each row carries the colors it measured: a see-through part's row has its color as seen,
        // which no token holds.
        el('td', {}, el('span', { class: 'aa', style: `color:${a.fgValue};background:${a.bgValue}` }, a.purpose === 'ui' ? '■ ▲' : 'Aa')),
        el('td', {}, el('code', {}, a.fg), el('span', { class: 'fader-hint' }, ` ${tokens[a.fg]?.ref ?? a.fgValue}`)),
        el('td', {}, el('code', {}, a.bg), el('span', { class: 'fader-hint' }, ` ${tokens[a.bg]?.ref ?? a.bgValue}`)),
        el('td', {}, a.purpose),
        el('td', { class: 'num' }, `${a.wcag.toFixed(2)}:1`),
        el('td', { class: 'num' }, `Lc ${a.apca.toFixed(1)}`),
        el('td', {}, (() => {
          // Every required pair is guaranteed. The others (the exact button, see-through parts)
          // warn where they miss.
          const status = a.pass ? 'pass' : a.warn ? 'warn' : 'fail';
          return el('span', { class: `pill ${status}` }, status);
        })()),
      ))),
    ));
  };
  const onPage = (mode) => theme.modes[mode].audit.filter((a) => a.backdrop === undefined);
  const overBackdrop = (mode) => theme.modes[mode].audit.filter((a) => a.backdrop !== undefined);
  const backdropRows = MODES().flatMap(overBackdrop);
  const backdropMisses = backdropRows.filter((a) => !a.pass).length;
  view.replaceChildren(
    el('p', { class: 'audit-sum' }, `The ${labelOf(state.selected)} theme. `, fails.length
      ? `${fails.length} of ${all.filter((a) => a.required).length} required pairs fail ${std}. No grade in the palette can pass, so themetron used the grade with the most contrast.`
      : `All ${all.filter((a) => a.required).length} required pairs pass ${std}. "Warn" marks a pair that is not required and misses the setting: the exact button, which uses the key color exactly, and labels on see-through parts, as seen over the page.`),
    ...MODES().map((mode) => table(mode, onPage(mode))),
    ...(backdropRows.length ? [
      el('h3', { class: 'audit-head' }, 'Over a photo or video'),
      el('p', { class: 'audit-sum' }, `See-through parts show what is behind them. Your page chooses that, not the theme, so these rows show the worst cases: a white and a black backdrop. ${backdropMisses
        ? `${backdropMisses} of ${backdropRows.length} miss the setting. Over a busy or extreme photo, give those parts a solid panel, or less clarity.`
        : `All ${backdropRows.length} pass, so these parts are safe over any photo.`} These rows never fail the theme. To see it, turn on Photo backdrop in Preview.`),
      ...MODES().filter((mode) => overBackdrop(mode).length).map((mode) => table(mode, overBackdrop(mode))),
    ] : []),
  );
}

// ---- The rhythm grid overlay: the Grid button in Preview, or the period key.

function toggleGrid() {
  pane.grid = !pane.grid;
  applyPane();
  renderPreviewBar();
}
document.addEventListener('keydown', (e) => {
  if (e.key !== '.' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return;
  toggleGrid();
});

// ---- The inputs pane: drag or arrow keys to resize, a button to hide it.

const PANE_KEY = 'themetron-playground-pane';
const pane = { width: 340, collapsed: false, grid: false, photo: false, closedSections: [], feelView: 'chart', ...load(PANE_KEY) };
// Saved photo settings: one set before the modes could split. Brightness used to be a shift; it
// is a target now, so an old saved shift is left out.
{
  const saved = pane.photoSettings ?? {};
  const tidyPhoto = ({ brightness: _oldShift, ...rest } = {}) => ({ ...PHOTO_DEFAULTS, ...rest });
  if ('light' in saved) Object.assign(PHOTO, { split: Boolean(saved.split), light: tidyPhoto(saved.light), dark: tidyPhoto(saved.dark) });
  else PHOTO.light = tidyPhoto(saved);
}
const MIN_W = 260;
const MAX_W = 640;
function applyPane() {
  pane.width = Math.min(MAX_W, Math.max(MIN_W, Math.round(pane.width)));
  const app = $('.app');
  app.style.setProperty('--controls-w', `${pane.width}px`);
  app.classList.toggle('collapsed', pane.collapsed);
  $('#previews').classList.toggle('show-grid', pane.grid);
  $('#previews').classList.toggle('photo-backdrop', pane.photo);
  // The handle says what a click does. While the inputs show, it also resizes them.
  const label = pane.collapsed ? 'Show inputs' : 'Hide inputs';
  $('#pane-handle').setAttribute('aria-label', label);
  $('#pane-handle').title = pane.collapsed ? 'Show inputs' : 'Drag to resize. Click to hide the inputs.';
  $('#pane-handle').setAttribute('aria-expanded', String(!pane.collapsed));
  store(PANE_KEY, pane);
}
// Resize the inputs to a pointer's position. Near the window's left edge, they hide, and keep
// their last width for the next time they show.
function dragPane(x) {
  if (x < MIN_W / 2) pane.collapsed = true;
  else { pane.collapsed = false; pane.width = x; }
  applyPane();
}
// The handle: a drag resizes the inputs, even from hidden, and a click without a drag hides or
// shows them. From the keyboard, Enter or Space hides or shows them, and the arrow keys resize.
const handle = $('#pane-handle');
let handleDragged = false;
handle.addEventListener('pointerdown', (e) => {
  handle.setPointerCapture(e.pointerId);
  const startX = e.clientX;
  handleDragged = false;
  const move = (ev) => {
    if (!handleDragged && Math.abs(ev.clientX - startX) < 4) return;
    handleDragged = true;
    handle.classList.add('dragging');
    dragPane(ev.clientX - $('.app').getBoundingClientRect().left);
  };
  const up = () => { handle.classList.remove('dragging'); handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', up); };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', up);
  handle.addEventListener('pointercancel', up);
});
handle.addEventListener('click', () => {
  if (handleDragged) { handleDragged = false; return; }
  pane.collapsed = !pane.collapsed;
  applyPane();
});
handle.addEventListener('keydown', (e) => {
  if (pane.collapsed) return;
  const step = e.shiftKey ? 64 : 16;
  if (e.key === 'ArrowLeft') pane.width -= step;
  else if (e.key === 'ArrowRight') pane.width += step;
  else if (e.key === 'Home') pane.width = MIN_W;
  else if (e.key === 'End') pane.width = MAX_W;
  else return;
  e.preventDefault();
  applyPane();
});
const splitter = $('#splitter');
splitter.addEventListener('pointerdown', (e) => {
  splitter.setPointerCapture(e.pointerId);
  splitter.classList.add('dragging');
  const move = (ev) => dragPane(ev.clientX - $('.app').getBoundingClientRect().left);
  const up = () => { splitter.classList.remove('dragging'); splitter.removeEventListener('pointermove', move); splitter.removeEventListener('pointerup', up); };
  splitter.addEventListener('pointermove', move);
  splitter.addEventListener('pointerup', up);
});

// ---- The jump buttons, on narrow screens, where the output is under the inputs. The stops are
// the top of the inputs, the top of the output, and the bottom of the page. Up goes to the
// nearest stop above, and Down to the nearest stop below.
const NARROW = matchMedia('(max-width: 820px)');
function jumpStops() {
  const output = $('.output').getBoundingClientRect().top + scrollY;
  return [0, Math.round(output), document.documentElement.scrollHeight - innerHeight];
}
// While the page scrolls, the preview draws the stages that come into view. The browser would
// keep what is on screen in place, and the scroll would stop short, so scroll anchoring is off
// until the jump ends. Then, if the page moved, an instant scroll goes to the stop.
function jump(dir) {
  const stops = jumpStops();
  const y = scrollY;
  const i = dir < 0 ? stops.findLastIndex((s) => s < y - 2) : stops.findIndex((s) => s > y + 2);
  if (i < 0) return;
  const root = document.documentElement;
  root.style.overflowAnchor = 'none';
  addEventListener('scrollend', () => {
    const to = jumpStops()[i];
    if (Math.abs(scrollY - to) > 2) scrollTo({ top: to });
    requestAnimationFrame(() => { root.style.overflowAnchor = ''; });
  }, { once: true });
  scrollTo({ top: stops[i], behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
function renderJump() {
  if (!NARROW.matches) return;
  const stops = jumpStops();
  $('#jump-up').disabled = scrollY <= 2;
  $('#jump-down').disabled = scrollY >= stops[2] - 2;
}
$('#jump-up').addEventListener('click', () => jump(-1));
$('#jump-down').addEventListener('click', () => jump(1));
addEventListener('scroll', renderJump, { passive: true });
addEventListener('resize', renderJump);
NARROW.addEventListener('change', renderJump);
// The page grows as views render, so the bottom stop moves.
new ResizeObserver(renderJump).observe(document.body);

// ---- Theme sets: open, add, copy, rename, delete, load, and download. The open set is saved
// before you leave it. The picker opens a menu with a row for each set.

function openSet(id) {
  saveSets();
  sets.current = id;
  state = tidy(structuredClone(sets.list[id].state));
  for (const k of Object.keys(added)) delete added[k];
  saveSets();
  renderSets();
  renderAll();
}
function addSet(name, from) {
  saveSets();
  const id = newSetId();
  sets.list[id] = { name, state: structuredClone(from ?? START) };
  openSet(id);
}
// A name that no set has yet: "New themes", then "New themes 2", and so on.
function freeSetName(base) {
  const names = new Set(Object.values(sets.list).map((s) => s.name));
  let name = base;
  for (let i = 2; names.has(name); i++) name = `${base} ${i}`;
  return name;
}
const SET_ICONS = {
  copy: 'M5.5 5.5h8v8h-8zM10.5 3.5v-.5a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5',
  delete: 'M2.5 4.5h11M6.5 4.5v-2h3v2M4 4.5l.7 9h6.6l.7-9M6.75 7v4.5M9.25 7v4.5',
};
const setIcon = (name) => svg('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, svg('path', { d: SET_ICONS[name] }));
function renderSets() {
  const ids = Object.keys(sets.list);
  $('#set-current').textContent = sets.list[sets.current].name;
  $('#set-list').replaceChildren(...ids.map((id) => {
    const { name } = sets.list[id];
    return el('li', {},
      el('button', { class: 'set-open', type: 'button', 'aria-current': String(id === sets.current), onclick: () => { $('#set-menu').hidePopover(); if (id !== sets.current) openSet(id); } }, name),
      el('button', { class: 'x', type: 'button', 'aria-label': `Copy ${name}`, title: 'Copy', onclick: () => { $('#set-menu').hidePopover(); copySet(id); } }, setIcon('copy')),
      el('button', { class: 'x', type: 'button', 'aria-label': `Delete ${name}`, title: ids.length < 2 ? 'The last set stays' : 'Delete', disabled: ids.length < 2, onclick: () => deleteSet(id) }, setIcon('delete')));
  }));
  if (document.activeElement !== $('#set-name')) $('#set-name').value = sets.list[sets.current].name;
}
function copySet(id) {
  addSet(freeSetName(`${sets.list[id].name} copy`), id === sets.current ? state : sets.list[id].state);
}
function deleteSet(id) {
  const { name } = sets.list[id];
  if (Object.keys(sets.list).length < 2 || !confirm(`Delete the theme set "${name}"? This cannot be undone.`)) return;
  saveSets();
  delete sets.list[id];
  if (id === sets.current) {
    sets.current = Object.keys(sets.list)[0];
    state = tidy(structuredClone(sets.list[sets.current].state));
    renderAll();
  }
  saveSets();
  renderSets();
  $('#set-list .set-open[aria-current="true"]')?.focus();
}
// The menu opens under the picker, as wide as it, and stays 16 px inside the window. The open
// set has focus, and the arrow keys move between the sets and New set.
$('#set-menu').addEventListener('toggle', (e) => {
  if (e.newState !== 'open') return;
  const menu = $('#set-menu');
  const r = $('#set-pick').getBoundingClientRect();
  menu.style.width = `${Math.max(r.width, 220)}px`;
  const left = Math.max(16, Math.min(r.left, innerWidth - 16 - menu.offsetWidth));
  Object.assign(menu.style, { top: `${r.bottom + 4}px`, left: `${left}px`, right: 'auto' });
  $('#set-list .set-open[aria-current="true"]')?.focus();
});
$('#set-menu').addEventListener('keydown', (e) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!step) return;
  const items = [...document.querySelectorAll('#set-list .set-open, #set-new')];
  const i = items.indexOf(document.activeElement);
  items[(i + step + items.length) % items.length].focus();
  e.preventDefault();
});
$('#set-new').addEventListener('click', () => { $('#set-menu').hidePopover(); addSet(freeSetName('New themes')); });
// Download the open set as an inputs file, which Load opens again.
$('#set-export').addEventListener('click', () => saveFile(`${fileStem()}-inputs.json`, `${JSON.stringify(inputsFile(), null, 2)}\n`, 'application/json'));
$('#set-name').addEventListener('change', (e) => {
  const name = e.target.value.trim();
  if (name) sets.list[sets.current].name = name;
  saveSets();
  renderSets();
});
// Load an inputs file, such as a set's download, as a new set. The set takes
// its name from the file: new-themes-inputs.json is "New themes".
$('#set-import').addEventListener('click', () => $('#set-file').click());
$('#set-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const name = defaultLabel(themeName(file.name.replace(/(-inputs)?\.json$/i, '')) || 'imported-themes');
  try {
    openNewSet(JSON.parse(await file.text()), name);
    $('#error').hidden = true;
  } catch (err) {
    $('#error').textContent = `${file.name} could not load: ${loadMessage(err)}`;
    $('#error').hidden = false;
  }
});

function renderAll() {
  previewKey = '';
  built = null;
  openCard = state.selected;
  renderThemes();
  update();
}

applyPane();
renderSets();
$('#set-colors').replaceChildren(...setWheelControls());
$('#set-colors').classList.toggle('collapsed', pane.closedSections.includes('set-colors'));
renderAll();
requestAnimationFrame(renderJump);
loadUploads();
loadSharedLink();
{ const asked = location.hash.slice(1); const view = OLD_VIEWS[asked] ?? asked; if (VIEWS.includes(view)) showView(view); }

// The preset menu closes when you click outside it, or press Escape.
document.addEventListener('click', (e) => {
  const menu = $('#preset-menu');
  if (menu?.open && !menu.contains(e.target)) menu.open = false;
});
document.addEventListener('keydown', (e) => {
  const menu = $('#preset-menu');
  if (e.key === 'Escape' && menu?.open) { menu.open = false; menu.querySelector('summary').focus(); }
});
