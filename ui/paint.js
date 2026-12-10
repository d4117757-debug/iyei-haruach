// ציור האריחים והים. הכול מצויר בקוד על קנבס, פעם אחת לכל משחק, ולכן המשחק זורם גם בטאבלט פשוט.
import { nextRandom } from '../engine/rng.js';
import { isLand } from '../engine/board.js';
import { scenarioOf } from '../engine/engine.js';

export const R = 100;          // גודל משושה ביחידות עולם
export const SQ = 0.86;        // כיווץ אנכי: מבט ממעל בזווית קלה
export const px = (pt) => ({ x: pt.x * R, y: pt.y * R * SQ });
export const TOKEN_DY = 14;
const INK = 'rgba(70,44,24,.82)';

export function bounds(state, topo) {
  // אזור הערפל נספר כולו, גם אחרי שהתגלה, כדי שהמפה לא תקפוץ. במשחק עם פיראט נשאר מעט יותר ים בשוליים
  const zone = scenarioOf(state).fog ?? [];
  const c = Object.values(state.hexes).filter((h) => isLand(h) || zone.includes(h.region)).map((h) => px(topo.hexes[h.id]));
  const xs = c.map((p) => p.x), ys = c.map((p) => p.y);
  const mx = state.modules.includes('pirate') ? 205 : 175, my = state.modules.includes('pirate') ? 185 : 165;
  const x = Math.min(...xs) - mx, y = Math.min(...ys) - my;
  return { x, y, w: Math.max(...xs) + mx - x, h: Math.max(...ys) + my - y };
}

const CORNERS = [[0, -1], [0.866, -0.5], [0.866, 0.5], [0, 1], [-0.866, 0.5], [-0.866, -0.5]];
function hexPath(c, x, y, k, rnd = null, rough = 0) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = CORNERS[i], b = CORNERS[(i + 1) % 6];
    const steps = rough ? 7 : 1;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const jx = rough ? (rnd() - 0.5) * rough : 0, jy = rough ? (rnd() - 0.5) * rough : 0;
      const X = x + (a[0] + (b[0] - a[0]) * t) * R * k + jx;
      const Y = y + (a[1] + (b[1] - a[1]) * t) * R * SQ * k + jy;
      if (i || s) c.lineTo(X, Y); else c.moveTo(X, Y);
    }
  }
  c.closePath();
}
const rndOf = (seed) => { const h = { rng: seed | 0 }; return () => nextRandom(h); };
const seedOf = (h) => (h.q * 7349 + h.r * 9151 + 77) | 0;
const ink = (c, w = 2) => { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); };
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
const fill = (c, color) => { c.fillStyle = color; c.fill(); };

