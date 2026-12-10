// יריב ממוחשב. מקבל מצב ומחזיר פעולה אחת בכל פעם. לא מציץ בקלפים של אחרים (רק בכמות).
import { RESOURCES, PRODUCES } from '../engine/board.js';
import { topoOf, pieceDef, scenarioOf, actorOf, publicScore } from '../engine/engine.js';
import { otherEnd } from '../engine/hexgrid.js';
import { canAfford, missing, handSize, sumOf } from '../engine/helpers.js';
import { edgeSpots, edgeFits, settlementSpots, vertexIsOpen, enemyBuilding } from '../engine/network.js';
import { setupStep, setupEdgeSpots, robberSpots, victimsAt, bankRate } from '../engine/rules/base.js';
import { islandAt } from '../engine/rules/sea.js';
import { hasTrade, portAt, canOffer } from '../engine/rules/trade.js';
import { hasDev, canPlayDev, deckSize, freeTypes, DEV_COST, ARMY_MIN } from '../engine/rules/dev.js';

const ISLAND_PULL = 8; // כמה חזק היריב נמשך לאיים חדשים, לכל נקודת בונוס
const pips = (n) => (n ? 6 - Math.abs(7 - n) : 0);
const WEIGHT = { wood: 1.05, brick: 1.0, sheep: 0.95, grain: 1.1, ore: 1.0, gold: 1.5 };

function income(state, p) {
  const inc = Object.fromEntries(RESOURCES.map((r) => [r, 0]));
  for (const [v, b] of Object.entries(state.vertices)) {
    if (b.p !== p) continue;
    for (const h of topoOf(state).vertices[v].hexes) {
      const res = PRODUCES[state.hexes[h].terrain];
      const n = pips(state.hexes[h].number) * (b.type === 'city' ? 2 : 1);
      if (res === 'gold') for (const r of RESOURCES) inc[r] += n / 3;
      else if (res) inc[res] += n;
    }
  }
  return inc;
}

function spotValue(state, p, v, inc = income(state, p)) {
  let s = 0;
  const seen = new Set();
  for (const h of topoOf(state).vertices[v].hexes) {
    const hex = state.hexes[h];
    const res = PRODUCES[hex.terrain];
    if (!res) continue;
    s += pips(hex.number) * WEIGHT[res];
    if (res !== 'gold' && !inc[res] && !seen.has(res)) s += 2.2; // משאב שעוד אין לו מקור
    seen.add(res);
  }
  // נמל: כללי שווה מעט, ונמל של משאב שווה יותר כשיש לשחקן מקור למשאב הזה
  const port = hasTrade(state) ? portAt(state, v) : null;
  if (port) s += port === 'any' ? 1.5 : inc[port] ? 2.5 : 0.8;
  return s;
}
const best = (list, value) => {
  let top = null, topV = -Infinity;
  for (const x of list) { const v = value(x); if (v > topV) { topV = v; top = x; } }
  return top;
};

// חיפוש רוחב מהרשת של השחקן אל מקומות פנויים ליישוב. מחזיר את הקצה הראשון לבנות ואת המרחק.
function routes(state, p, starts = null) {
  const topo = topoOf(state);
  const queue = [];
  const seen = new Set();
  const push = (v, type, first, dist) => {
    const key = `${v}/${type}`;
    if (seen.has(key)) return;
    seen.add(key);
    queue.push({ v, type, first, dist });
  };
  if (starts) for (const s of starts) push(...s);
  else {
    for (const [v, b] of Object.entries(state.vertices)) if (b.p === p) { push(v, 'road', null, 0); push(v, 'ship', null, 0); }
    for (const [e, x] of Object.entries(state.edges)) {
      if (x.p !== p) continue;
      for (const v of [topo.edges[e].a, topo.edges[e].b]) if (!enemyBuilding(state, v, p)) push(v, x.type, null, 0);
    }
  }
  const found = [];
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i];
    if (n.dist > 0 && vertexIsOpen(state, n.v)) found.push(n);
    if (n.dist >= 6 || enemyBuilding(state, n.v, p)) continue;
    for (const e of topo.vertices[n.v].edges) {
      if (state.edges[e] || !edgeFits(state, topo.edges[e], n.type)) continue;
      push(otherEnd(topo.edges[e], n.v), n.type, n.first ?? { type: n.type, at: e }, n.dist + 1);
    }
  }
  return found;
}

