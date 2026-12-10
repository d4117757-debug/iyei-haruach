// טיוטה – לא סופי
// ערפל: אזורים שלמים במפה מוסתרים עד שמגיעים אליהם. מי שמגלה אריח מקבל ממנו משאב אחד.
// האריח האמיתי נשמר בצד (state.fog), כדי שגם היריב הממוחשב לא יראה אותו לפני הגילוי.
import { PRODUCES, RESOURCES } from '../board.js';
import { topoOf } from '../engine.js';
import { gain } from '../helpers.js';

export const hasFog = (state) => state.modules.includes('fog');
export const isFog = (h) => h?.terrain === 'fog';
export const fogLeft = (state) => (hasFog(state) ? Object.keys(state.fog).length : 0);
export const touchesFog = (state, v) => topoOf(state).vertices[v].hexes.some((h) => isFog(state.hexes[h]));

function reveal(state, p, id, emit) {
  const real = state.fog[id];
  if (!real) return;
  delete state.fog[id];
  const h = state.hexes[id];
  h.terrain = real.terrain;
  h.number = real.number;
  emit('revealed', { p, hex: id, terrain: h.terrain, number: h.number });
  const res = PRODUCES[h.terrain];
  if (res === 'gold') emit('gold', { p, n: 1 });
  else if (RESOURCES.includes(res) && state.bank[res] > 0) {
    gain(state, p, { [res]: 1 });
    emit('found', { p, res, hex: id });
  }
}
// כל כלי חדש חושף את האריחים המוסתרים שנוגעים בו
function explore(state, p, at, emit) {
  const topo = topoOf(state);
  const vs = topo.edges[at] ? [topo.edges[at].a, topo.edges[at].b] : [at];
  for (const v of vs) for (const h of topo.vertices[v].hexes) if (state.fog[h]) reveal(state, p, h, emit);
}

export default {
  id: 'fog',
  init(state, scenario) {
    state.fog = {};
    for (const h of Object.values(state.hexes)) {
      if (!scenario.fog?.includes(h.region)) continue;
      state.fog[h.id] = { terrain: h.terrain, number: h.number };
      h.terrain = 'fog';
      h.number = null;
    }
  },
  on: {
    built: (state, { p, at }, emit) => explore(state, p, at, emit),
    moved: (state, { p, to }, emit) => explore(state, p, to, emit),
  },
};
