// מספרים אקראיים עם זרע שנשמר במצב המשחק, כדי שמשחק שמור ימשיך בדיוק מאותה נקודה.
export function nextRandom(holder) {
  holder.rng = (holder.rng + 0x6d2b79f5) | 0;
  let t = holder.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randomInt = (holder, n) => Math.floor(nextRandom(holder) * n);
export function shuffle(holder, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(holder, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