// ---------- דברים שעומדים על האריחים ----------
function pine(c, x, y, s, rnd) {
  const g = ['#3f6f3c', '#4a7d42', '#356236'][Math.floor(rnd() * 3)];
  c.fillStyle = '#7a5233'; c.fillRect(x - 2.5 * s, y - 8 * s, 5 * s, 9 * s);
  for (let i = 0; i < 3; i++) {
    const w = (17 - i * 4) * s, by = y - (6 + i * 11) * s, ty = by - 18 * s;
    poly(c, [[x - w, by], [x, ty], [x + w, by], [x, by + 4 * s]]); fill(c, g); ink(c, 1.6);
    poly(c, [[x + 1, ty + 4], [x + w - 2, by - 1], [x + 2, by + 2 * s]]); fill(c, 'rgba(20,40,20,.22)');
  }
}
function oak(c, x, y, s, rnd) {
  c.fillStyle = '#7a5233'; c.fillRect(x - 3 * s, y - 14 * s, 6 * s, 15 * s);
  c.beginPath();
  for (const [dx, dy, r] of [[-9, -22, 11], [9, -22, 11], [0, -33, 12], [0, -21, 11]]) {
    c.moveTo(x + (dx + r) * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, 7);
  }
  ink(c, 3.4); fill(c, rnd() > 0.5 ? '#6f9f4b' : '#5f9147');
  c.beginPath(); c.arc(x - 5 * s, y - 33 * s, 5 * s, 0, 7); fill(c, 'rgba(230,240,150,.35)');
}
function sheep(c, x, y, s, flip) {
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
  c.strokeStyle = '#4b382c'; c.lineWidth = 2.6; c.beginPath();
  for (const l of [-8, -3, 5, 9]) { c.moveTo(l, -6); c.lineTo(l, 2); } c.stroke();
  c.beginPath();
  for (const [dx, dy, r] of [[-8, -12, 7], [0, -15, 8], [8, -12, 7], [0, -9, 8]]) { c.moveTo(dx + r, dy); c.arc(dx, dy, r, 0, 7); }
  ink(c, 3.2); fill(c, '#fbf5e6');
  c.beginPath(); c.ellipse(16, -14, 5.5, 4.4, 0.4, 0, 7); fill(c, '#54402f'); ink(c, 1);
  c.restore();
}
function sheaf(c, x, y, s) {
  for (let i = -3; i <= 3; i++) {
    c.beginPath(); c.moveTo(x + i * 1.4 * s, y); c.quadraticCurveTo(x + i * 1.2 * s, y - 14 * s, x + i * 5 * s, y - 27 * s);
    c.strokeStyle = INK; c.lineWidth = 4.2 * s; c.lineCap = 'round'; c.stroke();
    c.strokeStyle = i % 2 ? '#f5d56b' : '#e2ae3c'; c.lineWidth = 2.8 * s; c.stroke();
    c.beginPath(); c.ellipse(x + i * 5.3 * s, y - 28 * s, 2.4 * s, 5 * s, i * 0.16, 0, 7); fill(c, '#f3cf5c'); ink(c, 0.9);
  }
  c.fillStyle = '#a8632c'; c.fillRect(x - 6 * s, y - 13 * s, 12 * s, 4 * s);
}
function peak(c, x, y, w, h, rnd) {
  const top = [x + (rnd() - 0.5) * 8, y - h];
  poly(c, [[x - w / 2, y], [x - w * 0.22, y - h * 0.58], top, [x + w * 0.24, y - h * 0.5], [x + w / 2, y], [x, y + 7]]);
  fill(c, '#a9aca6'); ink(c, 2.2);
  poly(c, [top, [x + w * 0.24, y - h * 0.5], [x + w / 2, y], [x, y + 7], [x + w * 0.06, y - h * 0.4]]); fill(c, 'rgba(62,68,84,.42)');
  poly(c, [top, [x - w * 0.17, y - h * 0.66], [x - w * 0.07, y - h * 0.6], [x, y - h * 0.7], [x + w * 0.08, y - h * 0.58], [x + w * 0.17, y - h * 0.66]]);
  fill(c, '#fbfaf3'); ink(c, 1.4);
}
function mound(c, x, y, w, h, base) {
  c.beginPath(); c.moveTo(x - w / 2, y); c.bezierCurveTo(x - w * 0.35, y - h * 1.3, x + w * 0.35, y - h * 1.3, x + w / 2, y);
  c.quadraticCurveTo(x, y + 9, x - w / 2, y); fill(c, base); ink(c, 2);
  c.save(); c.clip();
  for (let i = 1; i < 4; i++) {
    c.beginPath(); c.moveTo(x - w / 2, y - h * 0.25 * i + 8); c.quadraticCurveTo(x, y - h * 0.32 * i - 4, x + w / 2, y - h * 0.25 * i + 8);
    c.strokeStyle = 'rgba(110,48,22,.38)'; c.lineWidth = 2.4; c.stroke();
  }
  c.restore();
}
function bricks(c, x, y, s) {
  for (let row = 0; row < 3; row++) for (let i = 0; i < 3 - row; i++) {
    const X = x + (i * 13 + row * 6.5 - 19) * s, Y = y - row * 7.5 * s;
    c.beginPath(); c.rect(X, Y - 7 * s, 12 * s, 7 * s); fill(c, (i + row) % 2 ? '#c4532f' : '#d8693f'); ink(c, 1.3);
  }
}
function palm(c, x, y, s) {
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3 * s, y - 18 * s, x + 9 * s, y - 34 * s);
  c.strokeStyle = INK; c.lineWidth = 6 * s; c.lineCap = 'round'; c.stroke(); c.strokeStyle = '#a5754a'; c.lineWidth = 3.6 * s; c.stroke();
  for (const [dx, dy] of [[-20, 6], [-15, -8], [2, -14], [17, -7], [20, 7]]) {
    c.beginPath(); c.moveTo(x + 9 * s, y - 34 * s);
    c.quadraticCurveTo(x + (9 + dx * 0.6) * s, y + (-42 + dy * 0.5) * s, x + (9 + dx) * s, y + (-34 + dy) * s);
    c.quadraticCurveTo(x + (9 + dx * 0.5) * s, y + (-34 + dy * 0.3) * s, x + 9 * s, y - 34 * s);
    fill(c, '#5d9150'); ink(c, 1.3);
  }
}
function nugget(c, x, y, s) {
  poly(c, [[x - 7 * s, y], [x - 5 * s, y - 7 * s], [x + 2 * s, y - 9 * s], [x + 8 * s, y - 4 * s], [x + 6 * s, y + 1 * s]]);
  fill(c, '#f9cf3f'); ink(c, 1.5);
  poly(c, [[x - 4 * s, y - 5 * s], [x + 1 * s, y - 7.5 * s], [x + 1 * s, y - 4 * s]]); fill(c, '#fff3b5');
}

