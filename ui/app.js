// מעבר בין המסכים: פתיחה ← בחירת תרחיש ← משחק
import { createGame, topoOf } from '../engine/engine.js';
import { SCENARIOS } from '../scenarios/index.js';
import { T } from '../text/he.js';
import { paintTitle, landCanvas, loadTerrainArt } from './paint.js';
import { ship, COLORS } from './pieces.js';
import { helpDialog } from './dialogs.js';
import { gameScreen } from './game-screen.js';
import { loadGame } from './storage.js';

const root = document.getElementById('screen');
const PLAYERS = [{ name: T.me, color: 'red', kind: 'human' }, { name: T.rival, color: 'violet', kind: 'ai' }];

function home() {
  const saved = loadGame();
  root.innerHTML = `<section class="home"><canvas></canvas>
    <svg class="big-ship" viewBox="-60 -70 120 110">${ship(COLORS.red)}</svg>
    <div class="title"><h1>${T.title}</h1><p>${T.subtitle}</p>
      <div class="col">${saved ? `<button class="btn main" data-go="continue">${T.menu.continue}</button>` : ''}
      <button class="btn${saved ? '' : ' main'}" data-go="start">${T.menu.start}</button>
      <button class="btn" data-go="help">${T.menu.help}</button></div></div>
    <small class="draft">${T.draft}</small></section>`;
  paintTitle(root.querySelector('canvas'));
  root.querySelector('.home').addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (go === 'continue') play(saved);
    else if (go === 'start') scenarios();
    else if (go === 'help') helpDialog();
  });
}

function scenarios() {
  root.innerHTML = `<section class="pick-scenario"><h1>${T.chooseScenario}</h1><div class="list">${Object.values(SCENARIOS).map((s) => `
    <article><div class="map" data-map="${s.id}"></div><div class="info"><h2>${T.scenarios[s.id].name}</h2><p>${T.scenarios[s.id].text}</p>
    <ul><li>${T.goal(s.target)}</li><li>${T.islandBonus(s.islandBonus)}</li><li>${T.oneRival}</li></ul>
    <button class="btn main" data-sail="${s.id}">${T.menu.sail}</button></div></article>`).join('')}</div>
    <button class="btn" data-back>${T.menu.back}</button></section>`;
  for (const el of root.querySelectorAll('[data-map]')) {
    const demo = createGame({ scenarioId: el.dataset.map, players: PLAYERS, seed: 4 });
    el.append(landCanvas(demo, topoOf(demo), 0.5));
  }
  root.querySelector('section').addEventListener('click', (e) => {
    const id = e.target.closest('[data-sail]')?.dataset.sail;
    if (id) fresh(id);
    else if (e.target.closest('[data-back]')) home();
  });
}
const fresh = (scenarioId) => play(createGame({ scenarioId, players: PLAYERS }));
const play = (state) => gameScreen(root, state, { onHome: home, onAgain: () => fresh(state.scenarioId) });

document.title = T.title;
document.querySelector('.rotate').textContent = T.rotate;
await document.fonts.load('30px "Suez One"', 'א8').catch(() => {});
await loadTerrainArt();   // התמונות נטענות לפני שהלוח מצויר, כדי שכל אריח יצא עם תמונה
home();

// עבודה בלי אינטרנט. בזמן פיתוח במחשב זה כבוי, אלא אם מוסיפים ?sw לכתובת
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && (!local || location.search.includes('sw'))) navigator.serviceWorker.register('./sw.js');
