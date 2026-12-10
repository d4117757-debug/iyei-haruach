// לב המנוע. לא מכיר אף חוק בעצמו: מודולי חוקים (base, sea, ובהמשך ערים ואבירים)
// רושמים כאן פעולות, כלים, ניקוד ותגובות לאירועים.
//
// מודול = {
//   id,
//   pieces:  { שם: { cost, limit, on: 'vertex'|'edge' } },
//   init(state, scenario),
//   actions: { שם: { check(state, p, action) -> true/false, run(state, p, action, emit) } },
//   score(state, p) -> נקודות,
//   hidden(state, p) -> נקודות מתוך score שהיריבים עוד לא רואים,
//   bankRate(state, p, res) -> כמה קלפים זהים השחקן נותן לבנק תמורת אחד (נמלים),
//   blocksEdge(state, edge, type) -> true אם אסור לבנות או להזיז לשם עכשיו (פיראט),
//   on: { שם_אירוע(state, payload, emit) },
// }
import { buildTopology } from './hexgrid.js';
import { buildBoard, RESOURCES } from './board.js';
import { SCENARIOS } from '../scenarios/index.js';
import base from './rules/base.js';
import sea from './rules/sea.js';
import dev from './rules/dev.js';
import trade from './rules/trade.js';
import pirate from './rules/pirate.js';
import fog from './rules/fog.js';

// מודול חדש נרשם כאן. הרשימה נבנית רק בשימוש הראשון, כי המודולים והמנוע מייבאים זה את זה
let REGISTRY = null;
const registry = () => (REGISTRY ??= { base, sea, dev, trade, pirate, fog });
export const modulesOf = (state) => state.modules.map((m) => registry()[m]);
export const scenarioOf = (state) => SCENARIOS[state.scenarioId];

const topoCache = new Map();
export function topoOf(state) {
  if (!topoCache.has(state.scenarioId)) topoCache.set(state.scenarioId, buildTopology(Object.values(state.hexes)));
  return topoCache.get(state.scenarioId);
}

export function pieceDef(state, type) {
  for (const m of modulesOf(state)) if (m.pieces?.[type]) return m.pieces[type];
  throw new Error(`unknown piece ${type}`);
}
export function pieceTypes(state) {
  return modulesOf(state).flatMap((m) => Object.keys(m.pieces ?? {}));
}

// היעד קטן מעט כשיש יותר שחקנים, כי המקום על המפה מתחלק בין יותר ידיים
export const targetFor = (scenario, n) => scenario.targetBy?.[n] ?? scenario.target;

export function createGame({ scenarioId, players, seed = (Math.random() * 2 ** 31) | 0, target = null, stage = null }) {
  const scenario = SCENARIOS[scenarioId];
  const state = {
    version: 1, scenarioId, modules: [...scenario.modules], rng: seed, target: target ?? targetFor(scenario, players.length), stage,
    hexes: null, vertices: {}, edges: {},
    bank: Object.fromEntries(RESOURCES.map((r) => [r, 19])),
    players: players.map((p, i) => ({
      id: i, name: p.name, color: p.color, kind: p.kind, level: p.level ?? 'normal', face: p.face ?? null,
      res: Object.fromEntries(RESOURCES.map((r) => [r, 0])), left: {},
    })),
    current: 0, turn: 0, phase: 'setup', queue: [], dice: null, winner: null,
  };
  state.hexes = buildBoard(scenario, state);
  for (const type of pieceTypes(state)) for (const p of state.players) p.left[type] = pieceDef(state, type).limit;
  for (const m of modulesOf(state)) m.init?.(state, scenario);
  return state;
}

// מי צריך לפעול עכשיו (בהשלכת קלפים או בחירת זהב זה לא תמיד בעל התור)
export const actorOf = (state) => (state.winner !== null ? null : state.queue.length ? state.queue[0].p : state.current);

export function score(state, p) {
  return modulesOf(state).reduce((sum, m) => sum + (m.score?.(state, p) ?? 0), 0);
}

// הניקוד שהיריבים רואים: בלי קלפי נקודה מוסתרים
export function publicScore(state, p) {
  return score(state, p) - modulesOf(state).reduce((sum, m) => sum + (m.hidden?.(state, p) ?? 0), 0);
}

function findAction(state, type) {
  for (const m of modulesOf(state)) if (m.actions?.[type]) return m.actions[type];
  return null;
}
export function canDo(state, action) {
  const def = findAction(state, action.type);
  const p = actorOf(state);
  return !!def && p !== null && !!def.check(state, p, action);
}

// מחזיר מצב חדש ורשימת אירועים שהמסך מנפיש. המצב הישן לא משתנה.
export function apply(state, action) {
  if (!canDo(state, action)) throw new Error(`illegal action ${JSON.stringify(action)} in phase ${state.phase}`);
  const next = structuredClone(state);
  const events = [];
  const emit = (type, data = {}) => {
    events.push({ type, ...data });
    for (const m of modulesOf(next)) m.on?.[type]?.(next, data, emit);
  };
  findAction(next, action.type).run(next, actorOf(next), action, emit);
  if (next.winner === null && next.phase !== 'setup' && score(next, next.current) >= next.target) {
    next.winner = next.current;
    next.queue = [];
    events.push({ type: 'win', p: next.current });
  }
  return { state: next, events };
}
