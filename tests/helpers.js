import { createGame } from '../engine/engine.js';
export const newGame = (seed = 1, n = 2) => createGame({
  scenarioId: 'first-voyage', seed,
  players: Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: 'red', kind: 'ai' })),
});
// משחק ריק אחרי ההצבה, בתור של שחקן 0, לבדיקת חוק בודד
export function bare(seed = 1) {
  const s = newGame(seed);
  s.setup = null; s.phase = 'main'; s.turn = 5; s.current = 0;
  return s;
}
export const rich = (s, p = 0) => { for (const r in s.bank) { s.players[p].res[r] += 6; s.bank[r] -= 6; } return s; };
