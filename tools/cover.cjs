// The cover picture shown when the game's own link is shared (index.html): node tools/cover.cjs out.jpg [day|night]   (the toys, cut out of the drawings they were made from, are in tools/render/cover)
// Needs Playwright, and the repository served at http://localhost:8765/
const { chromium } = require('playwright');
const [out = 'cover.jpg', look = 'day'] = process.argv.slice(2);
// [picture, left, bottom, height]; back row first
const TOYS = [['xb-42-blue', 108, 124, 262], ['star-blue', 586, 112, 262], ['skully-red', 776, 104, 276], ['kwak-blue', -6, 6, 225], ['capn-blue', 204, 2, 300], ['jumbo-red', 752, -2, 268], ['hook-red', 934, 4, 300], ['roxy', 404, -8, 345]];
const SKY = { day: 'radial-gradient(75% 85% at 50% 38%, #fff6b8 0, #ffd45c 18%, #ff9d2e00 62%), repeating-conic-gradient(from 3deg at 50% 46%, #ffffff2e 0 7.5deg, #fff0 7.5deg 15deg), linear-gradient(#2f9bf0, #6cc7ff 60%, #a8e2ff)', night: 'radial-gradient(60% 70% at 50% 42%, #ffd97acc 0, #ff9a3c55 35%, #fff0 70%), repeating-conic-gradient(from 3deg at 50% 46%, #ffffff1c 0 7.5deg, #fff0 7.5deg 15deg), linear-gradient(#141650, #3a2a9a 55%, #7a49c9)' }[look];
const html = `<base href="http://localhost:8765/"><style>
@font-face { font-family: L; src: url(assets/fonts/lilita-one-latin-400-normal.woff2); }
body { margin: 0; } .c { position: relative; width: 1200px; height: 630px; overflow: hidden; background: ${SKY}; }
.c img { position: absolute; } .board { width: 1000px; left: 100px; top: -34px; filter: blur(1.6px) saturate(1.05) brightness(.97); }
.ground { position: absolute; inset: auto -60px -190px; height: 330px; border-radius: 50%; background: radial-gradient(60% 90% at 50% 0, #8edc4e, #4aa62f 60%, #2c7a22); box-shadow: inset 0 7px 0 #c6f58a, 0 -4px 22px #0b3a0c66; }
.toy { filter: drop-shadow(0 0 1px #1c0d04aa) drop-shadow(0 8px 7px #0006); } .sh { position: absolute; height: 26px; border-radius: 50%; background: #0b2f0a77; filter: blur(7px); }
h1 { isolation: isolate; position: absolute; left: 0; right: 0; top: 12px; margin: 0; text-align: center; font: 400 142px/1 L; letter-spacing: 1px; white-space: nowrap; }
h1 span { position: relative; display: inline-block; } h1 span::before { content: attr(data-t); position: absolute; left: 0; top: 0; z-index: -1; -webkit-text-stroke: 26px #3a1604; paint-order: stroke; text-shadow: 0 9px 0 #3a1604, 0 18px 18px #0009; stroke-linejoin: round; }
h1 i { font-style: normal; -webkit-background-clip: text; background-clip: text; color: transparent; } .a i { background: linear-gradient(#fff6b8 20%, #ffcf3f 52%, #f08c0a 88%); -webkit-background-clip: text; } .b i { background: linear-gradient(#fff 38%, #ffdfae 88%); -webkit-background-clip: text; }
</style><div class="c"><img class="board" src="assets/home/castle.webp"><div class="ground"></div>
${TOYS.map(([f, x, y, h]) => `<div class="sh" style="left:${x + h * .12}px;width:${h * .72}px;bottom:${y - 8}px"></div><img class="toy" src="tools/render/cover/${f}.webp" style="left:${x}px;bottom:${y}px;height:${h}px">`).join('')}
<h1><span class="a" data-t="Toybox"><i>Toybox</i></span> <span class="b" data-t="Tactics"><i>Tactics</i></span></h1></div>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('http://localhost:8765/manifest.webmanifest'); await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out, type: 'jpeg', quality: 88 }); await b.close();
})();
