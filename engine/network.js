// חיבורים: איפה מותר לבנות, והמסלול הארוך ביותר. דרך וספינה מתחברות רק דרך יישוב או עיר של אותו שחקן.
import { isLand } from './board.js';
import { otherEnd } from './hexgrid.js';
import { topoOf, scenarioOf, modulesOf } from './engine.js';

export const edgeFits = (state, edge, type) =>
  edge.hexes.some((h) => (type === 'road' ? isLand(state.hexes[h]) : state.hexes[h].terrain === 'sea'));

export const ownBuilding = (state, v, p) => state.vertices[v]?.p === p;
export const enemyBuilding = (state, v, p) => !!state.vertices[v] && state.vertices[v].p !== p;

export function connects(state, edge, type, p, ignore = null) {
  const topo = topoOf(state);
  return [edge.a, edge.b].some((v) => {
    if (ownBuilding(state, v, p)) return true;
    if (enemyBuilding(state, v, p)) return false;
    return topo.vertices[v].edges.some((e) => e !== edge.id && e !== ignore && state.edges[e]?.p === p && state.edges[e].type === type);
  });
}

// מודול חוקים יכול לחסום קצה (הפיראט חוסם ספינות סביבו)
export const edgeBlocked = (state, e, type) => modulesOf(state).some((m) => m.blocksEdge?.(state, e, type));

export function edgeSpots(state, p, type, { ignore = null } = {}) {
  const topo = topoOf(state);
  const blockers = modulesOf(state).filter((m) => m.blocksEdge);
  return Object.values(topo.edges)
    .filter((e) => !state.edges[e.id] && edgeFits(state, e, type) && connects(state, e, type, p, ignore)
      && !blockers.some((m) => m.blocksEdge(state, e.id, type)))
    .map((e) => e.id);
}

export function vertexIsOpen(state, v) {
  const t = topoOf(state).vertices[v];
  return !state.vertices[v] && t.hexes.some((h) => isLand(state.hexes[h])) && t.adj.every((n) => !state.vertices[n]);
}

export function settlementSpots(state, p, { setup = false } = {}) {
  const topo = topoOf(state);
  const start = scenarioOf(state).startRegions;
  return Object.values(topo.vertices).filter((v) => {
    if (!vertexIsOpen(state, v.id)) return false;
    if (setup) return v.hexes.some((h) => start.includes(state.hexes[h].region));
    return v.edges.some((e) => state.edges[e]?.p === p);
  }).map((v) => v.id);
}

export function longestRoute(state, p) {
  const topo = topoOf(state);
  const mine = Object.keys(state.edges).filter((e) => state.edges[e].p === p);
  let best = 0;
  const used = new Set();
  const walk = (v, type, len) => {
    if (len > best) best = len;
    if (len && enemyBuilding(state, v, p)) return;
    for (const e of topo.vertices[v].edges) {
      const piece = state.edges[e];
      if (!piece || piece.p !== p || used.has(e)) continue;
      if (type && piece.type !== type && !ownBuilding(state, v, p)) continue;
      used.add(e);
      walk(otherEnd(topo.edges[e], v), piece.type, len + 1);
      used.delete(e);
    }
  };
  for (const v of new Set(mine.flatMap((e) => [topo.edges[e].a, topo.edges[e].b]))) walk(v, null, 0);
  return best;
}
