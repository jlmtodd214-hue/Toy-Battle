// What a 2D board does when somebody wins, before the result shows. Each show lies partly under the toys and partly over
// them, is written in board units (1600 x 1600), and moves only opacity and transform. The game view starts it (celebrate).
import { lay, templeBeam } from './board.js';

const W = 1600, pc = (v) => `${+(v / W * 100).toFixed(3)}%`, RGB = { red: '255, 62, 70', blue: '44, 128, 255' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// The pictures a show needs, fetched while the game is played (or while a won game opens).
const ART = { clouds2d: ['clouds2d-bits', 'clouds2d-bow-r', 'clouds2d-bow-b'], fort2d: ['fort2d-dragon-r', 'fort2d-dragon-b', 'fort2d-dragon-shade', 'fort2d-banners', 'fort2d-fire'] };
const url = (name) => new URL(`assets/boards/${name}.webp`, document.baseURI).href;
const art = {};
export const winReady = (m) => art[m.id] ||= Promise.all((ART[m.id] || []).map((n) => { const im = new Image(); im.src = url(n); return im.decode().catch(() => {}); }));
export const hasWin = (m) => !!SHOWS[m.id] && !still();

// Returns { done, end }: done settles when the show is over, end() tidies up (also halfway, after a tap).
export function playWin(view, onBurst) {
  const air = document.createElement('div'), made = [], timers = [];
  const color = view.s.winner, flip = view.viewer === 'blue';
  view.root?.querySelectorAll('.winshow').forEach((el) => el.remove());
  air.className = 'flow winshow'; air.setAttribute('aria-hidden', 'true');
  air.style.setProperty('--c', RGB[color]); air.style.setProperty('--bits', `url(${new URL('assets/boards/clouds2d-bits.webp', document.baseURI).href})`);
  view.$('.bl-air').append(air); view.fitBoard();
  const calm = view.$('.bl-static'); calm.classList.add('calm'); // small scenery waits meanwhile, to leave the phone its strength
  const put = (host, cls, x, y, w, h) => { const el = document.createElement('div'); el.className = cls; el.style.cssText = `left:${pc(x - w / 2)};top:${pc(y - h / 2)};width:${pc(w)};height:${pc(h)}`; host.append(el); if (host !== air) made.push(el); return el; };
  // every movement is set out at the start, `at` ms into the show; nothing shows before its turn or after it
  const run = (el, frames, at, ms, easing = 'ease-out', fill = 'both') => el.animate(frames, { delay: at, duration: ms, easing, fill });
  const ms = SHOWS[view.m.id]({ view, m: view.m, flip, color, air, put, run, made, L: lay(view.m, flip).nodes, burst: (at) => timers.push(setTimeout(onBurst, at)) });
  const done = new Promise((r) => timers.push(setTimeout(r, ms)));
  return { done, end() { timers.forEach(clearTimeout); calm.classList.remove('calm'); air.remove(); made.forEach((el) => el.remove()); } };
}

// A burst of light at x, y: flash, two rings, turning rays, and sparks that fly out and sink. k = size.
function burstOfLight({ air, put, run }, x, y, at, k = 1, n = 30) {
  if (k > .7) run(put(air, 'rays', x, y, 1500 * k, 1500 * k), [{ transform: 'scale(.15) rotate(0)', opacity: 0 }, { transform: 'scale(.85) rotate(14deg)', opacity: .85, offset: .22 }, { transform: 'scale(1) rotate(34deg)', opacity: .6, offset: .65 }, { transform: 'scale(1.08) rotate(48deg)', opacity: 0 }], at, 2300, 'linear');
  run(put(air, 'flash', x, y, 900 * k, 900 * k), [{ transform: 'scale(.08)', opacity: 0 }, { transform: 'scale(.75)', opacity: 1, offset: .16 }, { transform: 'scale(.62)', opacity: .8, offset: .45 }, { transform: 'scale(.9)', opacity: 0 }], at - 60, 1500);
  for (const [d, s] of k > .7 ? [[0, 1], [230, .78]] : [[0, 1]]) run(put(air, 'ring', x, y, 1300 * k * s, 1300 * k * s), [{ transform: 'scale(.06)', opacity: 0 }, { opacity: 1, offset: .12 }, { transform: 'scale(1)', opacity: 0 }], at + d, 1150, 'cubic-bezier(.15,.6,.4,1)');
  for (let i = 0; i < n; i++) {
    const a = (i + Math.random() * .7) / n * 2 * Math.PI, r = (210 + Math.random() * 420) * k, star = i % 3 === 0, size = (star ? 110 : 34 + Math.random() * 30) * Math.max(k, .7), q = (v) => `${(v / size * 100).toFixed(0)}%`;
    const dx = Math.cos(a) * r, dy = Math.sin(a) * r * .8;
    run(put(air, `spark${star ? ' star' : ''}`, x, y, size, size), [{ transform: 'translate(0, 0) scale(.3)', opacity: 0, easing: 'cubic-bezier(.1,.7,.4,1)' }, { opacity: 1, offset: .08 }, { transform: `translate(${q(dx)}, ${q(dy)}) scale(1)`, opacity: 1, offset: .5, easing: 'cubic-bezier(.4,0,.8,.6)' }, { transform: `translate(${q(dx * 1.12)}, ${q(dy + 190 * k)}) scale(.35)`, opacity: 0 }], at + Math.random() * 120, 1700 + Math.random() * 600, 'linear');
  }
}

// Smooth keyframes through timed points [ms, x, y, scale, turn to add]; the flier looks where it is going.
function flight(pts, end, step = 50) {
  const n = pts.length, slope = (i, k) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; return (b[k] - a[k]) / (b[0] - a[0]); }, out = [];
  let i = 0, last = 0;
  for (let t = 0; t <= end; t += step) {
    while (i < n - 2 && t > pts[i + 1][0]) i++;
    const a = pts[i], b = pts[i + 1], d = b[0] - a[0], s = (t - a[0]) / d, s2 = s * s, s3 = s2 * s;
    const at = (k) => (2 * s3 - 3 * s2 + 1) * a[k] + (s3 - 2 * s2 + s) * d * slope(i, k) + (3 * s2 - 2 * s3) * b[k] + (s3 - s2) * d * slope(i + 1, k);
    const v = (k) => (6 * s2 - 6 * s) * (a[k] - b[k]) / d + (3 * s2 - 4 * s + 1) * slope(i, k) + (3 * s2 - 2 * s) * slope(i + 1, k);
    let r = Math.atan2(v(1), -v(2)) * 180 / Math.PI; while (r - last > 180) r -= 360; while (r - last < -180) r += 360; last = r;
    out.push({ t, x: at(1), y: at(2), k: at(3), r });
  }
  return out;
}

