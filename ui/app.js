// מעבר בין המסכים: פתיחה ← מסע המשימות או משחק חופשי ← משחק
import { createGame, topoOf, targetFor } from '../engine/engine.js';
import { SCENARIOS } from '../scenarios/index.js';
import { CAMPAIGN, stageById, roundsOf } from '../scenarios/campaign.js';
import { T } from '../text/he.js';
import { paintTitle, landCanvas, loadTerrainArt } from './paint.js';
import { ship, COLORS, stars3 } from './pieces.js';
import { helpDialog, newGameDialog, stageDialog, soundDialog, savedDialog } from './dialogs.js';
import { gameScreen } from './game-screen.js';
import { loadGame, loadProgress, getSetting, setSetting } from './storage.js';
import { initSound } from './sound.js';

const root = document.getElementById('screen');
const RIVAL_COLORS = ['violet', 'orange', 'teal'];
// השחקן ועוד יריב לכל רמה ברשימה
const crew = (levels) => [
  { name: T.me, color: 'red', kind: 'human' },
  ...levels.map((level, i) => ({ name: T.rivals[i], color: RIVAL_COLORS[i], kind: 'ai', level, face: `face-${i + 1}` })),
];
// מפה קטנה לתצוגה: אותה מפה בכל פעם, בלי להגריל משחק אמיתי
const preview = (id, scale) => {
  const demo = createGame({ scenarioId: id, players: crew(['normal']), seed: 4 });
  return landCanvas(demo, topoOf(demo), scale);
};

function home() {
  const saved = loadGame();
  root.innerHTML = `<section class="home"><canvas></canvas>
    <svg class="big-ship" viewBox="-60 -70 120 110">${ship(COLORS.red)}</svg>
    <div class="title"><h1>${T.title}</h1><p>${T.subtitle}</p>
      <div class="col">${saved ? `<button class="btn main" data-go="continue">${T.menu.continue}</button>` : ''}
      <button class="btn${saved ? '' : ' main'}" data-go="campaign">${T.menu.campaign}</button>
      <button class="btn" data-go="start">${T.menu.start}</button>
      <button class="btn" data-go="help">${T.menu.help}</button></div></div>
    <button class="round corner" data-go="sound" aria-label="${T.menu.settings}">♪</button>
    <small class="draft">${T.draft}</small></section>`;
  paintTitle(root.querySelector('canvas'));
  root.querySelector('.home').addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]')?.dataset.go;
    if (go === 'continue') play(saved);
    else if (go === 'campaign') campaign();
    else if (go === 'start') scenarios();
    else if (go === 'help') helpDialog();
    else if (go === 'sound') soundDialog();
  });
}

// יש רק משחק שמור אחד, ומשחק חדש מוחק אותו. לכן שואלים קודם, ומציעים גם להמשיך בשמור
function begin(start) {
  const saved = loadGame();
  if (!saved) { start(); return; }
  const name = T.stages[saved.stage]?.name ?? T.scenarios[saved.scenarioId].name;
  savedDialog(name, Math.max(1, roundsOf(saved)), { onKeep: () => play(saved), onNew: start });
}

// ---------- משחק חופשי ----------
function scenarios() {
  root.innerHTML = `<section class="pick-scenario"><h1>${T.chooseScenario}</h1><div class="list">${Object.values(SCENARIOS).map((s) => `
    <article><div class="map" data-map="${s.id}"></div><div class="info"><h2>${T.scenarios[s.id].name}</h2><p>${T.scenarios[s.id].text}</p>
    <ul><li>${T.playersRange(...s.players)}</li><li>${T.goal(s.target)}</li><li>${T.islandBonus(s.islandBonus)}</li></ul>
    <button class="btn main" data-sail="${s.id}">${T.menu.sail}</button></div></article>`).join('')}</div>
    <div class="dots">${Object.values(SCENARIOS).map((s, i) => `<button data-dot="${i}" aria-label="${T.scenarios[s.id].name}"></button>`).join('')}</div>
    <button class="btn" data-back>${T.menu.back}</button></section>`;
  for (const el of root.querySelectorAll('[data-map]')) el.append(preview(el.dataset.map, 0.5));
  // הנקודות מראות איזו מפה מוצגת עכשיו, ולחיצה על נקודה מביאה את המפה שלה לאמצע
  const list = root.querySelector('.list'), cards = [...list.children], dots = [...root.querySelectorAll('[data-dot]')];
  const mark = () => {
    const box = list.getBoundingClientRect(), mid = box.left + box.width / 2;
    const off = cards.map((c) => { const r = c.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - mid); });
    dots.forEach((b, i) => b.classList.toggle('on', off[i] === Math.min(...off)));
  };
  list.addEventListener('scroll', mark, { passive: true });
  mark();
  root.querySelector('section').addEventListener('click', (e) => {
    const id = e.target.closest('[data-sail]')?.dataset.sail;
    if (e.target.closest('[data-back]')) { home(); return; }
    const dot = e.target.closest('[data-dot]');
    if (dot) { cards[+dot.dataset.dot].scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); return; }
    if (!id) return;
    const s = SCENARIOS[id];
    const max = s.players[1] - 1;
    newGameDialog({
      max, rivals: Math.min(max, getSetting('rivals', 1)), level: getSetting('level', 'normal'),
      target: (n) => targetFor(s, n + 1),
    }, (rivals, level) => {
      setSetting('rivals', rivals); setSetting('level', level);
      begin(() => free(id, Array(rivals).fill(level)));
    });
  });
}
const free = (scenarioId, levels) => play(createGame({ scenarioId, players: crew(levels) }));

