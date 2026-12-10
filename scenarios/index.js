import firstVoyage from './first-voyage.js';
import scatteredIsles from './scattered-isles.js';
import goldCoast from './gold-coast.js';
import fourWinds from './four-winds.js';
import fogSea from './fog-sea.js';
import twinIsles from './twin-isles.js';
// תרחיש חדש = קובץ חדש + שורה כאן + שם ותיאור ב-text/he.js
export const SCENARIOS = Object.fromEntries([firstVoyage, scatteredIsles, goldCoast, twinIsles, fourWinds, fogSea].map((s) => [s.id, s]));
