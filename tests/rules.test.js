import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, canDo, topoOf, score } from '../engine/engine.js';
import { isLand } from '../engine/board.js';
import { otherEnd } from '../engine/hexgrid.js';
import { longestRoute, edgeFits } from '../engine/network.js';
import { movableShips, islandsOf } from '../engine/rules/sea.js';
import { bare, rich, newGame } from './helpers.js';

const isCoast = (s, v) => {
  const t = topoOf(s).vertices[v];
  return t.hexes.some((h) => isLand(s.hexes[h])) && t.hexes.some((h) => !isLand(s.hexes[h]));
};
const pureSea = (s, e) => topoOf(s).edges[e].hexes.every((h) => !isLand(s.hexes[h]));
const onlyLand = (s, e) => topoOf(s).edges[e].hexes.every((h) => isLand(s.hexes[h]));
// מסלול של n קצות ים מלאים, שמתחיל מצומת חוף באי הראשי
function seaPath(s, n) {
  const topo = topoOf(s);
  const go = (v, path, seen) => {
    if (path.length === n) return path;
    for (const e of topo.vertices[v].edges) {
      const w = otherEnd(topo.edges[e], v);
      if (!pureSea(s, e) || seen.has(w)) continue;
      const r = go(w, [...path, e], new Set([...seen, w]));
      if (r) return r;
    }
    return null;
  };
  for (const v of Object.keys(topo.vertices)) {
    if (!isCoast(s, v) || !topo.vertices[v].hexes.some((h) => s.hexes[h].region === 'M')) continue;
    const path = go(v, [], new Set([v]));
    if (path) return { start: v, path };
  }
}

test('הלוח: ארבעה איים נפרדים, 6 ו-8 לא צמודים', () => {
  for (let seed = 1; seed < 60; seed++) {
    const s = newGame(seed);
    assert.equal(new Set(Object.values(islandsOf(s))).size, 4);
    const topo = topoOf(s);
    for (const h of Object.values(s.hexes)) if (h.number === 6 || h.number === 8) {
      assert.ok(topo.hexes[h.id].neighbors.every((n) => ![6, 8].includes(s.hexes[n]?.number)));
    }
  }
});

test('ספינה רק על ים, דרך רק על יבשה', () => {
  const s = rich(bare());
  const { start, path } = seaPath(s, 1);
  s.vertices[start] = { p: 0, type: 'settlement' };
  assert.ok(canDo(s, { type: 'ship', at: path[0] }));
  assert.ok(!canDo(s, { type: 'road', at: path[0] }));
  const inland = Object.values(topoOf(s).edges).find((e) => onlyLand(s, e.id));
  s.vertices = { [inland.a]: { p: 0, type: 'settlement' } };
  assert.ok(canDo(s, { type: 'road', at: inland.id }));
  assert.ok(!canDo(s, { type: 'ship', at: inland.id }));
});

test('דרך לא ממשיכה מספינה בלי יישוב ביניהן', () => {
  const s = rich(bare());
  const topo = topoOf(s);
  const coast = Object.values(topo.edges).filter((e) => edgeFits(s, e, 'road') && edgeFits(s, e, 'ship'));
  const [a, v, b] = (() => { for (const x of coast) for (const y of coast) {
    const shared = [x.a, x.b].find((z) => z === y.a || z === y.b);
    if (x !== y && shared) return [x, shared, y];
  } })();
  s.edges[a.id] = { p: 0, type: 'ship', turn: 1 };
  assert.ok(!canDo(s, { type: 'road', at: b.id }));
  assert.ok(canDo(s, { type: 'ship', at: b.id }));
  s.edges[b.id] = { p: 0, type: 'road', turn: 1 };
  assert.equal(longestRoute(s, 0), 1);
  s.vertices[v] = { p: 0, type: 'settlement' };
  assert.equal(longestRoute(s, 0), 2, 'יישוב מחבר דרך וספינה');
  s.vertices[v] = { p: 1, type: 'settlement' };
  assert.equal(longestRoute(s, 0), 1, 'יישוב של יריב קוטע');
});

