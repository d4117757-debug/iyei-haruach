// טיוטה – לא סופי
// בדיקות לנמלים ולמסחר בין שחקנים
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, canDo, createGame, topoOf, actorOf } from '../engine/engine.js';
import { RESOURCES, isLand } from '../engine/board.js';
import { bankRate } from '../engine/rules/base.js';
import { OFFERS_PER_TURN, portAt } from '../engine/rules/trade.js';
import { SCENARIOS } from '../scenarios/index.js';
import { chooseAction } from '../ai/ai.js';
import { bare, rich } from './helpers.js';

const players = [{ name: 'P0', color: 'red', kind: 'ai' }, { name: 'P1', color: 'teal', kind: 'ai' }];
const portOf = (s, kind) => Object.keys(s.ports).find((e) => s.ports[e].kind === kind);
const settle = (s, p, e) => { s.vertices[topoOf(s).edges[e].a] = { p, type: 'settlement' }; return s; };
const give = (s, p, bag) => { for (const [r, n] of Object.entries(bag)) { s.players[p].res[r] += n; s.bank[r] -= n; } return s; };
const total = (s, r) => s.bank[r] + s.players.reduce((a, p) => a + p.res[r], 0);

test('נמלים: הכמות והסוגים לפי התרחיש, על קטע חוף, ולא נוגעים זה בזה', () => {
  for (const sc of Object.values(SCENARIOS)) {
    const want = Object.values(sc.ports).flat().sort();
    for (let seed = 1; seed <= 40; seed++) {
      const s = createGame({ scenarioId: sc.id, seed, players });
      const topo = topoOf(s);
      assert.deepEqual(Object.values(s.ports).map((x) => x.kind).sort(), want, `${sc.id} seed ${seed}`);
      const seen = new Set();
      for (const [e, port] of Object.entries(s.ports)) {
        const hexes = topo.edges[e].hexes.map((h) => s.hexes[h]);
        assert.ok(hexes.some(isLand) && hexes.some((h) => !isLand(h)), 'נמל על קטע חוף');
        assert.equal(isLand(s.hexes[port.sea]), false);
        for (const v of [topo.edges[e].a, topo.edges[e].b]) {
          assert.ok(!seen.has(v), 'שני נמלים על אותו צומת');
          seen.add(v);
        }
      }
    }
  }
});

test('מחיר בבנק: 4 בלי נמל, 3 בנמל כללי, 2 בנמל של המשאב', () => {
  const s = bare();
  for (const r of RESOURCES) assert.equal(bankRate(s, 0, r), 4);
  settle(s, 0, portOf(s, 'any'));
  for (const r of RESOURCES) assert.equal(bankRate(s, 0, r), 3);
  assert.equal(bankRate(s, 1, 'wood'), 4, 'נמל של שחקן אחר לא עוזר');
  settle(s, 0, portOf(s, 'wood'));
  assert.equal(bankRate(s, 0, 'wood'), 2);
  assert.equal(bankRate(s, 0, 'ore'), 3);
  assert.equal(portAt(s, topoOf(s).edges[portOf(s, 'wood')].a), 'wood');
});

test('החלפה בבנק לפי מחיר הנמל', () => {
  const s0 = give(settle(bare(), 0, portOf(bare(), 'wood')), 0, { wood: 2 });
  assert.equal(bankRate(s0, 0, 'wood'), 2);
  const s = apply(s0, { type: 'bank', give: 'wood', get: 'ore' }).state;
  assert.equal(s.players[0].res.wood, 0);
  assert.equal(s.players[0].res.ore, 1);
  assert.equal(canDo(give(bare(), 0, { wood: 3 }), { type: 'bank', give: 'wood', get: 'ore' }), false);
});

