import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wheelNodes, dragNode, assignNodes, HARMONIES, SPREAD, STATUS_HUES, THEME_RULES, themeHues, spreadForTurn, dragBase } from '../demo/helpers.js';

// The playground's set wheel: fans on the rule's spokes, and which theme takes which place.
const wrap = (h) => ((h % 360) + 360) % 360;
const near = (a, b) => assert.ok(Math.abs(wrap(a - b + 180) - 180) < 1e-6, `${a} is not ${b}`);

test('with as many themes as spokes, the places are the rule\'s hues', () => {
  const hues = wheelNodes('triad', 10, SPREAD.default, 3).map((n) => n.hue);
  [10, 130, 250].forEach((h, i) => near(hues[i], h));
});

test('fewer themes than spokes still give a place on every spoke', () => {
  assert.equal(wheelNodes('triad', 10, SPREAD.default, 1).length, 3);
});

test('complementary with 3 and 4 themes: the third branches the primary, the fourth the other spoke', () => {
  const [a, b, c] = wheelNodes('complementary', 20, SPREAD.default, 3).map((n) => n.hue);
  const w = wrap(c - a);
  assert.ok(w > 0 && w < 180);
  near(a, 20);
  near(b, 20 + w / 2 + 180); // opposite the middle of the primary's fan
  const [p, q, r, s] = wheelNodes('complementary', 20, SPREAD.default, 4).map((n) => n.hue);
  near(p, 20);
  near(q, 200);
  near(s, r + 180);
  near(wrap(r - p), wrap(s - q)); // two lines through the middle, crossing
});

test('the primary never moves, and fans never overlap their neighbors', () => {
  for (const rule of Object.keys(HARMONIES)) {
    for (const spread of [SPREAD.min, SPREAD.default, SPREAD.max]) {
      for (let count = 1; count <= 12; count++) {
        const nodes = wheelNodes(rule, 77, spread, count);
        near(nodes[0].hue, 77);
        // Walk around the wheel: the places of one spoke are all next to each other.
        const order = [...nodes].sort((a, b) => a.hue - b.hue).map((n) => n.spoke);
        const runs = order.filter((k, i) => k !== order[(i + 1) % order.length]).length;
        assert.equal(runs, HARMONIES[rule].offsets(spread).length === 1 ? 0 : HARMONIES[rule].offsets(spread).length, `${rule} ${spread} ${count}`);
      }
    }
  }
});

test('a wider spread makes wider fans', () => {
  const width = (spread) => wrap(wheelNodes('single', 0, spread, 3)[2].hue);
  assert.ok(width(SPREAD.max) > width(SPREAD.min));
});

test('dragging a place in the primary\'s fan changes the spread, and the primary stays', () => {
  const nodes = wheelNodes('complementary', 0, SPREAD.default, 3);
  const wider = dragNode('complementary', nodes, 2, nodes[2].hue + 10, 0, SPREAD.default);
  assert.equal(wider.primaryHue, 0);
  assert.ok(wider.spread > SPREAD.default);
});

test('dragging a place on a fixed rule\'s other spoke turns the whole rule', () => {
  const nodes = wheelNodes('triad', 0, SPREAD.default, 5);
  const next = dragNode('triad', nodes, 1, nodes[1].hue + 20, 0, SPREAD.default);
  near(next.primaryHue, 20);
});

test('status themes take the places nearest their usual hues, but never the primary\'s', () => {
  // The primary is danger's own red: danger takes the next nearest place.
  const nodes = wheelNodes('triad', STATUS_HUES.danger, SPREAD.default, 5);
  const at = assignNodes(nodes, ['default', 'brand', 'error', 'success']);
  assert.equal(at.default, 0);
  const dist = (i, h) => Math.abs(wrap(nodes[i].hue - h + 180) - 180);
  const freeForDanger = nodes.map((_, i) => i).filter((i) => i !== 0 && i !== at.success);
  assert.ok(freeForDanger.every((i) => dist(at.error, STATUS_HUES.danger) <= dist(i, STATUS_HUES.danger)));
  // Every theme has its own place.
  assert.equal(new Set(Object.values(at)).size, 4);
});

test('danger picks its place first, then warning, success, and info', () => {
  // One warm place, a little nearer warning's hue than danger's: danger still takes it.
  const warm = (STATUS_HUES.danger + STATUS_HUES.warning) / 2 + 5;
  const nodes = [200, warm, 250, 300].map((hue) => ({ hue }));
  const at = assignNodes(nodes, ['default', 'warning', 'info', 'danger']);
  assert.equal(at.danger, 1);
  assert.notEqual(at.warning, 1);
});

// The theme wheel: a theme's action, its gradient's far end, and its base.
test('the theme rule places the base on the same hue, opposite, or Spread away', () => {
  near(themeHues('single', 30, 40, 0).base, 40);
  near(themeHues('complementary', 30, 40, 0).base, 220);
  near(themeHues('analogous', 30, 40, 0).base, 70);
});

test('a gradient turns Spread degrees from the action, either way, for every rule', () => {
  for (const rule of Object.keys(THEME_RULES)) {
    for (const spread of [SPREAD.min, SPREAD.default, SPREAD.max]) {
      near(themeHues(rule, spread, 100, 1).to, 100 + spread);
      near(themeHues(rule, spread, 100, -1).to, 100 - spread);
    }
  }
  // Analogous: the base is Spread from the fan's middle, so the fan never reaches it.
  const h = themeHues('analogous', 40, 100, 1);
  near(h.base, 100 + 20 + 40);
});

test('dragging the far end sets the spread that gives that turn', () => {
  assert.equal(spreadForTurn(50), 50);
  assert.equal(spreadForTurn(-50), 50);
  assert.equal(spreadForTurn(200), SPREAD.max);
});

test('dragging the base turns a fixed rule, and changes an analogous spread', () => {
  near(dragBase('complementary', 30, 40, 0, 250).actionHue, 70);
  assert.deepEqual(dragBase('analogous', 30, 40, 0, 85), { actionHue: 40, spread: 45 });
});