// ---------- הקרקע של כל סוג שטח ----------
const GROUND = {
  forest: ['#7fae58', '#6c9d4c', '#93bd66'], pasture: ['#b3d574', '#a2c964', '#c6e08a'], fields: ['#ecc95f', '#e0b748', '#f5da80'],
  hills: ['#d99060', '#cc7e4d', '#e6a678'], mountains: ['#b9b7a2', '#a8a793', '#cbc9b5'], desert: ['#ecd8a2', '#e2c98a', '#f5e6bb'],
  gold: ['#dcc07c', '#cfae65', '#ead599'],
};
function ground(c, h, x, y, rnd) {
  const [base, dark, light] = GROUND[h.terrain];
  hexPath(c, x, y, 0.93, rnd, 5);
  fill(c, base);
  c.save(); c.clip();
  for (let i = 0; i < 70; i++) { // משיכות מכחול
    const X = x + (rnd() - 0.5) * 180, Y = y + (rnd() - 0.5) * 175, L = 14 + rnd() * 34;
    c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + L / 2, Y - 5 + rnd() * 6, X + L, Y + rnd() * 4);
    c.strokeStyle = rnd() > 0.5 ? dark : light; c.globalAlpha = 0.28; c.lineWidth = 4 + rnd() * 9; c.lineCap = 'round'; c.stroke();
  }
  c.globalAlpha = 1;
  if (h.terrain === 'fields') for (let i = -5; i < 8; i++) {
    c.beginPath(); c.moveTo(x - 100, y + i * 17 + 20); c.quadraticCurveTo(x, y + i * 17 - 12, x + 100, y + i * 17 + 8);
    c.strokeStyle = 'rgba(176,120,30,.42)'; c.lineWidth = 3; c.setLineDash([9, 5]); c.stroke(); c.setLineDash([]);
  }
  if (h.terrain === 'desert') for (let i = 0; i < 6; i++) {
    const X = x - 60 + rnd() * 100, Y = y - 50 + i * 22;
    c.beginPath(); c.moveTo(X - 28, Y); c.quadraticCurveTo(X, Y - 15, X + 30, Y + 2); c.strokeStyle = 'rgba(176,133,66,.55)'; c.lineWidth = 2.6; c.stroke();
  }
  if (h.terrain === 'gold') {
    c.beginPath(); c.moveTo(x - 30, y - 95); c.bezierCurveTo(x + 50, y - 40, x - 75, y + 5, x + 25, y + 95);
    c.strokeStyle = '#4f93ad'; c.lineWidth = 30; c.stroke(); c.strokeStyle = '#86c9d6'; c.lineWidth = 22; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 2; c.setLineDash([12, 14]); c.stroke(); c.setLineDash([]);
  }
  if (h.terrain === 'pasture' || h.terrain === 'forest') for (let i = 0; i < 16; i++) {
    const X = x + (rnd() - 0.5) * 140, Y = y + (rnd() - 0.5) * 130;
    c.beginPath(); c.moveTo(X - 4, Y - 6); c.lineTo(X, Y); c.lineTo(X + 1, Y - 8); c.moveTo(X, Y); c.lineTo(X + 5, Y - 5);
    c.strokeStyle = 'rgba(66,110,44,.6)'; c.lineWidth = 1.5; c.stroke();
  }
  // אור מלמעלה, צל מלמטה
  const g = c.createLinearGradient(0, y - 86, 0, y + 86);
  g.addColorStop(0, 'rgba(255,250,215,.25)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(80,45,15,.18)');
  c.fillStyle = g; c.fillRect(x - 100, y - 100, 200, 200);
  c.restore();
  hexPath(c, x, y, 0.93, rnd, 3); c.strokeStyle = 'rgba(84,54,28,.5)'; c.lineWidth = 1.8; c.stroke();
}
function things(h, x, y, rnd) {
  const j = () => (rnd() - 0.5) * 8;
  const at = (list, draw) => list.map(([dx, dy], i) => ({ y: y + dy, draw: (c) => draw(c, x + dx + j(), y + dy, i) }));
  switch (h.terrain) {
    case 'forest': return at([[-50, -14], [-28, -32], [0, -38], [28, -33], [52, -13], [-64, 12], [64, 14], [-50, 40], [52, 42], [-26, 62], [2, 70], [28, 62]],
      (c, X, Y, i) => (i % 4 === 1 ? oak : pine)(c, X, Y, 0.92 + rnd() * 0.2, rnd));
    case 'pasture': return [...at([[-42, -24], [34, -32], [52, 32], [-48, 40], [4, 66]], (c, X, Y, i) => sheep(c, X, Y, 1.05, i % 2)),
      ...at([[-4, -44]], (c, X, Y) => oak(c, X, Y, 0.85, rnd))];
    case 'fields': return at([[-48, -18], [-16, -38], [22, -36], [52, -12], [-58, 26], [58, 32], [-28, 60], [28, 64]], (c, X, Y) => sheaf(c, X, Y, 1));
    case 'hills': return [...at([[-30, -18], [32, -22], [54, 34], [-54, 38]], (c, X, Y, i) => mound(c, X, Y, i < 2 ? 74 : 54, i < 2 ? 42 : 28, i % 2 ? '#c96f42' : '#d17d4e')),
      ...at([[2, 68]], (c, X, Y) => bricks(c, X, Y, 1.05))];
    case 'mountains': return [...at([[-28, -8], [34, -4]], (c, X, Y, i) => peak(c, X, Y, i ? 74 : 92, i ? 56 : 70, rnd)),
      ...at([[-52, 46], [54, 48], [4, 70]], (c, X, Y) => peak(c, X, Y, 44, 30, rnd))];
    case 'desert': return at([[-44, 0], [48, 48]], (c, X, Y, i) => palm(c, X, Y, i ? 0.85 : 1.15));
    case 'gold': return [...at([[-50, -12], [50, -16]], (c, X, Y) => mound(c, X, Y, 60, 34, '#bb9a5c')),
      ...at([[-54, -14], [46, -18], [60, -8], [-50, 34], [-36, 48], [50, 40], [38, 56], [-6, -42]], (c, X, Y, i) => nugget(c, X, Y + 1, i % 2 ? 1.1 : 1.4))];
    default: return [];
  }
}

