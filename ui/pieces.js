// כלי המשחק והסמלים, כציורי SVG מקוריים.
export const COLORS = { red: '#cf4436', violet: '#7b4bb0', orange: '#e58a2b', teal: '#1f8a83' };
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
const S = 'stroke="#46301e" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"';
const P = (d, fill, extra = S) => `<path d="${d}" fill="${fill}" ${extra}/>`;

export function ship(col) {
  return P('M-40,14 Q0,30 42,12 Q20,26 0,26 Q-24,26 -40,14Z', 'rgba(240,255,255,.75)', '')
    + P('M-34,-2 Q-30,20 -14,21 L16,21 Q32,19 39,-7 Q20,3 0,3 Q-20,3 -34,-2Z', '#a66b3c')
    + P('M-31,7 Q0,13 35,4', 'none', `stroke="${col}" stroke-width="5"`)
    + P('M1,3 L1,-56', 'none', 'stroke="#46301e" stroke-width="4" stroke-linecap="round"')
    + P('M5,-52 Q38,-38 32,-8 Q18,-3 5,-5Z', col) + P('M9,-40 Q26,-32 28,-16', 'none', `stroke="${shade(col, 0.45)}" stroke-width="3" stroke-linecap="round"`)
    + P('M-3,-46 Q-28,-26 -26,-8 Q-14,-4 -3,-6Z', shade(col, 0.55));
}
// ציורי הכלים הם תמונות PNG שנחתכו מ-Gemini. הבסיס הצבעוני מסמן את השחקן.
const img = (name, x, y, w, h) => `<image href="assets/art/${name}.png" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
export function settlement(col) {
  return '<ellipse cx="4" cy="15" rx="30" ry="9" fill="rgba(50,30,10,.28)"/>'
    + `<circle cx="0" cy="8" r="23" fill="${col}" stroke="#46301e" stroke-width="2.2"/>`
    + img('settlement', -22, -20, 44, 36);
}
export function city(col) {
  return '<ellipse cx="4" cy="17" rx="42" ry="11" fill="rgba(50,30,10,.28)"/>'
    + `<circle cx="0" cy="10" r="30" fill="${col}" stroke="#46301e" stroke-width="2.2"/>`
    + img('city', -27, -34, 54, 55);
}
// דרך: לוח עץ מסובב לאורך הקצה, עם פס בצבע השחקן מתחתיו. a ו-b הם קצות הקטע בפיקסלים, יחסית לאמצע
export function road(col, a, b) {
  const len = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  const L = len * 0.7, h = L * 140 / 512;
  return `<g transform="rotate(${ang.toFixed(2)})"><rect x="${(-L / 2).toFixed(1)}" y="${(h * 0.2).toFixed(1)}" width="${L.toFixed(1)}" height="${(h * 0.5).toFixed(1)}" rx="3" fill="${col}" stroke="#46301e" stroke-width="1.6"/>`
    + img('road', (-L / 2).toFixed(1), (-h / 2).toFixed(1), L.toFixed(1), h.toFixed(1)) + '</g>';
}
// ספינת הפיראטים, והסימן שעל אריח מוסתר בערפל
export const pirate = () => '<ellipse cx="2" cy="24" rx="38" ry="11" fill="rgba(10,30,50,.4)"/>' + img('pirate', -52, -66, 104, 104);
export const fogMark = () => '<ellipse cx="0" cy="0" rx="24" ry="21" fill="rgba(255,255,255,.82)" stroke="#7d97a8" stroke-width="2.4"/>'
  + '<text x="0" y="11" text-anchor="middle" font-family="Assistant" font-weight="700" font-size="32" fill="#55707f">?</text>';
export const robber = () => '<ellipse cx="3" cy="17" rx="24" ry="8" fill="rgba(30,20,10,.35)"/>' + img('robber', -24, -24, 48, 42);

export function token(n) {
  const hot = n === 6 || n === 8, col = hot ? '#c0321f' : '#4a3220', dots = 6 - Math.abs(7 - n);
  let s = '<ellipse cx="0" cy="7" rx="31" ry="27" fill="#8b6238"/><ellipse cx="0" cy="0" rx="31" ry="27" fill="#fbf0d2" stroke="#6d4a2a" stroke-width="2.4"/>'
    + `<text x="0" y="8" text-anchor="middle" font-family="Assistant" font-weight="700" font-size="${hot ? 36 : 31}" fill="${col}">${n}</text>`;
  for (let i = 0; i < dots; i++) s += `<circle cx="${(i - (dots - 1) / 2) * 7.5}" cy="17" r="2.7" fill="${col}"/>`;
  return s;
}

// נמל: מזח עץ, ומתחתיו שלט עם היחס. נמל של משאב מציג גם את סמל המשאב
export function port(kind) {
  const sign = '<rect x="-31" y="13" width="62" height="27" rx="13.5" fill="#fff6df" stroke="#6d4a2a" stroke-width="2.4"/>';
  const text = (t, x) => `<text x="${x}" y="33.5" text-anchor="middle" font-family="Assistant" font-weight="700" font-size="19" fill="#4a3220">${t}</text>`;
  return '<ellipse cx="2" cy="6" rx="40" ry="14" fill="rgba(20,60,90,.3)"/>' + img('port', -41, -46, 82, 64) + sign
    + (kind === 'any' ? text('3:1', 0) : img(RES_FILE[kind], -27, 15.5, 22, 22) + text('2:1', 9));
}

const RES_FILE = { wood: 'res-wood', brick: 'res-brick', sheep: 'res-wool', grain: 'res-grain', ore: 'res-ore' };
export const resIcon = (r) => `<svg viewBox="0 0 48 48" class="ri">${img(RES_FILE[r], 0, 0, 48, 48)}</svg>`;
export const pieceIcon = (type, col) => {
  const g = { ship: ['-46 -62 92 92', ship(col)], settlement: ['-36 -42 72 66', settlement(col)], city: ['-46 -70 94 94', city(col)],
    road: ['-42 -32 84 70', road(col, { x: -80, y: 42 }, { x: 80, y: -42 })],
    moveShip: ['-50 -66 110 100', ship(col) + P('M-46,-40 Q-30,-62 -6,-62 M-46,-40 L-46,-54 M-46,-40 L-32,-42', 'none', 'stroke="#46301e" stroke-width="6" stroke-linecap="round"')],
    bank: ['0 0 48 48', img('bank', 0, 0, 48, 48)],
    dev: ['0 0 48 48', img('dev', 0, 0, 48, 48)] }[type];
  return `<svg viewBox="${g[0]}" class="pi">${g[1]}</svg>`;
};

// ---------- סמלים קטנים ללוח הניקוד, כוכבים ופני היריבים ----------
const STAR = 'M12,1.8 L15.1,8.6 L22.4,9.4 L16.9,14.4 L18.5,21.7 L12,18 L5.5,21.7 L7.1,14.4 L1.6,9.4 L8.9,8.6Z';
export const star = (on) => `<svg viewBox="0 0 24 24" class="star3${on ? ' on' : ''}"><path d="${STAR}"/></svg>`;
export const stars3 = (list) => list.map(star).join('');
// לשחקן עצמו, וליריב ממשחק שמור ישן בלי תמונה, מצוירת ספינה בצבע שלו. כך בכל שורה יש תמונה והשורות מיושרות
export const face = (p) => (p.face ? `<img class="face" src="assets/art/${p.face}.png" alt="">`
  : `<svg class="face" viewBox="-46 -62 92 92">${ship(COLORS[p.color] ?? COLORS.red)}</svg>`);
const mini = (body) => `<svg viewBox="0 0 24 24" class="si">${body}</svg>`;
export const STAT = {
  cards: mini('<rect x="3.5" y="5" width="11" height="15" rx="2" fill="#fff6df" stroke="#46301e" stroke-width="1.8" transform="rotate(-10 9 12)"/><rect x="9.5" y="4" width="11" height="15" rx="2" fill="#ecd7a6" stroke="#46301e" stroke-width="1.8" transform="rotate(8 15 12)"/>'),
  route: mini('<path d="M3,19 C8,19 7,12 12,12 S16,5 21,5" fill="none" stroke="#46301e" stroke-width="4.6" stroke-linecap="round"/><path d="M3,19 C8,19 7,12 12,12 S16,5 21,5" fill="none" stroke="#c79a5f" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="2.5 3"/>'),
  isles: mini('<ellipse cx="12" cy="17" rx="9.5" ry="3.6" fill="#f0dfae" stroke="#46301e" stroke-width="1.6"/><path d="M12,16 L12,7" stroke="#6d4a2a" stroke-width="2" stroke-linecap="round"/><path d="M12,7 Q7,4 4,7 M12,7 Q17,4 20,7 M12,7 Q9,2 6,3 M12,7 Q15,2 18,3" fill="none" stroke="#3f8f4f" stroke-width="2.2" stroke-linecap="round"/>'),
  knights: `<svg viewBox="0 0 48 48" class="si">${img('dev-knight', 0, 0, 48, 48)}</svg>`,
  dev: `<svg viewBox="0 0 48 48" class="si">${img('dev', 0, 0, 48, 48)}</svg>`,
};
