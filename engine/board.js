// הופך תרחיש (שורות של אותיות + קופסאות שטחים ומספרים) ללוח מוכן למשחק.
import { hexId, DIRS } from './hexgrid.js';
import { shuffle } from './rng.js';

export const RESOURCES = ['wood', 'brick', 'sheep', 'grain', 'ore'];
export const PRODUCES = { forest: 'wood', hills: 'brick', pasture: 'sheep', fields: 'grain', mountains: 'ore', gold: 'gold' };
export const isLand = (h) => !!h && h.terrain !== 'sea' && h.terrain !== 'fog';
const isHot = (n) => n === 6 || n === 8;

export function parseLayout(layout) {
  const cells = [];
  layout.forEach((row, r) => {
    row.trim().split(/\s+/).forEach((ch, col) => {
      cells.push({ q: col - ((r - (r & 1)) >> 1), r, region: ch === '.' ? null : ch });
    });
  });
  return cells;
}

export function buildBoard(scenario, holder) {
  const cells = parseLayout(scenario.layout);
  for (let attempt = 0; attempt < 2000; attempt++) {
    const hexes = {};
    for (const c of cells) hexes[hexId(c.q, c.r)] = { ...c, id: hexId(c.q, c.r), terrain: 'sea', number: null };
    for (const [region, box] of Object.entries(scenario.regions)) {
      const spots = cells.filter((c) => c.region === region).map((c) => hexes[hexId(c.q, c.r)]);
      const terrains = shuffle(holder, box.terrains);
      const numbers = shuffle(holder, box.numbers);
      if (terrains.length !== spots.length) throw new Error(`region ${region}: ${spots.length} hexes, ${terrains.length} terrains`);
      spots.forEach((h, i) => {
        h.terrain = terrains[i];
        if (PRODUCES[h.terrain]) h.number = numbers.pop();
      });
      if (numbers.length) throw new Error(`region ${region}: unused numbers`);
    }
    if (fair(hexes)) return hexes;
  }
  throw new Error('could not lay out a fair board');
}
// 6 ו-8 לא צמודים זה לזה ולא יושבים על זהב; אין שני מספרים זהים צמודים
function fair(hexes) {
  return Object.values(hexes).every((h) => {
    if (!h.number) return true;
    if (h.terrain === 'gold' && isHot(h.number)) return false;
    return DIRS.every(([dq, dr]) => {
      const n = hexes[hexId(h.q + dq, h.r + dr)];
      return !n?.number || (n.number !== h.number && !(isHot(h.number) && isHot(n.number)));
    });
  });
}