const SHOWS = {
  // Castle Field: a dragon in the winner's colour rises from their castle, breathes fire over the other one, and as the
  // smoke clears the winner's banners unroll there. One steady flight, on over the castle and away. Written for a winner at the near end.
  fort2d(c) {
    const { view, color, air, put, run, burst } = c, END = 5100, up = (color === 'blue') === (view.viewer === 'blue'), v = color[0];
    const P = (x, y) => (up ? [x, y] : [W - x, 1510 - y]), DW = 760, DH = DW * 1024 / 1536, FIRE = 1450, BANNER = 3250, AWAY = 4500;
    const path = flight([[0, 800, 1400, .32], [700, 742, 1150, .7], [1400, 712, 868, .94], [2100, 742, 578, 1], [2700, 812, 325, 1.02], [3300, 915, 70, 1.05], [3900, 1045, -190, 1.08], [4500, 1190, -455, 1.12]], AWAY);
    for (const p of path) if (p.t > FIRE - 100 && p.t < FIRE + 1050) p.r += 9 * Math.sin((p.t - FIRE + 100) / 1150 * 2 * Math.PI); // its head sweeps while it breathes
    const ground = document.createElement('div'); ground.className = 'flow winshow stays'; view.$('.bl-static').append(ground); view.fitBoard();
    // the flier and its shadow share the path; the shadow lies lower and further off the higher it flies
    const fly = (host, cls, w, h, dx, dy, fade) => { const el = put(host, cls, 800, 755, w, h); run(el, path.map((p) => { const [x, y] = P(p.x, p.y); return { transform: `translate(${((x + dx * p.k - 800) / w * 100).toFixed(2)}%, ${((y + dy * p.k - 755) / h * 100).toFixed(2)}%) rotate(${(p.r + (up ? 0 : 180)).toFixed(1)}deg) scale(${p.k.toFixed(3)})`, opacity: Math.min(1, p.t / 200) * fade }; }), 0, AWAY, 'linear'); return el; };
    fly(ground, 'drake-shade', DW * 432 / 384, DH * 288 / 256, 60, 105, .42);
    const flame = (cell, x, y, x2, y2, s1, s2, at, ms, peak, r) => { const el = put(air, 'puff', x, y, s2, s2), t = (q) => `translate(${((x2 - x) * q / s2 * 100).toFixed(0)}%, ${((y2 - y) * q / s2 * 100).toFixed(0)}%) rotate(${(r * q).toFixed(0)}deg)`; el.style.backgroundPosition = `${cell * 100 / 3}% 0`; run(el, [{ transform: `${t(0)} scale(${(s1 / s2).toFixed(2)})`, opacity: 0 }, { transform: `${t(cell < 2 ? .13 : .25)} scale(${(s1 / s2 * .75 + .25).toFixed(2)})`, opacity: peak, offset: cell < 2 ? .1 : .2 }, { transform: `${t(.8)} scale(.92)`, opacity: peak * .9, offset: .65 }, { transform: `${t(1)} scale(1)`, opacity: 0 }], at, ms, 'linear'); };
    const [cx, cy] = P(800, 121);
    run(put(air, 'glowfire', cx, cy + 10, 760, 620), [{ opacity: 0, transform: 'scale(.5)' }, { opacity: .95, transform: 'scale(1)', offset: .3 }, { opacity: .85, transform: 'scale(.94)', offset: .7 }, { opacity: 0, transform: 'scale(1.05)' }], FIRE + 200, 1350, 'linear');
    for (let i = 0; i < 27; i++) {
      const at = FIRE + i * 36, p = path[Math.round(at / 50)], a = p.r * Math.PI / 180, spread = (Math.random() - .5) * .2, go = Math.max(330, Math.min(500, p.y - 121 - 150)) + Math.random() * 90;
      const [x, y] = P(p.x + Math.sin(a) * 188, p.y - Math.cos(a) * 188), [x2, y2] = P(p.x + Math.sin(a + spread) * (215 + go), p.y - Math.cos(a + spread) * (215 + go));
      flame(i % 2, x, y, x2, y2, 60, 230 + Math.random() * 90, at, 560, .95, Math.random() * 120 - 60);
    }
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, x = cx + Math.cos(a) * 130, y = cy + 20 + Math.sin(a) * 90; flame(2 + i % 2, x, y, x + Math.cos(a) * 130, y - 90 + Math.sin(a) * 50, 120, 270 + Math.random() * 70, BANNER - 850 + i * 60, 1700, .85, 50 - Math.random() * 100); }
    for (let i = 0; i < 12; i++) { const a = Math.random() * 6.28, r = 150 + Math.random() * 230, s = 16 + Math.random() * 16; run(put(air, 'spark ember', cx, cy, s, s), [{ transform: 'translate(0, 0)', opacity: 0 }, { opacity: 1, offset: .12 }, { transform: `translate(${(Math.cos(a) * r / s * 100).toFixed(0)}%, ${((Math.sin(a) * r * .7 - 110) / s * 100).toFixed(0)}%) scale(.4)`, opacity: 0 }], FIRE + 300 + i * 70, 1100 + Math.random() * 500); }
    // the banners stay for a look at the board afterwards. Each is uncovered from the top while its picture stands still.
    const far = up, row = color === 'red' ? 0 : 1, hang = (cell, x, y, top, bottom, w, at, ms) => {
      const box = document.createElement('div'), cloth = document.createElement('u'), rod = put(ground, 'rod', x, y + top, w + 14, 15); box.className = 'banner'; box.style.cssText = `left:${pc(x - 100)};top:${pc(y - 100)};width:12.5%;height:12.5%`; cloth.style.backgroundPosition = `${cell * 100 / 6}% ${row * 100}%`; box.append(cloth); ground.insertBefore(box, rod);
      const e = 'cubic-bezier(.35,.1,.35,1)', hid = (100 - top) / 2; run(box, [{ transform: `translateY(-${hid}%)`, opacity: 1 }, { transform: 'none', opacity: 1 }], at, ms, e); run(cloth, [{ transform: `translateY(${hid}%)` }, { transform: 'none' }], at, ms, e);
      run(rod, [{ transform: 'none', opacity: 1, easing: e }, { transform: `translateY(${((bottom - top) / 15 * 100).toFixed(0)}%)`, opacity: 1, offset: .86 }, { transform: `translateY(${((bottom - top) / 15 * 100).toFixed(0)}%)`, opacity: 0 }], at, ms / .86, 'linear', 'forwards');
      if (at > 0) run(box, [{ visibility: 'hidden' }, { visibility: 'hidden' }], 0, at, 'linear', 'none');
    };
    const y0 = far ? 105 : 1385, k = far ? 0 : 3, s = far ? 445 : 1082;
    hang(k, far ? 796 : 798, y0, -72, 66, 150, BANNER, 700);
    for (const x of [711, 881]) hang(6, x, y0 + 42, -96, 92, 56, BANNER + 160, 800);
    hang(k + 1, 322, s, -50, 55, 84, BANNER + 380, 550); hang(k + 2, 1277, s, -50, 55, 84, BANNER + 380, 550);
    const drake = fly(air, 'drake', DW, DH, 0, 0, 1);
    for (const cls of ['wing', 'wing r', 'trunk']) { const u = document.createElement('u'); u.className = cls; u.style.backgroundImage = `url(${url(`fort2d-dragon-${v}`)})`; drake.append(u); if (cls === 'trunk') continue; const m = cls === 'wing' ? '' : 'scaleX(-1) '; u.animate([{ transform: `${m}rotate(4deg) scaleX(1)` }, { transform: `${m}rotate(-9deg) scaleX(.6)` }], { duration: 330, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }); }
    burst(BANNER + 100);
    return END;
  },

  // City of Clouds: the four temples fire their beams one after another towards the loser's castle, the light leaping from
  // one to the next; it bursts there, and the rainbow takes the winner's colour (and keeps it).
  clouds2d(c) {
    const { view, m, flip, color, air, put, run, made, L, burst } = c;
    const under = view.$('.city .beams'), sky = view.$('.city .sky'), castle = L[color === 'red' ? 'HB' : 'HR'], up = castle[1] < 800, gate = [castle[0], castle[1] - (up ? 10 : 25)];
    const temples = Object.keys(m.nodes).filter((n) => m.nodes[n].special).sort((a, b) => (up ? L[b][1] - L[a][1] : L[a][1] - L[b][1]));
    const STEP = 400, FIRST = 200, HIT = FIRST + STEP * 4 + 120, END = 4500;
    const veil = document.createElement('div'); veil.className = 'winveil'; under.prepend(veil); made.push(veil);
    run(veil, [{ opacity: 0 }, { opacity: .42, offset: .12 }, { opacity: .42, offset: .42 }, { opacity: .2, offset: .8 }, { opacity: 0 }], 0, END, 'linear');
    const bow = document.createElement('u'); bow.className = 'bow'; // the sky layer begins 560 above the board and is 2280 high
    bow.style.cssText = `left:${pc((flip ? 1229 - 617.5 : 617.5) * W / 1230 - 200)};top:0;width:25%;height:${(2240 / 2280 * 100).toFixed(3)}%;background-image:url(assets/boards/clouds2d-bow-${color[0]}.webp)`;
    sky.querySelector('.bow')?.remove(); sky.prepend(bow); run(bow, [{ opacity: 0 }, { opacity: 1 }], HIT, 900);
    temples.forEach((n, i) => {
      const at = FIRST + STEP * i, beam = templeBeam(m, flip, n), [x, y, k] = L[n], [x2, y2] = i < 3 ? [L[temples[i + 1]][0], L[temples[i + 1]][1] - 40] : gate;
      beam.classList.add('win'); beam.style.setProperty('--at', `${at}ms`); beam.style.setProperty('--c', RGB[color]); beam.querySelectorAll('u').forEach((u) => { u.style.animationDelay = `${at + 200 + parseFloat(u.style.animationDelay) * 700}ms`; });
      under.append(beam); made.push(beam);
      // a bolt with its head at the top; for a winner at the far end it flies downwards, turned round
      const h = 300 * k, w = 110 * k, y1 = y - 40, bolt = put(air, 'bolt', x, y1 + (up ? h * .38 : -h * .38), w, h), turn = up ? '' : ' rotate(180deg)', to = `translate(${((x2 - x) / w * 100).toFixed(1)}%, ${((y2 - y1) / h * 100).toFixed(1)}%)`;
      run(bolt, [{ transform: `translate(0, 0)${turn} scale(.6, .3)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: `${to}${turn} scale(1)`, opacity: 1, offset: .9 }, { transform: `${to}${turn} scale(1, .5)`, opacity: 0 }], at + 120, STEP + 40, 'cubic-bezier(.45,0,.7,1)');
    });
    burstOfLight(c, ...gate, HIT, up ? .85 : 1, 26); burst(HIT);
    [['L', 750], ['R', 1150]].forEach(([s, d]) => { const [x, y] = Object.keys(L).filter((n) => n[0] === s).map((n) => L[n]).sort((a, b) => Math.abs(a[1] - castle[1]) - Math.abs(b[1] - castle[1]))[1]; burstOfLight(c, x, y - 70, HIT + d, .42, 9); });
    return END;
  },
};
