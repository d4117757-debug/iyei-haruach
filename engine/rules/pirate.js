// טיוטה – לא סופי
// הפיראט: ספינת שודדים בים. ב-7 או באביר אפשר להזיז אותה במקום את השודד.
// היא חוסמת בנייה והזזה של ספינות סביב המשבצת שלה, ולוקחת קלף ממי שיש לו ספינה לידה.
import { isLand } from '../board.js';
import { randomInt } from '../rng.js';
import { topoOf, scenarioOf } from '../engine.js';
import { handSize } from '../helpers.js';
import { steal } from './base.js';

export const hasPirate = (state) => state.modules.includes('pirate');
const isSea = (h) => h?.terrain === 'sea';
const isShip = (x) => x?.type === 'ship';

// משבצות ים שהפיראט יכול לעבור אליהן: ליד יבשה או ליד ספינה
export function pirateSpots(state) {
  const topo = topoOf(state);
  return Object.values(state.hexes).filter((h) => {
    if (!isSea(h) || h.id === state.pirate) return false;
    const t = topo.hexes[h.id];
    return t.neighbors.some((n) => isLand(state.hexes[n])) || t.edges.some((e) => isShip(state.edges[e]));
  }).map((h) => h.id);
}
// ממי אפשר לקחת קלף: מי שיש לו ספינה על שפת המשבצת
export function pirateVictims(state, hex, p) {
  const owners = topoOf(state).hexes[hex].edges.map((e) => (isShip(state.edges[e]) ? state.edges[e].p : undefined));
  return [...new Set(owners)].filter((o) => o !== undefined && o !== p && handSize(state.players[o]) > 0);
}
export const pirateBlocks = (state, edge) =>
  hasPirate(state) && state.pirate !== null && topoOf(state).edges[edge].hexes.includes(state.pirate);

export default {
  id: 'pirate',
  init(state) {
    // מתחיל בלב ים, רחוק מכל חוף, כדי לא להפריע להצבה הראשונית
    const topo = topoOf(state);
    const start = new Set(scenarioOf(state).startRegions);
    const far = Object.values(state.hexes).filter((h) => isSea(h) && topo.hexes[h.id].neighbors.every((n) => {
      const x = state.hexes[n];
      return x && x.terrain === 'sea' && !start.has(x.region);
    }));
    // מבין המשבצות הרחוקות מהחוף נבחרת אחת משלוש הקרובות למרכז המפה, כדי שהפיראט ייראה על המסך
    const land = Object.values(state.hexes).filter((h) => !isSea(h)).map((h) => topo.hexes[h.id]);
    const cx = land.reduce((a, t) => a + t.x, 0) / land.length, cy = land.reduce((a, t) => a + t.y, 0) / land.length;
    const dist = (h) => Math.hypot(topo.hexes[h.id].x - cx, topo.hexes[h.id].y - cy);
    const near = far.sort((a, b) => dist(a) - dist(b) || (a.id < b.id ? -1 : 1)).slice(0, 3);
    state.pirate = near.length ? near[randomInt(state, near.length)].id : null;
  },
  // ספינה לא נבנית ולא זזה על שפת המשבצת של הפיראט
  blocksEdge: (state, edge, type) => type === 'ship' && pirateBlocks(state, edge),
  actions: {
    pirate: {
      check: (state, _p, a) => state.phase === 'robber' && !state.queue.length && pirateSpots(state).includes(a.at),
      run(state, p, a, emit) {
        const from = state.pirate;
        state.pirate = a.at;
        state.phase = 'main';
        emit('pirate', { p, from, to: a.at });
        const victims = pirateVictims(state, a.at, p);
        if (victims.length === 1) steal(state, p, victims[0], emit);
        else if (victims.length > 1) state.queue.push({ kind: 'steal', p, victims });
      },
    },
  },
};