// ---------- תמונות האריחים המאושרות (ריאליסטיות) ----------
// כל תמונה היא משושה מלא על רקע ים. הציור משתמש בה כשהיא נטענה, ואחרת נופל לציור הקוד הישן.
const TERRAIN_ART = ['forest', 'hills', 'pasture', 'fields', 'mountains', 'desert', 'gold'];
const art = {};
// היחס הזה נמדד בתמונה: המשושה בתוכה רחב ב-0.4193 מרוחב התמונה, וגובהו מלא.
const ART_HALF_W = 1.0325;   // חצי רוחב התמונה ביחידות R
let titleImg = null;
export async function loadTerrainArt() {
  const load = (src) => new Promise((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = new URL(src, import.meta.url).href;
  });
  await Promise.all([
    ...TERRAIN_ART.map(async (name) => { const img = await load(`../assets/art/terrain/${name}.jpg`); if (img) art[name] = img; }),
    load('../assets/art/title.jpg').then((img) => { titleImg = img; }),
    load('../assets/art/terrain/fog.jpg').then((img) => { if (img) art.fog = img; }),
  ]);
}
function artTile(c, h, x, y) {
  const img = art[h.terrain];
  if (!img?.complete || !img.naturalWidth) return false;
  c.save();
  hexPath(c, x, y, 1); c.clip();
  c.drawImage(img, x - ART_HALF_W * R, y - R * SQ, 2 * ART_HALF_W * R, 2 * R * SQ);
  c.restore();
  return true;
}

