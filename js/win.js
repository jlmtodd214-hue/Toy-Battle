// What a 2D board does when somebody wins, before the result shows. Each show lies partly under the toys and partly over
// them, is written in board units (1600 x 1600), and moves only opacity and transform. The game view starts it (celebrate).
import { lay, templeBeam } from './board.js';
import { playShow } from './show.js';

const W = 1600, pc = (v) => `${+(v / W * 100).toFixed(3)}%`, RGB = { red: '255, 62, 70', blue: '44, 128, 255' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// The pictures a show needs, fetched while the game is played (or while a won game opens).
const ART = { clouds2d: ['clouds2d-bits', 'clouds2d-bow-r', 'clouds2d-bow-b'], fort2d: ['fort2d-dragon-r', 'fort2d-dragon-b', 'fort2d-dragon-shade', 'fort2d-banners', 'fort2d-fire'],
  stadium2d: ['stadium2d-ride-red', 'stadium2d-ride-blue', 'stadium2d-catch2-red', 'stadium2d-catch2-blue', 'stadium2d-turn2-red', 'stadium2d-turn2-blue', 'clouds2d-bits'],
  attic2d: ['attic2d-hand', 'attic2d-hole', 'attic2d-night', 'attic2d-clods', 'attic2d-crypt-rf', 'attic2d-crypt-rn', 'attic2d-crypt-bf', 'attic2d-crypt-bn', 'fort2d-fire', 'clouds2d-bits'],
  winter2d: ['sleigh-away', 'sleigh-toward', 'present-red', 'present-blue', 'gifts', 'smoke', 'cabin-rf', 'cabin-rn', 'cabin-bf', 'cabin-bn'].map((n) => `winter2d-${n}`).concat('clouds2d-bits') };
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

// jagged cracks round the hole, green light showing in them
const CRACKS = '<svg viewBox="0 0 640 400"><path fill="#54f08a" stroke="#2b1c0c" stroke-width="7" stroke-linejoin="round" paint-order="stroke" d="M423 224 454 226 494 242 535 227 535 226 496 237 457 215 428 208ZM365 262 414 274 411 300 474 306 474 337 525 337 526 336 477 335 480 302 419 294 425 267 379 252ZM278 260 271 284 276 309 292 333 292 334 282 310 282 286 294 263ZM246 245 220 263 186 285 174 304 150 320 143 348 74 335 74 335 145 350 154 325 180 310 195 293 230 273 258 256ZM211 196 183 188 135 186 107 187 107 187 136 192 183 199 212 212ZM261 142 226 134 226 110 161 119 151 97 168 63 79 82 78 83 165 65 147 101 154 125 218 118 216 143 249 154ZM299 136 331 111 316 93 292 73 291 73 310 94 319 113 283 138ZM361 141 386 117 382 97 430 89 448 73 423 40 477 23 476 23 420 38 442 71 422 85 371 93 373 111 346 135ZM426 186 457 158 500 152 500 152 453 150 418 171Z"/></svg>';

const SHOWS = {
  // Winter Wonderland: Santa's sleigh flies in from the winner's side of the screen and drops presents on the other one, the last so big that it
  // hides the whole house. It wobbles, bursts open, and there stands a cabin in the winner's colour, which stays; Santa waves goodbye.
  winter2d(c) {
    const { view, color, flip, air, put, run, burst, made } = c, far = color === view.viewer, v = flip ? 'b' : 'r', END = 7400, BIG = 2360, LAND = 2900, OPEN = 4150, WAVE = 4700;
    const img = (el, name) => { el.style.backgroundImage = `url(${url(`winter2d-${name}`)})`; return el; }, pick = (t) => t[Math.floor(Math.random() * t.length)];
    const layer = () => { const el = document.createElement('div'); el.className = 'flow winshow'; view.$('.bl-static').append(el); return el; }, stay = layer(), ground = layer(); made.push(ground); view.fitBoard();
    const [px, py, pw, ph] = far ? [950, -120, 370, 330] : [76, 1190, 420, 404], cabin = img(put(stay, 'cabin', px + pw / 2, py + ph / 2, pw, ph), `cabin-${v}${far ? 'f' : 'n'}`); made.splice(made.indexOf(cabin), 1);
    const kept = run(cabin, [{ opacity: 1 }, { opacity: 1 }], LAND + 250, 1, 'linear', 'forwards'), holder = view.$('.board-holder'), goal = Object.keys(view.m.nodes).find((n) => view.m.nodes[n].hq && view.m.nodes[n].hq !== color);
    view.$(`.stack[data-node="${goal}"]`)?.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 1150, duration: 350, fill: 'both' }); c.after(() => { kept.finish(); holder.classList.add(`won-${goal}`); }); // it stays, also after a tap
    const night = put(ground, 'dusk', 800, 800, 3200, 3200); run(night, [{ opacity: 0 }, { opacity: .5, offset: .1 }, { opacity: .5, offset: .9 }, { opacity: 0 }], 0, END, 'linear');
    for (const [cls, ms, o] of [['snow', 5200, .95], ['snow small', 8200, .8]]) { const box = put(air, 'snowfall', 800, 700, 2000, 2400), el = document.createElement('div'); el.className = cls; box.append(el); el.animate([{ transform: 'translate(-3%, -25%)' }, { transform: 'none' }], { duration: ms, iterations: Infinity }); run(box, [{ opacity: 0 }, { opacity: o, offset: .12 }, { opacity: o, offset: .9 }, { opacity: 0 }], 0, END, 'linear'); }

    run(img(put(ground, 'cabin', px + pw / 2, py + ph / 2, pw, ph), `cabin-${v}${far ? 'f' : 'n'}`), [{ opacity: 1 }, { opacity: 1 }], LAND + 250, END - LAND - 250, 'linear', 'none'); // over the dusk, so that it shines
    // where things are: the cabin's middle and foot, and the big present over it
    const cx = far ? 1137 : 282, foot = far ? 176 : 1566, GW = far ? 372 : 474, GH = GW * 434 / 420 * (far ? .8 : .92), gy = foot + (far ? 50 : 12) - GH / 2;
    const puff = (x, y, at, s, dx, up, ms = 1100) => { const el = img(put(air, 'whiff', x, y, s, s), 'smoke'); el.style.backgroundPosition = `${pick([0, 50, 100])}% 0`; run(el, [{ transform: 'scale(.3)', opacity: 0 }, { opacity: 1, offset: .16 }, { transform: `translate(${(dx / s * 100).toFixed(0)}%, ${(-up / s * 100).toFixed(0)}%) scale(1.15) rotate(${Math.random() * 60 - 30}deg)`, opacity: 0 }], at, ms, 'cubic-bezier(.15,.6,.5,1)').onfinish = () => el.remove(); };

    // the big present: it falls, lands, wobbles more and more with light in the crack, and bursts
    const host = far ? ground : air, glow = put(host, 'shine', cx, gy, GW * 1.9, GH * 1.9), box = put(host, 'gift', cx, gy, GW, GH), at = (t) => (t - BIG) / (OPEN - BIG), sq = (y, x, s, r = 0) => `translateY(${y}%) rotate(${r}deg) scale(${x}, ${s})`;
    run(glow, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: .25, transform: 'scale(.75)', offset: .45 }, { opacity: 1, transform: 'scale(1)' }], LAND + 350, OPEN - LAND - 350, 'ease-in', 'none');
    const from = far ? [-150, -34] : [190, -92], wob = []; for (let i = 0, t = LAND + 420; t < OPEN - 90; t += 62, i++) wob.push({ transform: sq(i % 2 ? -.6 - i * .16 : 0, 1, 1, (i % 2 ? 1 : -1) * (.5 + i * .27)), offset: at(t) });
    run(box, [{ transform: `translate(${from[0] / GW * 100}%, ${from[1] - 30}%) rotate(-14deg) scale(.12)`, opacity: 0, easing: 'ease-out' }, { transform: `translate(${from[0] * .7 / GW * 100}%, ${from[1] - 52}%) rotate(-9deg) scale(.45)`, opacity: 1, offset: at(BIG + 170), easing: 'cubic-bezier(.45,0,.9,.55)' }, { transform: sq(0, 1, 1), offset: at(LAND), easing: 'ease-out' }, { transform: sq(0, 1.1, .82), offset: at(LAND + 90), easing: 'ease-in-out' }, { transform: sq(0, .96, 1.07), offset: at(LAND + 200), easing: 'ease-in-out' }, { transform: sq(0, 1, 1), offset: at(LAND + 310) }, ...wob, { transform: sq(0, 1.1, .84), offset: at(OPEN - 40) }, { transform: sq(0, .98, 1.06), opacity: 1 }], BIG, OPEN - BIG, 'linear', 'none');
    const part = (el, n) => { img(el, `present-${color}`).style.backgroundPosition = `${n * 50}% 0`; return el; };
    for (const n of [0, 1, 2]) { const el = document.createElement('div'); part(el, n); box.append(el); }
    const lidUp = []; for (let i = 0; i < 11; i++) lidUp.push({ transform: `translateY(${i % 2 ? -(1 + i * .55) : 0}%) rotate(${i % 2 ? (i % 4 === 1 ? 1 : -1) * i * .22 : 0}deg)` }); box.lastChild.animate(lidUp, { delay: LAND + 480, duration: OPEN - LAND - 520 });
    const gone = (n, frames, ms) => run(part(put(host, `gift half h${n}`, cx, gy, GW, GH), n), frames, OPEN, ms, 'linear', 'none');
    const side = far ? -1 : 1; // the lid flies to where there is room
    gone(0, [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,.6,.6,1)' }, { transform: 'translate(-26%, -5%) rotate(-38deg)', opacity: 1, offset: .45, easing: 'ease-in' }, { transform: 'translate(-44%, 12%) rotate(-82deg)', opacity: 0 }], 620);
    gone(1, [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.2,.6,.6,1)' }, { transform: 'translate(26%, -5%) rotate(38deg)', opacity: 1, offset: .45, easing: 'ease-in' }, { transform: 'translate(44%, 12%) rotate(82deg)', opacity: 0 }], 620);
    run(part(put(air, 'gift half', cx, gy, GW, GH), 2), [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.15,.6,.5,1)' }, { transform: `translate(${side * 85}%, ${far ? 8 : -95}%) rotate(${side * 200}deg) scale(.9)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.5,0,.85,.6)' }, { transform: `translate(${side * 150}%, ${far ? 130 : 10}%) rotate(${side * 420}deg) scale(.7)`, opacity: 1, offset: .88 }, { transform: `translate(${side * 160}%, ${far ? 150 : 20}%) rotate(${side * 460}deg) scale(.65)`, opacity: 0 }], OPEN, 1250, 'linear', 'none');
    for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * 2 - 1; puff(cx + a * GW * .42, foot + (far ? 30 : 6), LAND - 20 + Math.random() * 60, 150 + Math.random() * 90, a * 190, 20 + Math.random() * 50); if (i % 2) puff(cx + a * GW * .4, foot, OPEN + Math.random() * 60, 170, a * 160, 40); }
    burstOfLight(c, cx, foot - (far ? 70 : 170), OPEN + 30, far ? .72 : .85, 24); burst(OPEN + 30);
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, r = 170 + Math.random() * 170, s = 60 + Math.random() * 50, el = put(air, 'spark star gold', cx, foot - 90, s, s); run(el, [{ transform: 'scale(.2)', opacity: 0 }, { opacity: 1, offset: .12 }, { transform: `translate(${(Math.cos(a) * r / s * 100).toFixed(0)}%, ${(Math.sin(a) * r * .8 / s * 100).toFixed(0)}%) scale(1) rotate(90deg)`, opacity: 1, offset: .55 }, { transform: `translate(${(Math.cos(a) * r * 1.1 / s * 100).toFixed(0)}%, ${((Math.sin(a) * r * .8 + 70) / s * 100).toFixed(0)}%) scale(.2) rotate(160deg)`, opacity: 0 }], OPEN + 100 + Math.random() * 120, 1500, 'cubic-bezier(.15,.6,.5,1)'); }

    // the sleigh, seen from behind as it flies up the board, from the front as it comes down; k = its size
    const fly = (name, w, h, mirror, pts, from, to) => {
      const path = flight(pts, pts.at(-1)[0], 40), el = put(air, 'sleigh', 800, 800, w, h), reel = img(document.createElement('div'), `sleigh-${name}`); el.append(reel); reel.animate([{ transform: 'none' }, { transform: 'translateX(-100%)' }], { duration: 540, easing: 'steps(6)', iterations: Infinity });
      run(el, path.map((p) => ({ transform: `translate(${((p.x - 800) / w * 100).toFixed(2)}%, ${((p.y - 800 + 9 * Math.sin(p.t / 210)) / h * 100).toFixed(2)}%) rotate(${(2.4 * Math.sin(p.t / 330)).toFixed(2)}deg) scale(${mirror ? -p.k.toFixed(3) : p.k.toFixed(3)}, ${p.k.toFixed(3)})`, opacity: 1 })), from, to - from, 'linear', 'none').onfinish = () => el.remove();
      for (let t = 200; t < pts.at(-1)[0]; t += 75) { const p = path[Math.round(t / 40)], z = 22 + Math.random() * 26, bx = p.x + (mirror ? -1 : 1) * w * .4 * p.k, by = p.y + h * (name === 'away' ? .36 : -.02) * p.k; if (p) run(put(air, `spark gold${Math.random() < .3 ? ' star' : ''}`, bx + Math.random() * 90 - 45, by + Math.random() * 70 - 35, z, z), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .15 }, { transform: 'translateY(170%) scale(.2)', opacity: 0 }], from + t + 60, 1000); }
      return path;
    };
    const drop = 3300, path = far
      ? fly('away', 640, 480, true, [[0, 250, 1960, 1.2], [500, 440, 1400, 1.15], [1000, 645, 880, 1.08], [1500, 830, 510, 1.02], [1900, 965, 325, 1], [2400, 1110, 235, .96], [2800, 1400, 60, .86], [drop, 1950, -260, .74]], 0, drop)
      : fly('toward', 760, 522, false, [[0, 1560, -360, .72], [500, 1270, 50, .78], [1000, 1000, 455, .87], [1500, 765, 805, .96], [1900, 590, 985, 1.04], [2400, 390, 1100, 1.1], [2800, 40, 1190, 1.14], [drop, -560, 1290, 1.18]], 0, drop);

    // the presents: out of the sack, on to the roof, a bounce, and down in the snow beside the house
    const sack = (t) => { const p = path[Math.min(path.length - 1, Math.round(t / 40))]; return far ? [p.x - 175 * p.k, p.y + 10 * p.k] : [p.x + 290 * p.k, p.y - 120 * p.k]; };
    const spots = far ? [-205, 172, -150, 205, -95, 120, -250] : [-190, 235, -130, 290, 190, -70, 130];
    spots.forEach((dx, i) => {
      const t0 = 1380 + i * 150, s = (far ? 70 : 96) * (.85 + (i * 37 % 10) / 28), [x, y] = sack(t0), roof = [cx + dx * .45, foot - (far ? 175 : 285) + Math.abs(dx) * .3], end = [cx + dx, foot + (far ? 22 : -26) + (i * 53 % 30)], el = img(put(air, 'parcel', 800, 800, s, s * 1.033), 'gifts'), P = (X, Y, k, r) => `translate(${((X - 800) / s * 100).toFixed(1)}%, ${((Y - 800) / s / 1.033 * 100).toFixed(1)}%) rotate(${r}deg) scale(${k})`, w = i % 2 ? 1 : -1; el.style.backgroundPosition = `${i % 4 * 100 / 3}% 0`;
      const T = OPEN + 80 - t0, o = (t) => t / T, dn = 'cubic-bezier(.45,0,.9,.6)', up = 'cubic-bezier(.15,.5,.5,1)', out = [end[0] + dx * 1.3, end[1] - 210];
      run(el, [{ transform: P(x, y, .35, 0), opacity: 0, easing: up }, { transform: P(x + (roof[0] - x) * .4, Math.min(y, roof[1]) - 60, .8, w * 40), opacity: 1, offset: o(170), easing: dn }, { transform: P(...roof, 1, w * 100), offset: o(430), easing: up }, { transform: P((roof[0] + end[0]) / 2, roof[1] - 75, 1, w * 220), offset: o(600), easing: dn }, { transform: P(...end, 1, w * 360), offset: o(850), easing: up }, { transform: P(end[0] + dx * .04, end[1] - 26, 1, w * 366), offset: o(940), easing: dn }, { transform: P(end[0] + dx * .06, end[1], 1, w * 360), offset: o(1030) }, { transform: P(end[0] + dx * .06, end[1], 1, w * 360), opacity: 1 }], t0, T, 'linear', 'none');
      const el2 = el.cloneNode(); air.append(el2); run(el2, [{ transform: P(end[0] + dx * .06, end[1], 1, w * 360), opacity: 1, easing: up }, { transform: P(...out, 1, w * 520), opacity: 1, offset: .45, easing: dn }, { transform: P(end[0] + dx * 1.9, end[1] + 40, .8, w * 700), opacity: 0 }], OPEN + 80, 900, 'linear', 'none'); // thrown aside when the big one bursts
      puff(end[0], end[1] + s * .3, t0 + 820, s * 1.5, w * 20, 20, 800);
    });

    // Santa comes by once more in front of the moon, waving
    const moon = put(air, 'moon', 800, 640, 760, 760); run(moon, [{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(1)', offset: .22 }, { opacity: 1, transform: 'scale(1.02)', offset: .72 }, { opacity: 0, transform: 'scale(1.04)' }], WAVE, END - WAVE, 'ease-in-out');
    const m = far ? 1 : -1, X = (x) => 800 + (x - 800) * m; fly('toward', 900, 618, !far, [[0, X(2100), 330, .8], [500, X(1500), 470, .94], [1000, X(960), 600, 1.02], [1500, X(620), 690, 1.05], [2000, X(80), 830, 1.05], [2500, X(-620), 1010, 1.05]], WAVE + 100, WAVE + 2600);

    const tint = color === 'blue' ? ['#2f7dff', '#8fc0ff', '#ffc93c', '#fff'] : ['#f2323f', '#ff8f8f', '#ffc93c', '#fff'];
    for (let i = 0; i < 52; i++) { const w = 26 + Math.random() * 16, h = w * .6, el = put(air, 'bit', cx, foot - 100, w, h), a = Math.PI * (far ? Math.random() * 1.6 - .1 : -Math.random()), r0 = 180 + Math.random() * 420, dx = Math.cos(a) * r0, dy = Math.sin(a) * r0 * (far ? .55 : 1), r = Math.random() * 360, q = (x, y, t, f) => `translate(${(x / w * 100).toFixed(0)}%, ${(y / h * 100).toFixed(0)}%) rotate(${(r + t).toFixed(0)}deg) scaleY(${f})`; el.style.background = tint[i % 4];
      run(el, [{ transform: q(0, 0, 0, 1), opacity: 0, easing: 'cubic-bezier(.1,.7,.4,1)' }, { opacity: 1, offset: .05 }, { transform: q(dx * .85, dy, 200, .3), opacity: 1, offset: .34, easing: 'ease-in' }, { transform: q(dx + 18, dy + 110, 290, 1), offset: .55 }, { transform: q(dx - 16, dy + 220, 380, .3), offset: .76 }, { transform: q(dx + 12, dy + 340, 470, 1), opacity: 0 }], OPEN + 40 + Math.random() * 120, 1900 + Math.random() * 400, 'linear'); }
    return END;
  },
  // Cemetery: the ground opens round the loser's crypt, a giant zombie hand bursts out behind it, takes it by the roof and drags it
  // under; then the ground gives back a crypt in the winner's colour, which stays. The winner's view moves in close meanwhile.
  // The toy that won is left out: it fades as the ground starts to shake.
  attic2d(c) {
    const { view, color, flip, air, put, run, burst, made } = c, far = color === view.viewer, k = `${flip ? 'b' : 'r'}${far ? 'f' : 'n'}`, END = 6000;
    const AT = { rf: [1130, 0, 1273, 4, 218], bf: [1130, 0, 1270, 14, 218], rn: [100, 1290, 252, 1310, 1567], bn: [100, 1310, 271, 1346, 1600] }, [ox, oy, cx, top, base] = AT[k], z = far ? 1 : 1.15, HW = 330 * z, HH = HW * 655 / 366;
    const SWITCH = 1060, OUT = 1120, SLAM = 2360, PULL = 2850, GONE = 3560, RISE = 3920, LAND = RISE + 520, UNDER = LAND + 260, BACK = 5300, hy = base - 38 * z, deep = hy + 66 * z;
    const ty = (v, s) => `translateY(${(v / s * 100).toFixed(2)}%)`, img = (el, name) => { el.style.backgroundImage = `url(${url(`attic2d-${name}`)})`; return el; };
    const k2 = `${flip ? 'r' : 'b'}${k[1]}`, n2 = AT[k2], nx = n2[0] + 170 + cx - n2[2], ny = n2[1] + 150 + (k2 === 'bn' ? -14 : base - n2[4]); // the winner's crypt, from the board seen from the other side
    const layer = () => { const el = document.createElement('div'); el.className = 'flow winshow'; view.$('.bl-static').append(el); return el; }, stay = layer(), ground = layer(); made.push(ground); view.fitBoard();
    const kept = [img(put(stay, 'crypt bare', ox + 170, oy + 150, 340, 300), `crypt-${k}`), img(put(stay, 'crypt', nx, ny, 340, 300), `crypt-${k2}`)]; made.splice(made.indexOf(kept[0]), 2);
    const keep = kept.map((el) => run(el, [{ opacity: 1 }, { opacity: 1 }], BACK, 1, 'linear', 'forwards')); c.after(() => keep.forEach((a) => a.finish())); // it stays, also after a tap
    img(put(ground, 'crypt bare', ox + 170, oy + 150, 340, 300), `crypt-${k}`).animate([{ opacity: 1 }, { opacity: 1 }], { duration: END, fill: 'both' });
    run(put(ground, 'dusk', 800, 800, 3200, 3200), [{ opacity: 0 }, { opacity: .62, offset: .11 }, { opacity: .62, offset: .86 }, { opacity: 0 }], 0, END, 'linear');
    if (far) run(img(put(ground, 'night', 800, -350, 2200, 740), 'night'), [{ opacity: 0 }, { opacity: 1, offset: .11 }, { opacity: 1, offset: .88 }, { opacity: 0 }], 0, END, 'linear');

    // the camera, for the winner only (the loser's own crypt is in full view, and the board stays as it is): in close, a jolt when something heavy happens, and out again
    const holder = view.$('.board-holder'), f = view.$('.bl-static .flow').getBoundingClientRect(), h = holder.getBoundingClientRect(), u = f.width / W, Z = 1.6;
    const X = Math.max(h.width + 5 - (f.left - h.left + W * u) * Z, Math.min(-(f.left - h.left) * Z - 5, h.width / 2 - (f.left - h.left + cx * u) * Z)), Y = h.height * .74 - (f.top - h.top + base * u) * Z;
    const cam = (t, x = 0, y = 0, e = 'linear') => ({ transform: `translate(${(X + x).toFixed(1)}px, ${(Y + y).toFixed(1)}px) scale(${Z})`, offset: t / END, easing: e }), jolt = (t, a) => [[0, 0], [45, a], [100, -a * .7], [160, a * .45], [230, -a * .2], [300, 0]].map(([d, v]) => cam(t + d, v * .4, v));
    if (far) { holder.style.transformOrigin = '0 0'; c.keep(holder.animate([{ transform: 'none', easing: 'cubic-bezier(.45,0,.25,1)' }, cam(700), ...jolt(OUT, 9), ...jolt(SLAM, 11), ...jolt(GONE - 60, 8), ...jolt(LAND, 9), cam(BACK, 0, 0, 'cubic-bezier(.45,0,.35,1)'), { transform: 'none', offset: 1 - 40 / END }, { transform: 'none' }], { duration: END })); c.after(() => { holder.style.transformOrigin = ''; }); }

    const goal = Object.keys(view.m.nodes).find((n) => view.m.nodes[n].hq && view.m.nodes[n].hq !== color);
    view.$(`.stack[data-node="${goal}"]`)?.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 150, duration: 350, fill: 'both' }); c.after(() => holder.classList.add(`won-${goal}`));

    // the hole with all that goes in and out of it: once under the toys, for the start and the end, and from SWITCH to UNDER over them
    const shake = (from, to, a) => { const o = []; for (let t = from, i = 0; t <= to; t += 45, i++) o.push([t, (i % 2 ? 1 : -1) * a * Math.min(1, i / 6)]); return o; };
    const scene = (host, from) => {
      const show = (el) => { if (from) run(el, [{ visibility: 'hidden' }, { visibility: 'hidden' }], 0, from, 'linear', 'none'); if (from) run(el, [{ visibility: 'hidden' }, { visibility: 'hidden' }], UNDER, END, 'linear', 'forwards'); return el; }, hole = show(put(host, 'hole', cx, hy, 420 * z, 220 * z)), cracks = show(put(host, 'cracks', cx, hy, 640 * z, 400 * z));
      cracks.innerHTML = CRACKS;
      const open = (el, a, shut) => run(el, [...a, [UNDER, 1, 1, 'cubic-bezier(.5,0,.7,.6)'], [UNDER + shut, .4, 0], [END, .4, 0]].map(([t, q, o, e]) => ({ transform: `scale(${q})`, opacity: o, offset: t / END, easing: e || 'linear' })), 0, END, 'linear');
      open(cracks, [[0, .25, 0], [260, .25, 0], [500, .6, 1, 'ease-out'], [1060, 1, 1]], 520); open(hole, [[0, .35, 0], [380, .35, 0], [600, .5, 1], [1020, .72, 1, 'cubic-bezier(.2,.8,.4,1)'], [1240, 1, 1]], 620);
      run(show(put(host, 'eerie', cx, hy - 90 * z, 560 * z, 620 * z)), [{ opacity: 0, transform: 'scale(.6)' }, { opacity: .9, transform: 'scale(1)', offset: .2 }, { opacity: .6, offset: .5 }, { opacity: .95, offset: .8 }, { opacity: 0, transform: 'scale(.8)' }], 350, UNDER + 150, 'linear');
      // each pit is cut off below: the arm comes up behind the crypt, all else goes in and out along the near rim of the hole. `well` inside it is as large as the board again, so everything can be placed as usual
      const pitTo = (floor, pw, round) => { const ph = 1000, pit = show(put(host, 'pit', cx, floor - ph / 2, pw, ph)), well = document.createElement('div'); if (round) pit.style.borderRadius = `0 0 50% 50% / 0 0 ${(round / ph * 100).toFixed(2)}% ${(round / ph * 100).toFixed(2)}%`;
        well.className = 'well'; well.style.cssText = `left:${(-(cx - pw / 2) / pw * 100).toFixed(3)}%;top:${(-(floor - ph) / ph * 100).toFixed(3)}%;width:${(W / pw * 100).toFixed(3)}%;height:${(W / ph * 100).toFixed(3)}%`; pit.append(well); return (cls, x, y, w, hh) => put(well, cls, x, y, w, hh); };
      const behind = pitTo(base - 45 * z, 420 * z, 0), add = pitTo(deep, 350 * z, 66 * z);
      // where the hand's picture has its top: hidden, reaching, on the roof
      const s = HW / 366, HID = deep + 20, REACH = top - 372 * s, GRIP = top - 178 * s, D = deep - GRIP - 100 * s, at0 = REACH + HH / 2, H = (y, r = 0) => `${ty(y - REACH, HH)} rotate(${r}deg)`;
      const sink = [[PULL, 0], [PULL + 130, 26 * z], [PULL + 260, 20 * z], [GONE, D]];
      const move = [[0, HID, 0], [OUT, HID, 0, 'cubic-bezier(.12,.75,.3,1)'], [OUT + 330, REACH - 26, 0, 'ease-in-out'], [OUT + 520, REACH + 6, -5, 'ease-in-out'], [OUT + 740, REACH - 8, 5, 'ease-in-out'], [SLAM - 300, REACH - 30, 0, 'cubic-bezier(.5,0,.9,.5)'], [SLAM, GRIP + 10, 0, 'ease-out'], [SLAM + 110, GRIP - 3, 0], [SLAM + 200, GRIP, 0], ...shake(SLAM + 260, PULL - 40, 3 * z).map(([t, v]) => [t, GRIP + v, v * .3]), ...sink.map(([t, d], i) => [t, GRIP + d, 0, i === 2 ? 'cubic-bezier(.55,0,.9,.6)' : 'ease-in-out']), [GONE + 20, HID, 0], [END, HID, 0]];
      const track = (els, frames) => els.forEach((el) => run(el, frames.map(([t, y, r, e]) => ({ transform: H(y, r), offset: t / END, easing: e || 'linear' })), 0, END, 'linear'));
      const seen = (el, a, b) => run(el, [{ opacity: 1 }, { opacity: 1 }], a, b - a, 'linear', 'none'); // one picture of the film
      const hand = behind('hand', cx, at0, HW, HH), house = img(add('crypt', ox + 170, oy + 150, 340, 300), `crypt-${k}`), fingers = add('hand', cx, at0, HW, HH), home = img(add('crypt', nx, ny, 340, 300), `crypt-${k2}`);
      const pic = (box, n, a, b) => { const i = img(document.createElement('i'), 'hand'); i.style.backgroundPosition = `${n * 20}% 0`; box.append(i); seen(i, a, b); };
      const C = SLAM - 250; [[0, 0, C], [1, C, C + 45], [2, C + 45, C + 90], [3, C + 90, C + 130], [4, C + 130, GONE + 40]].forEach(([n, a, b]) => pic(hand, n, a, b)); pic(fingers, 5, C + 130, GONE + 40);
      track([hand, fingers], move);
      const LOW = deep - (ny - 150) + 10; run(home, [[0, LOW], [RISE, LOW, 1, 'cubic-bezier(.12,.7,.35,1)'], [RISE + 310, -74 * z, 1.05, 'cubic-bezier(.55,0,.9,.5)'], [LAND, 0, 1, 'ease-out'], [LAND + 70, 8, .9, 'ease-in-out'], [LAND + 170, -3, 1.04, 'ease-in-out'], [LAND + 250, 0], [END, 0]].map(([t, y, q = 1, e]) => ({ transform: `translateY(${(y / 3).toFixed(2)}%) scaleY(${q})`, opacity: 1, offset: t / END, easing: e || 'linear' })), 0, END, 'linear');
      run(house, [[0, 0, 0], ...shake(240, OUT, 2.6).map(([t, v]) => [t, 0, v]), [OUT + 60, -7, 1.2], [OUT + 190, 0, 0], [SLAM - 10, 0, 0], [SLAM + 60, 7, 0, .96], [SLAM + 170, -2, 0, 1.01], [SLAM + 230, 0, 0], ...shake(SLAM + 260, PULL - 40, 3).map(([t, v]) => [t, v * .7, v * .6]), ...sink.map(([t, d], i) => [t, d, [0, 1.5, -1.5, 3][i], 1, i === 2 ? 'cubic-bezier(.55,0,.9,.6)' : 'ease-in-out']), [END, D, 3]].map(([t, y, x, q = 1, e]) => ({ transform: `translate(${(x / 3.4).toFixed(2)}%, ${(y / 3).toFixed(2)}%) scaleY(${q})`, opacity: 1, offset: t / END, easing: e || 'linear' })), 0, END, 'linear');
    };
    scene(ground, 0); burstOfLight(c, cx, hy - 330 * z, RISE + 230, .72, 20); scene(air, SWITCH);

    // earth thrown up, and dust
    const clods = (at, n, power) => { for (let i = 0; i < n; i++) { const a = (i + Math.random()) / n * Math.PI, r = Math.cos(a) * (150 + Math.random() * 190) * z, rise = (130 + Math.random() * 250) * power * z, s = (30 + Math.random() * 44) * z, x = cx + Math.cos(a) * 110 * z, y = hy + 30 * z, el = put(air, 'clod', x, y, s, s), q = (v) => `${(v / s * 100).toFixed(0)}%`, spin = Math.random() * 500 - 250; el.style.backgroundPosition = `${i % 4 * 100 / 3}% 0`; img(el, 'clods');
      run(el, [{ transform: 'translate(0, 0)', opacity: 1, easing: 'cubic-bezier(.15,.6,.5,1)' }, { transform: `translate(${q(r * .55)}, ${q(-rise)}) rotate(${spin * .5}deg)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.5,0,.85,.5)' }, { transform: `translate(${q(r)}, ${q(40 + Math.random() * 50)}) rotate(${spin}deg)`, opacity: 1, offset: .92 }, { transform: `translate(${q(r)}, ${q(60)}) rotate(${spin}deg)`, opacity: 0 }], at + Math.random() * 60, 800 + Math.random() * 350, 'linear', 'none').onfinish = () => el.remove(); } };
    const dust = (at, n, size, y, spread) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 - 1, s = size * (.8 + Math.random() * .5) * z, x = cx + a * spread * .6 * z, el = put(air, 'dust', x, y + Math.random() * 24, s, s); el.style.backgroundPosition = `${i % 2 ? 100 : 66.667}% 0`; img(el, 'dust').style.backgroundImage = `url(${url('fort2d-fire')})`;
      run(el, [{ transform: 'scale(.3)', opacity: 0 }, { opacity: .85, offset: .18 }, { transform: `translate(${(a * spread * .7 * z / s * 100).toFixed(0)}%, -${(18 + Math.random() * 26).toFixed(0)}%) scale(1) rotate(${(a * 40).toFixed(0)}deg)`, opacity: 0 }], at + Math.random() * 80, 950 + Math.random() * 400, 'cubic-bezier(.15,.6,.5,1)').onfinish = () => el.remove(); } };
    clods(OUT + 40, 16, 1); dust(OUT, 6, 190, hy + 20, 230); dust(SLAM - 20, 4, 150, top + 60 * z, 170); clods(PULL + 60, 6, .5); clods(GONE - 160, 14, .8); dust(GONE - 330, 9, 250, hy - 20, 250); clods(RISE + 20, 14, .9); dust(LAND - 20, 8, 210, hy + 20, 250);
    burst(GONE - 60);
    const tint = color === 'blue' ? ['#2f7dff', '#8fc0ff', '#ffc93c', '#fff'] : ['#f2323f', '#ff8f8f', '#ffc93c', '#fff'];
    for (let i = 0; i < 46; i++) { const w = 20 + Math.random() * 12, hh = w * .6, el = put(air, 'bit', cx, hy - 60, w, hh), a = Math.PI * Math.random(), dx = Math.cos(a) * (90 + Math.random() * 330), up = -(330 + Math.random() * 330) * z, q = (x, y, r, f) => `translate(${(x / w * 100).toFixed(0)}%, ${(y / hh * 100).toFixed(0)}%) rotate(${r.toFixed(0)}deg) scaleY(${f})`, r = Math.random() * 360; el.style.background = tint[i % 4];
      run(el, [{ transform: q(0, 0, r, 1), opacity: 0, easing: 'cubic-bezier(.1,.7,.4,1)' }, { opacity: 1, offset: .05 }, { transform: q(dx * .85, up, r + 200, .3), opacity: 1, offset: .34, easing: 'ease-in' }, { transform: q(dx + 18, up + 130, r + 290, 1), offset: .55 }, { transform: q(dx - 16, up + 270, r + 380, .3), offset: .76 }, { transform: q(dx + 12, up + 420, r + 470, 1), opacity: 0 }], RISE + 150 + Math.random() * 180, 1600 + Math.random() * 300, 'linear'); }
    return END;
  },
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
