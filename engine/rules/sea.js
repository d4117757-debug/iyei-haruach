// חוקי הים: ספינות, הזזת ספינה, איים חדשים ושדות זהב. הפיראט ייכנס לכאן בהמשך.
import { hexId, DIRS } from '../hexgrid.js';
import { RESOURCES, isLand } from '../board.js';
import { topoOf, scenarioOf } from '../engine.js';
import { gain, sumOf, validBag } from '../helpers.js';
import { edgeSpots, edgeBlocked, ownBuilding, enemyBuilding } from '../network.js';
import { edgeAction, inMain } from './base.js';

export function islandsOf(state) {
  const map = {};
  let n = 0;
  for (const h of Object.values(state.hexes)) {
    if (!isLand(h) || map[h.id] !== undefined) continue;
    const stack = [h];
    map[h.id] = n;
    while (stack.length) {
      const c = stack.pop();
      for (const [dq, dr] of DIRS) {
        const x = state.hexes[hexId(c.q + dq, c.r + dr)];
        if (isLand(x) && map[x.id] === undefined) { map[x.id] = n; stack.push(x); }
      }
    }
    n++;
  }
  return map;
}
export function islandAt(state, v, map = islandsOf(state)) {
  const h = topoOf(state).vertices[v].hexes.find((x) => isLand(state.hexes[x]));
  return h === undefined ? null : map[h];
}
// האיים שיש לשחקן עליהם יישוב או עיר. skip = צומת שלא נספר (היישוב שנבנה זה עתה)
export function ownIslands(state, p, skip = null, map = islandsOf(state)) {
  const set = new Set();
  for (const [v, b] of Object.entries(state.vertices)) if (b.p === p && v !== skip) set.add(islandAt(state, v, map));
  return set;
}

// ספינה ניתנת להזזה אם קצה אחד שלה פתוח, והיא לא נבנתה בתור הזה
export function movableShips(state, p) {
  if (!inMain(state) || state.shipMoved === state.turn) return [];
  const topo = topoOf(state);
  return Object.keys(state.edges).filter((e) => {
    const s = state.edges[e];
    if (s.p !== p || s.type !== 'ship' || s.turn === state.turn || edgeBlocked(state, e, 'ship')) return false;
    return [topo.edges[e].a, topo.edges[e].b].some((v) => {
      if (ownBuilding(state, v, p)) return false;
      if (enemyBuilding(state, v, p)) return true;
      return !topo.vertices[v].edges.some((x) => x !== e && state.edges[x]?.p === p && state.edges[x].type === 'ship');
    });
  });
}
export const shipTargets = (state, p, from) => edgeSpots(state, p, 'ship', { ignore: from }).filter((e) => e !== from);

export default {
  id: 'sea',
  pieces: { ship: { on: 'edge', limit: 15, cost: { wood: 1, sheep: 1 } } },
  init(state) {
    state.shipMoved = null;
    state.home = state.players.map(() => []);
    state.discovered = state.players.map(() => []);
  },
  score: (state, p) => state.discovered[p].length * scenarioOf(state).islandBonus,
  on: {
    built(state, { p, piece, at }, emit) {
      if (piece !== 'settlement') return;
      // אי חדש = אי שעוד אין לשחקן עליו יישוב. כך זה נכון גם כשהערפל חושף יבשה ומשנה את צורת האיים
      if (state.phase === 'setup') return;
      const map = islandsOf(state);
      if (ownIslands(state, p, at, map).has(islandAt(state, at, map))) return;
      state.discovered[p].push(at);
      emit('island', { p, at, bonus: scenarioOf(state).islandBonus });
    },
    gold(state, { p, n }) {
      const left = Math.min(n, sumOf(state.bank) - state.queue.reduce((s, q) => s + (q.kind === 'gold' ? q.n : 0), 0));
      if (left > 0) state.queue.push({ kind: 'gold', p, n: left });
    },
  },
  actions: {
    ship: edgeAction('ship'),
    moveShip: {
      check: (state, p, a) => movableShips(state, p).includes(a.from) && shipTargets(state, p, a.from).includes(a.to),
      run(state, p, a, emit) {
        state.edges[a.to] = state.edges[a.from];
        delete state.edges[a.from];
        state.shipMoved = state.turn;
        emit('moved', { p, from: a.from, to: a.to });
      },
    },
    gold: {
      check(state, _p, a) {
        const q = state.queue[0];
        return q?.kind === 'gold' && validBag(a.bag) && sumOf(a.bag) === q.n && RESOURCES.every((r) => (a.bag[r] ?? 0) <= state.bank[r]);
      },
      run(state, p, a, emit) {
        state.queue.shift();
        gain(state, p, a.bag);
        emit('goldTaken', { p, bag: a.bag });
      },
    },
  },
};
