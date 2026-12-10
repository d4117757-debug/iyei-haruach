// שמירה אוטומטית בטאבלט עצמו
const KEY = 'iyei-haruach/save';
export const saveGame = (state) => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('save failed', e); }
};
export const clearSave = () => localStorage.removeItem(KEY);
export function loadGame() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s?.version === 1 && s.winner === null ? s : null;
  } catch { return null; }
}