test('הזזת ספינה: רק מהקצה, פעם אחת בתור, לא ספינה חדשה', () => {
  let s = rich(bare());
  const { start, path } = seaPath(s, 3);
  s.vertices[start] = { p: 0, type: 'settlement' };
  for (const e of path) { s.edges[e] = { p: 0, type: 'ship', turn: 1 }; s.players[0].left.ship--; }
  assert.deepEqual(movableShips(s, 0), [path[2]]);
  const free = topoOf(s).vertices[start].edges.find((e) => !s.edges[e] && edgeFits(s, topoOf(s).edges[e], 'ship'));
  const moved = apply(s, { type: 'moveShip', from: path[2], to: free }).state;
  assert.equal(moved.edges[free].type, 'ship');
  assert.deepEqual(movableShips(moved, 0), [], 'פעם אחת בתור');
  s.edges[path[2]].turn = s.turn;
  assert.deepEqual(movableShips(s, 0), [], 'ספינה שנבנתה עכשיו');
  // שיירה סגורה בין שני יישובים לא זזה
  s.edges[path[2]].turn = 1;
  const last = [topoOf(s).edges[path[2]].a, topoOf(s).edges[path[2]].b].find((v) => ![topoOf(s).edges[path[1]].a, topoOf(s).edges[path[1]].b].includes(v));
  s.vertices[last] = { p: 0, type: 'settlement' };
  assert.deepEqual(movableShips(s, 0), []);
});

test('יישוב ראשון באי חדש נותן בונוס פעם אחת', () => {
  let s = rich(bare());
  s.home[0] = [islandsOf(s)[Object.values(s.hexes).find((h) => h.region === 'M').id]];
  const hexA = Object.values(s.hexes).find((h) => h.region === 'a').id;
  const vs = topoOf(s).hexes[hexA].vertices;
  s.edges[topoOf(s).hexes[hexA].edges[0]] = { p: 0, type: 'ship', turn: 1 };
  s.edges[topoOf(s).hexes[hexA].edges[2]] = { p: 0, type: 'ship', turn: 1 };
  s = apply(s, { type: 'settlement', at: vs[0] }).state;
  assert.equal(score(s, 0), 3);
  s = apply(s, { type: 'settlement', at: vs[2] }).state;
  assert.equal(score(s, 0), 4);
});

test('7: משליכים חצי רק מעל 7 קלפים, ואז מזיזים שודד', () => {
  let s = bare(); s.phase = 'roll';
  s.players[0].res.wood = 9; s.bank.wood -= 9; s.players[1].res.ore = 7; s.bank.ore -= 7;
  for (let i = 0; ; i++) { s.rng = i; const r = apply(s, { type: 'roll' }).state; if (r.dice[0] + r.dice[1] === 7) { s = r; break; } }
  assert.deepEqual(s.queue, [{ kind: 'discard', p: 0, n: 4 }]);
  assert.ok(!canDo(s, { type: 'discard', bag: { wood: 3 } }));
  s = apply(s, { type: 'discard', bag: { wood: 4 } }).state;
  assert.equal(s.phase, 'robber');
  assert.ok(!canDo(s, { type: 'robber', at: s.robber }));
  assert.ok(!canDo(s, { type: 'end' }));
});

test('זהב: בוחרים משאב, והמשחק מחכה לבחירה', () => {
  let s = bare(); s.phase = 'roll';
  const g = Object.values(s.hexes).find((h) => h.terrain === 'gold');
  s.vertices[topoOf(s).hexes[g.id].vertices[0]] = { p: 0, type: 'city' };
  for (let i = 0; ; i++) { s.rng = i; const r = apply(s, { type: 'roll' }).state; if (r.dice[0] + r.dice[1] === g.number) { s = r; break; } }
  assert.deepEqual(s.queue[0], { kind: 'gold', p: 0, n: 2 });
  assert.ok(!canDo(s, { type: 'end' }));
  const before = { ...s.players[0].res };
  s = apply(s, { type: 'gold', bag: { ore: 1, grain: 1 } }).state;
  assert.equal(s.players[0].res.ore, before.ore + 1);
});

test('החלפה עם הבנק 4:1', () => {
  let s = bare(); s.players[0].res.wood = 4; s.bank.wood -= 4;
  assert.ok(!canDo(s, { type: 'bank', give: 'wood', get: 'wood' }));
  s = apply(s, { type: 'bank', give: 'wood', get: 'ore' }).state;
  assert.equal(s.players[0].res.wood, 0); assert.equal(s.players[0].res.ore, 1);
});

test('צריך לפחות 3 ספינות מהאי הראשי לכל אי, ו-2 בין האיים הקטנים', () => {
  const s = newGame(1);
  const topo = topoOf(s);
  const corners = (region) => new Set(Object.values(s.hexes).filter((h) => h.region === region).flatMap((h) => topo.hexes[h.id].vertices));
  const steps = (from, to) => {
    const seen = new Set(from);
    for (let d = 0, front = [...from]; front.length; d++) {
      if (front.some((v) => to.has(v))) return d;
      front = [...new Set(front.flatMap((v) => topo.vertices[v].adj))].filter((v) => !seen.has(v));
      front.forEach((v) => seen.add(v));
    }
    return Infinity;
  };
  for (const x of 'abc') assert.ok(steps(corners('M'), corners(x)) >= 3, x);
  for (const [x, y] of ['ab', 'ac', 'bc']) assert.ok(steps(corners(x), corners(y)) >= 2, x + y);
});
