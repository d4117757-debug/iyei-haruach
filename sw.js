// שומר את כל קבצי המשחק בטאבלט. בכל עדכון של המשחק מעלים את המספר כאן.
const VERSION = 'iyei-haruach-0.1.5';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'ui/style.css', 'ui/app.js', 'ui/board-view.js', 'ui/dialogs.js', 'ui/game-screen.js', 'ui/paint.js', 'ui/pieces.js', 'ui/storage.js',
  'text/he.js', 'ai/ai.js', 'scenarios/index.js', 'scenarios/first-voyage.js', 'scenarios/scattered-isles.js', 'scenarios/gold-coast.js',
  'engine/board.js', 'engine/engine.js', 'engine/helpers.js', 'engine/hexgrid.js', 'engine/network.js', 'engine/rng.js',
  'engine/rules/base.js', 'engine/rules/sea.js', 'engine/rules/dev.js', 'engine/rules/trade.js',
  'assets/icons/icon-192.png', 'assets/icons/icon-512.png',
  'assets/art/terrain/forest.jpg', 'assets/art/terrain/hills.jpg', 'assets/art/terrain/pasture.jpg', 'assets/art/terrain/fields.jpg',
  'assets/art/terrain/mountains.jpg', 'assets/art/terrain/desert.jpg', 'assets/art/terrain/gold.jpg', 'assets/art/title.jpg',
  'assets/art/settlement.png', 'assets/art/city.png', 'assets/art/road.png', 'assets/art/robber.png', 'assets/art/bank.png',
  'assets/art/res-wood.png', 'assets/art/res-brick.png', 'assets/art/res-wool.png', 'assets/art/res-grain.png', 'assets/art/res-ore.png',
  'assets/fonts/suez-one-hebrew-400-normal.woff2', 'assets/fonts/suez-one-latin-400-normal.woff2',
  'assets/fonts/assistant-hebrew-400-normal.woff2', 'assets/fonts/assistant-latin-400-normal.woff2',
  'assets/fonts/assistant-hebrew-700-normal.woff2', 'assets/fonts/assistant-latin-700-normal.woff2',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('iyei-haruach') && k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) ?? fetch(e.request)));
});
