// Opens the app from a saved copy, so launching never waits for the network. Bump VERSION when you deploy changes:
// phones then fetch the new files in the background and switch over (see the end of js/app.js).
const VERSION = 'tt-v493';
const PICTURES = 'tt-pictures-7'; // kept from version to version; change the name when the pictures are redrawn
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/models.js', 'js/engine.js', 'js/maps.js', 'js/board.js', 'js/troops.js', 'js/looks.js', 'js/army.js', 'js/armies.js', 'js/game.js', 'js/tutorial.js', 'js/lesson.js', 'js/bug.js', 'js/stats.js', 'js/learn.js', 'js/oldrules.js', 'js/ring.js', 'js/net.js', 'js/config.js',
  'js/msg.js', 'js/trophies.js', 'js/leaders.js', 'js/avatar.js', 'js/carry.js', 'js/link.js', 'js/live.js', 'js/react.js', 'js/record.js', 'js/names.js', 'js/abilities.js', 'js/sfx.js', 'js/sounds.js', 'js/win-sounds.js', 'js/paint.js', 'js/layout.js', 'js/layout-flat.js', 'js/flow.js', 'js/glow.js', 'js/wind.js', 'js/lava.js', 'js/pitch.js', 'js/pool.js', 'js/show.js', 'js/replay.js', 'js/moves.js', 'js/bolt.js', 'js/ice.js', 'js/hair.js', 'js/carpet.js', 'js/rose.js', 'js/win.js', 'js/sparks.js', 'js/kraken.js', 'js/morph.js', 'js/icons.js', 'js/bot.js', 'js/bot-sim.js', 'js/bot-mind.js', 'js/bot-worker.js', 'js/bot-master.js', 'js/bot-eye.js', 'js/bot-net.js', 'js/bot-net-princess.js', 'js/review.js', 'js/review-mind.js', 'js/review-words.js', 'js/review-worker.js', 'js/weigh.js', 'js/coach.js', 'js/coach-tips.js',
  'assets/fonts/lilita-one-latin-400-normal.woff2', 'assets/fonts/nunito-latin-600-normal.woff2',
  'assets/fonts/nunito-latin-800-normal.woff2', 'assets/fonts/nunito-latin-900-normal.woff2',
  'assets/ui/chest-top.webp', 'assets/ui/chest-mid.webp', 'assets/ui/chest-box2.webp', 'assets/ui/hud-rim.webp', 'assets/ui/trophy.webp', 'assets/ui/ring.webp', 'assets/ui/deploy-lid.webp', 'assets/ui/deploy-plate2.webp', 'assets/ui/deploy-gem2.webp', 'assets/ui/ask-g.webp', 'assets/ui/ask-r.webp', 'assets/ui/ask-c.webp', 'assets/ui/ask-r2.webp', 'assets/ui/ask-c2.webp', 'assets/ui/ice.webp', 'assets/ui/gem-y.webp', 'assets/ui/gem-f.webp', 'assets/ui/gem-c.webp', 'assets/ui/ask-p.webp', 'assets/ui/gem-r.webp', 'assets/ui/gem-p.webp', 'assets/ui/slim.webp', 'assets/ui/draw-plate.webp', 'assets/ui/carved.webp', 'assets/ui/chain.webp', 'assets/ui/dust.webp', 'assets/ui/menu-wood.webp', 'assets/ui/menu-velvet.webp', 'assets/ui/menu-frame.webp', 'assets/ui/menu-night.webp', 'assets/ui/rim2.webp', 'assets/ui/mode-bot.webp', 'assets/ui/die.webp', 'assets/ui/cards2-red.webp', 'assets/ui/cards2-blue.webp', 'assets/ui/wear-red.webp', 'assets/ui/wear-blue.webp', 'assets/ui/card-board2.webp', 'assets/ui/level-cards.webp', 'assets/ui/level-wear.webp', 'assets/cards/robot4-purple-toon2.webp', 'assets/cards/capn-brown-toon2.webp', 'assets/ui/chip.webp', 'assets/ui/chip-big.webp', 'assets/sounds7.mp3', 'assets/ui/mode-msg.webp', 'assets/ui/mode-local.webp', 'assets/coin.webp', 'assets/ring-r.webp', 'assets/ring-b.webp', 'assets/badge-r.webp', 'assets/badge-b.webp', 'assets/badge-n.webp',
  'icons/toybox-192.png', 'icons/toybox-512.png', 'icons/toybox-180.png',
];
const LINKED = /\/(challenged?|result|move|over|turn|new|end)\.html$/; // the same page as index.html, with another preview in Messages
const LIVE = /\/assets\/(names|abilities|cast)\.json$/; // edited from inside the app, for everyone
const PICTURE = /\/assets\/.*\.(webp|png|jpg|woff2|mp3)$/;

self.addEventListener('install', (e) => {
  // ?v= gets past any copy of the previous version still held between here and the server
  const save = async (c, f) => { const res = await fetch(`${f}?v=${VERSION}`, { cache: 'reload' }); if (!res.ok) throw new Error(f); await c.put(f, res); };
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((f) => save(c, f)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== PICTURES).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'version') e.ports[0]?.postMessage(VERSION); }); // for Settings

const checked = new Set(); // pictures already compared with the server since this worker started
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const fresh = (cache) => {
    let stored;
    const net = fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      if (res.ok) { const copy = res.clone(); stored = caches.open(cache).then((c) => c.put(url.href, copy)); }
      return res;
    });
    e.waitUntil(net.then(() => stored).catch(() => {})); // stay awake until it is saved
    return net;
  };
  e.respondWith((async () => {
    const app = await caches.open(VERSION), saved = await app.match(LINKED.test(url.pathname) ? new URL('index.html', self.registration.scope).href : url.href, { ignoreSearch: true });
    if (LIVE.test(url.pathname)) { // newest first, but give up waiting after a moment
      const net = fresh(VERSION);
      if (!saved) return net;
      net.catch(() => {});
      return Promise.race([net.catch(() => saved), new Promise((r) => setTimeout(r, 150, saved))]);
    }
    if (saved) return saved;
    if (PICTURE.test(url.pathname)) { // saved copy now, checked for a newer one once the board has long been up (after a deploy every picture counts as newer)
      const pic = await (await caches.open(PICTURES)).match(url.href);
      if (!pic) { checked.add(url.href); return fresh(PICTURES); }
      if (!checked.has(url.href)) { checked.add(url.href); e.waitUntil(new Promise((r) => setTimeout(r, 12000)).then(() => fresh(PICTURES)).catch(() => checked.delete(url.href))); }
      return pic;
    }
    return fresh(VERSION);
  })());
});
