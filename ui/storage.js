// שמירה אוטומטית בטאבלט עצמו: המשחק הנוכחי, ההגדרות, וההתקדמות במסע המשימות.
const KEY = 'iyei-haruach/save';
const SETTINGS = 'iyei-haruach/settings';
const PROGRESS = 'iyei-haruach/campaign';
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) ?? {}; } catch { return {}; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.warn('save failed', e); } };

export const saveGame = (state) => write(KEY, state);
export const clearSave = () => localStorage.removeItem(KEY);
export function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s?.version === 1 && s.winner === null ? s : null;
  } catch { return null; }
}

// הגדרות: צלילים, רחש הים, והבחירה האחרונה של יריבים ורמה
export const getSetting = (name, fallback) => read(SETTINGS)[name] ?? fallback;
export const setSetting = (name, value) => write(SETTINGS, { ...read(SETTINGS), [name]: value });

// מסע המשימות: לכל שלב שלושה כוכבים [ניצחון, אתגר, אתגר]. כוכב שהושג לא נמחק
export const loadProgress = () => read(PROGRESS);
export function saveStars(stageId, stars) {
  const all = read(PROGRESS);
  const old = all[stageId] ?? [false, false, false];
  all[stageId] = stars.map((s, i) => s || !!old[i]);
  write(PROGRESS, all);
  return all[stageId];
}
