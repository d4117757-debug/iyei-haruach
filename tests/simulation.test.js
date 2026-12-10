import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, actorOf, score, pieceDef } from '../engine/engine.js';
import { RESOURCES } from '../engine/board.js';
import { chooseAction } from '../ai/ai.js';
import { newGame } from './helpers.js';

function checkInvariants(s) {
  for (const r of RESOURCES) {
    const total = s.bank[r] + s.players.reduce((a, p) => a + p.res[r], 0);
    assert.equal(total, 19, `cards of ${r}`);
    assert.ok(s.bank[r] >= 0 && s.players.every((p) => p.res[r] >= 0));
  }
  for (const pl of s.players) for (const [type, left] of Object.entries(pl.left)) {
    const all = [...Object.values(s.vertices), ...Object.values(s.edges)];
    const used = all.filter((x) => x.p === pl.id && x.type === type).length;
    assert.equal(used + left, pieceDef(s, type).limit, `${type} count`);
    assert.ok(left >= 0);
  }
  const dev = Object.values(s.deck).reduce((a, b) => a + b, 0) + s.devHand.flat().length + Object.values(s.devUsed).reduce((a, b) => a + b, 0);
  assert.equal(dev, 25, 'dev cards');
}

test('300 משחקים שלמים של מחשב נגד מחשב מסתיימים בניצחון חוקי', () => {
  const turns = []; const wins = [0, 0]; let islands = 0, ships = 0, gold = 0, bank = 0, devBought = 0, army = 0, offers = 0, deals = 0;
  for (let seed = 1; seed <= 300; seed++) {
    let s = newGame(seed);
    let steps = 0;
    while (s.winner === null) {
      const a = chooseAction(s, actorOf(s));
      if (a.type === 'gold') gold++;
      if (a.type === 'bank') bank++;
      if (a.type === 'buyDev') devBought++;
      if (a.type === 'offer') offers++;
      if (a.type === 'answer' && a.accept) deals++;
      s = apply(s, a).state;
      checkInvariants(s);
      assert.ok(++steps < 6000, `seed ${seed} did not finish`);
    }
    assert.ok(score(s, s.winner) >= s.target);
    turns.push(s.turn); wins[s.winner]++;
    islands += s.discovered.flat().length;
    ships += Object.values(s.edges).filter((e) => e.type === 'ship').length;
    if (s.army !== null) army++;
  }
  turns.sort((a, b) => a - b);
  console.log({ medianTurns: turns[150], min: turns[0], max: turns[299], wins, islandsPerGame: islands / 300, shipsPerGame: ships / 300, gold, bank, devPerGame: devBought / 300, armyGames: army, offersPerGame: offers / 300, dealsPerGame: deals / 300 });
});

test('משחק שמור ממשיך בדיוק אותו דבר', () => {
  let a = newGame(42);
  for (let i = 0; i < 60; i++) a = apply(a, chooseAction(a)).state;
  let b = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 60 && a.winner === null; i++) { a = apply(a, chooseAction(a)).state; b = apply(b, chooseAction(b)).state; }
  assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
});