test('הצעת מסחר: היריב נשאל, ובהסכמה הקלפים מחליפים ידיים', () => {
  const s0 = give(give(bare(), 0, { wood: 2 }), 1, { ore: 1 });
  let s = apply(s0, { type: 'offer', give: { wood: 2 }, get: { ore: 1 } }).state;
  assert.equal(actorOf(s), 1);
  assert.equal(s.queue[0].kind, 'trade');
  assert.equal(canDo(s, { type: 'end' }), false, 'מחכים לתשובה');
  s = apply(s, { type: 'answer', accept: true }).state;
  assert.deepEqual([s.players[0].res.wood, s.players[0].res.ore], [0, 1]);
  assert.deepEqual([s.players[1].res.wood, s.players[1].res.ore], [2, 0]);
  assert.equal(s.queue.length, 0);
  for (const r of RESOURCES) assert.equal(total(s, r), 19);
});

test('סירוב לא משנה דבר, ואי אפשר להסכים בלי הקלפים', () => {
  const s0 = give(bare(), 0, { wood: 1 });
  let s = apply(s0, { type: 'offer', give: { wood: 1 }, get: { ore: 1 } }).state;
  assert.equal(canDo(s, { type: 'answer', accept: true }), false);
  s = apply(s, { type: 'answer', accept: false }).state;
  assert.deepEqual(s.players.map((p) => p.res), s0.players.map((p) => p.res));
  assert.equal(actorOf(s), 0);
  assert.equal(s.refused[0], s.turn);
});

test('הצעה לא חוקית: בלי כיסוי, ריקה, אותו משאב בשני הצדדים, או לא בתור שלי', () => {
  const s = give(bare(), 0, { wood: 1 });
  assert.equal(canDo(s, { type: 'offer', give: { wood: 2 }, get: { ore: 1 } }), false);
  assert.equal(canDo(s, { type: 'offer', give: {}, get: { ore: 1 } }), false);
  assert.equal(canDo(s, { type: 'offer', give: { wood: 1 }, get: {} }), false);
  assert.equal(canDo(s, { type: 'offer', give: { wood: 1 }, get: { wood: 1 } }), false);
  s.phase = 'roll';
  assert.equal(canDo(s, { type: 'offer', give: { wood: 1 }, get: { ore: 1 } }), false);
});

test(`עד ${OFFERS_PER_TURN} הצעות בתור`, () => {
  let s = give(bare(), 0, { wood: 1 });
  const offer = { type: 'offer', give: { wood: 1 }, get: { ore: 1 } };
  for (let i = 0; i < OFFERS_PER_TURN; i++) {
    s = apply(s, offer).state;
    s = apply(s, { type: 'answer', accept: false }).state;
  }
  assert.equal(canDo(s, offer), false);
  s = apply(s, { type: 'end' }).state;
  s = apply(s, { type: 'roll' }).state;
  if (s.phase === 'main' && !s.queue.length) assert.equal(canDo(give(s, 1, { wood: 1 }), { ...offer }), true);
});

test('היריב הממוחשב מסכים לעסקה שמקרבת אותו למטרה, ומסרב לעסקה גרועה או כשהמציע קרוב לניצחון', () => {
  // לשחקן 1 יש הכול ליישוב חוץ מחיטה, ועודף של ברזל
  const base = () => give(give(bare(), 1, { wood: 1, brick: 1, sheep: 1, ore: 3 }), 0, { grain: 2, sheep: 2 });
  const ask = (s, offer) => chooseAction(apply(s, { type: 'offer', ...offer }).state);
  assert.equal(ask(base(), { give: { grain: 1 }, get: { ore: 1 } }).accept, true);
  assert.equal(ask(base(), { give: { sheep: 1 }, get: { wood: 1, brick: 1 } }).accept, false);
  const near = base();
  near.target = 2;
  near.vertices[Object.keys(topoOf(near).vertices)[0]] = { p: 0, type: 'settlement' };
  assert.equal(ask(near, { give: { grain: 1 }, get: { ore: 1 } }).accept, false);
});

test('היריב הממוחשב מציע עסקה רק פעם אחת בתור', () => {
  let s = rich(bare(), 1);
  s = give(s, 0, { wood: 1, brick: 1, sheep: 1 });
  let offers = 0;
  for (let i = 0; i < 40 && s.current === 0 && s.winner === null; i++) {
    const a = chooseAction(s);
    if (a.type === 'offer') offers++;
    s = apply(s, a).state;
  }
  assert.ok(offers <= 1, `הוצעו ${offers} עסקאות בתור אחד`);
});
