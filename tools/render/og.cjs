// The pictures shown with a shared link (1200 x 630): assets/og-chest.jpg for a move (green), og-new.jpg (blue), og-over.jpg (red).
// The chest was taken from an older home screen, so the last two are the pictures of before (og-challenge, og-result,
// kept in assets) with their button painted over in its new colour.
//   python3 -m http.server 8765 &   then   node tools/render/og.cjs assets
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 210 }, deviceScaleFactor: 3 });
  await p.goto('http://localhost:8765/');
  for (const [from, to, label, face, edge] of [['challenge', 'new', 'New challenge!', '#5b9cf5, #2563c9', '#143a7c'], ['result', 'over', 'Game over!', '#f0605a, #c4282c', '#7c1216']]) {
    const pic = fs.readFileSync(`${process.argv[2]}/og-${from}.jpg`).toString('base64');
    await p.evaluate(async ([pic, label, face, edge]) => {
      document.body.innerHTML = `<div style="position:fixed;z-index:9;inset:0;background:url(data:image/jpeg;base64,${pic}) 0 0/400px 210px"><div style="position:absolute;left:17px;top:133px;padding:8px 11px 9px;border-radius:10px;color:#fff;font:400 15.5px/1 'Lilita One';text-shadow:0 1px 1px #0007;background:linear-gradient(${face});box-shadow:inset 0 1px 0 #fff7,0 2.5px 0 ${edge}">${label}</div></div>`;
      await document.fonts.load("17px 'Lilita One'"); await document.fonts.ready;
    }, [pic, label, face, edge]);
    await p.waitForTimeout(400); await p.screenshot({ path: `assets/og-${to}.jpg`, type: 'jpeg', quality: 92 });
  }
  await b.close();
})();
