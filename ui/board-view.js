// תצוגת הלוח: קנבס לקרקע, ומעליו שכבות SVG למספרים, סימונים וכלים. כולל זום, גרירה ובחירת מקום.
import { topoOf } from '../engine/engine.js';
import { isLand } from '../engine/board.js';
import { bounds, landCanvas, px, waveTile, SQ, TOKEN_DY } from './paint.js';
import * as art from './pieces.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ms = (n) => (still ? 1 : n);
// מריץ הנפשה ומחכה לסופה, אבל לא לנצח: כשהמסך כבוי הדפדפן עוצר הנפשות, והמשחק חייב להמשיך
export function run(el, frames, duration, easing) {
  if (!el) return Promise.resolve();
  const a = el.animate(frames, { duration: ms(duration), easing });
  return Promise.race([a.finished.catch(() => {}), new Promise((r) => setTimeout(r, ms(duration) + 250))]).then(() => a.cancel());
}
const HIT = { vertex: 60, edge: 60, hex: 88 };
const MAX_ZOOM = 2.6;
let waves;

export class BoardView {
  constructor(el, insets) {
    this.el = el; this.insets = insets;
    this.targets = []; this.selected = null;
    this.zoom = 1; this.pan = { x: 0, y: 0 };
    el.innerHTML = '<div class="waves"></div><div class="world"><svg class="tokens"></svg><svg class="marks"></svg><svg class="pieces"></svg><svg class="top"></svg></div>';
    el.querySelector('.waves').style.backgroundImage = `url(${(waves ??= waveTile())})`;
    this.world = el.querySelector('.world');
    for (const k of ['tokens', 'marks', 'pieces', 'top']) this[k] = el.querySelector(`.${k}`);
    this.bindPointers();
    this.onResize = () => this.layout();
    addEventListener('resize', this.onResize);
  }
  destroy() { removeEventListener('resize', this.onResize); }

  setup(state) {
    this.topo = topoOf(state);
    const b = (this.b = bounds(state, this.topo));
    this.world.querySelector('canvas')?.remove();
    this.world.prepend(landCanvas(state, this.topo, 1.25));
    this.world.style.width = `${b.w}px`;
    this.world.style.height = `${b.h}px`;
    for (const s of [this.tokens, this.marks, this.pieces, this.top]) s.setAttribute('viewBox', `${b.x} ${b.y} ${b.w} ${b.h}`);
    this.tokens.innerHTML = this.ports(state) + Object.values(state.hexes).filter((h) => (isLand(h) && h.number) || h.terrain === 'fog').map((h) => {
      const p = this.pos('hex', h.id);
      return `<g data-hex="${h.id}" transform="translate(${p.x} ${p.y})"><g>${h.number ? art.token(h.number) : art.fogMark()}</g></g>`;
    }).join('');
    this.layout();
  }

  // נמלים: עיגול בים מול קטע החוף, ושני מזחים אל הצמתים שהנמל משרת
  ports(state) {
    return Object.entries(state.ports ?? {}).map(([id, port]) => {
      const e = this.topo.edges[id], sea = this.topo.hexes[port.sea], k = 0.56;
      const c = px({ x: e.x + (sea.x - e.x) * k, y: e.y + (sea.y - e.y) * k });
      const piers = [e.a, e.b].map((v) => {
        const p = px(this.topo.vertices[v]);
        const d = `x1="${c.x}" y1="${c.y}" x2="${c.x + (p.x - c.x) * 0.9}" y2="${c.y + (p.y - c.y) * 0.9}"`;
        return `<line ${d} stroke="#5f3c1f" stroke-width="9" stroke-linecap="round"/><line ${d} stroke="#a67c4e" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 9"/>`;
      }).join('');
      return `${piers}<g data-port="${id}" transform="translate(${c.x} ${c.y})">${art.port(port.kind)}</g>`;
    }).join('');
  }