function expansion(state, p, starts = null) {
  const inc = income(state, p);
  const isBonus = (v) => {
    const isle = islandAt(state, v);
    return !state.home[p].includes(isle) && !state.discovered[p].includes(isle);
  };
  const list = routes(state, p, starts).filter((r) => r.dist <= state.players[p].left[r.type]);
  const bonus = ISLAND_PULL * scenarioOf(state).islandBonus;
  for (const r of list) r.bonus = isBonus(r.v);
  return best(list, (r) => (spotValue(state, p, r.v, inc) + (r.bonus ? bonus : 0)) / (r.dist + 1.6));
}

function setupAction(state, p) {
  if (setupStep(state).part === 'settlement') {
    return { type: 'settlement', at: best(settlementSpots(state, p, { setup: true }), (v) => spotValue(state, p, v)) };
  }
  const at = state.setup.at;
  const target = expansion(state, p, [[at, 'road', null, 0], [at, 'ship', null, 0]]);
  if (target) return { ...target.first };
  for (const type of ['road', 'ship']) {
    const spots = setupEdgeSpots(state, type);
    if (spots.length) return { type, at: spots[0] };
  }
}

// בחירת קלפים לוויתור: קודם מה שיש ממנו הכי הרבה מעבר לצורך
function pickDiscard(state, p, n) {
  const have = { ...state.players[p].res };
  const need = goals(state, p)[0]?.cost ?? {};
  const bag = {};
  while (n-- > 0) {
    const r = best(RESOURCES.filter((x) => have[x] > 0), (x) => have[x] - 2 * Math.min(have[x], need[x] ?? 0));
    have[r]--; bag[r] = (bag[r] ?? 0) + 1;
  }
  return bag;
}
function pickGold(state, p, n) {
  const pl = state.players[p];
  const have = { ...pl.res };
  const left = { ...state.bank };
  const bag = {};
  const list = goals(state, p);
  while (n-- > 0) {
    let r = null;
    for (const g of list) {
      r = Object.keys(g.cost).find((x) => have[x] < g.cost[x] && left[x] > 0);
      if (r) break;
    }
    r ??= best(RESOURCES.filter((x) => left[x] > 0), (x) => -have[x]);
    have[r]++; left[r]--; bag[r] = (bag[r] ?? 0) + 1;
  }
  return bag;
}

function robberAction(state, p) {
  const topo = topoOf(state);
  return {
    type: 'robber',
    at: best(robberSpots(state), (h) => {
      let s = 0;
      for (const v of topo.hexes[h].vertices) {
        const b = state.vertices[v];
        if (!b) continue;
        const w = pips(state.hexes[h].number) * (b.type === 'city' ? 2 : 1);
        s += b.p === p ? -1.5 * w : w * (1 + publicScore(state, b.p) / 10);
      }
      return s + (victimsAt(state, h, p).length ? 2 : 0);
    }),
  };
}