// אריח מוסתר: ענן ערפל מעל הים. עם התמונה אם נטענה, ואחרת כתמים בהירים מצוירים
function fogTile(c, h, x, y) {
  const rnd = rndOf(seedOf(h));
  c.save();
  hexPath(c, x, y, 0.985, rnd, 7); c.clip();
  const img = art.fog;
  if (img?.complete && img.naturalWidth) {
    // כל אריח מקבל חלק אחר של התמונה, כדי שהערפל לא ייראה כמו חותמת שחוזרת
    const k = 0.5, sw = img.naturalWidth * k, sh = img.naturalHeight * k;
    c.drawImage(img, rnd() * (img.naturalWidth - sw), rnd() * (img.naturalHeight - sh), sw, sh, x - R, y - R * SQ, 2 * R, 2 * R * SQ);
  } else {
    c.fillStyle = '#c9dbe4'; c.fillRect(x - R, y - R, 2 * R, 2 * R);
    for (let i = 0; i < 16; i++) {
      c.beginPath(); c.ellipse(x + (rnd() - 0.5) * 170, y + (rnd() - 0.5) * 150, 30 + rnd() * 34, 18 + rnd() * 20, 0, 0, 7);
      c.fillStyle = `rgba(255,255,255,${0.35 + rnd() * 0.4})`; c.fill();
    }
  }
  c.restore();
  hexPath(c, x, y, 0.985, rndOf(seedOf(h)), 7);
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke();
}

export function paintLand(c, state, topo) {
  for (const h of Object.values(state.hexes)) if (h.terrain === 'fog') { const p = px(topo.hexes[h.id]); fogTile(c, h, p.x, p.y); }
  const land = Object.values(state.hexes).filter(isLand).map((h) => ({ h, ...px(topo.hexes[h.id]) })).sort((a, b) => a.y - b.y);
  // מים רדודים, קצף, מצוק חול וחוף. כל שכבה אטומה בקנבס צדדי ואז שקופה, כדי שאריחים שכנים לא יוכפלו
  const tmp = document.createElement('canvas'); tmp.width = c.canvas.width; tmp.height = c.canvas.height;
  const t = tmp.getContext('2d');
  const ring = (color, width, dy, alpha) => {
    t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, tmp.width, tmp.height); t.setTransform(c.getTransform());
    t.fillStyle = t.strokeStyle = color; t.lineWidth = width; t.lineJoin = 'round';
    for (const { h, x, y } of land) { hexPath(t, x, y + dy, 1, rndOf(seedOf(h)), width > 30 ? 10 : 4); t.fill(); t.stroke(); }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = alpha; c.drawImage(tmp, 0, 0); c.restore();
  };
  ring('#8fdcdc', 110, 10, 0.28);
  ring('#a9e8e0', 74, 10, 0.4);
  ring('#f4fffb', 46, 14, 0.75);
  ring('#8fdad6', 38, 14, 1);
  ring('#a97c49', 24, 16, 1);
  ring('#c79a5f', 24, 9, 1);
  ring('#f0dfae', 24, 0, 1);
  // אריח עם תמונה לא צריך קרקע מצוירת ולא עצים מצוירים: התמונה כבר כוללת הכול
  const drawn = land.filter(({ h, x, y }) => !artTile(c, h, x, y));
  for (const { h, x, y } of drawn) ground(c, h, x, y, rndOf(seedOf(h)));
  const all = drawn.flatMap(({ h, x, y }) => things(h, x, y, rndOf(seedOf(h) + 5)));
  all.sort((a, b) => a.y - b.y).forEach((o) => {
    o.draw(c);
  });
}

export function landCanvas(state, topo, scale) {
  const b = bounds(state, topo);
  const cv = document.createElement('canvas');
  cv.width = Math.round(b.w * scale); cv.height = Math.round(b.h * scale);
  const c = cv.getContext('2d');
  c.setTransform(scale, 0, 0, scale, -b.x * scale, -b.y * scale);
  paintLand(c, state, topo);
  return cv;
}

