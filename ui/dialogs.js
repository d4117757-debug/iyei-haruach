// חלונות קופצים
import { RESOURCES } from '../engine/board.js';
import { sumOf } from '../engine/helpers.js';
import { T } from '../text/he.js';
import { resIcon, stars3 } from './pieces.js';
import { getSetting, setSetting } from './storage.js';
import { syncAmbient } from './sound.js';

export function openDialog(html, { closable = false, wide = false } = {}) {
  const el = document.createElement('div');
  el.className = 'veil';
  el.innerHTML = `<div class="dialog${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  document.getElementById('app').append(el);
  const close = () => el.remove();
  if (closable) el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-close]')) close(); });
  return { el, close, $: (q) => el.querySelector(q), $$: (q) => [...el.querySelectorAll(q)] };
}

// בחירת n קלפים: להחזרה לבנק או מזהב. max = כמה מותר מכל סוג
export function pickBag(title, n, max, onDone) {
  const bag = Object.fromEntries(RESOURCES.map((r) => [r, 0]));
  const d = openDialog(`<h2>${title}</h2><div class="steppers">${RESOURCES.map((r) => `
    <div class="stepper" data-r="${r}"><button class="step" data-d="1" aria-label="עוד ${T.res[r]}">+</button>
    <div class="card big">${resIcon(r)}<b>0</b><span>${T.res[r]}</span></div>
    <button class="step" data-d="-1" aria-label="פחות ${T.res[r]}">−</button></div>`).join('')}</div>
    <div class="row"><button class="btn main" data-ok></button></div>`);
  const draw = () => {
    const sum = sumOf(bag);
    for (const el of d.$$('.stepper')) {
      const { r } = el.dataset;
      el.querySelector('b').textContent = bag[r];
      el.querySelector('.card').classList.toggle('zero', !bag[r]);
      el.querySelector('[data-d="1"]').disabled = sum >= n || bag[r] >= max[r];
      el.querySelector('[data-d="-1"]').disabled = !bag[r];
    }
    d.$('[data-ok]').disabled = sum !== n;
    d.$('[data-ok]').textContent = `${T.ok} (${sum} מתוך ${n})`;
  };
  d.el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.d) { bag[b.closest('.stepper').dataset.r] += +b.dataset.d; draw(); return; }
    d.close();
    onDone(bag);
  });
  draw();
  return d;
}

// מסחר: החלפה בבנק, ואם יש יריב גם הצעת עסקה. rival = { name, left } או null
export function tradeDialog(state, p, rate, rival, { onBank, onOffer }) {
  const mine = state.players[p].res;
  let tab = 'bank', give = null, get = null;
  const bags = { give: Object.fromEntries(RESOURCES.map((r) => [r, 0])), get: Object.fromEntries(RESOURCES.map((r) => [r, 0])) };
  const cards = (side) => RESOURCES.map((r) => `<button class="card big pick" data-side="${side}" data-r="${r}">${resIcon(r)}
    ${side === 'give' ? `<b>${mine[r]}</b><small>${T.bankRate(rate(r))}</small>` : `<span>${T.res[r]}</span>`}</button>`).join('');
  const steppers = (side) => `<div class="steppers small">${RESOURCES.map((r) => `
    <div class="stepper" data-bag="${side}" data-r="${r}"><button class="step" data-d="1" aria-label="עוד ${T.res[r]}">+</button>
    <div class="card big">${resIcon(r)}<b>0</b></div>
    <button class="step" data-d="-1" aria-label="פחות ${T.res[r]}">−</button></div>`).join('')}</div>`;
  const d = openDialog(`<h2>${T.tradeTitle}</h2>
    ${rival ? `<div class="tabs"><button class="tab" data-tab="bank">${T.tabBank}</button><button class="tab" data-tab="rival">${rival.name ? T.tabRival(rival.name) : T.tabRivals}</button></div>` : ''}
    <div data-pane="bank"><h3>${T.bankGive}</h3><div class="cards">${cards('give')}</div>
      <h3>${T.get}</h3><div class="cards">${cards('get')}</div></div>
    ${rival ? `<div data-pane="rival"><h3>${T.iGive}</h3>${steppers('give')}<h3>${T.iGet}</h3>${steppers('get')}
      <p class="tradenote">${rival.left > 0 ? T.offersLeft(rival.left) : T.noOffers}</p></div>` : ''}
    <div class="row"><button class="btn" data-close>${T.cancel}</button><button class="btn main" data-ok></button></div>`, { closable: true });
  const draw = () => {
    for (const b of d.$$('.tab')) b.classList.toggle('on', b.dataset.tab === tab);
    for (const el of d.$$('[data-pane]')) el.hidden = el.dataset.pane !== tab;
    for (const b of d.$$('.pick')) {
      const { side, r } = b.dataset;
      b.disabled = side === 'give' ? mine[r] < rate(r) : r === give || state.bank[r] < 1;
      b.classList.toggle('on', r === (side === 'give' ? give : get));
    }
    for (const el of d.$$('.stepper')) {
      const { bag, r } = el.dataset;
      const other = bag === 'give' ? 'get' : 'give';
      el.querySelector('b').textContent = bags[bag][r];
      el.querySelector('.card').classList.toggle('zero', !bags[bag][r]);
      el.querySelector('[data-d="1"]').disabled = bags[other][r] > 0 || bags[bag][r] >= (bag === 'give' ? mine[r] : 4);
      el.querySelector('[data-d="-1"]').disabled = !bags[bag][r];
    }
    const ok = d.$('[data-ok]');
    ok.textContent = tab === 'bank' ? T.doTrade : T.sendOffer;
    ok.disabled = tab === 'bank' ? !give || !get : !(rival.left > 0 && sumOf(bags.give) && sumOf(bags.get));
  };
  const clean = (bag) => Object.fromEntries(Object.entries(bag).filter(([, n]) => n > 0));
  d.el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.tab) tab = b.dataset.tab;
    if (b.dataset.side === 'give') { give = b.dataset.r; if (get === give) get = null; }
    if (b.dataset.side === 'get') get = b.dataset.r;
    if (b.dataset.d) { const el = b.closest('.stepper'); bags[el.dataset.bag][el.dataset.r] += +b.dataset.d; }
    if ('ok' in b.dataset) {
      d.close();
      if (tab === 'bank') onBank(give, get); else onOffer(clean(bags.give), clean(bags.get));
      return;
    }
    draw();
  });
  draw();
  return d;
}

// היריב מציע עסקה: מה הוא נותן ומה הוא מבקש. can = האם יש לשחקן את הקלפים
export function offerDialog(who, q, can, onAnswer) {
  const icons = (bag) => `<div class="cards">${Object.entries(bag).map(([r, n]) => `<div class="card big">${resIcon(r)}<b>${n}</b><span>${T.res[r]}</span></div>`).join('')}</div>`;
  const d = openDialog(`<h2>${T.offerTitle(who)}</h2>
    <div class="deal"><div><h3>${T.offerGives}</h3>${icons(q.give)}</div><div><h3>${T.offerWants}</h3>${icons(q.get)}</div></div>
    ${can ? '' : `<p class="tradenote">${T.cantPay}</p>`}
    <div class="row"><button class="btn" data-no>${T.decline}</button><button class="btn main" data-yes${can ? '' : ' disabled'}>${T.accept}</button></div>`);
  d.el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    d.close();
    onAnswer('yes' in b.dataset);
  });
  return d;
}

// קלפי פיתוח: קנייה והפעלה. can = { buy, play(card) }
export function devDialog(state, p, can, cost, { onBuy, onPlay }) {
  const hand = state.devHand[p];
  const kinds = Object.keys(T.devCard).filter((c) => hand.some((x) => x.card === c));
  const rows = kinds.map((c) => {
    const n = hand.filter((x) => x.card === c).length;
    const fresh = hand.filter((x) => x.card === c && x.turn >= state.turn).length;
    const note = fresh === n ? `<small>${T.devNew}</small>` : '';
    const btn = c === 'point' ? '' : `<button class="btn${can.play(c) ? ' main' : ''}" data-play="${c}"${can.play(c) ? '' : ' disabled'}>${T.devPlay}</button>`;
    return `<div class="devrow"><img class="devart" src="assets/art/dev-${c}.png" alt=""><div class="devname"><b>${T.devCard[c].name}</b>${n > 1 ? ` ×${n}` : ''}</div>
      <div class="devtext">${T.devCard[c].text}${note}</div>${btn}</div>`;
  }).join('');
  const costIcons = Object.entries(cost).map(([r, n]) => resIcon(r).repeat(n)).join('');
  const d = openDialog(`<h2>${T.devTitle}</h2><p class="devrule">${state.devPlayed === state.turn ? T.devOncePerTurn : T.devRule}</p>
    <div class="devlist">${rows || `<p>${T.devNone}</p>`}</div>
    <p class="devdeck">${T.devDeck(Object.values(state.deck).reduce((a, b) => a + b, 0))}</p>
    <div class="row"><button class="btn" data-close>${T.cancel}</button>
    <button class="btn main devbuy" data-buy${can.buy ? '' : ' disabled'}>${T.devBuy} <span class="cost">${costIcons}</span></button></div>`, { closable: true });
  d.el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if ('buy' in b.dataset) { d.close(); onBuy(); return; }
    const card = b.dataset.play;
    if (!card) return;
    d.close();
    if (card === 'monopoly') monopolyDialog(onPlay); else onPlay({ type: card });
  });
  return d;
}
function monopolyDialog(onPlay) {
  const d = openDialog(`<h2>${T.monopolyTitle}</h2><div class="cards">${RESOURCES.map((r) => `<button class="card big pick" data-r="${r}">${resIcon(r)}<span>${T.res[r]}</span></button>`).join('')}</div>`);
  d.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-r]');
    if (b) { d.close(); onPlay({ type: 'monopoly', res: b.dataset.r }); }
  });
  return d;
}

export const helpDialog = () => openDialog(`<h2>${T.menu.help}</h2>
  <dl class="help">${T.help.map(([h, t]) => `<div><dt>${h}</dt><dd>${t}</dd></div>`).join('')}</dl>
  <div class="row"><button class="btn main" data-close>${T.ok}</button></div>`, { closable: true, wide: true });

// ---------- הגדרות צליל ----------
const toggles = () => ['sound', 'ambient'].map((k) => `<button class="btn toggle${getSetting(k, true) ? ' main' : ''}" data-set="${k}">${T[k]}: ${getSetting(k, true) ? T.on : T.off}</button>`).join('');
export const soundRows = () => `<div class="col sets">${toggles()}</div>`;
// מחבר את כפתורי הצליל שבתוך חלון פתוח
export function bindSound(d) {
  d.el.addEventListener('click', (e) => {
    const k = e.target.closest('[data-set]')?.dataset.set;
    if (!k) return;
    setSetting(k, !getSetting(k, true));
    d.$('.sets').innerHTML = toggles();
    syncAmbient();
  });
}
export function soundDialog() {
  const d = openDialog(`<h2>${T.menu.settings}</h2>${soundRows()}<div class="row"><button class="btn main" data-close>${T.ok}</button></div>`, { closable: true });
  bindSound(d);
  return d;
}

// ---------- משחק חופשי: כמה יריבים ובאיזו רמה ----------
// opt = { max, rivals, level, target(n) }
export function newGameDialog(opt, onStart) {
  let { rivals, level } = opt;
  const d = openDialog(`<h2>${T.setupTitle}</h2>
    <h3>${T.rivalsCount}</h3><div class="row tight">${Array.from({ length: opt.max }, (_, i) => `<button class="btn pickbtn" data-n="${i + 1}">${i + 1}</button>`).join('')}</div>
    <div class="faces"></div>
    <h3>${T.levelTitle}</h3><div class="row tight">${Object.keys(T.level).map((l) => `<button class="btn pickbtn" data-level="${l}">${T.level[l]}</button>`).join('')}</div>
    <p class="tradenote" data-note></p>
    <div class="row"><button class="btn" data-close>${T.cancel}</button><button class="btn main" data-go>${T.menu.sail}</button></div>`, { closable: true });
  const draw = () => {
    for (const b of d.$$('[data-n]')) b.classList.toggle('main', +b.dataset.n === rivals);
    for (const b of d.$$('[data-level]')) b.classList.toggle('main', b.dataset.level === level);
    d.$('.faces').innerHTML = T.rivals.slice(0, rivals).map((n, i) => `<div><img class="face big" src="assets/art/face-${i + 1}.png" alt=""><small>${n}</small></div>`).join('');
    d.$('[data-note]').innerHTML = `${T.levelText[level]}<br>${T.targetLine(opt.target(rivals))}`;
  };
  d.el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.n) rivals = +b.dataset.n;
    if (b.dataset.level) level = b.dataset.level;
    if ('go' in b.dataset) { d.close(); onStart(rivals, level); return; }
    draw();
  });
  draw();
  return d;
}

// ---------- מסע המשימות: פתיחת שלב ----------
export const challengeList = (stage, got) => `<ul class="chal">${[T.challengeWin, ...stage.goals.map(T.challenge)].map((t, i) => `<li class="${got[i] ? 'got' : ''}">${stars3([got[i]])}<span>${t}</span></li>`).join('')}</ul>`;
export function stageDialog(stage, n, got, onStart) {
  const d = openDialog(`<h3>${T.stageNo(n)}</h3><h2>${T.stages[stage.id].name}</h2><p>${T.stages[stage.id].text}</p>
    <p class="tradenote">${T.scenarios[stage.scenarioId].name} · ${T.stageRivals(stage.rivals)}</p>
    <h3>${T.challenges}</h3>${challengeList(stage, got)}
    <div class="row"><button class="btn" data-close>${T.cancel}</button><button class="btn main" data-go>${T.menu.sail}</button></div>`, { closable: true });
  d.el.addEventListener('click', (e) => { if (e.target.closest('[data-go]')) { d.close(); onStart(); } });
  return d;
}

// ---------- אזהרה: משחק חדש מוחק את המשחק השמור ----------
export function savedDialog(name, round, { onKeep, onNew }) {
  const d = openDialog(`<h2>${T.savedTitle}</h2><p>${T.savedText(name, round)}</p>
    <div class="col"><button class="btn main" data-keep>${T.savedKeep}</button>
    <button class="btn" data-new>${T.savedNew}</button><button class="btn" data-close>${T.cancel}</button></div>`, { closable: true });
  d.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-keep]')) { d.close(); onKeep(); }
    else if (e.target.closest('[data-new]')) { d.close(); onNew(); }
  });
  return d;
}
