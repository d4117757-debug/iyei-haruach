// חוקי הבסיס: הצבה, קוביות, חלוקת משאבים, בנייה, שודד, החלפה עם הבנק, הדרך הארוכה.
import { RESOURCES, PRODUCES, isLand } from '../board.js';
import { randomInt } from '../rng.js';
import { topoOf, pieceDef, modulesOf } from '../engine.js';
import { canAfford, pay, gain, handSize, sumOf, validBag } from '../helpers.js';
import { edgeSpots, edgeFits, settlementSpots, longestRoute } from '../network.js';

const HAND_LIMIT = 7;
export const ROUTE_MIN = 5;
const YIELD = { settlement: 1, city: 2 };

// סדר ההצבה הראשונית: הלוך ואז חזור
export function setupStep(state) {
  const n = state.players.length;
  const i = state.setup.index;
  return { p: i < n ? i : 2 * n - 1 - i, round: i < n ? 1 : 2, part: state.setup.at ? 'edge' : 'settlement' };
}
// כמה קלפים זהים נותנים לבנק תמורת אחד: 4, או פחות אם מודול (נמלים) מוזיל
export const bankRate = (state, p, res) => Math.min(4, ...modulesOf(state).map((m) => m.bankRate?.(state, p, res) ?? 4));

export const inMain = (state) => state.phase === 'main' && !state.queue.length;
export const canBuy = (state, p, type) =>
  inMain(state) && state.players[p].left[type] > 0 && canAfford(state.players[p], pieceDef(state, type).cost);

export function setupEdgeSpots(state, type) {
  const at = state.setup.at;
  if (!at) return [];
  const topo = topoOf(state);
  return topo.vertices[at].edges.filter((e) => !state.edges[e] && edgeFits(state, topo.edges[e], type));
}

export function placeEdge(state, p, type, e, emit) {
  state.edges[e] = { p, type, turn: state.turn };
  state.players[p].left[type]--;
  emit('built', { p, piece: type, at: e });
}
function placeVertex(state, p, type, v, emit) {
  const old = state.vertices[v];
  if (old) state.players[p].left[old.type]++;
  state.vertices[v] = { p, type };
  state.players[p].left[type]--;
  emit('built', { p, piece: type, at: v });
}

// בניית דרך או ספינה: גם במשחק וגם בהצבה הראשונית
export function edgeAction(type) {
  return {
    check(state, p, a) {
      if (state.phase === 'setup') return setupEdgeSpots(state, type).includes(a.at);
      return canBuy(state, p, type) && edgeSpots(state, p, type).includes(a.at);
    },
    run(state, p, a, emit) {
      if (state.phase !== 'setup') {
        pay(state, p, pieceDef(state, type).cost);
        placeEdge(state, p, type, a.at, emit);
        return;
      }
      placeEdge(state, p, type, a.at, emit);
      state.setup.at = null;
      state.setup.index++;
      if (state.setup.index >= state.players.length * 2) {
        state.setup = null; state.phase = 'roll'; state.current = 0; state.turn = 1;
        emit('turn', { p: 0 });
      } else state.current = setupStep(state).p;
    },
  };
}

export function robberSpots(state) {
  return Object.values(state.hexes).filter((h) => isLand(h) && h.id !== state.robber).map((h) => h.id);
}
export function victimsAt(state, hex, p) {
  const owners = topoOf(state).hexes[hex].vertices.map((v) => state.vertices[v]?.p);
  return [...new Set(owners)].filter((o) => o !== undefined && o !== p && handSize(state.players[o]) > 0);
}
export function steal(state, p, victim, emit) {
  const cards = RESOURCES.flatMap((r) => Array(state.players[victim].res[r]).fill(r));
  const res = cards[randomInt(state, cards.length)];
  state.players[victim].res[res]--;
  state.players[p].res[res]++;
  emit('stolen', { p, victim, res });
}

function produce(state, number, emit) {
  const want = state.players.map(() => ({}));
  const from = [];
  for (const h of Object.values(state.hexes)) {
    if (h.number !== number || h.id === state.robber) continue;
    const res = PRODUCES[h.terrain];
    for (const v of topoOf(state).hexes[h.id].vertices) {
      const b = state.vertices[v];
      if (!b) continue;
      want[b.p][res] = (want[b.p][res] ?? 0) + YIELD[b.type];
      from.push({ p: b.p, res, n: YIELD[b.type], hex: h.id });
    }
  }
  // אין מספיק בבנק: אם רק שחקן אחד זכאי הוא מקבל את מה שנשאר, אחרת אף אחד לא מקבל
  const short = new Set();
  for (const res of RESOURCES) {
    const entitled = want.filter((w) => w[res]);
    const total = entitled.reduce((s, w) => s + w[res], 0);
    if (total <= state.bank[res]) continue;
    short.add(res);
    for (const w of entitled) w[res] = entitled.length === 1 ? state.bank[res] : 0;
  }
  const golds = want.map((w) => w.gold ?? 0);
  want.forEach((w, p) => { delete w.gold; gain(state, p, w); });
  emit('produced', { number, gains: want, from: from.filter((f) => f.res !== 'gold' && !short.has(f.res)), short: [...short] });
  const n = state.players.length;
  for (let i = 0; i < n; i++) {
    const p = (state.current + i) % n;
    if (golds[p]) emit('gold', { p, n: golds[p] });
  }
}

