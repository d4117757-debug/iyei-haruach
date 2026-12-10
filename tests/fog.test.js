// טיוטה – לא סופי
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, apply, canDo, topoOf, score } from '../engine/engine.js';
import { RESOURCES, PRODUCES, isLand } from '../engine/board.js';
import { fogLeft, touchesFog } from '../engine/rules/fog.js';
import { chooseAction } from '../ai/ai.js';

const fogGame = (seed = 1, n = 2) => createGame({
  scenarioId: 'fog-sea', seed,
  players: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: 'red', kind: 'ai' })),
});
function ready(seed = 1) {
  const s = fogGame(seed);
  s.setup = null; s.phase = 'main'; s.turn = 5; s.current = 0;
  for (const r of RESOURCES) { s.players[0].res[r] += 6; s.bank[r] -= 6; }
  return s;
}
const total = (s, r) => s.bank[r] + s.players.reduce((a, p) => a + p.res[r], 0);
// קצה ים שאחד מקצותיו נוגע באריח מוסתר, והקצה השני לא
function fogEdge(s) {
  const topo = topoOf(s);
  return Object.values(topo.edges).find((e) => e.hexes.some((h) => s.hexes[h].terrain === 'sea')
    && touchesFog(s, e.b) && !touchesFog(s, e.a));
}

test('האזור המוסתר מכוסה ערפל, והאריחים האמיתיים שמורים בצד', () => {
  const s = fogGame();
  const hidden = Object.values(s.hexes).filter((h) => h.region === 'F');
  assert.equal(hidden.length, 20);
  assert.equal(fogLeft(s), 20);
  for (const h of hidden) {
    assert.equal(h.terrain, 'fog');
    assert.equal(h.number, null);
    assert.ok(!isLand(h));
  }
  const real = Object.values(s.fog).map((f) => f.terrain);
  assert.equal(real.filter((t) => t === 'sea').length, 8);
  assert.equal(real.filter((t) => PRODUCES[t]).length, 12);
});

test('ספינה שמגיעה לערפל חושפת את האריחים, והמגלה מקבל משאב', () => {
  let s = ready();
  const e = fogEdge(s);
  s.vertices[e.a] = { p: 0, type: 'settlement' };
  const hexes = topoOf(s).vertices[e.b].hexes.filter((h) => s.fog[h]);
  const real = hexes.map((h) => ({ ...s.fog[h] }));
  const before = { ...s.players[0].res };
  const r = apply(s, { type: 'ship', at: e.id });
  s = r.state;
  hexes.forEach((h, i) => {
    assert.equal(s.hexes[h].terrain, real[i].terrain);
    assert.equal(s.hexes[h].number, real[i].number);
    assert.ok(!s.fog[h]);
  });
  assert.equal(r.events.filter((x) => x.type === 'revealed').length, hexes.length);
  // משאב אחד לכל אריח שמניב משאב רגיל, פחות מחיר הספינה
  const gained = { wood: -1, sheep: -1 };
  for (const f of real) if (RESOURCES.includes(PRODUCES[f.terrain])) gained[PRODUCES[f.terrain]] = (gained[PRODUCES[f.terrain]] ?? 0) + 1;
  for (const res of RESOURCES) assert.equal(s.players[0].res[res] - before[res], gained[res] ?? 0, res);
  for (const res of RESOURCES) assert.equal(total(s, res), 19);
  // זהב שהתגלה נותן בחירה
  const golds = real.filter((f) => f.terrain === 'gold').length;
  assert.equal(s.queue.filter((q) => q.kind === 'gold').reduce((a, q) => a + q.n, 0), golds);
});

test('אי אפשר לבנות בין שני אריחים מוסתרים', () => {
  const s = ready();
  const topo = topoOf(s);
  const inside = Object.values(topo.edges).find((e) => e.hexes.length === 2 && e.hexes.every((h) => s.hexes[h].terrain === 'fog'));
  s.vertices[inside.a] = { p: 0, type: 'settlement' };
  assert.ok(!canDo(s, { type: 'ship', at: inside.id }));
  assert.ok(!canDo(s, { type: 'road', at: inside.id }));
});

test('יישוב על יבשה שהתגלתה בערפל נותן בונוס של אי חדש', () => {
  const s = ready();
  const topo = topoOf(s);
  // חושפים ביד אריח יבשה אחד ומיישבים אותו
  const id = Object.keys(s.fog).find((h) => PRODUCES[s.fog[h].terrain]);
  Object.assign(s.hexes[id], s.fog[id]);
  delete s.fog[id];
  const v = topo.hexes[id].vertices[0];
  s.edges[topo.vertices[v].edges[0]] = { p: 0, type: 'ship', turn: 1 };
  const home = Object.values(topo.hexes).find((h) => s.hexes[h.id].region === 'H').vertices[0];
  s.vertices[home] = { p: 0, type: 'settlement' };
  const before = score(s, 0);
  const next = apply(s, { type: 'settlement', at: v }).state;
  assert.equal(score(next, 0), before + 1 + 2);
});

test('משחקים שלמים במפת הערפל: המחשב מגלה אריחים והמשחק נגמר', () => {
  let revealed = 0;
  for (let seed = 1; seed <= 25; seed++) {
    let s = fogGame(seed, 2 + (seed % 3));
    let steps = 0;
    while (s.winner === null) {
      s = apply(s, chooseAction(s)).state;
      for (const res of RESOURCES) assert.equal(total(s, res), 19, `cards of ${res}`);
      assert.ok(++steps < 9000, `seed ${seed} did not finish`);
    }
    revealed += 20 - fogLeft(s);
    for (const h of Object.values(s.hexes)) if (h.terrain === 'fog') assert.ok(s.fog[h.id]);
  }
  assert.ok(revealed / 25 >= 3, `revealed per game ${revealed / 25}`);
});