// רשימת מטרות לפי עדיפות: כל מטרה היא פעולה ומחיר
function goals(state, p) {
  const pl = state.players[p];
  const list = [];
  const inc = income(state, p);
  const add = (action, value, cost = pieceDef(state, action.type).cost) => {
    const wait = sumOf(missing(pl, cost));
    list.push({ action, cost, value: value / (1 + 0.35 * wait) });
  };
  const spots = pl.left.settlement ? settlementSpots(state, p) : [];
  if (spots.length) {
    const at = best(spots, (v) => spotValue(state, p, v, inc));
    add({ type: 'settlement', at }, 10 + spotValue(state, p, at, inc) / 3);
  }
  if (pl.left.city) {
    const mine = Object.keys(state.vertices).filter((v) => state.vertices[v].p === p && state.vertices[v].type === 'settlement');
    const at = best(mine, (v) => spotValue(state, p, v, inc));
    if (at) add({ type: 'city', at }, 9 + spotValue(state, p, at, inc) / 4);
  }
  if (pl.left.settlement && spots.length < 2) {
    const t = expansion(state, p);
    if (t) add(t.first, (spots.length ? 4 : 11 - t.dist) + (t.bonus ? 4 : 0));
  }
  // מרדף אחרי הדרך הארוכה כשאין מה לעשות עם הקלפים
  const rival = Math.max(0, ...state.longest.lens.filter((_, i) => i !== p));
  if (state.longest.p !== p && state.longest.lens[p] + 3 >= Math.max(5, rival + 1)) {
    for (const type of ['road', 'ship']) {
      if (!pl.left[type]) continue;
      const at = edgeSpots(state, p, type)[0];
      if (at) add({ type, at }, 3);
    }
  }
  // קלף פיתוח: כשאין בנייה טובה יותר, ויותר כשאפשר לזכות בצבא הגדול
  if (hasDev(state) && deckSize(state)) {
    const armyRace = state.army !== p && state.knights[p] + 2 >= ARMY_MIN ? 1.5 : 0;
    add({ type: 'buyDev' }, 5 + armyRace, DEV_COST);
  }
  return list.sort((a, b) => b.value - a.value);
}

// ---------- קלפי פיתוח ----------
const blocksMe = (state, p) => state.robber !== null
  && topoOf(state).hexes[state.robber].vertices.some((v) => state.vertices[v]?.p === p);
function wantsKnight(state, p) {
  if (!canPlayDev(state, p, 'knight')) return false;
  if (blocksMe(state, p)) return true;
  const mine = state.knights[p] + 1;
  const rival = Math.max(0, ...state.knights.filter((_, i) => i !== p));
  return state.army !== p && mine >= ARMY_MIN && mine > rival;
}
// כמה קלפים יש ליריבים מכל סוג: רק מה שאפשר לספור מהשולחן (19 פחות הבנק ופחות היד שלי)
const othersHold = (state, p, r) => 19 - state.bank[r] - state.players[p].res[r];
function devAction(state, p) {
  if (wantsKnight(state, p)) return { type: 'knight' };
  const pl = state.players[p];
  if (canPlayDev(state, p, 'monopoly')) {
    const need = goals(state, p)[0]?.cost ?? {};
    const r = best(RESOURCES, (x) => othersHold(state, p, x) * (need[x] ? 1.5 : 1));
    if (othersHold(state, p, r) >= 3) return { type: 'monopoly', res: r };
  }
  if (canPlayDev(state, p, 'plenty')) {
    const top = goals(state, p)[0];
    const lack = top ? sumOf(missing(pl, top.cost)) : 0;
    if (lack >= 1 && lack <= 2) return { type: 'plenty' };
  }
  if (canPlayDev(state, p, 'roads') && pl.left.settlement && settlementSpots(state, p).length < 2 && expansion(state, p)) return { type: 'roads' };
  return null;
}
function freeEdgeAction(state, p) {
  const types = freeTypes(state, p);
  const t = expansion(state, p);
  if (t && types.includes(t.first.type)) return { type: 'freeEdge', piece: t.first.type, at: t.first.at };
  const piece = types[0];
  return { type: 'freeEdge', piece, at: edgeSpots(state, p, piece)[0] };
}