  layout() {
    if (!this.b) return;
    const i = this.insets(), W = this.el.clientWidth, H = this.el.clientHeight;
    const w = W - i.left - i.right, h = H - i.top - i.bottom;
    this.fit = Math.min(w / this.b.w, h / this.b.h);
    this.center = { x: i.left + w / 2, y: i.top + h / 2 };
    this.place();
  }
  place() {
    const s = (this.scale = this.fit * this.zoom);
    const mx = (this.b.w * s) / 2, my = (this.b.h * s) / 2;
    const lim = this.zoom > 1 ? 0.85 : 0;
    this.pan.x = Math.max(-mx * lim, Math.min(mx * lim, this.pan.x));
    this.pan.y = Math.max(-my * lim, Math.min(my * lim, this.pan.y));
    this.origin = { x: this.center.x + this.pan.x - mx, y: this.center.y + this.pan.y - my };
    this.world.style.transform = `translate(${this.origin.x}px,${this.origin.y}px) scale(${s})`;
    if (this.selected) this.drawTop();
  }
  toWorld(x, y) {
    return { x: (x - this.origin.x) / this.scale + this.b.x, y: (y - this.origin.y) / this.scale + this.b.y };
  }
  toScreen(p) {
    const r = this.el.getBoundingClientRect();
    return { x: (p.x - this.b.x) * this.scale + this.origin.x + r.left, y: (p.y - this.b.y) * this.scale + this.origin.y + r.top };
  }
  pos(kind, id) {
    if (kind === 'hex') { const p = px(this.topo.hexes[id]); return { x: p.x, y: p.y + TOKEN_DY }; }
    return px((kind === 'vertex' ? this.topo.vertices : this.topo.edges)[id]);
  }

