// טיוטה – לא סופי
// מסע המשימות: שלבים לפי סדר, מהקל לקשה. כל שלב הוא מפה, יריבים ברמות שונות ושני אתגרים.
// כוכב ראשון על ניצחון, ועוד כוכב על כל אתגר שהושלם באותו משחק. השמות והתיאורים ב-text/he.js.
import { score, publicScore } from '../engine/engine.js';

export const CAMPAIGN = [
  { id: 'first-steps', scenarioId: 'first-voyage', rivals: ['easy'], target: 10, goals: [{ kind: 'rounds', max: 35 }, { kind: 'cities', n: 1 }] },
  { id: 'gold-rush', scenarioId: 'gold-coast', rivals: ['easy'], target: 10, goals: [{ kind: 'rounds', max: 35 }, { kind: 'knights', n: 2 }] },
  { id: 'three-captains', scenarioId: 'twin-isles', rivals: ['easy', 'easy'], goals: [{ kind: 'islands', n: 1 }, { kind: 'longest' }] },
  { id: 'far-isles', scenarioId: 'scattered-isles', rivals: ['normal'], goals: [{ kind: 'islands', n: 2 }, { kind: 'rounds', max: 50 }] },
  { id: 'into-the-fog', scenarioId: 'fog-sea', rivals: ['normal'], goals: [{ kind: 'islands', n: 1 }, { kind: 'cities', n: 2 }] },
  { id: 'crowded-coast', scenarioId: 'gold-coast', rivals: ['normal', 'normal'], goals: [{ kind: 'army' }, { kind: 'lead', n: 2 }] },
  { id: 'four-winds', scenarioId: 'four-winds', rivals: ['normal', 'normal', 'easy'], goals: [{ kind: 'islands', n: 1 }, { kind: 'longest' }] },
  { id: 'fog-race', scenarioId: 'fog-sea', rivals: ['normal', 'hard'], goals: [{ kind: 'rounds', max: 30 }, { kind: 'islands', n: 1 }] },
  { id: 'old-rivals', scenarioId: 'twin-isles', rivals: ['hard', 'normal', 'normal'], goals: [{ kind: 'longest' }, { kind: 'cities', n: 2 }] },
  { id: 'lone-wolf', scenarioId: 'scattered-isles', rivals: ['hard'], goals: [{ kind: 'rounds', max: 45 }, { kind: 'islands', n: 2 }] },
  { id: 'storm', scenarioId: 'four-winds', rivals: ['hard', 'hard', 'hard'], goals: [{ kind: 'lead', n: 2 }, { kind: 'islands', n: 1 }] },
  { id: 'last-duel', scenarioId: 'first-voyage', rivals: ['hard'], goals: [{ kind: 'army' }, { kind: 'longest' }] },
];
export const stageById = (id) => CAMPAIGN.find((s) => s.id === id) ?? null;

export const roundsOf = (state) => Math.ceil(state.turn / state.players.length);

function met(state, p, goal) {
  switch (goal.kind) {
    case 'rounds': return roundsOf(state) <= goal.max;
    case 'cities': return Object.values(state.vertices).filter((b) => b.p === p && b.type === 'city').length >= goal.n;
    case 'knights': return (state.knights?.[p] ?? 0) >= goal.n;
    case 'islands': return state.discovered[p].length >= goal.n;
    case 'longest': return state.longest.p === p;
    case 'army': return state.army === p;
    case 'lead': return score(state, p) - Math.max(...state.players.filter((x) => x.id !== p).map((x) => publicScore(state, x.id))) >= goal.n;
    default: return false;
  }
}
// [ניצחון, אתגר ראשון, אתגר שני]. אתגר נספר רק במשחק שנגמר בניצחון
export function starsFor(state, p, stage) {
  const won = state.winner === p;
  return [won, ...stage.goals.map((g) => won && met(state, p, g))];
}
