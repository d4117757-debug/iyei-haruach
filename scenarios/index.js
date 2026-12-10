import firstVoyage from './first-voyage.js';
import scatteredIsles from './scattered-isles.js';
import goldCoast from './gold-coast.js';
// תרחיש חדש = קובץ חדש + שורה כאן + שם ותיאור ב-text/he.js
export const SCENARIOS = Object.fromEntries([firstVoyage, scatteredIsles, goldCoast].map((s) => [s.id, s]));