  // ---------- ציור הכלים ----------
  shape(type, color, id) {
    const col = art.COLORS[color];
    if (type !== 'road') return art[type](col);
    const e = this.topo.edges[id], m = px(e), a = px(this.topo.vertices[e.a]), b = px(this.topo.vertices[e.b]);
    return art.road(col, { x: a.x - m.x, y: a.y - m.y }, { x: b.x - m.x, y: b.y - m.y });
  }
  render(state) {
    const list = [];
    for (const [id, e] of Object.entries(state.edges)) {
      list.push({ id, ...this.pos('edge', id), z: e.type === 'road' ? -1000 : 0, svg: this.shape(e.type, state.players[e.p].color, id) });
    }
    for (const [id, v] of Object.entries(state.vertices)) {
      list.push({ id, ...this.pos('vertex', id), z: 2, svg: this.shape(v.type, state.players[v.p].color, id) });
    }
    if (state.robber) {
      const p = this.pos('hex', state.robber);
      list.push({ id: 'robber', x: p.x + 36, y: p.y + 6, z: 0, svg: art.robber() });
    }
    if (state.pirate) list.push({ id: 'pirate', ...this.pos('hex', state.pirate), z: 1, svg: art.pirate() });
    list.sort((a, b) => a.y + a.z - b.y - b.z);
    this.pieces.innerHTML = list.map((o) => `<g data-at="${o.id}" transform="translate(${o.x} ${o.y})"><g class="pc">${o.svg}</g></g>`).join('');
  }
  piece(id) { return this.pieces.querySelector(`[data-at="${id}"] > .pc`); }
  pop(id) {
    return run(this.piece(id), [
      { transform: 'translateY(-70px) scale(1.25)', opacity: 0 },
      { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.65 },
      { transform: 'translateY(-9px) scale(1.03)', offset: 0.8 },
      { transform: 'none' },
    ], 520, 'ease-out');
  }
  slide(id, kind, from, to) {
    const a = this.pos(kind, from), b = this.pos(kind, to);
    const dx = a.x - b.x, dy = a.y - b.y;
    return run(this.piece(id), [
      { transform: `translate(${dx}px,${dy}px)` },
      { transform: `translate(${dx / 2}px,${dy / 2 - 14}px) rotate(-5deg)` },
      { transform: 'none' },
    ], 900, 'ease-in-out');
  }
  flash(hexes) {
    for (const h of hexes) {
      this.tokens.querySelector(`[data-hex="${h}"] > g`)?.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.4)' }, { transform: 'scale(1)' }],
        { duration: ms(450), iterations: 2, easing: 'ease-in-out' });
    }
  }

  // ---------- סימון מקומות ובחירה ----------
  // targets: [{kind, id}], ghost(id) -> ציור לפני אישור, confirm: האם צריך הקשה שנייה לאישור
  setTargets(targets, { ghost = null, confirm = true, onPick = null, onSelect = null } = {}) {
    this.targets = targets.map((t) => ({ ...t, ...this.pos(t.kind, t.id) }));
    Object.assign(this, { ghost, confirm, onPick, onSelect, selected: null });
    this.top.innerHTML = '';
    this.marks.innerHTML = this.targets.map((t) => this.mark(t)).join('');
  }
  clearTargets() { this.setTargets([]); }
  mark(t) {
    if (t.kind === 'vertex') return `<ellipse cx="${t.x}" cy="${t.y}" rx="25" ry="21.5" class="mk"/>`;
    if (t.kind === 'hex') return `<ellipse cx="${t.x}" cy="${t.y}" rx="${t.small ? 30 : 46}" ry="${(t.small ? 30 : 46) * SQ}" class="mk${t.small ? ' sea' : ''}"/>`;
    const e = this.topo.edges[t.id], a = px(this.topo.vertices[e.a]), b = px(this.topo.vertices[e.b]), k = 0.24;
    const d = `x1="${a.x + (b.x - a.x) * k}" y1="${a.y + (b.y - a.y) * k}" x2="${b.x - (b.x - a.x) * k}" y2="${b.y - (b.y - a.y) * k}"`;
    return `<line ${d} class="mk-out"/><line ${d} class="mk-in"/>`;
  }
  drawTop() {
    const t = this.selected, k = 1 / this.scale;
    const below = this.toScreen(t).y < 150;
    this.ok = { x: t.x, y: t.y + (below ? 1 : -1) * (62 * k + 20), r: 27 * k };
    this.top.innerHTML = `${this.ghost ? `<g transform="translate(${t.x} ${t.y})" opacity=".85">${this.ghost(t.id)}</g>` : ''}
      <g transform="translate(${this.ok.x} ${this.ok.y}) scale(${k})"><circle r="26" class="ok"/><path d="M-11,1 L-3,10 L12,-9" class="ok-v"/></g>`;
  }
  tap(sx, sy) {
    if (!this.targets.length) return;
    const p = this.toWorld(sx, sy);
    const dist = (a) => Math.hypot(a.x - p.x, a.y - p.y);
    if (this.selected && dist(this.ok) <= this.ok.r * 1.2) { this.pick(this.selected); return; }
    let best = null;
    for (const t of this.targets) if (dist(t) <= HIT[t.kind] && (!best || dist(t) < dist(best))) best = t;
    if (!best) { this.selected = null; this.top.innerHTML = ''; return; }
    if (!this.confirm || this.selected === best) { this.pick(best); return; }
    this.selected = best;
    this.drawTop();
    this.onSelect?.();
  }
  pick(t) { const f = this.onPick; this.clearTargets(); f?.(t.id); }

  // ---------- מגע: הקשה, גרירה, צביטה ----------
  bindPointers() {
    const pts = new Map();
    let moved = false, start = null;
    const at = (e) => { const r = this.el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const read = () => {
      const a = [...pts.values()];
      return {
        c: { x: a.reduce((s, p) => s + p.x, 0) / a.length, y: a.reduce((s, p) => s + p.y, 0) / a.length },
        d: a.length > 1 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0,
      };
    };
    const begin = () => { start = { ...read(), pan: { ...this.pan }, zoom: this.zoom }; };
    this.el.addEventListener('pointerdown', (e) => {
      if (!pts.size) moved = false;
      pts.set(e.pointerId, at(e));
      try { this.el.setPointerCapture(e.pointerId); } catch { /* מגע שכבר הסתיים */ }
      if (pts.size > 1) moved = true;
      begin();
    });
    this.el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, at(e));
      const { c, d } = read();
      if (Math.hypot(c.x - start.c.x, c.y - start.c.y) > 12) moved = true;
      if (!moved) return;
      this.zoom = start.d ? Math.max(1, Math.min(MAX_ZOOM, (start.zoom * d) / start.d)) : start.zoom;
      const k = this.zoom / start.zoom;
      this.pan = {
        x: c.x - this.center.x - (start.c.x - this.center.x - start.pan.x) * k,
        y: c.y - this.center.y - (start.c.y - this.center.y - start.pan.y) * k,
      };
      this.place();
    });
    const up = (e) => {
      if (!pts.delete(e.pointerId)) return;
      if (!moved && e.type === 'pointerup') { const p = at(e); this.tap(p.x, p.y); }
      if (pts.size) begin();
    };
    this.el.addEventListener('pointerup', up);
    this.el.addEventListener('pointercancel', up);
    this.el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.max(1, Math.min(MAX_ZOOM, this.zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
      this.place();
    }, { passive: false });
  }
}
