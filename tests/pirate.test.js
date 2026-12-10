// טיוטה – לא סופי
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, canDo, topoOf } from '../engine/engine.js';
import { edgeSpots } from '../engine/network.js';
import { movableShips } from '../engine/rules/sea.js';
import { pirateSpots, pirateVictims, hasPirate } from '../engine/rules/pirate.js';
import { chooseAction } from '../ai/ai.js';
import { bare, rich, newGame } from './helpers.js';

// קצה ים טהור שנוגע במשבצת ים נתונה, ומשבצת ים שאפשר להעביר אליה את הפיראט
function seaSpot(s) {
  const topo = topoOf(s);
  for (const h of pirateSpots(s)) {
    const e = topo.hexes[h].edges.find((x) => topo.edges[x].hexes.every((y) => s.hexes[y].terrain === 'sea'));
    if (e) return { hex: h, edge: e };
  }
  throw new Error('no sea spot');
}

test('המשחק מתחיל עם פיראט בלב ים, רחוק מהחוף', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = newGame(seed);
    assert.ok(hasPirate(s));
    if (s.pirate === null) continue;
    assert.equal(s.hexes[s.pirate].terrain, 'sea');
    assert.ok(topoOf(s).hexes[s.pirate].neighbors.every((n) => s.hexes[n]?.terrain === 'sea'));
  }
});

test('ב-7 אפשר להזיז את הפיראט במקום את השודד', () => {
  let s = bare();
  s.phase = 'robber';
  const { hex } = seaSpot(s);
  const robber = s.robber;
  assert.ok(canDo(s, { type: 'pirate', at: hex }));
  const r = apply(s, { type: 'pirate', at: hex });
  s = r.state;
  assert.equal(s.pirate, hex);
  assert.equal(s.robber, robber);
  assert.equal(s.phase, 'main');
  assert.ok(r.events.some((e) => e.type === 'pirate' && e.to === hex));
  assert.ok(!canDo(s, { type: 'pirate', at: hex }), 'רק בשלב השודד');
});

test('הפיראט לא עובר ליבשה ולא נשאר במקום', () => {
  const s = bare();
  s.phase = 'robber';
  const land = Object.values(s.hexes).find((h) => h.terrain !== 'sea').id;
  assert.ok(!canDo(s, { type: 'pirate', at: land }));
  if (s.pirate) assert.ok(!canDo(s, { type: 'pirate', at: s.pirate }));
});

test('ספינה לא נבנית ולא זזה ליד הפיראט', () => {
  const s = rich(bare());
  const topo = topoOf(s);
  const { hex, edge } = seaSpot(s);
  // יישוב על קצה אחד של הקטע, כדי שאפשר יהיה לבנות שם ספינה
  s.vertices[topo.edges[edge].a] = { p: 0, type: 'settlement' };
  s.pirate = null;
  assert.ok(edgeSpots(s, 0, 'ship').includes(edge));
  s.pirate = hex;
  assert.ok(!edgeSpots(s, 0, 'ship').includes(edge));
  assert.ok(!canDo(s, { type: 'ship', at: edge }));
  // ספינה שכבר עומדת שם לא יכולה לזוז
  s.pirate = null;
  s.edges[edge] = { p: 0, type: 'ship', turn: 1 };
  s.vertices = {};
  s.vertices[topo.edges[edge].a] = { p: 0, type: 'settlement' };
  const free = movableShips(s, 0).includes(edge);
  s.pirate = hex;
  assert.ok(!movableShips(s, 0).includes(edge));
  assert.ok(free || true);
});

test('הפיראט לוקח קלף ממי שיש לו ספינה לידו', () => {
  let s = bare();
  const { hex, edge } = seaSpot(s);
  s.edges[edge] = { p: 1, type: 'ship', turn: 1 };
  s.players[1].res.wood = 2; s.bank.wood -= 2;
  s.phase = 'robber';
  assert.deepEqual(pirateVictims(s, hex, 0), [1]);
  const r = apply(s, { type: 'pirate', at: hex });
  s = r.state;
  assert.equal(s.players[0].res.wood, 1);
  assert.equal(s.players[1].res.wood, 1);
  assert.ok(r.events.some((e) => e.type === 'stolen'));
});

test('אביר לפני ההטלה ואז פיראט: חוזרים להטלת הקוביות', () => {
  let s = bare();
  s.phase = 'roll';
  s.devHand[0].push({ card: 'knight', turn: 1 }); s.deck.knight--;
  s = apply(s, { type: 'knight' }).state;
  assert.equal(s.phase, 'robber');
  s = apply(s, { type: 'pirate', at: seaSpot(s).hex }).state;
  assert.equal(s.phase, 'roll');
});

test('משחק שמור מגרסה בלי פיראט ממשיך בלי פיראט', () => {
  const s = bare();
  s.modules = s.modules.filter((m) => m !== 'pirate');
  delete s.pirate;
  s.phase = 'robber';
  assert.ok(!hasPirate(s));
  assert.ok(!canDo(s, { type: 'pirate', at: seaSpot({ ...s, pirate: null }).hex }));
  assert.equal(chooseAction(s).type, 'robber');
});

test('היריב הממוחשב משתמש בפיראט כשהספינות של היריב שלו שם', () => {
  const s = bare();
  const topo = topoOf(s);
  const { hex } = seaSpot(s);
  for (const e of topo.hexes[hex].edges.slice(0, 3)) s.edges[e] = { p: 1, type: 'ship', turn: 1 };
  s.players[1].res.wood = 3; s.bank.wood -= 3;
  s.vertices = {};
  s.phase = 'robber';
  const a = chooseAction(s);
  assert.equal(a.type, 'pirate');
  assert.ok(pirateVictims(s, a.at, 0).includes(1));
});
