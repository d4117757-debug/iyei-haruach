// טיוטה – לא סופי
// צלילים. כל צליל נוצר בקוד (אין קובצי קול), ולכן הכול עובד בלי אינטרנט ואין שאלה של זכויות.
import { getSetting } from './storage.js';

let ctx = null, out = null, noiseBuf = null, sea = null;

function audio() {
  if (!ctx) {
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(ctx.destination);
    const n = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// צליל טהור: תדר, התחלה, אורך. slide = תדר הסיום
function tone(f, t, dur, { type = 'sine', vol = 0.16, slide = null, attack = 0.008 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + dur + 0.03);
}
// רעש מסונן: נקישות, רשרוש, רוח
function noise(t, dur, { vol = 0.2, freq = 1200, q = 1, type = 'bandpass', slide = null } = {}) {
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf;
  f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t, Math.random()); src.stop(t + dur + 0.03);
}
const notes = (t, list, step, dur, opt) => list.forEach((f, i) => tone(f, t + i * step, dur, opt));
const knock = (t, vol = 0.5) => { noise(t, 0.05, { vol, freq: 700, type: 'lowpass' }); tone(150, t, 0.09, { vol: vol * 0.5, slide: 85, type: 'triangle' }); };

const SOUNDS = {
  click: (t) => tone(820, t, 0.04, { type: 'triangle', vol: 0.07, slide: 640 }),
  no: (t) => tone(190, t, 0.1, { type: 'square', vol: 0.05, slide: 150 }),
  dice(t) {
    for (let i = 0; i < 7; i++) noise(t + i * 0.1 + Math.random() * 0.04, 0.03, { vol: 0.3, freq: 1700 + Math.random() * 1500, q: 3 });
    knock(t + 0.8, 0.4); knock(t + 0.9, 0.3);
  },
  gain: (t) => notes(t, [740, 1110], 0.06, 0.09, { type: 'triangle', vol: 0.09 }),
  build: (t) => { knock(t); knock(t + 0.14, 0.4); },
  settlement(t) { SOUNDS.build(t); notes(t + 0.25, [880, 1320], 0.08, 0.3, { vol: 0.1 }); },
  city(t) { SOUNDS.build(t); for (const f of [523, 659, 784]) tone(f, t + 0.25, 0.5, { vol: 0.08 }); tone(1046, t + 0.4, 0.5, { vol: 0.07 }); },
  ship(t) { noise(t, 0.35, { vol: 0.16, freq: 500, slide: 1700, q: 0.8 }); tone(1568, t + 0.2, 0.4, { vol: 0.06 }); },
  road: (t) => SOUNDS.build(t),
  move: (t) => noise(t, 0.5, { vol: 0.14, freq: 400, slide: 1300, q: 0.7 }),
  robber(t) { tone(110, t, 0.6, { type: 'sawtooth', vol: 0.09, slide: 78 }); tone(82, t + 0.05, 0.6, { type: 'triangle', vol: 0.12 }); },
  pirate(t) { tone(147, t, 0.32, { type: 'sawtooth', vol: 0.08 }); tone(110, t + 0.3, 0.5, { type: 'sawtooth', vol: 0.09 }); noise(t, 0.8, { vol: 0.06, freq: 300, type: 'lowpass' }); },
  steal(t) { noise(t, 0.2, { vol: 0.14, freq: 2400, slide: 500, q: 1.5 }); tone(520, t, 0.2, { type: 'triangle', vol: 0.07, slide: 240 }); },
  discard: (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.07, 0.05, { vol: 0.12, freq: 2600, type: 'highpass' }); },
  coin: (t) => notes(t, [1760, 2349, 2093], 0.07, 0.12, { vol: 0.08 }),
  offer: (t) => notes(t, [660, 880], 0.09, 0.12, { type: 'triangle', vol: 0.08 }),
  refuse: (t) => notes(t, [440, 330], 0.11, 0.14, { type: 'triangle', vol: 0.08 }),
  card(t) { noise(t, 0.06, { vol: 0.16, freq: 2800, type: 'highpass' }); tone(520, t + 0.03, 0.07, { type: 'triangle', vol: 0.06 }); },
  play: (t) => notes(t, [523, 659, 784, 1046], 0.07, 0.14, { type: 'triangle', vol: 0.09 }),
  fanfare(t) { notes(t, [523, 659, 784], 0.11, 0.16, { type: 'triangle', vol: 0.11 }); for (const f of [1046, 1318]) tone(f, t + 0.34, 0.6, { vol: 0.09 }); },
  reveal(t) { noise(t, 0.6, { vol: 0.08, freq: 800, slide: 4000, q: 0.6 }); notes(t + 0.1, [660, 880, 1100, 1320], 0.07, 0.2, { vol: 0.06 }); },
  turn: (t) => { tone(880, t, 0.5, { vol: 0.09 }); tone(1318.5, t + 0.09, 0.55, { vol: 0.07 }); },
  star: (t) => { tone(1318.5, t, 0.35, { vol: 0.1 }); tone(1760, t + 0.07, 0.45, { vol: 0.09 }); },
  win(t) {
    notes(t, [523, 659, 784, 1046, 784, 1046], 0.13, 0.2, { type: 'triangle', vol: 0.12 });
    for (const f of [523, 659, 784, 1046, 1318]) tone(f, t + 0.8, 1.3, { vol: 0.08 });
  },
  lose: (t) => notes(t, [392, 349, 311, 262], 0.22, 0.4, { type: 'triangle', vol: 0.1 }),
};

export function sfx(name) {
  if (!getSetting('sound', true) || !SOUNDS[name]) return;
  try {
    if (audio()) SOUNDS[name](ctx.currentTime + 0.01);
  } catch { /* צליל שנכשל לא עוצר את המשחק */ }
}

// רחש ים שקט ברקע: רעש מסונן שעולה ויורד לאט, כמו גלים
export function syncAmbient() {
  const want = getSetting('sound', true) && getSetting('ambient', true) && !document.hidden;
  if (!want) {
    if (sea) { try { sea.src.stop(); sea.lfo.stop(); } catch { /* כבר נעצר */ } sea = null; }
    return;
  }
  if (sea || !ctx || ctx.state !== 'running') return;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  const lfo = ctx.createOscillator(), depth = ctx.createGain();
  src.buffer = noiseBuf; src.loop = true;
  f.type = 'lowpass'; f.frequency.value = 520;
  g.gain.value = 0.045;
  lfo.frequency.value = 0.11; depth.gain.value = 0.03;
  lfo.connect(depth).connect(g.gain);
  src.connect(f).connect(g).connect(out);
  src.start(); lfo.start();
  sea = { src, lfo };
}

// הדפדפן מרשה צליל רק אחרי נגיעה ראשונה במסך
export function initSound() {
  addEventListener('pointerdown', () => {
    if (!getSetting('sound', true)) return;
    const c = audio();
    if (c?.state === 'running') syncAmbient(); else c?.resume().then(syncAmbient).catch(() => {});
  }, { passive: true });
  document.addEventListener('visibilitychange', syncAmbient);
  // לחיצה על כל כפתור משמיעה נקישה קטנה
  addEventListener('click', (e) => { if (e.target.closest?.('button')) sfx('click'); }, { passive: true });
}
