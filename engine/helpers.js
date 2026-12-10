// פעולות קטנות שכל מודול חוקים משתמש בהן
import { RESOURCES } from './board.js';
export const handSize = (pl) => RESOURCES.reduce((s, r) => s + pl.res[r], 0);
export const sumOf = (bag) => Object.values(bag).reduce((a, b) => a + b, 0);
export const canAfford = (pl, cost) => Object.entries(cost).every(([r, n]) => pl.res[r] >= n);
export const missing = (pl, cost) =>
  Object.fromEntries(Object.entries(cost).map(([r, n]) => [r, Math.max(0, n - pl.res[r])]).filter(([, n]) => n > 0));
export const validBag = (bag) =>
  !!bag && Object.entries(bag).every(([r, n]) => RESOURCES.includes(r) && Number.isInteger(n) && n >= 0);
export function pay(state, p, cost) {
  for (const [r, n] of Object.entries(cost)) { state.players[p].res[r] -= n; state.bank[r] += n; }
}
export function gain(state, p, bag) {
  for (const [r, n] of Object.entries(bag)) { state.players[p].res[r] += n; state.bank[r] -= n; }
}
