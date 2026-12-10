// טיוטה – לא סופי
// מסחר: נמלים (החלפה זולה בבנק) והצעות מסחר בין שחקנים.
import { RESOURCES, isLand } from '../board.js';
import { shuffle } from '../rng.js';
import { topoOf } from '../engine.js';
import { canAfford, sumOf, validBag } from '../helpers.js';
import { inMain } from './base.js';

export const OFFERS_PER_TURN = 3;
const RATE = { any: 3, own: 2 };

export const hasTrade = (state) => state.modules.includes('trade');

// קטעי חוף של אזור: צד אחד יבשה של האזור, הצד השני ים
function coastEdges(state, region) {
  return Object.values(topoOf(state).edges).flatMap((e) => {
    if (e.hexes.length !== 2) return [];
    const [a, b] = e.hexes.map((h) => state.hexes[h]);
    const land = [a, b].find((h) => isLand(h) && h.region === region);
    const sea = [a, b].find((h) => h.terrain === 'sea');
    return land && sea ? [{ id: e.id, a: e.a, b: e.b, sea: sea.id }] : [];
  });
}
// מפזרים נמלים כך שלא ייגעו זה בזה. gap=true: גם לא בצמתים שכנים
function spread(state, edges, n, taken, gap) {
  const topo = topoOf(state);
  const picked = [];
  for (const e of edges) {
    if (picked.length === n) break;
    const near = [e.a, e.b].flatMap((v) => (gap ? [v, ...topo.vertices[v].adj] : [v]));
    if (near.some((v) => taken.has(v))) continue;
    picked.push(e);
    taken.add(e.a); taken.add(e.b);
  }
  return picked;
}

// הנמל שצומת יושב עליו, או null
export function portAt(state, v) {
  if (!state.ports) return null;
  const topo = topoOf(state);
  for (const e of topo.vertices[v].edges) if (state.ports[e]) return state.ports[e].kind;
  return null;
}
export function portRate(state, p, res) {
  const topo = topoOf(state);
  let rate = 4;
  for (const [e, port] of Object.entries(state.ports)) {
    if (port.kind !== 'any' && port.kind !== res) continue;
    if (![topo.edges[e].a, topo.edges[e].b].some((v) => state.vertices[v]?.p === p)) continue;
    rate = Math.min(rate, port.kind === 'any' ? RATE.any : RATE.own);
  }
  return rate;
}

const offersLeft = (state) => OFFERS_PER_TURN - (state.offers.turn === state.turn ? state.offers.n : 0);
const noOverlap = (give, get) => RESOURCES.every((r) => !(give[r] > 0 && get[r] > 0));
export function canOffer(state, p, give, get) {
  return inMain(state) && state.current === p && state.players.length > 1 && offersLeft(state) > 0
    && validBag(give) && validBag(get) && sumOf(give) > 0 && sumOf(get) > 0 && noOverlap(give, get)
    && canAfford(state.players[p], give);
}
export const offersLeftFor = (state, p) => (inMain(state) && state.current === p ? offersLeft(state) : 0);

function move(state, from, to, bag) {
  for (const [r, n] of Object.entries(bag)) { state.players[from].res[r] -= n; state.players[to].res[r] += n; }
}

export default {
  id: 'trade',
  init(state, scenario) {
    state.ports = {};
    state.offers = { turn: 0, n: 0 };
    state.refused = state.players.map(() => null); // התור האחרון שבו סירבו להצעה של השחקן
    const taken = new Set();
    for (const [region, kinds] of Object.entries(scenario.ports ?? {})) {
      const all = coastEdges(state, region);
      let picked = [];
      for (let attempt = 0; attempt < 60 && picked.length < kinds.length; attempt++) {
        picked = spread(state, shuffle(state, all), kinds.length, new Set(taken), attempt < 50);
      }
      const order = shuffle(state, kinds);
      picked.forEach((e, i) => {
        state.ports[e.id] = { kind: order[i], sea: e.sea };
        taken.add(e.a); taken.add(e.b);
      });
    }
  },
  bankRate: (state, p, res) => portRate(state, p, res),
  actions: {
    offer: {
      check: (state, p, a) => canOffer(state, p, a.give, a.get),
      run(state, p, a, emit) {
        state.offers = { turn: state.turn, n: (state.offers.turn === state.turn ? state.offers.n : 0) + 1 };
        const n = state.players.length;
        for (let i = 1; i < n; i++) state.queue.push({ kind: 'trade', p: (p + i) % n, from: p, give: a.give, get: a.get });
        emit('offered', { p, give: a.give, get: a.get });
      },
    },
    answer: {
      check(state, p, a) {
        const q = state.queue[0];
        if (q?.kind !== 'trade') return false;
        return !a.accept || (canAfford(state.players[p], q.get) && canAfford(state.players[q.from], q.give));
      },
      run(state, p, a, emit) {
        const q = state.queue.shift();
        if (!a.accept) {
          if (!state.queue.some((x) => x.kind === 'trade')) state.refused[q.from] = state.turn;
          emit('tradeRefused', { p, from: q.from });
          return;
        }
        state.queue = state.queue.filter((x) => x.kind !== 'trade');
        move(state, q.from, p, q.give);
        move(state, p, q.from, q.get);
        emit('tradeDone', { p: q.from, partner: p, give: q.give, get: q.get });
      },
    },
  },
};
