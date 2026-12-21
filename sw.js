// Offline cache for the app shell. Bump VERSION when you deploy changes.
const VERSION = 'tt-v193';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/engine.js', 'js/maps.js', 'js/board.js', 'js/troops.js', 'js/game.js',
  'js/bot.js', 'js/net.js', 'js/config.js', 'js/sfx.js', 'js/paint.js', 'js/layout.js', 'js/layout-flat.js', 'js/msg.js', 'js/names.js', 'js/looks.js', 'js/morph.js', 'js/abilities.js', 'assets/names.json', 'assets/abilities.json', 'assets/cast.json',
  'assets/ui/chest-top.webp', 'assets/ui/chest-mid.webp', 'assets/ui/chest-box.webp',
  'assets/ui/chest-pals.webp', 'assets/ui/chest-skully.webp', 'assets/ui/chest-robot.webp', 'assets/ui/chest-duck.webp',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first for our own files (so updates show up), cache as fallback.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Always revalidate with the server (skips the browser's 10-minute cache) so updates show up right away.
  e.respondWith(
    fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      const copy = res.clone();
      caches.open(VERSION).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
