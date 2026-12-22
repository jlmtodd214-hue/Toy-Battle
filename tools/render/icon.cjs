// The app icon (icons/toybox-*.png): Roxy popping out of the toy chest.
//   python3 -m http.server 8765 &   then   node tools/render/icon.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } });
  await p.goto('http://localhost:8765/manifest.webmanifest');
  // u = one unit of the chest picture (1229 wide); the chest is a little narrower than the icon so its corners stay in view
  const W = 488, u = W / 1229, L = (512 - W) / 2, H = 449 * u, B = 26;
  await p.setContent(`<base href="http://localhost:8765/"><style>
    body { margin: 0; width: 512px; height: 512px; overflow: hidden; position: relative;
      background: radial-gradient(75% 70% at 50% 40%, #ffd874, #f0912a 55%, #a84a10 120%); }
    body::before { content: ''; position: absolute; inset: 0; background: url(assets/ui/menu-wood.webp) 50% 0 / 170% auto; opacity: .28; mix-blend-mode: multiply; }
    .box, .front { position: absolute; left: ${L}px; width: ${W}px; bottom: ${B}px; background: url(assets/ui/chest-box.webp) 0 100% / 100% ${H}px; }
    .box { height: ${H}px; filter: drop-shadow(0 10px 12px #0009); } .front { height: ${160 * u}px; }
    img { position: absolute; transform: translateX(-50%); filter: drop-shadow(0 6px 7px #2a0004aa); }
  </style><div class="box"></div>
  <img src="assets/cards/trex.webp" style="left:266px;bottom:28px;width:424px">
  <div class="front"></div>`);
  await p.waitForLoadState('networkidle');
  const png = (await p.screenshot()).toString('base64');
  for (const s of [512, 192, 180]) { // each size scaled from the big one
    await p.setViewportSize({ width: s, height: s });
    await p.setContent(`<style>body{margin:0}img{display:block;width:${s}px;height:${s}px}</style><img src="data:image/png;base64,${png}">`);
    await p.screenshot({ path: `icons/toybox-${s}.png` });
  }
  await b.close();
})();