// ---------- מסע המשימות ----------
function campaign() {
  const done = loadProgress();
  const open = (i) => i === 0 || !!done[CAMPAIGN[i - 1].id]?.[0];
  const total = CAMPAIGN.reduce((sum, st) => sum + (done[st.id] ?? []).filter(Boolean).length, 0);
  root.innerHTML = `<section class="campaign"><header class="camp-head"><button class="btn" data-back>${T.menu.back}</button>
    <h1>${T.campaignTitle}</h1><div class="camp-total">${stars3([true])} ${T.starsTotal(total, CAMPAIGN.length * 3)}</div></header>
    <div class="stages">${CAMPAIGN.map((st, i) => `<button class="stage${open(i) ? '' : ' locked'}" data-stage="${st.id}"${open(i) ? '' : ' disabled'}>
      <span class="no">${i + 1}</span><div class="mini" data-map="${st.scenarioId}"></div>
      <b>${T.stages[st.id].name}</b><small>${open(i) ? T.stageRivals(st.rivals) : T.locked}</small>
      <span class="st">${stars3(done[st.id] ?? [false, false, false])}</span></button>`).join('')}</div></section>`;
  const maps = {};
  for (const el of root.querySelectorAll('[data-map]')) {
    const id = el.dataset.map;
    const cv = (maps[id] ??= preview(id, 0.22));
    const copy = document.createElement('canvas');
    copy.width = cv.width; copy.height = cv.height;
    copy.getContext('2d').drawImage(cv, 0, 0);
    el.append(copy);
  }
  root.querySelector('section').addEventListener('click', (e) => {
    if (e.target.closest('[data-back]')) { home(); return; }
    const st = stageById(e.target.closest('[data-stage]:not([disabled])')?.dataset.stage);
    if (st) stageDialog(st, CAMPAIGN.indexOf(st) + 1, done[st.id] ?? [false, false, false], () => begin(() => startStage(st)));
  });
}
const startStage = (st) => play(createGame({ scenarioId: st.scenarioId, players: crew(st.rivals), target: st.target ?? null, stage: st.id }));

function play(state) {
  const st = stageById(state.stage);
  const levels = state.players.filter((p) => p.kind !== 'human').map((p) => p.level ?? 'normal');
  const i = CAMPAIGN.indexOf(st);
  gameScreen(root, state, {
    onHome: home,
    onAgain: () => (st ? startStage(st) : free(state.scenarioId, levels)),
    onCampaign: st ? campaign : null,
    onNext: st && CAMPAIGN[i + 1] ? () => startStage(CAMPAIGN[i + 1]) : null,
  });
}

document.title = T.title;
document.querySelector('.rotate').textContent = T.rotate;
initSound();
await document.fonts.load('30px "Suez One"', 'א8').catch(() => {});
await loadTerrainArt();   // התמונות נטענות לפני שהלוח מצויר, כדי שכל אריח יצא עם תמונה
home();

// עבודה בלי אינטרנט. בזמן פיתוח במחשב זה כבוי, אלא אם מוסיפים ?sw לכתובת
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && (!local || location.search.includes('sw'))) navigator.serviceWorker.register('./sw.js');
