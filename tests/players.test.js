// טיוטה – לא סופי
// יותר משני שחקנים, כל המפות, ושלוש רמות הקושי.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, apply, score, pieceDef, targetFor } from '../engine/engine.js';
import { RESOURCES } from '../engine/board.js';
import { SCENARIOS } from '../scenarios/index.js';
import { CAMPAIGN, starsFor } from '../scenarios/campaign.js';
import { chooseAction } from '../ai/ai.js';

const COLORS = ['red', 'violet', 'orange', 'teal'];
const game = (scenarioId, levels, seed) => createGame({
  scenarioId, seed, players: levels.map((level, i) => ({ name: `P${i}`, color: COLORS[i], kind: 'ai', level })),
});
function finish(s, check = false) {
  let steps = 0;
  while (s.winner === null) {
    s = apply(s, chooseAction(s)).state;
    if (check) {
      for (const r of RESOURCES) assert.equal(s.bank[r] + s.players.reduce((a, p) => a + p.res[r], 0), 19, `cards of ${r}`);
      for (const pl of s.players) for (const [type, left] of Object.entries(pl.left)) {
        const used = [...Object.values(s.vertices), ...Object.values(s.edges)].filter((x) => x.p === pl.id && x.type === type).length;
        assert.equal(used + left, pieceDef(s, type).limit, `${type} count`);
      }
    }
    assert.ok(++steps < 9000, 'game did not finish');
  }
  return s;
}

test('כל מפה מסתיימת בניצחון חוקי בכל מספר שחקנים שהיא מרשה', () => {
  for (const sc of Object.values(SCENARIOS)) {
    for (let n = sc.players[0]; n <= sc.players[1]; n++) {
      for (let seed = 1; seed <= 12; seed++) {
        const s = finish(game(sc.id, Array(n).fill('normal'), seed), seed <= 3);
        assert.equal(s.target, targetFor(sc, n));
        assert.ok(score(s, s.winner) >= s.target, `${sc.id} ${n} players`);
        assert.equal(s.players.length, n);
      }
    }
  }
});

test('שלוש רמות: קשה מנצח רגיל, ורגיל מנצח קל', () => {
  const duel = (a, b, games) => {
    let w = 0;
    for (let seed = 1; seed <= games; seed++) {
      const flip = seed % 2 === 0;
      const s = finish(game(seed % 4 < 2 ? 'first-voyage' : 'twin-isles', flip ? [b, a] : [a, b], seed));
      if ((s.winner === 0) !== flip) w++;
    }
    return w / games;
  };
  const hardEasy = duel('hard', 'easy', 80), normalEasy = duel('normal', 'easy', 80), hardNormal = duel('hard', 'normal', 160);
  console.log({ hardEasy, normalEasy, hardNormal });
  assert.ok(hardEasy >= 0.7, `hard vs easy ${hardEasy}`);
  assert.ok(normalEasy >= 0.6, `normal vs easy ${normalEasy}`);
  assert.ok(hardNormal >= 0.5, `hard vs normal ${hardNormal}`);
});

test('משחק שמור של ארבעה שחקנים ברמות שונות ממשיך בדיוק אותו דבר', () => {
  let a = game('four-winds', ['easy', 'normal', 'hard', 'easy'], 7);
  for (let i = 0; i < 120; i++) a = apply(a, chooseAction(a)).state;
  let b = JSON.parse(JSON.stringify(a));
  for (let i = 0; i < 120 && a.winner === null; i++) { a = apply(a, chooseAction(a)).state; b = apply(b, chooseAction(b)).state; }
  assert.deepEqual(JSON.parse(JSON.stringify(a)), b);
});

test('מסע המשימות: כל שלב חוקי, ואפשר לחשב לו כוכבים', () => {
  assert.ok(CAMPAIGN.length >= 8);
  const ids = new Set();
  for (const st of CAMPAIGN) {
    assert.ok(!ids.has(st.id)); ids.add(st.id);
    const sc = SCENARIOS[st.scenarioId];
    assert.ok(sc, st.scenarioId);
    assert.ok(st.rivals.length + 1 >= sc.players[0] && st.rivals.length + 1 <= sc.players[1], `${st.id}: players`);
    for (const lv of st.rivals) assert.ok(['easy', 'normal', 'hard'].includes(lv));
    assert.equal(st.goals.length, 2, `${st.id}: two bonus goals`);
    // משחק שלם של השלב, ואז כוכבים לשחקן 0
    const s = finish(createGame({
      scenarioId: st.scenarioId, seed: 5, target: st.target ?? null, stage: st.id,
      players: [{ name: 'me', color: 'red', kind: 'ai', level: 'hard' }, ...st.rivals.map((level, i) => ({ name: `R${i}`, color: COLORS[i + 1], kind: 'ai', level }))],
    }));
    const stars = starsFor(s, 0, st);
    assert.equal(stars.length, 3);
    assert.equal(stars[0], s.winner === 0);
    if (s.winner !== 0) assert.deepEqual(stars, [false, false, false]);
  }
});
