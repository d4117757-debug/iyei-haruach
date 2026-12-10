// טיוטה – לא סופי
// קלפי פיתוח והצבא הגדול: קנייה, אביר, בניית דרכים, שפע, מונופול וקלפי נקודה.
import { RESOURCES } from '../board.js';
import { randomInt } from '../rng.js';
import { canAfford, pay, gain, sumOf, validBag } from '../helpers.js';
import { edgeSpots } from '../network.js';
import { inMain, placeEdge } from './base.js';

export const DEV_COST = { sheep: 1, grain: 1, ore: 1 };
export const DECK = { knight: 14, point: 5, roads: 2, plenty: 2, monopoly: 2 };
export const PLAYABLE = ['knight', 'roads', 'plenty', 'monopoly'];
export const ARMY_MIN = 3;
const FREE_EDGES = 2, PLENTY = 2;

export const hasDev = (state) => state.modules.includes('dev');
export const deckSize = (state) => sumOf(state.deck);
export const devCount = (state, p) => state.devHand[p].length;
export const pointCards = (state, p) => state.devHand[p].filter((c) => c.card === 'point').length;

// סוגי הכלים שאפשר להניח בחינם עכשיו (דרך או ספינה)
export const freeTypes = (state, p) =>
  ['road', 'ship'].filter((t) => state.players[p].left[t] > 0 && edgeSpots(state, p, t).length);

export function canBuyDev(state, p) {
  return inMain(state) && deckSize(state) > 0 && canAfford(state.players[p], DEV_COST);
}

// אפשר להפעיל קלף אחד בתור, לא באותו תור שבו נקנה. אביר מותר גם לפני הטלת הקוביות
export function canPlayDev(state, p, card) {
  if (!PLAYABLE.includes(card) || state.current !== p || state.queue.length || state.devPlayed === state.turn) return false;
  if (!state.devHand[p].some((c) => c.card === card && c.turn < state.turn)) return false;
  if (card === 'knight') return state.phase === 'roll' || state.phase === 'main';
  if (!inMain(state)) return false;
  if (card === 'roads') return freeTypes(state, p).length > 0;
  if (card === 'plenty') return sumOf(state.bank) > 0;
  return true;
}

function useCard(state, p, card, emit) {
  const hand = state.devHand[p];
  const i = hand.findIndex((c) => c.card === card && c.turn < state.turn);
  hand.splice(i, 1);
  state.devUsed[card]++;
  state.devPlayed = state.turn;
  emit('devPlayed', { p, card });
}

function updateArmy(state, emit) {
  const max = Math.max(...state.knights);
  const before = state.army;
  let holder = null;
  if (max >= ARMY_MIN) {
    const top = state.knights.flatMap((k, i) => (k === max ? [i] : []));
    if (top.includes(before)) holder = before;
    else if (top.length === 1) holder = top[0];
  }
  state.army = holder;
  if (holder !== before) emit('army', { p: holder, n: max });
}

function afterKnight(state) {
  if (state.afterKnight === 'roll') state.phase = 'roll';
  state.afterKnight = null;
}

export default {
  id: 'dev',
  init(state) {
    state.deck = { ...DECK };
    state.devHand = state.players.map(() => []);
    state.devUsed = Object.fromEntries(PLAYABLE.map((c) => [c, 0]));
    state.knights = state.players.map(() => 0);
    state.army = null;
    state.devPlayed = null;
    state.afterKnight = null;
  },
  score: (state, p) => pointCards(state, p) + (state.army === p ? 2 : 0),
  // קלפי נקודה נשארים מוסתרים מהיריבים עד סוף המשחק
  hidden: (state, p) => pointCards(state, p),
  on: {
    // השודד זז אחרי אביר: אם האביר הופעל לפני ההטלה, חוזרים להטלה
    robber: afterKnight,
    pirate: afterKnight,
  },
  actions: {
    buyDev: {
      check: (state, p) => canBuyDev(state, p),
      run(state, p, _a, emit) {
        pay(state, p, DEV_COST);
        let k = randomInt(state, deckSize(state));
        const card = Object.keys(DECK).find((c) => (k -= state.deck[c]) < 0);
        state.deck[card]--;
        state.devHand[p].push({ card, turn: state.turn });
        emit('devBought', { p, card });
      },
    },
    knight: {
      check: (state, p) => canPlayDev(state, p, 'knight'),
      run(state, p, _a, emit) {
        useCard(state, p, 'knight', emit);
        state.knights[p]++;
        state.afterKnight = state.phase;
        state.phase = 'robber';
        updateArmy(state, emit);
      },
    },
    roads: {
      check: (state, p) => canPlayDev(state, p, 'roads'),
      run(state, p, _a, emit) {
        useCard(state, p, 'roads', emit);
        state.queue.push({ kind: 'freeEdge', p, n: FREE_EDGES });
      },
    },
    freeEdge: {
      check(state, p, a) {
        const q = state.queue[0];
        return q?.kind === 'freeEdge' && freeTypes(state, p).includes(a.piece) && edgeSpots(state, p, a.piece).includes(a.at);
      },
      run(state, p, a, emit) {
        placeEdge(state, p, a.piece, a.at, emit);
        const q = state.queue[0];
        if (--q.n <= 0 || !freeTypes(state, p).length) state.queue.shift();
      },
    },
    plenty: {
      check: (state, p) => canPlayDev(state, p, 'plenty'),
      run(state, p, _a, emit) {
        useCard(state, p, 'plenty', emit);
        state.queue.push({ kind: 'plenty', p, n: Math.min(PLENTY, sumOf(state.bank)) });
      },
    },
    plentyPick: {
      check(state, _p, a) {
        const q = state.queue[0];
        return q?.kind === 'plenty' && validBag(a.bag) && sumOf(a.bag) === q.n && RESOURCES.every((r) => (a.bag[r] ?? 0) <= state.bank[r]);
      },
      run(state, p, a, emit) {
        state.queue.shift();
        gain(state, p, a.bag);
        emit('plentyTaken', { p, bag: a.bag });
      },
    },
    monopoly: {
      check: (state, p, a) => canPlayDev(state, p, 'monopoly') && RESOURCES.includes(a.res),
      run(state, p, a, emit) {
        useCard(state, p, 'monopoly', emit);
        let n = 0;
        for (const pl of state.players) {
          if (pl.id === p) continue;
          n += pl.res[a.res];
          state.players[p].res[a.res] += pl.res[a.res];
          pl.res[a.res] = 0;
        }
        emit('monopoly', { p, res: a.res, n });
      },
    },
  },
};