function updateLongest(state, emit) {
  const lens = state.players.map((pl) => longestRoute(state, pl.id));
  const max = Math.max(...lens);
  const before = state.longest.p;
  let holder = null;
  if (max >= ROUTE_MIN) {
    const top = lens.flatMap((l, i) => (l === max ? [i] : []));
    if (top.includes(before)) holder = before;
    else if (top.length === 1) holder = top[0];
  }
  state.longest = { p: holder, lens };
  if (holder !== before) emit('longest', { p: holder, len: max });
}

export default {
  id: 'base',
  pieces: {
    road: { on: 'edge', limit: 15, cost: { wood: 1, brick: 1 } },
    settlement: { on: 'vertex', limit: 5, cost: { wood: 1, brick: 1, sheep: 1, grain: 1 } },
    city: { on: 'vertex', limit: 4, cost: { grain: 2, ore: 3 } },
  },
  init(state) {
    state.setup = { index: 0, at: null };
    state.robber = Object.values(state.hexes).find((h) => h.terrain === 'desert')?.id ?? null;
    state.longest = { p: null, lens: state.players.map(() => 0) };
  },
  score(state, p) {
    let s = state.longest.p === p ? 2 : 0;
    for (const b of Object.values(state.vertices)) if (b.p === p) s += b.type === 'city' ? 2 : 1;
    return s;
  },
  on: {
    built: (state, _d, emit) => updateLongest(state, emit),
    moved: (state, _d, emit) => updateLongest(state, emit),
  },
  actions: {
    road: edgeAction('road'),
    settlement: {
      check(state, p, a) {
        if (state.phase === 'setup') return !state.setup.at && settlementSpots(state, p, { setup: true }).includes(a.at);
        return canBuy(state, p, 'settlement') && settlementSpots(state, p).includes(a.at);
      },
      run(state, p, a, emit) {
        if (state.phase === 'setup') {
          const { round } = setupStep(state);
          placeVertex(state, p, 'settlement', a.at, emit);
          state.setup.at = a.at;
          if (round === 2) {
            const bag = {};
            const from = [];
            for (const h of topoOf(state).vertices[a.at].hexes) {
              const res = PRODUCES[state.hexes[h].terrain];
              if (!RESOURCES.includes(res)) continue;
              bag[res] = (bag[res] ?? 0) + 1;
              from.push({ p, res, n: 1, hex: h });
            }
            gain(state, p, bag);
            emit('produced', { number: null, gains: state.players.map((_, i) => (i === p ? bag : {})), from, short: [] });
          }
        } else {
          pay(state, p, pieceDef(state, 'settlement').cost);
          placeVertex(state, p, 'settlement', a.at, emit);
        }
      },
    },
    city: {
      check: (state, p, a) => canBuy(state, p, 'city') && state.vertices[a.at]?.p === p && state.vertices[a.at].type === 'settlement',
      run(state, p, a, emit) {
        pay(state, p, pieceDef(state, 'city').cost);
        placeVertex(state, p, 'city', a.at, emit);
      },
    },
    roll: {
      check: (state) => state.phase === 'roll' && !state.queue.length,
      run(state, p, _a, emit) {
        state.dice = [1 + randomInt(state, 6), 1 + randomInt(state, 6)];
        const sum = state.dice[0] + state.dice[1];
        emit('rolled', { p, dice: state.dice });
        if (sum !== 7) {
          state.phase = 'main';
          produce(state, sum, emit);
          return;
        }
        state.phase = 'robber';
        const n = state.players.length;
        for (let i = 0; i < n; i++) {
          const q = (p + i) % n;
          const size = handSize(state.players[q]);
          if (size > HAND_LIMIT) state.queue.push({ kind: 'discard', p: q, n: Math.floor(size / 2) });
        }
      },
    },
    discard: {
      check(state, p, a) {
        const q = state.queue[0];
        return q?.kind === 'discard' && validBag(a.bag) && sumOf(a.bag) === q.n && canAfford(state.players[p], a.bag);
      },
      run(state, p, a, emit) {
        pay(state, p, a.bag);
        state.queue.shift();
        emit('discarded', { p, n: sumOf(a.bag) });
      },
    },
    robber: {
      check: (state, _p, a) => state.phase === 'robber' && !state.queue.length && robberSpots(state).includes(a.at),
      run(state, p, a, emit) {
        const from = state.robber;
        state.robber = a.at;
        state.phase = 'main';
        emit('robber', { p, from, to: a.at });
        const victims = victimsAt(state, a.at, p);
        if (victims.length === 1) steal(state, p, victims[0], emit);
        else if (victims.length > 1) state.queue.push({ kind: 'steal', p, victims });
      },
    },
    steal: {
      check: (state, _p, a) => state.queue[0]?.kind === 'steal' && state.queue[0].victims.includes(a.victim),
      run(state, p, a, emit) { state.queue.shift(); steal(state, p, a.victim, emit); },
    },
    bank: {
      check: (state, p, a) => inMain(state) && RESOURCES.includes(a.give) && RESOURCES.includes(a.get) && a.give !== a.get
        && state.players[p].res[a.give] >= bankRate(state, p, a.give) && state.bank[a.get] > 0,
      run(state, p, a, emit) {
        const n = bankRate(state, p, a.give);
        pay(state, p, { [a.give]: n });
        gain(state, p, { [a.get]: 1 });
        emit('traded', { p, give: a.give, n, get: a.get });
      },
    },
    end: {
      check: (state) => inMain(state),
      run(state, _p, _a, emit) {
        state.current = (state.current + 1) % state.players.length;
        state.turn++;
        state.phase = 'roll';
        emit('turn', { p: state.current });
      },
    },
  },
};