export function waveTile() {
  const cv = document.createElement('canvas'); cv.width = 360; cv.height = 240;
  const c = cv.getContext('2d'); const rnd = rndOf(9);
  c.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const x = 20 + (i % 4) * 84 + rnd() * 26, y = 26 + Math.floor(i / 4) * 78 + rnd() * 34, w = 11 + rnd() * 7;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 8, x + w, y); c.quadraticCurveTo(x + w * 1.5, y - 8, x + w * 2, y); c.quadraticCurveTo(x + w * 2.4, y - 6, x + w * 2.8, y - 1);
    c.strokeStyle = 'rgba(20,80,125,.28)'; c.lineWidth = 3; c.stroke();
    c.translate(0, -2.5); c.strokeStyle = 'rgba(225,248,255,.5)'; c.lineWidth = 2; c.stroke(); c.translate(0, 2.5);
  }
  return cv.toDataURL();
}

// תמונת הרקע של מסך הפתיחה
export function paintTitle(cv) {
  const W = (cv.width = 1600), H = (cv.height = 960), c = cv.getContext('2d'), rnd = rndOf(31);
  if (titleImg) { c.drawImage(titleImg, 0, 0, W, H); return; }
  let g = c.createLinearGradient(0, 0, 0, H * 0.56);
  g.addColorStop(0, '#78c0d4'); g.addColorStop(0.6, '#cfe6d6'); g.addColorStop(1, '#fde3b0');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(420, 400, 20, 420, 400, 330); g.addColorStop(0, 'rgba(255,247,205,1)'); g.addColorStop(0.24, 'rgba(255,236,170,.9)'); g.addColorStop(1, 'rgba(255,236,170,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [x, y, s] of [[230, 150, 1.2], [820, 95, 0.9], [1330, 190, 1.35]]) {
    c.beginPath(); for (const [dx, dy, r] of [[-60, 8, 28], [-22, -8, 40], [26, -2, 36], [66, 10, 24]]) { c.moveTo(x + (dx + r) * s, y + dy * s); c.arc(x + dx * s, y + dy * s, r * s, 0, 7); }
    fill(c, 'rgba(255,252,240,.82)');
  }
  g = c.createLinearGradient(0, H * 0.5, 0, H); g.addColorStop(0, '#6cc0cb'); g.addColorStop(0.4, '#3691b4'); g.addColorStop(1, '#1b5c88');
  c.fillStyle = g; c.fillRect(0, H * 0.5, W, H);
  // אי רחוק ואי קרוב
  const isle = (x, y, w, h, body) => {
    c.beginPath(); c.ellipse(x, y + 12, w * 0.56, h * 0.2, 0, 0, 7); fill(c, 'rgba(190,240,232,.6)');
    c.beginPath(); c.ellipse(x, y, w * 0.5, h * 0.15, 0, 0, 7); fill(c, '#efdca8'); ink(c, 2.4);
    c.beginPath(); c.ellipse(x, y - 7, w * 0.46, h * 0.12, 0, 0, 7); fill(c, '#8cbc60');
    body();
  };
  isle(1240, 560, 560, 260, () => {
    peak(c, 1190, 545, 250, 230, rnd); peak(c, 1330, 550, 190, 150, rnd); mound(c, 1070, 560, 150, 60, '#8cbc60');
    for (let i = 0; i < 17; i++) (i % 3 ? pine : oak)(c, 1030 + i * 26, 560 + (i % 4) * 9, 1.25, rnd);
    palm(c, 1022, 590, 1.7); palm(c, 1474, 580, 1.5);
  });
  isle(180, 520, 260, 110, () => { mound(c, 180, 512, 170, 60, '#7fae58'); for (let i = 0; i < 6; i++) pine(c, 120 + i * 24, 514 + (i % 2) * 5, 0.8, rnd); });
  for (let i = 0; i < 90; i++) {
    const y = 530 + (i / 90) ** 1.3 * 420, s = 0.5 + (y - 530) / 260, x = rnd() * W;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14 * s, y - 9 * s, x + 28 * s, y); c.quadraticCurveTo(x + 42 * s, y - 9 * s, x + 56 * s, y);
    c.strokeStyle = 'rgba(232,250,255,.42)'; c.lineWidth = 1.6 + s; c.lineCap = 'round'; c.stroke();
  }
}
