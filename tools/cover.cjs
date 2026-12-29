// The cover picture shown when the game's own link is shared (index.html): node tools/cover.cjs out.jpg [day|noon|clear|dusk|night|duel|storm|snow|lava|sea|sky|chest|plain]   (the toys, cut out of the drawings they were made from, are in tools/render/cover)
// Needs Playwright, and the repository served at http://localhost:8765/
const { chromium } = require('playwright');
const [out = 'cover.jpg', look = 'day'] = process.argv.slice(2);
// [picture, left, bottom, height]; back row first
const TOYS = [['xb-42-blue', 108, 124, 262], ['star-blue', 586, 112, 262], ['skully-red', 776, 104, 276], ['kwak-blue', -6, 6, 225], ['capn-blue', 204, 2, 300], ['jumbo-red', 752, -2, 268], ['hook-red', 934, 4, 300], ['roxy', 404, -8, 345]];
const RAYS = (c, at = '50% 46%') => `repeating-conic-gradient(from 3deg at ${at}, ${c} 0 7.5deg, #fff0 7.5deg 15deg)`;
const SPECKS = (deep) => Array.from({ length: 70 }, (_, i) => { const r = 3 + i * 7 % 5, at = (k) => Math.abs(Math.sin(i * k + 1) * 43758.5) % 1; return `<b style="position:absolute;left:${Math.round(at(12.99) * 1200)}px;top:${Math.round(at(78.23) * deep)}px;width:${r}px;height:${r}px;border-radius:50%;background:#fffd;filter:blur(${r > 5 ? 1 : .4}px)"></b>`; }).join(''); // snow or stars
const HILL = (hi, a, b, c) => `radial-gradient(60% 90% at 50% 0, ${a}, ${b} 60%, ${c}); box-shadow: inset 0 7px 0 ${hi}, 0 -4px 22px #0006`;
const GRASS = HILL('#c6f58a', '#8edc4e', '#4aa62f', '#2c7a22');
// Castle Field with a castle behind each army: trees, a hill, the castles on it. (light: a css filter over all of it)
const PIC = (n, x, y, w) => `<img src="tools/render/cover/${n}.webp" style="left:${x}px;top:${y}px;width:${w}px">`;
const FIELD = (light = 'none', hill = GRASS) => `<div style="position:absolute;inset:0;filter:${light}">${PIC('trees-left', -70, 148, 560)}${PIC('trees-right', 710, 148, 560)}
<div style="position:absolute;inset:345px -800px -300px;border-radius:50%;background:${hill}"></div>${PIC('castle-blue', 128, 158, 268)}${PIC('castle-red', 822, 158, 268)}</div>`;
const CLOUD = (x, y, w, o = 1) => `<img src="assets/home/castle-1.webp" style="left:${x}px;top:${y}px;width:${w}px;opacity:${o}">`;
// sky; ground; what stands between them: [picture, left, top, width, blur]; more
const { sky, ground, back = [], more = '' } = {
  day: { sky: `radial-gradient(75% 85% at 50% 38%, #fff6b8 0, #ffd45c 18%, #ff9d2e00 62%), ${RAYS('#ffffff2e')}, linear-gradient(#2f9bf0, #6cc7ff 60%, #a8e2ff)`, ground: HILL('#c6f58a', '#8edc4e', '#4aa62f', '#2c7a22'), back: [['home/castle', 100, -34, 1000, 1.6]] },
  noon: { sky: `radial-gradient(75% 85% at 50% 38%, #fff6b8 0, #ffd45c 18%, #ff9d2e00 62%), ${RAYS('#ffffff2e')}, linear-gradient(#2f9bf0, #6cc7ff 60%, #a8e2ff)`, ground: GRASS, more: FIELD() },
  clear: { sky: 'linear-gradient(#1689ea, #59bdfb 45%, #c9efff)', ground: GRASS, more: CLOUD(-50, 118, 250) + CLOUD(1000, 100, 260) + CLOUD(400, 190, 170, .9) + CLOUD(640, 175, 190, .9) + CLOUD(-20, -20, 170, .85) + CLOUD(1050, -26, 170, .85) + FIELD() },
  dusk: { sky: `radial-gradient(60% 75% at 50% 40%, #fff0a0 0, #ffb347 25%, #ff6a3d00 72%), ${RAYS('#ffe2a030')}, linear-gradient(#5b2a86, #d9486b 45%, #ff9a4a)`, ground: HILL('#ffe08a', '#a9c94a', '#5f8f2c', '#35601f'), more: FIELD('sepia(.3) saturate(1.3) hue-rotate(-8deg)') },
  night: { sky: `radial-gradient(45% 60% at 50% 34%, #cfe4ff99 0, #7fa8ff44 45%, #fff0 75%), ${RAYS('#ffffff12')}, linear-gradient(#0c1444, #24409a 55%, #4d78d6)`, ground: HILL('#8fd6a0', '#3f9a5c', '#22683f', '#123f2a'), more: SPECKS(270) + FIELD('brightness(.72) saturate(.95) hue-rotate(10deg)') },
  duel: { sky: `radial-gradient(34% 70% at 50% 45%, #fff8c8 0, #ffd34d 35%, #ffb02e00 100%), ${RAYS('#ffffff26')}, linear-gradient(90deg, #1555d8, #2f86f5 40%, #f0584a 60%, #c01c26)`, ground: GRASS, more: FIELD() },
  storm: { sky: `radial-gradient(55% 60% at 50% 45%, #ffe9a8 0, #ffb35a66 40%, #fff0 78%), ${RAYS('#ffffff18')}, linear-gradient(#27304f, #52608a 55%, #9aa3b8)`, ground: HILL('#b6e07a', '#6fb445', '#3a7f2c', '#205222'), more: CLOUD(-70, 100, 340, .5) + CLOUD(950, 90, 350, .5) + CLOUD(380, 175, 220, .4) + FIELD('contrast(1.06) brightness(.93)') },
  snow: { sky: '#1c2a7a url(assets/ui/menu-night.webp) 50% 21%/1200px auto', ground: HILL('#fff', '#f2f8ff', '#bcd2f5', '#7c93d2'), more: SPECKS(600) },
  lava: { sky: `radial-gradient(60% 70% at 50% 45%, #ffe27a 0, #ff8a2a 30%, #ff4a1a00 75%), ${RAYS('#ffb34a2e')}, linear-gradient(#4a1140, #a32a2c 55%, #ff7a2a)`, ground: HILL('#ffb347', '#6f4338', '#4a2a2a', '#2a1618'), back: [['home/jungle', 80, -92, 1040, 1.4]] },
  sea: { sky: `radial-gradient(50% 60% at 50% 30%, #fffbe0 0, #ffeaa055 35%, #fff0 70%), ${RAYS('#ffffff30')}, linear-gradient(#17a4ee, #6fd6ff 50%, #c9f4ff)`, ground: HILL('#fff3cf', '#ffe3a1', '#f0bd68', '#c98a3c'), back: [['home/lagoon', 60, -130, 1080, 1.2], ['home/lagoon-1', 60 + 10.8 * 13.87, -130 + 10.04 * 33.01, 10.8 * 23.59, 1.2], ['home/lagoon-2', 60 + 10.8 * 64.4, -130 + 10.04 * 32.22, 10.8 * 22.66, 1.2]] },
  sky: { sky: `radial-gradient(60% 70% at 50% 45%, #fff8d8 0, #ffd6ec 35%, #fff0 75%), ${RAYS('#ffffff38')}, linear-gradient(#6a7cf2, #b79cf5 50%, #ffd0e6)`, ground: HILL('#fff', '#ffffff', '#e6ddff', '#b3a5ec'), back: [['home/sky', 80, -105, 1040, 1.2], ['home/sky-3', 30, 165, 165, .8], ['home/sky-4', 1010, 140, 165, .8]] },
  chest: { sky: `radial-gradient(60% 75% at 50% 48%, #ffdf8acc 0, #ffb04a55 40%, #fff0 75%), linear-gradient(#0000, #0006), url(assets/ui/menu-wood.webp) 0 0/960px 150px, #6b3a18`, ground: HILL('#ff8d86', '#c5262f', '#8f1620', '#560a12') },
  plain: { sky: `radial-gradient(55% 75% at 50% 52%, #fff3a8 0, #ffc93a 28%, #ff8f1f00 75%), ${RAYS('#ffffff26', '50% 55%')}, linear-gradient(#5a1fb8, #8c3be0 55%, #c25cf0)`, ground: HILL('#d9a4ff', '#8a3fe0', '#5c22ae', '#3a1078') },
}[look];
const html = `<base href="http://localhost:8765/"><style>
@font-face { font-family: L; src: url(assets/fonts/lilita-one-latin-400-normal.woff2); }
body { margin: 0; } .c { position: relative; width: 1200px; height: 630px; overflow: hidden; background: ${sky}; }
.c img { position: absolute; } .board { filter: saturate(1.05) brightness(.97); }
.ground { position: absolute; inset: auto -60px -190px; height: 330px; border-radius: 50%; background: ${ground}; }
.toys { position: absolute; inset: 0; transform-origin: 50% 100%; } .toy { filter: drop-shadow(0 0 1px #1c0d04aa) drop-shadow(0 8px 7px #0006); } .sh { position: absolute; height: 26px; border-radius: 50%; background: #0b2f0a77; filter: blur(7px); }
h1 { isolation: isolate; position: absolute; left: 0; right: 0; top: 12px; margin: 0; text-align: center; font: 400 142px/1 L; letter-spacing: 1px; white-space: nowrap; }
h1 span { position: relative; display: inline-block; } h1 span::before { content: attr(data-t); position: absolute; left: 0; top: 0; z-index: -1; -webkit-text-stroke: 26px #3a1604; paint-order: stroke; text-shadow: 0 9px 0 #3a1604, 0 18px 18px #0009; stroke-linejoin: round; }
h1 i { font-style: normal; -webkit-background-clip: text; background-clip: text; color: transparent; } .a i { background: linear-gradient(#fff6b8 20%, #ffcf3f 52%, #f08c0a 88%); -webkit-background-clip: text; } .b i { background: linear-gradient(#fff 38%, #ffdfae 88%); -webkit-background-clip: text; }
</style><div class="c">${more}${back.map(([f, x, y, w, blur]) => `<img class="board" src="assets/${f}.webp" style="left:${x}px;top:${y}px;width:${w}px;filter:blur(${blur}px) saturate(1.05) brightness(.97)">`).join('')}<div class="ground"></div>
<div class="toys" style="${more.includes('castle-red') ? 'transform:scale(.93)' : ''}">${TOYS.map(([f, x, y, h]) => `<div class="sh" style="left:${x + h * .12}px;width:${h * .72}px;bottom:${y - 8}px"></div><img class="toy" src="tools/render/cover/${f}.webp" style="left:${x}px;bottom:${y}px;height:${h}px">`).join('')}</div>
<h1><span class="a" data-t="Toybox"><i>Toybox</i></span> <span class="b" data-t="Tactics"><i>Tactics</i></span></h1></div>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('http://localhost:8765/manifest.webmanifest'); await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out, type: 'jpeg', quality: 88 }); await b.close();
})();
