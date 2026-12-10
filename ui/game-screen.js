// מסך המשחק: מחבר בין המנוע, הלוח, הכפתורים והיריב הממוחשב.
import { apply, actorOf, score, publicScore, pieceDef } from '../engine/engine.js';
import { RESOURCES } from '../engine/board.js';
import { canAfford, missing, handSize } from '../engine/helpers.js';
import { edgeSpots, settlementSpots } from '../engine/network.js';
import { setupStep, setupEdgeSpots, robberSpots, bankRate, inMain } from '../engine/rules/base.js';
import { movableShips, shipTargets } from '../engine/rules/sea.js';
import { hasTrade, offersLeftFor } from '../engine/rules/trade.js';
import { hasDev, canBuyDev, canPlayDev, freeTypes, devCount, DEV_COST, PLAYABLE } from '../engine/rules/dev.js';
import { chooseAction } from '../ai/ai.js';
import { T, bagText } from '../text/he.js';
import { BoardView, ms, run } from './board-view.js';
import { resIcon, pieceIcon, COLORS } from './pieces.js';
import { pickBag, tradeDialog, offerDialog, devDialog, openDialog, helpDialog } from './dialogs.js';
import { saveGame, clearSave } from './storage.js';

const BUILD = ['road', 'ship', 'settlement', 'city'];
const wait = (n) => new Promise((r) => setTimeout(r, ms(n)));
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const die = (n) => Array.from({ length: 9 }, (_, i) => `<i${PIPS[n].includes(i) ? ' class="on"' : ''}></i>`).join('');

