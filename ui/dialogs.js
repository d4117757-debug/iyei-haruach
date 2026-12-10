// חלונות קופצים
import { RESOURCES } from '../engine/board.js';
import { sumOf } from '../engine/helpers.js';
import { T } from '../text/he.js';
import { resIcon } from './pieces.js';

export function openDialog(html, { closable = false } = {}) {
  const el = document.createElement('div');
  el.className = 'veil';
  el.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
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

export function bankDialog(state, p, rate, onTrade) {
  let give = null, get = null;
  const cards = (side) => RESOURCES.map((r) => `<button class="card big pick" data-side="${side}" data-r="${r}">${resIcon(r)}
    ${side === 'give' ? `<b>${state.players[p].res[r]}</b>` : ''}<span>${T.res[r]}</span></button>`).join('');
  const d = openDialog(`<h2>${T.bankTitle}</h2><h3>${T.give}</h3><div class="cards">${cards('give')}</div>
    <h3>${T.get}</h3><div class="cards">${cards('get')}</div>
    <div class="row"><button class="btn" data-close>${T.cancel}</button><button class="btn main" data-ok>${T.doTrade}</button></div>`, { closable: true });
  const draw = () => {
    for (const b of d.$$('.pick')) {
      const { side, r } = b.dataset;
      b.disabled = side === 'give' ? state.players[p].res[r] < rate(r) : r === give || state.bank[r] < 1;
      b.classList.toggle('on', r === (side === 'give' ? give : get));
    }
    d.$('[data-ok]').disabled = !give || !get;
  };
  d.el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.side === 'give') { give = b.dataset.r; if (get === give) get = null; }
    if (b.dataset.side === 'get') get = b.dataset.r;
    if ('ok' in b.dataset) { d.close(); onTrade(give, get); return; }
    draw();
  });
  draw();
  return d;
}

export const helpDialog = () => openDialog(`<h2>${T.menu.help}</h2>
  <dl class="help">${T.help.map(([h, t]) => `<div><dt>${h}</dt><dd>${t}</dd></div>`).join('')}</dl>
  <div class="row"><button class="btn main" data-close>${T.ok}</button></div>`, { closable: true });
