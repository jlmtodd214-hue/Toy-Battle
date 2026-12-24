// What a 2D board does when somebody wins, before the result shows. Each show lies partly under the toys and partly over
// them, is written in board units (1600 x 1600), and moves only opacity and transform. The game view starts it (celebrate).
import { lay, templeBeam } from './board.js';
import { playShow } from './show.js';

const W = 1600, pc = (v) => `${+(v / W * 100).toFixed(3)}%`, RGB = { red: '255, 62, 70', blue: '44, 128, 255' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// The pictures a show needs, fetched while the game is played (or while a won game opens).
const ART = { clouds2d: ['clouds2d-bits', 'clouds2d-bow-r', 'clouds2d-bow-b'], fort2d: ['fort2d-dragon-r', 'fort2d-dragon-b', 'fort2d-dragon-shade', 'fort2d-banners', 'fort2d-fire'],
  stadium2d: ['stadium2d-ride-red', 'stadium2d-ride-blue', 'stadium2d-catch2-red', 'stadium2d-catch2-blue', 'stadium2d-turn2-red', 'stadium2d-turn2-blue', 'clouds2d-bits'] };
const url = (name) => new URL(`assets/boards/${name}.webp`, document.baseURI).href;
const art = {};
export const winReady = (m) => art[m.id] ||= Promise.all((ART[m.id] || []).map((n) => { const im = new Image(); im.src = url(n); return im.decode().catch(() => {}); }));
export const hasWin = (m) => !!SHOWS[m.id] && !still();

// Returns { done, end }: done settles when the show is over, end() tidies up (also halfway, after a tap).
export function playWin(view, onBurst) {
  const air = document.createElement('div'), made = [], timers = [], last = [];
  const color = view.s.winner, flip = view.viewer === 'blue';
  view.root?.querySelectorAll('.winshow').forEach((el) => el.remove());
  air.className = 'flow winshow'; air.setAttribute('aria-hidden', 'true');
  air.style.setProperty('--c', RGB[color]); air.style.setProperty('--bits', `url(${new URL('assets/boards/clouds2d-bits.webp', document.baseURI).href})`);
  view.$('.bl-air').append(air); view.fitBoard();
  const calm = view.$('.bl-static'); calm.classList.add('calm'); // small scenery waits meanwhile, to leave the phone its strength
  const put = (host, cls, x, y, w, h) => { const el = document.createElement('div'); el.className = cls; el.style.cssText = `left:${pc(x - w / 2)};top:${pc(y - h / 2)};width:${pc(w)};height:${pc(h)}`; host.append(el); if (host !== air) made.push(el); return el; };
  // every movement is set out at the start, `at` ms into the show; nothing shows before its turn or after it
  const run = (el, frames, at, ms, easing = 'ease-out', fill = 'both') => { const a = el.animate(frames, { delay: at, duration: ms, easing, fill }); if (/^(spark|bit|ring|flash|rays)/.test(el.className)) a.onfinish = () => el.remove(); return a; }; // spent sparks and paper are cleared away
  const ms = SHOWS[view.m.id]({ view, m: view.m, flip, color, air, put, run, made, after: (f) => last.push(f), keep: (a) => last.push(() => a.cancel()), L: lay(view.m, flip).nodes, burst: (at) => timers.push(setTimeout(onBurst, at)) });
  const done = new Promise((r) => timers.push(setTimeout(r, ms)));
  return { done, end() { timers.forEach(clearTimeout); calm.classList.remove('calm'); air.remove(); made.forEach((el) => el.remove()); last.forEach((f) => f()); } };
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
  // Quidditch: the winner's rider chases the snitch over the pitch, just misses it once, then catches it in a burst of gold,
  // holds it up and flies a lap of honour. The crowd jumps as they pass, and all together at the catch. Red flies to the right, Blue to the left.
  stadium2d(c) {
    const { view, color, air, put, run, burst } = c, left = color === 'blue', X = (x) => (left ? W - x : x), CATCH = 2200, HIT = CATCH + 920, END = 7700, R = 300, rad = (r) => (r - 90) * Math.PI / 180, turn = (r) => Math.asin(Math.sin(rad(r))) * 180 / Math.PI * .34;
    view.stopShow?.(); c.after(() => { view.stopShow = view.root?.isConnected ? playShow(view.root) : null; });
    air.classList.add('pitch'); air.style.setProperty('--c', '255, 190, 40');
    const path = flight([[0, -190, 400, .62], [500, 50, 460, .68], [1000, 270, 680, .82], [1500, 480, 940, 1.02], [2000, 655, 1010, 1.12], [2500, 765, 900, 1.2], [3050, 822, 735, 1.28], [3600, 868, 698, 1.32], [4000, 930, 680, 1.3], [4400, 1120, 610, 1.12], [4760, 1275, 475, .92], [5080, 1180, 350, .76], [5440, 880, 300, .7], [5800, 560, 325, .74], [6120, 335, 455, .86], [6400, 330, 680, 1.02], [6720, 560, 920, 1.2], [7080, 960, 1040, 1.32], [7400, 1390, 980, 1.36], [7700, 1850, 830, 1.36]], END, 40);
    const at = (t) => path[Math.min(path.length - 1, Math.round(t / 40))], stand = view.$('.bl-static .flow.pitch');
    // the crowd: up as the rider goes by, and again and again once the snitch is caught
    stand.querySelectorAll('.fans').forEach((el) => {
      const b = [...el.children].map((u) => [parseFloat(u.style.left) + parseFloat(u.style.width) / 2, parseFloat(u.style.top)]), fx = b[0][0] * 16, fy = b[0][1] * 16, h = -.85 * (fy > 900 ? 1 : fy > 400 ? .8 : .6);
      const hop = (n, d) => [...Array(n)].flatMap((_, i) => [{ transform: 'none', offset: i / n, easing: 'cubic-bezier(.2,.6,.4,1)' }, { transform: `translateY(${(h * (i % 2 ? .75 : 1)).toFixed(2)}%)`, offset: (i + .5) / n, easing: 'cubic-bezier(.6,0,.8,.4)' }]).concat({ transform: 'none', offset: 1 });
      c.keep(el.animate(hop(2), { delay: 150 + (left ? W - fx : fx) / W * 2300, duration: 620 })); c.keep(el.animate(hop(4), { delay: HIT + 60 + Math.random() * 160, duration: 1240 }));
      let near = 0, d = 1e9; for (let t = 4500; t < END; t += 40) { const p = at(t), e = Math.hypot(X(p.x) - fx, p.y - fy); if (e < d) [near, d] = [t, e]; } c.keep(el.animate(hop(2), { delay: near - 260, duration: 680 }));
    });
    const shade = put(stand, 'shade on', 800, 800, 190, 56); run(shade, path.map((p) => ({ transform: `translate(${((X(p.x) - 800) / 1.9).toFixed(1)}%, ${((p.y + 240 * p.k - 800) / .56).toFixed(1)}%) scale(${p.k.toFixed(3)})`, opacity: .3 })), 0, END, 'linear');
    const hand = left ? [136, -52] : [146, -76]; // where the glove closes, from the middle of the rider
    const spot = (p, ahead, up) => { const a = turn(p.r) * Math.PI / 180, u = (hand[0] + ahead) * p.k, v = (hand[1] + up) * p.k; return [X(p.x + u * Math.cos(a) - v * Math.sin(a)), p.y + u * Math.sin(a) + v * Math.cos(a)]; };
    // the snitch keeps out of reach, darts off when the first grab comes close, and is had at last
    const lead = (t) => { const P = [[0, 190], [500, 150], [930, 34], [1120, 215], [1500, 150], [1900, 190], [2400, 105], [2800, 28], [HIT, 0]]; let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [a, b] = [P[i], P[i + 1]], s = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * s * s * (3 - 2 * s); };
    const trail = []; for (let t = 0; t <= HIT; t += 40) { const l = lead(t), w = Math.min(1, l / 90); trail.push([...spot(at(t), l, w * (34 * Math.sin(t / 150) + 14 * Math.sin(t / 63))), at(t).k]); }
    for (let i = 3; i < trail.length - 3; i += 3) { const [x, y] = trail[i], z = 20 + Math.random() * 16; run(put(air, 'spark', x + Math.random() * 24 - 12, y + Math.random() * 24 - 12, z, z), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .15 }, { transform: 'translateY(160%) scale(.2)', opacity: 0 }], i * 40, 800); }
    const [gx, gy] = trail[trail.length - 1]; burstOfLight(c, gx, gy, HIT, .9, 26); burst(HIT);
    const rider = put(air, `rider on ${color}`, 800, 800, R, R), film = (cls, name) => { const el = document.createElement('div'); el.className = `film ${cls}`; el.innerHTML = '<u><b></b></u>'; el.querySelector('b').style.backgroundImage = `url(${url(`stadium2d-${name}-${color}`)})`; rider.append(el); return el; };
    run(rider, path.map((p) => ({ transform: `translate(${((X(p.x) - 800) / 3).toFixed(2)}%, ${((p.y - 800) / 3).toFixed(2)}%) scale(${p.k.toFixed(3)})`, opacity: 1 })), 0, END, 'linear');
    // the lap: facing one way, round the far bend (seen from behind), facing the other way, round the near bend (seen from the front), and off like that
    const TURN = 960, B1 = 4440, B2 = 5840, tilt = (t) => turn(at(t).r) * (left ? -1 : 1);
    const show = (el, from, to, side) => { const f = []; for (let t = from; t <= to; t += 10) { const s = side(t); f.push({ transform: `scaleX(${Math.sign(s) || 1}) rotate(${(tilt(t) * Math.abs(s)).toFixed(2)}deg)`, opacity: 1 }); } run(el, f, from, to - from, 'linear', 'none').onfinish = () => el.remove(); return el; };
    const round = (row, from, a) => { // three rows of the film, which start out facing the first way (a = -1: the other way); its pictures turn by themselves, only the tilt goes over from one side to the other
      const el = film('turn', 'turn2'), f = []; for (let k = 0; k <= 32; k++) { const u = k / 32; f.push({ transform: `scaleX(${a}) rotate(${(tilt(from + u * TURN) * Math.cos(Math.PI * u)).toFixed(2)}deg)`, opacity: 1 }); } run(el, f, from, TURN, 'linear', 'none').onfinish = () => el.remove();
      el.querySelector('u').animate([{ transform: `translateY(${-row / 7 * 100}%)` }, { transform: `translateY(${-(row + 3) / 7 * 100}%)` }], { delay: from, duration: TURN, easing: 'steps(3)', fill: 'both' });
      el.querySelector('b').animate([{ transform: 'none' }, { transform: 'translateX(-100%)' }], { delay: from, duration: TURN / 3, iterations: 3, easing: 'steps(8)', fill: 'both' });
    };
    show(film('early', 'ride'), 0, CATCH, () => 1); show(film('late', 'catch2'), CATCH, B1, () => 1); round(0, B1, 1); show(film('late', 'catch2'), B1 + TURN, B2, () => -1); round(3, B2, -1); show(film('turn on', 'turn2'), B2 + TURN, END - 20, () => 1);
    for (let t = 4100; t < END - 300; t += 170) { const p = at(t), z = 20 + Math.random() * 18; run(put(air, 'spark', X(p.x) + Math.random() * 90 - 45, p.y + Math.random() * 90 - 20, z, z), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .15 }, { transform: 'translateY(190%) scale(.2)', opacity: 0 }], t + 120, 900); } // a golden trail
    const snitch = put(air, 'snitch on', 800, 800, 112, 80); snitch.innerHTML = stand.querySelector('.snitch').innerHTML; snitch.querySelector('s').remove();
    run(snitch, trail.map(([x, y, k]) => ({ transform: `translate(${((x - 800) / 1.12).toFixed(1)}%, ${((y - 800) / .8).toFixed(1)}%) scale(${(k * .95).toFixed(3)})`, opacity: 1 })), 0, HIT, 'linear', 'none');
    // confetti thrown up from the stands on both sides at the catch, and from each side as the lap goes by
    const tint = left ? ['#2f7dff', '#8fc0ff', '#ffc93c', '#fff'] : ['#f2323f', '#ff8f8f', '#ffc93c', '#fff'];
    for (let i = 0; i < 62; i++) {
      const side = i % 2, x = side ? 1500 - Math.random() * 90 : 100 + Math.random() * 90, y = 620 + Math.random() * 620, dx = (side ? -1 : 1) * (90 + Math.random() * 720), up = -(330 + Math.random() * 420), w = 32 + Math.random() * 18, h = w * .6, el = put(air, 'bit', x, y, w, h), q = (v, s) => `${(v / s * 100).toFixed(0)}%`, a = Math.random() * 360, s = Math.random() < .5 ? -1 : 1; el.style.background = tint[i % 4 === 3 ? 2 + (i >> 2) % 2 : (i >> 1) % 2];
      const step = (u, v, r, f) => `translate(${q(u, w)}, ${q(v, h)}) rotate(${(a + s * r).toFixed(0)}deg) scaleY(${f})`;
      run(el, [{ transform: step(0, 0, 0, 1), opacity: 0, easing: 'cubic-bezier(.1,.7,.4,1)' }, { opacity: 1, offset: .05 }, { transform: step(dx * .8, up, 200, .3), opacity: 1, offset: .32, easing: 'ease-in' }, { transform: step(dx * .9 + 26, up + 130, 290, 1), offset: .5, easing: 'linear' }, { transform: step(dx * .94 - 22, up + 290, 380, .25), offset: .68, easing: 'linear' }, { transform: step(dx + 24, up + 460, 470, 1), opacity: 1, offset: .86, easing: 'linear' }, { transform: step(dx, up + 600, 540, .4), opacity: 0 }], (i < 40 ? HIT : (side === 1) !== left ? 4500 : 6000) + Math.random() * 380, 1700 + Math.random() * 500, 'linear');
    }
    return END;
  },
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