export function gameScreen(root, first, { onHome, onAgain }) {
  let state = first, mode = null, moveFrom = null, busy = false, alive = true, dialog = null, toastTimer;
  const me = state.players.findIndex((p) => p.kind === 'human');
  const myColor = COLORS[state.players[me].color];
  const name = (p) => state.players[p].name;
  const dev = hasDev(state); // משחק שמור מגרסה ישנה ממשיך בלי קלפי פיתוח
  const trade = hasTrade(state); // וגם בלי נמלים ומסחר
  const rival = state.players.findIndex((p) => p.kind !== 'human');
  const TOOLS = [...BUILD, 'moveShip', 'bank', ...(dev ? ['dev'] : [])];
  const costOf = (t) => (t === 'dev' ? DEV_COST : pieceDef(state, t).cost);
  const costIcons = (t) => Object.entries(costOf(t)).map(([r, n]) => resIcon(r).repeat(n)).join('');
  const shown = (p) => (p === me ? score(state, p) : publicScore(state, p));
  const freeQueue = () => state.queue[0]?.kind === 'freeEdge' && state.queue[0].p === me;

  root.innerHTML = `<section class="game">
    <div class="board"></div>
    <header><button class="round" data-menu aria-label="תפריט">☰</button><div class="banner" role="status"></div></header>
    <aside class="players"></aside>
    <div class="dice"><div class="die">${die(3)}</div><div class="die">${die(4)}</div></div>
    <footer><div class="hand"></div>
      <div class="tools">${TOOLS.map((t) => `<button class="tool" data-tool="${t}">${pieceIcon(t, myColor)}
        <span>${T.piece[t] ?? (t === 'bank' && trade ? T.trade : T[t])}</span>${BUILD.includes(t) || t === 'dev' ? `<small>${costIcons(t)}</small>` : ''}${t === 'dev' ? '<b class="badge"></b>' : ''}</button>`).join('')}</div>
      <button class="btn main turn"></button></footer>
    <div class="toast" hidden></div></section>`;
  const $ = (q) => root.querySelector(q);
  const view = new BoardView($('.board'), () => ({ top: 52, bottom: 104, left: 8, right: $('.players').offsetWidth + 14 }));
  view.setup(state);

  const banner = (t) => { $('.banner').textContent = t; };
  const toast = (t, time = 3200) => {
    const el = $('.toast');
    el.textContent = t; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, time);
  };

  // ---------- ציור ----------
  function drawHud() {
    const actor = actorOf(state);
    $('.players').innerHTML = state.players.map((p) => `<div class="player${actor === p.id ? ' on' : ''}" data-p="${p.id}" style="--c:${COLORS[p.color]}">
      <div class="vp"><b>${shown(p.id)}</b><small>/${state.target}</small></div><div class="who">${p.name}</div>
      <div class="stats"><span>${T.cards}<b>${handSize(p)}</b></span>
      <span class="${state.longest.p === p.id ? 'star' : ''}">${T.route}<b>${state.longest.lens[p.id]}</b></span>
      <span>${T.isles}<b>${state.discovered[p.id].length}</b></span>${dev ? `
      <span class="${state.army === p.id ? 'star' : ''}">${T.knights}<b>${state.knights[p.id]}</b></span>
      <span>${T.devHeld}<b>${devCount(state, p.id)}</b></span>` : ''}</div></div>`).join('');
    $('.hand').innerHTML = RESOURCES.map((r) => {
      const n = state.players[me].res[r];
      return `<div class="card${n ? '' : ' zero'}" data-res="${r}">${resIcon(r)}<b>${n}</b><span>${T.res[r]}</span></div>`;
    }).join('');
    const mine = actor === me && !busy;
    for (const b of root.querySelectorAll('.tool')) {
      const t = b.dataset.tool;
      const ready = state.phase === 'setup' ? t === mode || setupTypes().includes(t)
        : freeQueue() ? freeTypes(state, me).includes(t) : whyNot(t) === null;
      b.classList.toggle('ready', mine && ready);
      b.classList.toggle('on', mode === t);
    }
    if (dev) $('.tool[data-tool="dev"] .badge').textContent = devCount(state, me) || '';
    const btn = $('.turn');
    btn.disabled = !mine || state.phase === 'setup' || state.phase === 'robber' || state.queue.length > 0;
    btn.textContent = !mine ? T.wait : state.phase === 'main' ? T.end : T.roll;
    btn.classList.toggle('pulse', mine && state.phase === 'roll');
  }

  const setupTypes = () => (state.phase === 'setup' && state.setup.at ? ['road', 'ship'].filter((t) => setupEdgeSpots(state, t).length) : []);
  function spotsFor(t) {
    if (state.phase === 'setup') return t === 'settlement' ? settlementSpots(state, me, { setup: true }) : setupEdgeSpots(state, t);
    if (t === 'road' || t === 'ship') return edgeSpots(state, me, t);
    if (t === 'settlement') return settlementSpots(state, me);
    return Object.keys(state.vertices).filter((v) => state.vertices[v].p === me && state.vertices[v].type === 'settlement');
  }
  const movable = () => movableShips(state, me).filter((e) => shipTargets(state, me, e).length);

  // null = אפשר. אחרת הסבר קצר למה לא
  const canPlayAny = () => PLAYABLE.some((c) => canPlayDev(state, me, c));
  function whyNot(t) {
    if (t === 'dev') return canBuyDev(state, me) || canPlayAny() ? null : T.no.dev;
    if (!inMain(state)) return T.no.rollFirst;
    const pl = state.players[me];
    if (t === 'moveShip') return movable().length ? null : T.no.ship;
    if (t === 'bank') {
      if (RESOURCES.some((r) => pl.res[r] >= bankRate(state, me, r))) return null;
      if (!trade) return T.no.bank;
      return handSize(pl) > 0 && offersLeftFor(state, me) > 0 ? null : T.no.trade;
    }
    const { cost } = pieceDef(state, t);
    if (!pl.left[t]) return T.no.left(T.piece[t]);
    if (!spotsFor(t).length) return T.no.spot[t];
    return canAfford(pl, cost) ? null : T.no.cost(bagText(missing(pl, cost)));
  }

  function offer(type, make = (at) => ({ type, at })) {
    const kind = type === 'road' || type === 'ship' ? 'edge' : 'vertex';
    view.setTargets(spotsFor(type).map((id) => ({ kind, id })), {
      ghost: (id) => view.shape(type, state.players[me].color, id),
      onSelect: () => banner(T.ask.confirm),
      onPick: (at) => act(make(at)),
    });
  }

  // ---------- מה מבקשים עכשיו מהשחקן ----------
  function prompt() {
    view.clearTargets();
    const q = state.queue[0];
    if (q) { if (q.kind !== 'freeEdge') mode = null; askQueue(q); }
    else if (state.phase === 'setup') askSetup();
    else if (state.phase === 'robber') {
      mode = null;
      banner(state.afterKnight ? T.ask.knight : T.ask.robber);
      view.setTargets(robberSpots(state).map((id) => ({ kind: 'hex', id })), {
        onSelect: () => banner(T.ask.confirm), onPick: (at) => act({ type: 'robber', at }),
      });
    } else if (state.phase === 'roll') { mode = null; banner(T.ask.roll); }
    else if (mode === 'moveShip') askMoveShip();
    else if (mode) { banner(T.ask[mode]); offer(mode); }
    else banner(T.ask.main);
    drawHud();
  }
  function askQueue(q) {
    banner(T.say.turn(name(state.current)));
    if (q.kind === 'freeEdge') {
      const types = freeTypes(state, me);
      if (!types.includes(mode)) [mode] = types;
      const piece = mode;
      banner(T.ask.freeEdge(q.n));
      offer(piece, (at) => ({ type: 'freeEdge', piece, at }));
    } else if (q.kind === 'trade') {
      dialog = offerDialog(name(q.from), q, canAfford(state.players[me], q.get), (accept) => act({ type: 'answer', accept }));
    } else if (q.kind === 'plenty') {
      dialog = pickBag(T.plentyTitle(q.n), q.n, state.bank, (bag) => act({ type: 'plentyPick', bag }));
    } else if (q.kind === 'steal') {
      dialog = openDialog(`<h2>${T.stealTitle}</h2><div class="row">${q.victims.map((v) => `<button class="btn main" data-v="${v}">${name(v)}</button>`).join('')}</div>`);
      dialog.el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-v]');
        if (b) { dialog.close(); act({ type: 'steal', victim: +b.dataset.v }); }
      });
    } else {
      const gold = q.kind === 'gold';
      dialog = pickBag(gold ? T.goldTitle(q.n) : T.discardTitle(q.n), q.n, gold ? state.bank : state.players[me].res,
        (bag) => act({ type: q.kind, bag }));
    }
  }
  function askSetup() {
    if (!state.setup.at) {
      mode = 'settlement';
      banner(setupStep(state).round === 1 ? T.ask.setup1 : T.ask.setup2);
    } else {
      const types = setupTypes();
      if (!types.includes(mode)) [mode] = types;
      banner(types.length > 1 ? T.ask.setupEdgeCoast : T.ask.setupEdge);
    }
    offer(mode);
  }
  function askMoveShip() {
    if (!moveFrom) {
      banner(T.ask.moveFrom);
      view.setTargets(movable().map((id) => ({ kind: 'edge', id })), { confirm: false, onPick: (id) => { moveFrom = id; prompt(); } });
      return;
    }
    const from = moveFrom;
    banner(T.ask.moveTo);
    view.setTargets(shipTargets(state, me, from).map((id) => ({ kind: 'edge', id })), {
      ghost: () => view.shape('ship', state.players[me].color),
      onSelect: () => banner(T.ask.confirm),
      onPick: (to) => act({ type: 'moveShip', from, to }),
    });
  }

  // ---------- הנפשות ----------
  async function rollDice(dice) {
    const els = [...root.querySelectorAll('.die')];
    for (const el of els) {
      el.animate([
        { transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(-60px,-74px) rotate(-250deg)' },
        { transform: 'translate(-12px,-10px) rotate(-520deg)' }, { transform: 'translate(0,0) rotate(-720deg)' },
      ], { duration: ms(900), easing: 'ease-out' });
    }
    for (let i = 0; i < 8; i++) {
      for (const el of els) el.innerHTML = die(1 + Math.floor(Math.random() * 6));
      await wait(95);
    }
    els.forEach((el, i) => { el.innerHTML = die(dice[i]); });
    await wait(350);
  }
  const middle = (el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; };
  async function fly(res, from, target) {
    const to = middle(target);
    const el = document.createElement('div');
    el.className = 'fly';
    el.innerHTML = resIcon(res);
    root.append(el);
    await run(el, [
      { transform: `translate(${from.x - 22}px,${from.y - 22}px) scale(.5)`, opacity: 0 },
      { transform: `translate(${from.x - 22}px,${from.y - 60}px) scale(1.2)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${to.x - 22}px,${to.y - 22}px) scale(.7)`, opacity: 0.9 },
    ], 950, 'ease-in-out');
    el.remove();
  }
  const seat = (p, res) => (p === me ? $(`.hand [data-res="${res}"]`) : $(`.player[data-p="${p}"]`));

  async function showProduction(ev) {
    const parts = ev.gains.map((g, p) => [p, bagText(g)]).filter(([, t]) => t);
    if (ev.number) view.flash(Object.values(state.hexes).filter((h) => h.number === ev.number && h.id !== state.robber).map((h) => h.id));
    if (ev.short.length) toast(T.say.short(ev.short.map((r) => T.res[r]).join(', ')));
    if (parts.length) banner(parts.map(([p, t]) => T.say.got(name(p), t)).join('  ·  '));
    else if (ev.number && !state.queue.length) banner(T.say.nothing(ev.number));
    await Promise.all(ev.from.flatMap((f) => Array.from({ length: f.n }, async (_, i) => {
      await wait(i * 140);
      if (alive) await fly(f.res, view.toScreen(view.pos('hex', f.hex)), seat(f.p, f.res));
    })));
    if (!alive) return;
    drawHud();
    await wait(parts.length ? 500 : 800);
  }

  async function play(ev) {
    const who = ev.p === undefined || ev.p === null ? '' : name(ev.p);
    switch (ev.type) {
      case 'rolled': await rollDice(ev.dice); if (alive) banner(T.say.rolled(who, ev.dice[0] + ev.dice[1])); break;
      case 'produced': await showProduction(ev); break;
      case 'built': banner(T.say.built(who, T.piece[ev.piece])); await view.pop(ev.at); break;
      case 'moved': banner(T.say.moved(who)); await view.slide(ev.to, 'edge', ev.from, ev.to); break;
      case 'robber': banner(T.say.robber(who)); await view.slide('robber', 'hex', ev.from, ev.to); break;
      case 'stolen':
        // בין שני יריבים לא מגלים איזה קלף נלקח
        if (ev.p === me) toast(T.say.stole(T.res[ev.res]));
        else if (ev.victim === me) toast(T.say.stolen(T.res[ev.res]));
        if (ev.p === me || ev.victim === me) await fly(ev.res, middle(seat(ev.victim, ev.res)), seat(ev.p, ev.res));
        break;
      case 'discarded': toast(T.say.discarded(who, ev.n)); await wait(500); break;
      case 'goldTaken': banner(T.say.got(who, bagText(ev.bag))); await wait(600); break;
      case 'traded': banner(T.say.traded(who, ev.n, T.res[ev.give], T.res[ev.get])); await wait(800); break;
      case 'island': toast(T.say.island(who, ev.bonus), 4200); await wait(900); break;
      case 'offered': banner(T.say.offered(who)); await wait(ev.p === me ? 300 : 700); break;
      case 'tradeRefused': toast(T.say.tradeRefused(who)); await wait(700); break;
      case 'tradeDone': banner(T.say.tradeDone(who, bagText(ev.give), bagText(ev.get))); drawHud(); await wait(1000); break;
      case 'devBought':
        banner(T.say.devBought(who));
        if (ev.p === me) toast(T.say.devGot(T.devCard[ev.card].name));
        await wait(600); break;
      case 'devPlayed': banner(T.say.devPlayed(who, T.devCard[ev.card].name)); await wait(800); break;
      case 'army': if (ev.p !== null) toast(T.say.army(who, ev.n), 4200); await wait(700); break;
      case 'plentyTaken': banner(T.say.got(who, bagText(ev.bag))); await wait(600); break;
      case 'monopoly': banner(T.say.monopoly(who, ev.n, T.res[ev.res])); await wait(900); break;
      case 'longest': toast(ev.p === null ? T.say.longestLost : T.say.longest(who, ev.len), 4200); await wait(700); break;
      case 'turn': banner(T.say.turn(who)); break;
      default:
    }
  }

  // ---------- לולאת המשחק ----------
  async function act(action) {
    if (busy || !alive) return;
    busy = true; mode = null; moveFrom = null;
    view.clearTargets();
    const result = apply(state, action);
    state = result.state;
    if (state.winner === null) saveGame(state); else clearSave();
    view.render(state);
    if (action.type === 'roll') $('.turn').disabled = true; else drawHud();
    for (const ev of result.events) {
      await play(ev);
      if (!alive) return;
    }
    busy = false;
    next();
  }
  function next() {
    drawHud();
    if (state.winner !== null) { finish(); return; }
    if (actorOf(state) === me) { prompt(); return; }
    setTimeout(() => { if (alive && !busy) act(chooseAction(state)); }, ms(650));
  }
  function finish() {
    const text = state.winner === me ? T.winMe : T.winRival(name(state.winner));
    banner(text);
    dialog = openDialog(`<h1>${text}</h1><h3>${T.finalScore}</h3>
      <table>${state.players.map((p) => `<tr><td>${p.name}</td><td><b>${score(state, p.id)}</b></td></tr>`).join('')}</table>
      <div class="row"><button class="btn" data-home>${T.menu.home}</button><button class="btn main" data-again>${T.again}</button></div>`);
    dialog.el.addEventListener('click', (e) => {
      if (e.target.closest('[data-home]')) leave(onHome);
      else if (e.target.closest('[data-again]')) leave(onAgain);
    });
  }
  function leave(then) {
    alive = false;
    dialog?.close();
    clearTimeout(toastTimer);
    view.destroy();
    then();
  }

  $('footer').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || busy || actorOf(state) !== me) return;
    if (freeQueue()) {
      if (freeTypes(state, me).includes(b.dataset.tool)) { mode = b.dataset.tool; prompt(); }
      return;
    }
    if (state.queue.length) return;
    if (b.classList.contains('turn')) { act({ type: state.phase === 'roll' ? 'roll' : 'end' }); return; }
    const t = b.dataset.tool;
    if (state.phase === 'setup') {
      if (setupTypes().includes(t)) { mode = t; offer(t); drawHud(); banner(T.ask[t]); }
      return;
    }
    if (state.phase === 'robber') return;
    // החלון של קלפי הפיתוח נפתח תמיד בתור שלך, גם רק כדי לראות את הקלפים
    if (t === 'dev') {
      mode = null; moveFrom = null;
      prompt();
      dialog = devDialog(state, me, { buy: canBuyDev(state, me), play: (c) => canPlayDev(state, me, c) }, DEV_COST, {
        onBuy: () => act({ type: 'buyDev' }), onPlay: (x) => act(x),
      });
      return;
    }
    const no = whyNot(t);
    if (no) { toast(no); return; }
    moveFrom = null;
    if (t === 'bank') {
      mode = null;
      prompt();
      dialog = tradeDialog(state, me, (r) => bankRate(state, me, r),
        trade && rival >= 0 ? { name: name(rival), left: offersLeftFor(state, me) } : null,
        { onBank: (give, get) => act({ type: 'bank', give, get }), onOffer: (give, get) => act({ type: 'offer', give, get }) });
      return;
    }
    mode = mode === t ? null : t;
    prompt();
  });
  $('[data-menu]').addEventListener('click', () => {
    const d = openDialog(`<h2>${T.title}</h2><div class="col"><button class="btn main" data-close>${T.menu.continue}</button>
      <button class="btn" data-help>${T.menu.help}</button><button class="btn" data-home>${T.menu.home}</button></div>`, { closable: true });
    d.el.addEventListener('click', (e) => {
      if (e.target.closest('[data-help]')) { d.close(); helpDialog(); }
      else if (e.target.closest('[data-home]')) { d.close(); leave(onHome); }
    });
  });

  if (state.dice) root.querySelectorAll('.die').forEach((el, i) => { el.innerHTML = die(state.dice[i]); });
  saveGame(state);
  view.render(state);
  drawHud();
  view.layout();
  next();
}