// ---------- מסחר בין שחקנים ----------
// כמה שווה לשחקן עסקה שבה הוא מקבל get ונותן give, ביחס למטרה הראשית שלו
function dealValue(state, p, get, give) {
  const pl = state.players[p];
  const cost = goals(state, p)[0]?.cost ?? {};
  const need = missing(pl, cost);
  let v = 0;
  for (const [r, n] of Object.entries(get)) v += Math.min(n, need[r] ?? 0) * 2 + Math.max(0, n - (need[r] ?? 0)) * 0.8;
  for (const [r, n] of Object.entries(give)) {
    const spare = Math.max(0, pl.res[r] - (cost[r] ?? 0));
    v -= Math.min(n, spare) + Math.max(0, n - spare) * 2.5;
  }
  return v;
}
function answerTrade(state, p, q) {
  const near = publicScore(state, q.from) >= state.target - 2;
  const accept = !near && canAfford(state.players[p], q.get) && dealValue(state, p, q.give, q.get) > 0;
  return { type: 'answer', accept };
}
// הצעה אחת בתור לכל היותר, קלף תמורת קלף, ולא מיד אחרי סירוב
function offerAction(state, p, top) {
  const pl = state.players[p];
  if (!top || state.offers.turn === state.turn) return null;
  if (state.refused[p] !== null && state.turn - state.refused[p] <= state.players.length) return null;
  const need = missing(pl, top.cost);
  if (sumOf(need) < 1 || sumOf(need) > 2) return null;
  const get = Object.keys(need).find((r) => othersHold(state, p, r) > 0);
  const spare = RESOURCES.filter((r) => r !== get && pl.res[r] - (top.cost[r] ?? 0) >= 1);
  if (!get || !spare.length) return null;
  const a = { type: 'offer', give: { [best(spare, (r) => pl.res[r] - (top.cost[r] ?? 0))]: 1 }, get: { [get]: 1 } };
  return canOffer(state, p, a.give, a.get) ? a : null;
}

function mainAction(state, p) {
  const pl = state.players[p];
  if (hasDev(state)) {
    const dev = devAction(state, p);
    if (dev) return dev;
  }
  const list = goals(state, p);
  const top = list[0];
  for (const g of list) {
    if (!canAfford(pl, g.cost)) continue;
    // לא מבזבזים קלפים שדרושים למטרה הראשית, אלא אם היד גדולה
    const hurts = g !== top && Object.keys(g.cost).some((r) => pl.res[r] - g.cost[r] < (top.cost[r] ?? 0) && top.cost[r]);
    if (!hurts || handSize(pl) > 8) return g.action;
  }
  if (hasTrade(state)) {
    const offer = offerAction(state, p, top);
    if (offer) return offer;
  }
  for (const g of list.slice(0, 3)) {
    const need = missing(pl, g.cost);
    const get = Object.keys(need).find((r) => state.bank[r] > 0);
    const give = RESOURCES.filter((r) => pl.res[r] - (g.cost[r] ?? 0) >= bankRate(state, p, r));
    if (get && give.length && (sumOf(need) <= give.length || handSize(pl) > 7)) {
      return { type: 'bank', give: best(give, (r) => pl.res[r]), get };
    }
  }
  return { type: 'end' };
}

export function chooseAction(state) {
  const p = actorOf(state);
  const q = state.queue[0];
  if (q?.kind === 'discard') return { type: 'discard', bag: pickDiscard(state, p, q.n) };
  if (q?.kind === 'gold') return { type: 'gold', bag: pickGold(state, p, q.n) };
  if (q?.kind === 'steal') return { type: 'steal', victim: best(q.victims, (v) => publicScore(state, v)) };
  if (q?.kind === 'trade') return answerTrade(state, p, q);
  if (q?.kind === 'plenty') return { type: 'plentyPick', bag: pickGold(state, p, q.n) };
  if (q?.kind === 'freeEdge') return freeEdgeAction(state, p);
  if (state.phase === 'setup') return setupAction(state, p);
  if (state.phase === 'roll') return hasDev(state) && blocksMe(state, p) && wantsKnight(state, p) ? { type: 'knight' } : { type: 'roll' };
  if (state.phase === 'robber') return robberAction(state, p);
  return mainAction(state, p);
}
