// טיוטה – לא סופי
// בדיקות לקלפי הפיתוח ולצבא הגדול
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, canDo, score, publicScore, topoOf } from '../engine/engine.js';
import { RESOURCES } from '../engine/board.js';
import { robberSpots } from '../engine/rules/base.js';
import { DECK, DEV_COST, canPlayDev, freeTypes } from '../engine/rules/dev.js';
import { chooseAction } from '../ai/ai.js';
import { bare, rich, newGame } from './helpers.js';

const give = (s, p, card, turn = 0) => { s.devHand[p].push({ card, turn }); return s; };
// משחק אחרי ההצבה הראשונית (המחשב מציב), בתור של שחקן 0
function afterSetup(seed = 3) {
  let s = newGame(seed);
  while (s.phase === 'setup') s = apply(s, chooseAction(s)).state;
  s.phase = 'main'; s.current = 0; s.turn = 5;
  return s;
}
const cardsTotal = (s) => Object.values(s.deck).reduce((a, b) => a + b, 0)
  + s.devHand.reduce((a, h) => a + h.length, 0) + Object.values(s.devUsed).reduce((a, b) => a + b, 0);

test('קניית קלף: משלמים צמר, חיטה וברזל, הקלף עובר ליד ואי אפשר להפעיל אותו באותו תור', () => {
  const s0 = rich(bare());
  const before = { ...s0.players[0].res };
  const { state: s, events } = apply(s0, { type: 'buyDev' });
  for (const r of RESOURCES) assert.equal(s.players[0].res[r], before[r] - (DEV_COST[r] ?? 0));
  assert.equal(s.devHand[0].length, 1);
  assert.equal(cardsTotal(s), 25);
  const { card } = events.find((e) => e.type === 'devBought');
  assert.ok(card in DECK);
  if (card !== 'point') assert.equal(canPlayDev(s, 0, card), false);
});

test('אי אפשר לקנות בלי משאבים או כשהחפיסה ריקה', () => {
  assert.equal(canDo(bare(), { type: 'buyDev' }), false);
  const s = rich(bare());
  for (const c in s.deck) s.deck[c] = 0;
  assert.equal(canDo(s, { type: 'buyDev' }), false);
});

test('החפיסה: 25 קלפים, וכל הקלפים יוצאים בדיוק לפי הכמויות', () => {
  let s = bare();
  const got = {};
  for (let i = 0; i < 25; i++) {
    rich(s);
    const r = apply(s, { type: 'buyDev' });
    s = r.state;
    const c = r.events.find((e) => e.type === 'devBought').card;
    got[c] = (got[c] ?? 0) + 1;
    for (const p of s.players) for (const x of RESOURCES) { s.bank[x] += p.res[x]; p.res[x] = 0; }
  }
  assert.deepEqual(got, DECK);
  assert.equal(canDo(rich(s), { type: 'buyDev' }), false);
});

test('קלף נקודה נספר לשחקן ומוסתר מהיריב', () => {
  const s = give(bare(), 0, 'point');
  assert.equal(score(s, 0) - publicScore(s, 0), 1);
  assert.equal(canDo(s, { type: 'point' }), false);
});

test('אביר לפני ההטלה: השודד זז, ואחריו חוזרים להטלת הקוביות', () => {
  const s0 = give(bare(), 0, 'knight');
  s0.phase = 'roll';
  let s = apply(s0, { type: 'knight' }).state;
  assert.equal(s.phase, 'robber');
  assert.equal(s.knights[0], 1);
  const to = robberSpots(s)[0];
  s = apply(s, { type: 'robber', at: to }).state;
  assert.equal(s.robber, to);
  assert.equal(s.phase, 'roll');
  assert.ok(canDo(s, { type: 'roll' }));
});

test('קלף אחד בתור', () => {
  const s0 = give(give(bare(), 0, 'knight'), 0, 'knight');
  let s = apply(s0, { type: 'knight' }).state;
  s = apply(s, { type: 'robber', at: robberSpots(s)[0] }).state;
  assert.equal(s.phase, 'main');
  assert.equal(canDo(s, { type: 'knight' }), false);
  for (let i = 0; i < 2; i++) { s = apply(s, { type: 'end' }).state; s.phase = 'main'; } // מעבר תורות בלי קוביות
  assert.equal(canDo(s, { type: 'knight' }), true);
});

test('הצבא הגדול: 3 אבירים נותנים 2 נקודות, ותיקו לא לוקח את הכרטיס', () => {
  let s = bare();
  const play = (p) => {
    give(s, p, 'knight');
    s.current = p; s.phase = 'main'; s.devPlayed = null;
    s = apply(s, { type: 'knight' }).state;
    s = apply(s, { type: 'robber', at: robberSpots(s)[0] }).state;
  };
  play(0); play(0);
  assert.equal(s.army, null);
  const base = score(s, 0);
  play(0);
  assert.equal(s.army, 0);
  assert.equal(score(s, 0), base + 2);
  play(1); play(1); play(1);
  assert.equal(s.army, 0, 'תיקו: הכרטיס נשאר');
  play(1);
  assert.equal(s.army, 1);
  assert.equal(score(s, 0), base);
});

test('בניית דרכים: שתי דרכים או ספינות בחינם', () => {
  const s0 = give(afterSetup(), 0, 'roads');
  const res = { ...s0.players[0].res };
  let s = apply(s0, { type: 'roads' }).state;
  assert.equal(s.queue[0].kind, 'freeEdge');
  for (let i = 0; i < 2; i++) {
    const a = chooseAction(s);
    assert.equal(a.type, 'freeEdge');
    assert.ok(freeTypes(s, 0).includes(a.piece));
    s = apply(s, a).state;
  }
  assert.equal(s.queue.length, 0);
  assert.deepEqual(s.players[0].res, res);
  assert.equal(Object.values(s.edges).filter((e) => e.p === 0).length, Object.values(s0.edges).filter((e) => e.p === 0).length + 2);
});

test('שפע: שני משאבים מהבנק', () => {
  let s = apply(give(bare(), 0, 'plenty'), { type: 'plenty' }).state;
  assert.equal(canDo(s, { type: 'plentyPick', bag: { ore: 3 } }), false);
  s = apply(s, { type: 'plentyPick', bag: { ore: 1, wood: 1 } }).state;
  assert.equal(s.players[0].res.ore, 1);
  assert.equal(s.players[0].res.wood, 1);
  assert.equal(s.bank.ore, 18);
});

test('מונופול: כל היריבים מוסרים את כל הקלפים מהסוג שנבחר', () => {
  const s0 = give(rich(rich(bare(), 1), 0), 0, 'monopoly');
  const s = apply(s0, { type: 'monopoly', res: 'grain' }).state;
  assert.equal(s.players[1].res.grain, 0);
  assert.equal(s.players[0].res.grain, 12);
  assert.equal(s.players[1].res.ore, 6);
});

test('היריב הממוחשב מפעיל אביר כשהשודד חוסם אותו', () => {
  const s = give(afterSetup(), 0, 'knight');
  s.phase = 'roll';
  const topo = topoOf(s);
  const hex = robberSpots(s).find((h) => topo.hexes[h].vertices.some((v) => s.vertices[v]?.p === 0));
  assert.ok(hex, 'יש אריח ליד יישוב של שחקן 0');
  s.robber = hex;
  assert.equal(chooseAction(s).type, 'knight');
  s.robber = robberSpots(s).find((h) => !topo.hexes[h].vertices.some((v) => s.vertices[v]?.p === 0));
  assert.equal(chooseAction(s).type, 'roll');
});
