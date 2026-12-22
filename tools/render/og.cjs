// The picture shown with a shared link (assets/og-chest.jpg, 1200 x 630), taken from the app's own home screen.
//   python3 -m http.server 8765 &   then   node tools/render/og.cjs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 430, height: 776 }, deviceScaleFactor: 3 });
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(1500); await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => { // keep the chest exactly as it is on the phone, set it in a wide card
    const chest = document.querySelector('.title-art'), w = chest.offsetWidth, card = document.createElement('div');
    card.id = 'og'; chest.querySelector('.logo').style.visibility = 'hidden';
    card.innerHTML = `<style>
      #og { position: fixed; z-index: 99999; left: 0; top: 0; width: 400px; height: 210px; overflow: hidden; color: #fff;
        background: radial-gradient(60% 80% at 68% 48%, #ffa84266, #0000 75%), linear-gradient(90deg, #0008, #0000 45%), url(assets/ui/menu-wood.webp) 50% 30% / 100% auto #2a1206; }
      #og .t { position: absolute; left: 17px; top: 40px; font: 400 41px/.98 'Lilita One'; filter: drop-shadow(0 2px 0 #5a2405) drop-shadow(0 3px 4px #000a); color: #ffcf45; }
      #og .t span { color: #fff1d8; display: block; }
      #og .m { position: absolute; left: 17px; top: 133px; padding: 7px 15px 8px; border-radius: 10px; font: 400 17px/1 'Lilita One'; text-shadow: 0 1px 1px #0007;
        background: linear-gradient(#62d066, #28a043); box-shadow: inset 0 1px 0 #fff7, 0 2.5px 0 #14672a, 0 5px 9px #0007; }
      #og .c { --u: calc(430px / 1229); position: absolute; left: 153px; top: 11px; width: ${w}px; transform-origin: 0 0; transform: scale(${246 / w}); }
      #og .title-art { margin: 0; }
    </style><div class="t">Toybox<span>Tactics</span></div><div class="m">Your move!</div><div class="c"></div>`;
    card.querySelector('.c').append(chest); document.body.append(card);
  });
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'assets/og-chest.jpg', type: 'jpeg', quality: 88, clip: { x: 0, y: 0, width: 400, height: 210 } });
  await b.close();
})();
