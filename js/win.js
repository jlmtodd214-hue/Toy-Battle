// What a 2D board does when somebody wins, before the result shows. Each show lies partly under the toys and partly over
// them, is written in board units (1600 x 1600), and moves only opacity and transform. The game view starts it (celebrate).
import { dressed, tone } from './army.js';
import { lay, templeBeam } from './board.js';
import { playShow } from './show.js';
import { fireworks } from './sparks.js';
import { playWinSound, winSound } from './sfx.js';
import { JOINTS, bones, layer, shade } from './kraken.js';

const W = 1600, pc = (v) => `${+(v / W * 100).toFixed(3)}%`, RGB = { red: '255, 62, 70', blue: '44, 128, 255' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// The pictures a show needs, fetched while the game is played (or while a won game opens).
const ART = { clouds2d: ['clouds2d-bits', 'clouds2d-bow-r', 'clouds2d-bow-b'], fort2d: ['fort2d-dragon-r', 'fort2d-dragon-b', 'fort2d-dragon-shade', 'fort2d-banners', 'fort2d-fire'],
  stadium2d: ['stadium2d-ride-red', 'stadium2d-ride-blue', 'stadium2d-catch2-red', 'stadium2d-catch2-blue', 'stadium2d-turn2-red', 'stadium2d-turn2-blue', 'clouds2d-bits'],
  attic2d: ['attic2d-hand', 'attic2d-hole', 'attic2d-night', 'attic2d-clods', 'attic2d-crypt-rf', 'attic2d-crypt-rn', 'attic2d-crypt-bf', 'attic2d-crypt-bn', 'fort2d-fire', 'clouds2d-bits'],
  winter2d: ['sleigh-away', 'sleigh-toward', 'present-red', 'present-blue', 'gifts', 'smoke', 'cabin-rf2', 'cabin-rn2', 'cabin-bf2', 'cabin-bn2'].map((n) => `winter2d-${n}`).concat('clouds2d-bits'),
  bay2d: ['arm-reach', 'arm-whip', 'arm-back', 'arm-coil', 'gun-near', 'gun-far', 'r-turned', 'b-turned', 'splash', 'foam'].map((n) => `bay2d-${n}`).concat('fort2d-fire'),
  pool2d: ['pool2d-w-outer', 'pool2d-w-mid', 'pool2d-w-core', 'pool2d-w-foam', 'pool2d-w-splash', 'pool2d-w-ring', 'pool2d-w-bare', 'pool2d-w-rafts2', 'pool2d-w-submarine', 'pool2d-w-torpedo'],
  trenches2d: ['back', 'front', 'roll', 'chute', 'heap', 'far', 'near'].flatMap((n) => [`${n}-r`, `${n}-b`]).concat('open', 'bare-far', 'bare-near', 'deck', 'puffs', 'puffs2', 'shade').map((n) => `trenches2d-w-${n}`).concat('trenches2d-flags'),
  lava2d: ['far', 'near'].flatMap((n) => [`${n}-r`, `${n}-b`, `bare-${n}`]).concat(['r', 'b'].flatMap((v) => [`fall1-${v}`, `fall2-${v}`, `fall3-${v}`, `bits-${v}`]), 'erupt', 'rim', 'drops', 'boulders', 'splash', 'smoke', 'pool', 'lip').map((n) => `lava2d-w-${n}`).concat('clouds2d-bits'),
  hills2d: ['dab', 'cart', 'wheel', 'rockets', 'dragon-r', 'dragon-b', 'doors', 'hide-far', 'hide-near'].map((n) => `hills2d-w-${n}`),
  rocket2d: ['beam', 'flash', 'ball', 'burnout', 'flames', 'smoke', 'turn', 'glow-near', 'glow-far'].concat(...['r', 'b'].map((v) => ['bits', 'ship-near', 'ship-far', 'clean-near', 'clean-far', 'hole-near', 'hole-far'].map((n) => `${n}-${v}`))).map((n) => `rocket2d-w-${n}`) };
const url = (name, side) => new URL(dressed(`assets/boards/${name}.webp`, side), document.baseURI).href;
const rgbOf = (c) => tone(c, { rgb: RGB[c] }).rgb;
const paperOf = (c) => { const t = tone(c, c === 'blue' ? { main: '#2f7dff', light: '#8fc0ff' } : { main: '#f2323f', light: '#ff8f8f' }); return [t.main, t.light, '#ffc93c', '#fff']; }; // the winner's confetti
const art = {}, pics = {}; // (kept by the pictures' own names: a bot's army has others)
export const winReady = (m) => Promise.all([winSound(m.id), ...(ART[m.id] || []).flatMap((n) => [...new Set([url(n, 'red'), url(n, 'blue')])].map((u) => { const im = pics[n] = art[u] ||= new Image(); if (!im.src) im.src = u; return im.decode().catch(() => {}); }))]);
export const hasWin = (m) => !!SHOWS[m.id] && !still();

// Returns { done, end, finish }: done settles when the show is over, end() tidies up (also halfway), finish() first puts everything where it would have come to rest.
export function playWin(view, onBurst) {
  const air = document.createElement('div'), made = [], timers = [], last = [], cues = []; let jingle = 0;
  const color = view.s.winner, flip = view.viewer === 'blue';
  view.root?.querySelectorAll('.winshow').forEach((el) => el.remove());
  air.className = 'flow winshow'; air.setAttribute('aria-hidden', 'true');
  air.style.setProperty('--c', rgbOf(color)); air.style.setProperty('--bits', `url(${new URL('assets/boards/clouds2d-bits.webp', document.baseURI).href})`);
  view.$('.bl-air').append(air); view.fitBoard();
  const calm = view.$('.bl-static'); calm.classList.add('calm'); // small scenery waits meanwhile, to leave the phone its strength
  const put = (host, cls, x, y, w, h) => { const el = document.createElement('div'); el.className = cls; el.style.cssText = `left:${pc(x - w / 2)};top:${pc(y - h / 2)};width:${pc(w)};height:${pc(h)}`; host.append(el); if (host !== air) made.push(el); return el; };
  // every movement is set out at the start, `at` ms into the show; nothing shows before its turn or after it
  const run = (el, frames, at, ms, easing = 'ease-out', fill = 'both') => { const a = el.animate(frames, { delay: at, duration: ms, easing, fill }); if (/^(spark|bit|ring|flash|rays)/.test(el.className)) a.onfinish = () => el.remove(); return a; }; // spent sparks and paper are cleared away
  const ms = SHOWS[view.m.id]({ view, m: view.m, flip, color, air, put, run, made, after: (f) => last.push(f), keep: (a) => last.push(() => a.cancel()), L: lay(view.m, flip).nodes, wait: (at, f) => timers.push(setTimeout(f, at)), burst: (at) => { jingle = at; timers.push(setTimeout(onBurst, at)); }, hear: (...cue) => cues.push(cue) }), hush = playWinSound(view.m.id, cues.length ? cues : [['all', 0]], jingle);
  const done = new Promise((r) => timers.push(setTimeout(r, ms)));
  const finish = () => { view.root.querySelectorAll('.board-holder .later').forEach((el) => el.classList.remove('later')); for (const a of view.$('.board-holder').getAnimations({ subtree: true })) if (!(a instanceof CSSAnimation || a instanceof CSSTransition)) try { a.finish(); } catch { /* one without an end */ } };
  return { done, finish, end() { hush(); timers.forEach(clearTimeout); calm.classList.remove('calm'); air.remove(); made.forEach((el) => el.remove()); last.forEach((f) => f()); } };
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

const BLADES = '<svg viewBox="-50 -50 100 100"><circle r="48" fill="#fff" opacity=".13"/><circle r="44" fill="none" stroke="#fff4d6" stroke-width="7" opacity=".2"/>' + [0, 120, 240].map((a) => `<g transform="rotate(${a})"><path d="M-3 0C-9-16-9-38-3-47Q2-51 6-46C9-34 6-14 3 0Z" fill="#8a5528" stroke="#3c2210" stroke-width="1.6"/><path d="M-6.5-36Q-6-44-3-47Q2-51 6-46Q7.6-41 7-36Z" fill="#f3dfae"/></g>`).join('') + '</svg>';

const SHOWS = {
  // Kiddie Pool: a whirlpool opens in the middle, beneath the rings. It drags the loser's toys off them, round and round and down,
  // one after another; it closes with a gulp and the pool is calm again. The winner's toys stay where they are.
  pool2d(c) {
    const { view, color, put, run, burst, made } = c, X = 800, Y = 935, SQ = .78, D = 1250, holder = view.$('.board-holder'), wet = view.$('.bl-static .wet'), rnd = (a, b) => a + Math.random() * (b - a);
    const img = (el, name) => { el.style.backgroundImage = `url(${url(name)})`; return el; }, pcts = (x, y, w, h) => `translate(${(x / w * 100).toFixed(2)}%, ${(y / h * 100).toFixed(2)}%)`, smooth = (t) => (t = Math.min(1, Math.max(0, t)), t * t * (3 - 2 * t));
    const lost = [...view.$('.bl-dyn').querySelectorAll('.stack[data-node]')].map((el) => ({ el, n: el.dataset.node })).filter(({ n }) => view.s.stacks[n]?.at(-1)?.[0] !== color[0]).map((t) => { const [x, y, k] = c.L[t.n]; return { ...t, x, y, k, dx: x - X, dy: (y - Y) / SQ }; }).map((t) => ({ ...t, r: Math.hypot(t.dx, t.dy), a: Math.atan2(t.dy, t.dx) })).sort((a, b) => a.r - b.r);
    const OPEN = 1500, FIRST = 3500, GAP = lost.length > 1 ? Math.min(420, 2300 / (lost.length - 1)) : 0, LAST = FIRST + GAP * Math.max(0, lost.length - 1), SHUT = LAST + 150, POP = SHUT + 620, CALM = POP + 1450, T0 = POP + 1000, HIT = [T0 + 2550, T0 + 3500], END = T0 + 5500;

    // the water: under the rings, over the splash paths; ground: over the rings, under the toys that stay
    const layer = (host, cls, before) => { const el = document.createElement('div'); el.className = cls; host.insertBefore(el, before || null); made.push(el); return el; };
    const low = layer(wet, 'winshow basin', wet.querySelector(':scope > img')), ground = layer(view.$('.bl-static'), 'flow winshow'); view.fitBoard();
    const tilt = put(low, 'whirl', X, Y, D, D), OUT = SHUT + 750, at = (t) => t / OUT;
    run(tilt, [{ transform: `scale(.04, ${.04 * SQ})`, opacity: 0, easing: 'cubic-bezier(.2,.5,.4,1)' }, { opacity: 1, offset: at(260) }, { transform: `scale(1, ${SQ})`, opacity: 1, offset: at(OPEN), easing: 'linear' }, { transform: `scale(1.04, ${1.04 * SQ})`, opacity: 1, offset: at(SHUT), easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: `scale(.05, ${.05 * SQ})`, opacity: 1, offset: .97 }, { transform: `scale(.02, ${.02 * SQ})`, opacity: 0 }], 0, OUT, 'linear');
    // each part turns at its own speed and lies deeper than the one round it: it starts slowly, then keeps its pace
    const turn = (el, deg, down) => { const up = 1300, v = deg / 1000, f = []; for (let i = 0; i <= 13; i++) { const t = i * 100; f.push({ offset: t / OUT, transform: `translateY(${down}%) rotate(${(v * t * t / up / 2).toFixed(2)}deg)` }); } f.push({ offset: 1, transform: `translateY(${down}%) rotate(${(v * (OUT - up / 2)).toFixed(1)}deg)` }); run(el, f, 0, OUT, 'linear'); };
    const disc = (name, size) => { const el = document.createElement('div'); el.className = 'disc'; el.style.inset = `${(1 - size) * 50}%`; tilt.append(el); return name ? img(el, `pool2d-w-${name}`) : el; };
    turn(disc('outer', 1), 62, 0); turn(disc('mid', .64), 118, 1.6);
    // foam that is drawn in: three copies, one after another, shrink towards the hole as they turn
    const PULL = 2400; for (let i = 0; i < 3; i++) { const el = disc('foam', 1); el.animate([{ transform: 'rotate(0deg) scale(1.12)', opacity: 0 }, { transform: 'rotate(62deg) scale(.95)', opacity: .7, offset: .25 }, { transform: 'rotate(165deg) scale(.66)', opacity: .6, offset: .6 }, { transform: 'rotate(330deg) scale(.3)', opacity: 0 }].map((f) => ({ ...f, transform: f.transform.replace(/rotate\((\d+)deg\)/, (_, d) => `rotate(${+d + i * 130}deg)`) })), { delay: -i * PULL / 3, duration: PULL, iterations: Infinity }); }
    turn(disc('core', .36), 235, 9); const pit = disc('', .3); pit.classList.add('deep'); pit.style.transform = 'translateY(10%)'; pit.style.opacity = 1;
    // bubbles that ride in on the water
    const ride = (r0, a0, from, ms, turns, step = 60) => { const f = []; for (let t = 0; t <= ms; t += step) { const s = t / ms, R1 = Math.min(r0, 500), r = (r0 + (R1 - r0) * smooth(s / .38)) * (1 - Math.max(0, (s - .12) / .88) ** 1.75), a = a0 + 2 * Math.PI * turns * s ** 1.9; f.push({ s, r, a, x: X + r * Math.cos(a), y: Y + r * Math.sin(a) * SQ + 34 * (1 - smooth(r / 260)) }); } return f; };
    for (let i = 0; i < 26; i++) { const s = rnd(16, 38), r0 = rnd(330, 560), a = rnd(0, 6.28), from = 700 + i * (SHUT - 2300) / 26, el = put(low, 'bubble', X, Y, s, s); run(el, ride(r0, a, 0, 2000, 1.3, 100).map((p) => ({ offset: p.s, transform: `${pcts(p.x - X, p.y - Y, s, s)} scale(${.45 + .55 * smooth(p.r / 300)})`, opacity: Math.min(1, p.s * 6) * smooth(p.r / 120) })), from, 2000, 'linear', 'none').onfinish = () => el.remove(); }

    c.hear('swirl', 0, POP + 100); lost.forEach((_, i) => c.hear('glug', FIRST + GAP * i - 60)); c.hear('rest', POP);
    // the loser's toys: a copy of each slides into the water, up to its ankles, and rides round
    view.$('.bl-dyn').querySelectorAll('.medals').forEach((g) => c.keep(g.animate([{ opacity: 1 }, { opacity: 0, offset: .08 }, { opacity: 0, offset: .9 }, { opacity: 1 }], { duration: END, fill: 'both' })));
    // how far each goes round is chosen so that no two bunch up on the way
    const gone = lost.map((t, i) => { const down = FIRST + GAP * i, go = Math.max(350, down - 3300 - Math.min(500, t.r * .4)); return { go, ms: down - go }; }), ways = [];
    lost.forEach((t, i) => { let best; const { go, ms } = gone[i];
      for (let turns = 1.4; turns < 2.45; turns += .07) {
        const path = ride(t.r, t.a, go, ms, turns, 50), near = Math.min(...ways.flatMap((o, j) => path.map((p, q) => { const u = o[Math.round((go + q * 50 - gone[j].go) / 50)]; return !u || p.r < 110 || u.r < 110 ? 999 : Math.hypot(p.x - u.x, p.y - u.y); })), 170) - Math.abs(turns - 1.85) * 12;
        if (!best || near > best.near) best = { near, turns, path };
      }
      ways.push(best.path); t.turns = best.turns; });
    lost.forEach(({ el, x, y, k, r, a, turns: rounds }, i) => {
      const w = 260 * k, h = 216 * k, foot = 18 * k, { go, ms } = gone[i], down = go + ms, box = put(ground, 'rider', x, y + foot - h / 2, w, h), wave = (cls) => { const f = document.createElement('div'); f.className = `froth ${cls}`; f.style.cssText = `left:12%;width:76%;top:${100 - 76 * .42 * w / h / 2 - 3}%;height:${76 * .42 * w / h}%`; img(f, 'pool2d-w-ring'); return f; };
      const clip = document.createElement('div'), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), toy = el.querySelector('.token').cloneNode(true); clip.className = 'dip'; toy.classList.remove('fresh'); toy.querySelectorAll('.flip').forEach((f) => f.classList.remove('flip'));
      svg.setAttribute('viewBox', `${-w / 2} ${foot - h} ${w} ${h}`); svg.append(toy); clip.append(svg); const back = wave('b'), front = wave('f'); box.append(back, clip, front);
      el.animate([{ opacity: 1 }, { opacity: 0 }], { delay: go - 60, duration: 60, fill: 'both' });
      const path = ride(r, a, go, ms, rounds, 50), turns = path.at(-1); if (turns.s < 1) path.push({ ...turns, s: 1, r: 0, x: X, y: Y + 34 });
      const small = (p) => .42 + .58 * smooth((p.r + 40) / 330);
      run(box, path.map((p) => ({ offset: p.s, transform: `${pcts(p.x - x, p.y - y, w, h)} scale(${small(p).toFixed(3)})`, opacity: 1 })), go, ms, 'linear'); box.animate([{ visibility: 'hidden' }, { visibility: 'visible' }], { delay: go - 60, duration: 1, fill: 'both' });
      // it dips in as it leaves its ring, rocks on the way and goes under at the end
      run(svg, path.map((p) => { const t = p.s * ms, dip = .13 * smooth((t - 60) / 320) + 1.0 * smooth((p.s - .9) / .1), rock = Math.sin(t / 210 + i) * 7 * smooth(t / 500) + 9 * Math.sin(p.a) * smooth(t / 700) + 55 * smooth((p.s - .8) / .2); return { offset: p.s, transform: `translateY(${(dip * 100).toFixed(1)}%) rotate(${rock.toFixed(1)}deg)`, opacity: 1 }; }), go, ms, 'linear');
      for (const f of [back, front]) run(f, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: .95, transform: 'scale(1.05)', offset: .1 }, { opacity: .95, transform: 'scale(.95)', offset: .5 }, { opacity: .95, transform: 'scale(1.05)', offset: .9 }, { opacity: 0, transform: 'scale(1.7)' }], go + 60, ms - 60, 'linear');
      box.animate([{ opacity: 1 }, { opacity: 0 }], { delay: down - 10, duration: 30, fill: 'forwards' });
      for (let j = 0; j < 5; j++) { const s = rnd(18, 40), b = put(ground, 'bubble', X + rnd(-60, 60), Y + 30 + rnd(-25, 25), s, s); run(b, [{ transform: 'scale(.2)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: `translateY(-${rnd(120, 260).toFixed(0)}%) scale(1.1)`, opacity: 0 }], down - 60 + j * 55, rnd(420, 700), 'ease-out', 'none').onfinish = () => b.remove(); }
    });
    c.after(() => holder.classList.add(color === 'red' ? 'sunk-b' : 'sunk-r'));
    wet.querySelectorAll('.dive').forEach((el) => { el.style.visibility = 'hidden'; c.after(() => { el.style.visibility = ''; }); }); // the submarine keeps away
    // the duck and the beach balls are carried a little way round, and drift back
    wet.querySelectorAll('.duck, .ball').forEach((el, i) => { const far = el.offsetLeft + el.offsetWidth / 2 > wet.offsetWidth / 2, u = wet.offsetWidth / 2000, q = far ? [[10, 60], [-8, 130], [14, 70]] : [[-14, -50], [8, -95], [-10, -50]], p = ([a, b]) => `${(a * u).toFixed(1)}px ${(b * u * (el.matches('.duck') ? .6 : 1)).toFixed(1)}px`;
      c.keep(el.animate([{ translate: '0px 0px' }, { translate: p(q[0]), offset: .28 }, { translate: p(q[1]), offset: .62 }, { translate: p(q[2]), offset: .82 }, { translate: '0px 0px' }], { duration: CALM, easing: 'ease-in-out', fill: 'both' })); });

    // the gulp: the water shuts, a column shoots up and falls back, and rings run out over the calm pool
    const gulp = (x, y, w, t, ms) => { const h = w * 401 / 330, el = put(ground, 'splash', x, y + h * .03 - h / 2, w, h), reel = img(document.createElement('div'), 'pool2d-w-splash'); el.append(reel);
      run(el, [{ transform: 'scale(.4, .1)', opacity: 0, easing: 'cubic-bezier(.1,.7,.4,1)' }, { opacity: 1, offset: .05 }, { transform: 'scale(.98, 1)', opacity: 1, offset: .32, easing: 'cubic-bezier(.45,0,.8,.6)' }, { transform: 'scale(1.12, .6)', opacity: 1, offset: .72 }, { transform: 'scale(1.24, .2)', opacity: 0 }], t, ms, 'linear', 'none');
      reel.animate([0, .42, .56, .7, .84].flatMap((o, i, q) => [{ transform: `translateX(-${i * 20}%)`, offset: o }, { transform: `translateX(-${i * 20}%)`, offset: q[i + 1] ?? 1 }]), { delay: t, duration: ms, fill: 'both' }); };
    gulp(X, Y + 40, 430, POP, 1000);
    for (let i = 0; i < 12; i++) { const s = rnd(16, 32), a = rnd(-1, 1), d = put(ground, 'drop pooldrop', X + a * 50, Y - 40, s, s * 1.25), P = (x, y) => pcts(x, y, s, s * 1.25); run(d, [{ transform: 'none', opacity: 0, easing: 'cubic-bezier(.1,.6,.4,1)' }, { opacity: 1, offset: .1 }, { transform: P(a * 170, -rnd(260, 460)), opacity: 1, offset: .42, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: P(a * 290, rnd(20, 90)), opacity: .9 }], POP + rnd(20, 110), rnd(800, 1000), 'linear', 'none').onfinish = () => d.remove(); }
    for (const [t, w, q] of [[POP + 60, 700, .95], [POP + 260, 1050, .7], [POP + 480, 1400, .5]]) { const el = img(put(low, 'froth', X, Y + 20, w, w * .42 / .54 * SQ * .7), 'pool2d-w-ring'); run(el, [{ transform: 'scale(.15)', opacity: 0 }, { opacity: q, offset: .2 }, { transform: 'scale(1.15)', opacity: 0 }], t, 1250, 'cubic-bezier(.15,.6,.5,1)', 'none'); }

    // Then the submarine comes up where the hole was. It looks round, and sends a torpedo at each of the loser's rafts: they burst,
    // the pieces go down, and rafts in the winner's colour come up in their place (and stay). A toy that stands on one is thrown
    // into the air and lands on the new one. The one that was taken goes last.
    const SWAP = T0 + 1000, land = wet.querySelector(':scope > img'), bare = new Image(); bare.src = url('pool2d-w-bare'); bare.alt = ''; bare.style.opacity = 0; land.after(bare); // the board without its four rafts
    const raftAt = (x, y, blue, host) => { const el = document.createElement('div'); el.className = 'raft'; el.style.cssText = `left:${(x - 215 + 200) / 20}%;top:${(y - 180 + 280) / 22.4}%;width:21.5%;height:${360 / 22.4}%;opacity:0;background-position:${((y < 800 ? 0 : 2) + (x > 800 ? 1 : 0)) / 3 * 100}% ${blue ? 100 : 0}%`; el.style.backgroundImage = `url(${url('pool2d-w-rafts2', blue ? 'blue' : 'red')})`; if (host) host.after(el); return el; };
    const show = (el, from, to) => el.animate([{ opacity: from }, { opacity: to }], { delay: SWAP, duration: 60, fill: 'both' }), hq = Object.keys(c.m.nodes).filter((n) => c.m.nodes[n].hq), foes = hq.filter((n) => c.m.nodes[n].hq !== color).sort((p, q) => (view.s.stacks[p]?.length ? 1 : 0) - (view.s.stacks[q]?.length ? 1 : 0));
    const own = wet.querySelector('.own-base'); show(bare, 0, 1); if (own) { own.animate([{ opacity: 1 }, { opacity: 0 }], { delay: SWAP + 80, duration: 40, fill: 'both' }); c.after(() => own.remove()); } land.animate([{ opacity: 1 }, { opacity: 0 }], { delay: SWAP + 80, duration: 40, fill: 'both' });
    const rafts = Object.fromEntries(hq.map((n) => { const el = raftAt(...c.L[n].slice(0, 2), c.m.nodes[n].hq === 'blue', bare); show(el, 0, 1); return [n, el]; }));

    // the submarine: cut off at the waterline, with foam round it
    const SW = 390, SH = SW * 319 / 460, BOT = 1012, BH = SH * .84, side = (n) => (c.L[n][0] < X ? -1 : 1), s0 = side(foes[0]), s1 = side(foes[1] || foes[0]), DIVE = HIT[1] + 350;
    const sub = put(ground, 'subm', X, BOT - BH / 2, SW, BH), el3 = (cls, host) => { const el = document.createElement('div'); el.className = cls; host.append(el); return el; };
    const surf = (cls) => { const f = el3(`froth ${cls}`, sub); f.style.cssText = `left:-9%;width:118%;top:${100 - 118 * .3 * SW / BH / 2 - 4}%;height:${118 * .3 * SW / BH}%`; img(f, 'pool2d-w-ring'); run(f, [{ opacity: 0, transform: 'scale(.3)' }, { opacity: .95, transform: 'scale(1.1)', offset: .12 }, ...[.3, .48, .66, .84].map((o, i) => ({ opacity: .9, transform: `scale(${i % 2 ? 1.05 : .96})`, offset: o })), { opacity: 0, transform: 'scale(1.25)' }], T0 + 60, DIVE + 900 - T0, 'ease-in-out', 'none'); };
    surf('b'); const dip = el3('dip', sub), rise = el3('rise', dip), face = el3('rise', rise), nod = el3('rise', face); surf('f'); for (const el of [rise, face, nod]) el.style.height = `${SH / BH * 100}%`; face.style.height = nod.style.height = '100%';
    const hull = img(el3('hullpic', nod), 'pool2d-w-submarine'), peri = img(el3('peri', nod), 'pool2d-w-submarine'); hull.style.clipPath = 'inset(18.4% 0 0 0)'; peri.style.clipPath = 'inset(0 0 81.2% 0)';
    run(sub, [{ opacity: 1 }, { opacity: 1 }], T0, DIVE + 900 - T0, 'linear', 'none');
    const SPAN = DIVE + 800 - T0, o = (t) => (t - T0) / SPAN;
    run(rise, [{ transform: 'translateY(105%)', opacity: 1, easing: 'cubic-bezier(.15,.7,.3,1)' }, { transform: 'translateY(-7%)', opacity: 1, offset: o(T0 + 620), easing: 'ease-in-out' }, { transform: 'translateY(2%)', opacity: 1, offset: o(T0 + 950), easing: 'ease-in-out' }, { transform: 'translateY(-1%)', opacity: 1, offset: o(T0 + 1500), easing: 'ease-in-out' }, { transform: 'translateY(2%)', opacity: 1, offset: o(T0 + 2300), easing: 'ease-in-out' }, { transform: 'translateY(-1.5%)', opacity: 1, offset: o(DIVE), easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: 'translateY(106%)', opacity: 1 }], T0, SPAN, 'linear');
    run(face, [{ transform: `scaleX(${s0})`, opacity: 1 }, { transform: `scaleX(${s1})`, opacity: 1 }], T0 + 1850, 300, 'ease-in-out');
    // a kick back with each shot, and the nose goes down first when it dives
    const FIRE = [HIT[0] - 1050, HIT[1] - 1050]; run(nod, [{ transform: 'rotate(-7deg)', opacity: 1, offset: 0 }, { transform: 'rotate(1.5deg)', opacity: 1, offset: o(T0 + 800) }, { transform: 'none', opacity: 1, offset: o(FIRE[0]) }, { transform: 'translateX(-6%) rotate(-3deg)', opacity: 1, offset: o(FIRE[0] + 110) }, { transform: 'none', opacity: 1, offset: o(FIRE[0] + 420) }, { transform: 'none', opacity: 1, offset: o(FIRE[1]) }, { transform: 'translateX(-6%) rotate(-3deg)', opacity: 1, offset: o(FIRE[1] + 110) }, { transform: 'none', opacity: 1, offset: o(FIRE[1] + 420) }, { transform: 'none', opacity: 1, offset: o(DIVE) }, { transform: 'rotate(14deg)', opacity: 1, offset: 1 }], T0, SPAN, 'ease-in-out');
    run(peri, [{ transform: 'scaleX(1)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: .12 }, { transform: 'scaleX(-1)', opacity: 1, offset: .36 }, { transform: 'scaleX(-1)', opacity: 1, offset: .66 }, { transform: 'scaleX(1)', opacity: 1, offset: .92 }, { transform: 'scaleX(1)', opacity: 1 }], T0 + 560, 950, 'ease-in-out');
    gulp(X, BOT - 10, 400, T0, 900); const fizz = (x, y, t, n, spread) => { for (let j = 0; j < n; j++) { const z = rnd(16, 40), b = put(ground, 'bubble', x + rnd(-spread, spread), y + rnd(-24, 24), z, z); run(b, [{ transform: 'scale(.2)', opacity: 0 }, { opacity: 1, offset: .25 }, { transform: `translateY(-${rnd(80, 200).toFixed(0)}%) scale(1.1)`, opacity: 0 }], t + j * 45, rnd(420, 760), 'ease-out', 'none').onfinish = () => b.remove(); } }; fizz(X, BOT - 6, DIVE + 420, 14, 130);

    foes.forEach((n, i) => {
      const [tx, ty, k] = c.L[n], hit = HIT[i], dir = side(n), from = [X + dir * SW * .47, BOT - BH + SH * .68], bend = [from[0] + dir * 210, from[1] + (ty < Y ? -30 : 60)], q = (t) => [0, 1].map((j) => (1 - t) ** 2 * from[j] + 2 * t * (1 - t) * bend[j] + t * t * [tx - dir * 20, ty + 20][j]), TW = 205, TH = TW * 132 / 320, f = [];
      // the torpedo runs below the rings, faster and faster, and leaves a trail of foam and bubbles
      const fish = img(put(low, 'fish', from[0], from[1], TW, TH), 'pool2d-w-torpedo'), way = (t) => .35 * t + .65 * t * t; let turn0;
      for (let j = 0; j <= 24; j++) { const t = way(j / 24), p = q(t), e = q(t + .01); let g = Math.atan2(e[1] - p[1], e[0] - p[0]) * 180 / Math.PI; if (turn0 !== undefined) { while (g - turn0 > 180) g -= 360; while (g - turn0 < -180) g += 360; } turn0 = g; const z = (.55 + .45 * smooth(j / 5)) * (ty < Y ? 1 - .22 * t : 1 + .1 * t); f.push({ offset: j / 24, transform: `${pcts(p[0] - from[0], p[1] - from[1], TW, TH)} rotate(${(g + Math.sin(j * 1.1) * 2.5).toFixed(1)}deg) scale(${z.toFixed(3)})`, opacity: j ? 1 : 0 }); }
      run(fish, f, FIRE[i], hit - FIRE[i], 'linear', 'none');
      for (let j = 1; j < 22; j++) { const p = q(way(j / 22)), z = rnd(84, 124), w = put(low, 'trail', p[0], p[1], z, z * .8), at = FIRE[i] + (hit - FIRE[i]) * j / 22 + 60; low.insertBefore(w, fish); run(w, [{ transform: 'scale(.35)', opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: .7, offset: .55 }, { transform: 'scale(1.25)', opacity: 0 }], at, 1250, 'ease-out', 'none').onfinish = () => w.remove();
        if (j % 2) { const s = rnd(14, 28), d = put(low, 'bubble', p[0] + rnd(-26, 26), p[1] + rnd(-20, 20), s, s); run(d, [{ transform: 'scale(.3)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translateY(-120%) scale(1.1)', opacity: 0 }], at, rnd(600, 1000), 'ease-out', 'none').onfinish = () => d.remove(); } }
      gulp(from[0], from[1] + 22, 150, FIRE[i] - 40, 520);

      // the raft swells and bursts into pieces, which fly up, fall and sink
      const old = rafts[n], NEW = hit + 720;
      old.animate([{ transform: 'none' }, { transform: 'rotate(-3deg) scale(1.03)', offset: .3 }, { transform: 'rotate(3deg) scale(1.06)', offset: .6 }, { transform: 'scale(1.2)' }], { delay: hit - 130, duration: 200, fill: 'both' }); old.animate([{ opacity: 1 }, { opacity: 0 }], { delay: hit + 60, duration: 30, fill: 'forwards' });
      gulp(tx, ty + 30 * k, 370 * k, hit + 40, 950);
      const N = 9, turn = rnd(0, 40); for (let j = 0; j < N; j++) {
        const a0 = (j * 360 / N + turn) * Math.PI / 180, a1 = ((j + 1) * 360 / N + turn) * Math.PI / 180, am = (a0 + a1) / 2, P = (g, u) => `${(50 + Math.cos(g) * 34 * u).toFixed(1)}% ${(50 + Math.sin(g) * 34 * u / .78).toFixed(1)}%`, piece = put(ground, 'piece', tx, ty, 430, 360);
        piece.style.backgroundPosition = old.style.backgroundPosition; piece.style.backgroundImage = old.style.backgroundImage; piece.style.clipPath = `polygon(${P(am + .5, .22)}, ${P(a0, .62)}, ${P(a0 + .1, 1.3)}, ${P(am, 1.4)}, ${P(a1, 1.3)}, ${P(a1 - .16, .6)})`; piece.style.transformOrigin = P(am, .8);
        const R = rnd(130, 250) * k, dx = Math.cos(am) * R, dy = Math.sin(am) * R * .7, up = rnd(120, 260) * k, spin = rnd(120, 330) * (Math.cos(am) < 0 ? -1 : 1), T = (x, y, g, z) => `${pcts(x, y, 430, 360)} rotate(${g.toFixed(0)}deg) scale(${z})`;
        run(piece, [{ transform: T(0, 0, 0, 1.12), opacity: 1, easing: 'cubic-bezier(.1,.65,.4,1)' }, { transform: T(dx * .6, dy * .5 - up, spin * .55, 1.12), opacity: 1, offset: .38, easing: 'cubic-bezier(.55,0,.9,.6)' }, { transform: T(dx, dy + 20, spin, .85), opacity: 1, offset: .72, easing: 'ease-out' }, { transform: T(dx * 1.08, dy + 42, spin * 1.06, .6), opacity: 0 }], hit + 60, rnd(1150, 1450), 'linear', 'none').onfinish = () => piece.remove();
      }
      const flash = put(ground, 'flash', tx, ty - 20, 520 * k, 520 * k); flash.style.setProperty('--c', '255, 214, 96'); run(flash, [{ transform: 'scale(.15)', opacity: 0 }, { transform: 'scale(.8)', opacity: 1, offset: .2 }, { transform: 'scale(1)', opacity: 0 }], hit + 20, 420);
      fizz(tx, ty + 10, hit + 420, 8, 90 * k);

      // the new raft shoots up from below, in the winner's colour
      const fresh = raftAt(tx, ty, color === 'blue', old), ring = put(ground, 'ring', tx, ty, 560 * k, 440 * k);
      const come = fresh.animate([{ transform: 'translateY(9%) scale(.25)', opacity: 0, easing: 'cubic-bezier(.2,.7,.3,1)' }, { opacity: 1, offset: .12 }, { transform: 'translateY(-5%) scale(1.16)', opacity: 1, offset: .4, easing: 'ease-in-out' }, { transform: 'translateY(2%) scale(.94)', opacity: 1, offset: .64, easing: 'ease-in-out' }, { transform: 'translateY(-.6%) scale(1.03)', opacity: 1, offset: .83, easing: 'ease-in-out' }, { transform: 'none', opacity: 1 }], { delay: NEW, duration: 760, fill: 'both' });
      gulp(tx, ty + 40 * k, 330 * k, NEW - 40, 700); run(ring, [{ transform: 'scale(.3)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'scale(1.1)', opacity: 0 }], NEW + 80, 900, 'cubic-bezier(.15,.6,.4,1)');
      c.after(() => { come.cancel(); fresh.style.opacity = 1; old.remove(); });

      // whoever stands on it
      const who = view.$(`.bl-dyn .stack[data-node="${n}"]`); if (!who) return;
      const LANDS = NEW + 430, w = 340 * k, h = 300 * k, fly = put(ground, 'thrown', tx, ty + 50 * k - h / 2, w, h), svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), copy = who.cloneNode(true); copy.removeAttribute('transform'); copy.removeAttribute('data-node'); copy.querySelectorAll(':scope > path, :scope > ellipse').forEach((e) => e.remove()); copy.querySelectorAll('.flip').forEach((e) => e.classList.remove('flip')); copy.querySelectorAll('.fresh').forEach((e) => e.classList.remove('fresh'));
      svg.setAttribute('viewBox', `${-w / 2} ${50 * k - h} ${w} ${h}`); svg.append(copy); fly.append(svg);
      c.keep(who.animate([{ opacity: 0 }, { opacity: 0 }], { delay: hit + 40, duration: LANDS + 330 - hit - 40, fill: 'none' }));
      const up = (ty < 400 ? 150 : 380) * k / h * 100, J = LANDS + 330 - hit - 40, z = (t) => (t - hit - 40) / J, mid = (hit + LANDS) / 2;
      run(fly, [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.15,.6,.45,1)' }, { transform: `translateY(-${up}%) rotate(${dir * 190}deg)`, opacity: 1, offset: z(mid), easing: 'cubic-bezier(.55,0,.85,.4)' }, { transform: `translateY(0) rotate(${dir * 360}deg)`, opacity: 1, offset: z(LANDS), easing: 'ease-out' }, { transform: `translateY(3%) rotate(${dir * 360}deg) scale(1.1, .86)`, opacity: 1, offset: z(LANDS + 90), easing: 'ease-in-out' }, { transform: `translateY(-3%) rotate(${dir * 360}deg) scale(.97, 1.05)`, opacity: 1, offset: z(LANDS + 210), easing: 'ease-in-out' }, { transform: `rotate(${dir * 360}deg)`, opacity: 1 }], hit + 40, J, 'linear', 'none');
    });
    c.after(() => { bare.style.opacity = 1; land.style.opacity = 0; });
    // what comes later is left out of the picture until just before its turn, to spare the phone
    const later = {}; for (const el of [...low.children, ...ground.children, ...wet.querySelectorAll(':scope > .raft, :scope > img:not(:first-of-type)')]) { const from = Math.min(...el.getAnimations().map((a) => a.effect.getTiming().delay)), slot = Math.floor((from - 200) / 250); if (slot > 1 && slot < 1e3) { el.classList.add('later'); (later[slot] ||= []).push(el); } }
    for (const slot in later) c.wait(slot * 250, () => later[slot].forEach((el) => el.classList.remove('later')));
    burst(HIT[1] + 760);
    return END;
  },

  // The Death Star: six beams come out of the dish of the moon in the sky, as a cone, and meet in one point in front of it, which
  // grows blinding; from there one great beam strikes the loser's rocket, which is blown to pieces all over the board. A hole in
  // its pad is all that is left.
  rocket2d(c) {
    const { view, color, air, put, run, burst, made } = c, far = color === view.viewer, o = color === 'red' ? 'b' : 'r', K = far ? 'far' : 'near', TURN = far ? 0 : 950, FIRE = 2900 + TURN, HIT = FIRE + 130, BOOM = HIT + 600, END = BOOM + 3300;
    const img = (el, name) => { el.style.backgroundImage = `url(${url(`rocket2d-w-${name}`)})`; return el; }, by = (x, y, w, h) => `translate(${(x / w * 100).toFixed(2)}%, ${(y / h * 100).toFixed(2)}%)`, rnd = (a, b) => a + Math.random() * (b - a), sec = (t) => t / END, mix = (a, b, p) => a + (b - a) * p, part = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a))), soft = (p) => p * p * (3 - 2 * p);
    const layer = () => { const el = document.createElement('div'); el.className = 'flow winshow'; view.$('.bl-static').append(el); return el; }, power = view.$('.bl-static .flow'), stay = layer(), ground = layer(); made.push(ground); view.fitBoard();
    const goal = Object.keys(view.m.nodes).find((n) => view.m.nodes[n].hq && view.m.nodes[n].hq !== color), holder = view.$('.board-holder');
    view.$(`.stack[data-node="${goal}"]`)?.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 150, duration: 350, fill: 'both' }); c.after(() => holder.classList.add(`won-${goal}`));
    const G = '70, 255, 90', GW = '205, 255, 205', HOT = '255, 190, 80', RED = '255, 96, 32', WHITE = '255, 240, 205';
    // the rocket: its box on the board, middle, foot, size, and the hole
    const [bx, by_, bw, bh, cx, cy, hx, hy, z] = far ? [1095, -70, 225, 350, 1215, 88, 1210, 172, .74] : [105, 1170, 300, 370, 251, 1310, 252, 1392, 1], box = [bx + bw / 2, by_ + bh / 2, bw, bh];
    const during = (el, a, b) => run(el, [{ opacity: 1 }, { opacity: 1 }], a, b - a, 'linear', 'none');

    // what stays: the pad with a hole in it, still aglow; the rocket's own lights and smoke are gone
    const last = [], keep = (name, at, ms, k) => { const el = img(put(stay, 'pict', ...box), name); made.pop(); last.push(run(el, k, at, ms, 'linear')); return el; };
    keep(`hole-${K}-${o}`, BOOM + 40, 1, [{ opacity: 0 }, { opacity: 1 }]); keep(`glow-${K}`, BOOM + 40, 3400, [{ opacity: 0 }, { opacity: 1, offset: .01 }, { opacity: 1, offset: .3 }, { opacity: .7, offset: .5 }, { opacity: .9, offset: .7 }, { opacity: .55 }]);
    const own = [...power.querySelectorAll('u')].filter((u) => { const x = parseFloat(u.style.left) * 16 + parseFloat(u.style.width) * 8, y = parseFloat(u.style.top) * 16 + parseFloat(u.style.height) * 8; return x > bx + 15 && x < bx + bw && y > by_ + 90 && y < by_ + bh; }).concat(power.querySelectorAll('.launch')[far ? 1 : 0] || []);
    own.forEach((el) => { last.push(el.animate([{ opacity: 0, visibility: 'hidden' }, { opacity: 0, visibility: 'hidden' }], { delay: HIT, duration: 1, fill: 'forwards' })); }); c.after(() => last.forEach((a) => a.finish()));

    // For the loser the moon first twists on its own axis until its dish faces us, up near the top (tools/render/moonturn2d.py; frame 0 is the
    // board's own picture); it turns back after the blast.
    const MOON = [276.2, 37.3];
    if (!far) { const hold = put(ground, 'pict', MOON[0] + .5, MOON[1] + .5, 168, 168), reel = img(document.createElement('div'), 'turn'), M = 32, A = 220, B = BOOM + 900, ms = TURN - 60, to = B + 1000, step = (n, t) => ({ transform: `translate(${-(n % 8) * 12.5}%, ${-Math.floor(n / 8) * 25}%)`, offset: (t - A) / (to - A), easing: 'steps(1, end)' }), seq = [...Array(M)].map((_, n) => n);
      hold.style.cssText += 'opacity:1;overflow:hidden;background:none'; reel.style.cssText += 'position:absolute;left:0;top:0;width:800%;height:400%;background-size:100% 100%'; hold.append(reel);
      run(reel, [...seq.map((n) => step(n, A + n / M * (ms - 160))), ...seq.map((n) => step(M - 1 - n, B + n / M * 1000)), step(0, to)], A, to - A, 'linear', 'both'); }

    // the station's power flickers away; it comes back after the shot
    run(power, [1, .45, .85, .3, .7, .2, .5, .1, .1, 1].map((opacity, i, l) => ({ opacity, offset: i / (l.length - 1) })), 250, FIRE - 100, 'linear', 'none');
    const D = [[0, 0], [600, .5], [FIRE, .6], [BOOM, .5], [BOOM + 90, .12], [BOOM + 1100, .3], [BOOM + 2300, 0], [END, 0]]; run(put(ground, 'evening', 800, 800, 3200, 3200), D.map(([t, opacity]) => ({ opacity, offset: sec(t) })), 0, END, 'linear');
    const shineOn = (x, y, at, size, col, op = .5, ms = 900) => { const el = put(ground, 'shineon', x, y, size, size); el.style.setProperty('--c', col); run(el, [{ opacity: 0 }, { opacity: op, offset: .12 }, { opacity: 0 }], at, ms); };

    // the cone: on the rim of the dish (D0), as it is painted, six spots, and the point where the beams meet (P), close in front of it, towards the rocket
    const D0 = far ? [323.5, -7.5] : [276.6, -7.8], len = Math.hypot(cx - D0[0], cy - D0[1]), ux = (cx - D0[0]) / len, uy = (cy - D0[1]) / len, turn = Math.atan2(uy, ux), CONE = 78, P = [D0[0] + ux * CONE, D0[1] + uy * CONE], TILT = far ? 46 * Math.PI / 180 : 0, [RA, RB] = far ? [21.5, 12.5] : [20.6, 16.2], spots = [...Array(6)].map((_, i) => { const a = (i + .5) * Math.PI / 3, x = Math.cos(a) * RA, y = Math.sin(a) * RB; return [D0[0] + x * Math.cos(TILT) - y * Math.sin(TILT), D0[1] + x * Math.sin(TILT) + y * Math.cos(TILT)]; });

    // one canvas for the beams, sparks and embers
    const canvas = document.createElement('canvas'); canvas.className = 'sparks'; const sky = put(air, 'sparks', 800, 800, 2000, 2000); canvas.style.cssText = sky.style.cssText; sky.remove(); const show = fireworks(canvas, [-200, -200, 2000, 2000]);
    // the number of a toy that stands next to the moon covers the dish: it fades away until the shot
    const [ox, oy] = [250, -83], svg = view.$('.bl-dyn svg'), m0 = svg?.getScreenCTM(); if (m0) { const at = (x, y) => new DOMPoint(x, y).matrixTransform(m0), p = at(ox, oy), q = at(ox + 150, oy + 150);
      view.$('.bl-dyn').querySelectorAll('.stack[data-node] g').forEach((g) => { if (!g.querySelector(':scope > circle') || !g.querySelector(':scope > text, :scope > path')) return; const b = g.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; if (b.width < (q.x - p.x) * .7 && x > p.x && x < q.x && y > p.y && y < q.y) c.keep(g.animate([{ opacity: 1 }, { opacity: 0, offset: .07 }, { opacity: 0, offset: .93 }, { opacity: 1 }], { delay: 250, duration: BOOM + 500, fill: 'none' })); }); }
    // Six beams. Each lights up at its own spot on the rim, reaches slowly out to the point, feeds it while it grows, and is drawn
    // into it at the end.
    const LIT = (i) => 480 + TURN + i * 95, REACH = [1120 + TURN, 1900 + TURN], SWALLOW = [FIRE - 320, FIRE - 70];
    const charge = (g, t, lit) => {
      if (t < LIT(0) || t > OUT) return; const light = lit(G), pale = lit(GW), glow = (s, x, y, d, a) => { g.globalAlpha = Math.max(0, Math.min(1, a)); g.drawImage(s, x - d, y - d, d * 2, d * 2); };
      const to = soft(part(t, ...REACH)), from = part(t, ...SWALLOW) ** 1.6, full = part(t, REACH[1] - 60, FIRE - 80), beat = 1 + .1 * Math.sin(t / 26);
      glow(light, ...D0, 80, .22 * part(t, LIT(0), REACH[0]) * (1 - part(t, FIRE, FIRE + 250)));
      if (t < FIRE) spots.forEach(([x, y], i) => {
        const on = part(t, LIT(i), LIT(i) + 180); if (!on) return; const first = 1 + 1.6 * (1 - part(t, LIT(i), LIT(i) + 260)), out = 1 - part(t, SWALLOW[0] + 60, SWALLOW[1] - 60), pulse = 1 + .16 * Math.sin(t / 34 + i * 1.9);
        glow(light, x, y, 7.5 * first * pulse, on * out); glow(pale, x, y, 4.5 * first, on * out);
        if (!to || to <= from + .01) return; const p = (q) => [x + (P[0] - x) * q, y + (P[1] - y) * q], wide = (1 + .5 * full) * pulse;
        for (const [w, col, al] of [[5, `rgb(${G})`, .14], [2.2, `rgb(${G})`, .95], [1, '#f2fff2', 1]]) { g.globalAlpha = al; g.strokeStyle = col; g.lineWidth = w * wide; g.beginPath(); g.moveTo(...p(from)); g.lineTo(...p(to)); g.stroke(); }
        if (to < .98) glow(pale, ...p(to), 6, 1); for (let j = 0; j < 2; j++) { const q = (t / (430 - 170 * full) + j / 2 + i * .17) % 1; if (q > from && q < to) glow(pale, ...p(q), 4.5, .9); }
      });
      if (t > FIRE && t < HIT + 60) { const q = CONE + (len - CONE) * part(t, FIRE, HIT), tip = [D0[0] + ux * q, D0[1] + uy * q]; glow(light, ...tip, wide * .3, 1); glow(pale, ...tip, wide * .17, 1); }
      // the point where they meet; the great beam comes out of it
      if (t > REACH[1] - 90) { const go = part(t, FIRE - 10, FIRE + 90), dim = 1 - part(t, BOOM + 40, OUT), s = (4 + 8 * full ** 1.5) * beat * (1 + 2 * go) * (t > SWALLOW[1] && t < FIRE ? .7 : 1) * dim, arm = (18 + 82 * full ** 2) * dim * (1 + 1.6 * go);
        glow(light, ...P, s * 7, .25 + .5 * full); glow(light, ...P, s * 3.2, .9); glow(pale, ...P, s * 1.9, 1); glow(pale, ...P, s * 1.3, 1); g.globalAlpha = 1; g.fillStyle = '#fff'; g.beginPath(); g.arc(...P, s * .62, 0, 7); g.fill();
        for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + .12 + t / 5200, n = arm * (i % 2 ? .5 : 1) * (1 + .1 * Math.sin(t / 31 + i)), w = s * .2; g.globalAlpha = .75 * dim; g.fillStyle = `rgb(${GW})`; g.beginPath(); g.moveTo(P[0] + Math.cos(a) * n, P[1] + Math.sin(a) * n); g.lineTo(P[0] - Math.sin(a) * w, P[1] + Math.cos(a) * w); g.lineTo(P[0] - Math.cos(a) * n, P[1] - Math.sin(a) * n); g.lineTo(P[0] + Math.sin(a) * w, P[1] - Math.cos(a) * w); g.fill(); } }
    };
    for (let i = 0; i < 90; i++) { const p = i / 90, at = mix(REACH[1], FIRE - 280, 1 - (1 - p) ** 1.4), a = rnd(0, 2 * Math.PI), R = rnd(90, 300), drag = 5.5; show.spark(at, P[0] + Math.cos(a) * R, P[1] + Math.sin(a) * R, -Math.cos(a) * R * drag * .97, -Math.sin(a) * R * drag * .97, 430, i % 3 ? G : GW, rnd(5, 9), { drag, fall: 0, tail: .05 }); }

    // the great beam, from the point to the rocket; it seethes, and thins out after the blast
    const OUT = BOOM + 260, wide = far ? 230 : 300, L0 = len - CONE, ray = put(air, 'beamline', P[0] + L0 / 2, P[1], L0, wide), shot = img(document.createElement('div'), 'beam'); ray.style.opacity = 1; ray.style.transform = `rotate(${turn}rad)`; shot.className = 'pict shot'; ray.append(shot);
    const L = OUT - FIRE, HN = 26; run(shot, [{ transform: 'scale(.02, .08)', opacity: 1, offset: 0 }, { transform: 'scale(1, 1.2)', opacity: 1, offset: (HIT - FIRE) / L }, ...[...Array(HN)].map((_, i) => ({ transform: `scale(1, ${i % 2 ? .88 : 1.05})`, opacity: 1, offset: (HIT - FIRE + (i + 1) / (HN + 1) * (BOOM - HIT)) / L })), { transform: 'scale(1, 1.25)', opacity: 1, offset: (BOOM + 50 - FIRE) / L }, { transform: 'scale(1, .04)', opacity: 0, offset: 1 }], FIRE, L, 'linear', 'none');
    shineOn(...P, FIRE - 700, 900, G, .55, 1700);
    air.append(canvas);
    for (let i = 0; i < 80; i++) { const q = rnd(CONE / len, 1), v = rnd(900, 1700), s = rnd(-1, 1); show.spark(rnd(HIT, BOOM), D0[0] + ux * len * q - uy * s * wide * .2 * q, D0[1] + uy * len * q + ux * s * wide * .2 * q, ux * v - uy * s * 260, uy * v + ux * s * 260, 330, i % 2 ? G : GW, 7, { drag: 2, fall: 0, tail: .05 }); }
    for (let q = .2; q < 1; q += .2) shineOn(D0[0] + ux * len * q, D0[1] + uy * len * q, HIT - 120, 760, G, .5, 900);

    if (TURN) c.hear('turn', 0); c.hear('rest', TURN);
    // the rocket holds out for a moment: it shakes and glows, and sparks spray off it
    during(img(put(ground, 'pict', ...box), `clean-${K}-${o}`), HIT, BOOM + 40); const ship = img(put(ground, 'pict', ...box), `ship-${K}-${o}`), heat = put(ground, 'heat', ...box); heat.style.maskImage = heat.style.webkitMaskImage = ship.style.backgroundImage;
    const N = 22, tremble = [...Array(N + 1)].map((_, i) => { const p = i / N, a = (2 + 8 * p) * z; return { transform: i ? `${by((i % 2 ? a : -a), (i % 3 - 1) * a * .4, bw, bh)} rotate(${((i % 2 ? 1 : -1) * (.4 + 1.8 * p)).toFixed(2)}deg) scale(${(1 + .09 * p * p).toFixed(3)})` : 'none' }; });
    [ship, heat].forEach((el) => { el.style.transformOrigin = '50% 65%'; el.style.opacity = 0; run(el, tremble.map((q, i) => ({ ...q, opacity: el === ship ? 1 : .08 + .72 * (i / N) ** 1.4 })), HIT, BOOM + 40 - HIT, 'linear', 'none'); });
    const hit = put(air, 'orb', cx, cy, 300 * z, 300 * z); hit.style.setProperty('--c', G); run(hit, [...Array(13)].map((_, i) => ({ transform: `scale(${(i % 2 ? .7 : 1) * (.7 + .5 * i / 12)})`, opacity: .92 })), HIT - 20, BOOM - HIT + 20, 'linear', 'none'); shineOn(cx, cy, HIT, 1000 * z, G, .8, 800);
    for (let i = 0; i < 120; i++) { const a = turn + Math.PI + rnd(-1.5, 1.5), v = rnd(300, 1300) * z; show.out(rnd(HIT, BOOM), cx, cy, a, v, rnd(260, 560), [G, GW, HOT][i % 3], 8 * z, { drag: 2.2, fall: 700 }); }

    // The blast, in painted pictures: `boom` plays one through keyframes [ms, size, opacity, turn, up]
    burst(BOOM); const boom = (name, x, y, s, at, keys, flip) => { const el = img(put(air, 'pict', x, y, s, s), name), T = keys[keys.length - 1][0], m = flip ? -1 : 1; run(el, keys.map(([t, k, opacity, a = 0, up = 0]) => ({ transform: `${by(0, -up * z, s, s)} rotate(${a}deg) scale(${k * m}, ${k})`, opacity, offset: t / T })), at, T, 'linear', 'none').onfinish = () => el.remove(); return el; };
    const cellOf = (el, n) => { el.style.backgroundSize = '300% 200%'; el.style.backgroundPosition = `${n % 3 * 50}% ${n > 2 ? 100 : 0}%`; return el; }, B = 1.12 * z, by2 = cy - (far ? -6 : 10);
    shineOn(cx, cy, BOOM, 2300 * z, HOT, .9, 1700); for (const [d, s, col] of [[40, 2300, WHITE], [170, 1600, HOT]]) { const el = put(ground, 'ring', hx, hy, s, s * .62); el.style.setProperty('--c', col); run(el, [{ transform: 'scale(.04)', opacity: 0 }, { opacity: .8, offset: .08 }, { transform: 'scale(1)', opacity: 0 }], BOOM + d, 950, 'cubic-bezier(.12,.6,.4,1)'); }
    const smoke = (x, y, s, at, ms, n, { dx = 0, dy = -90, top = 1 } = {}) => { const el = cellOf(img(put(air, 'pict', x, y, s, s), 'smoke'), n), a = rnd(-9, 9), m = Math.random() < .5 ? -1 : 1, q = (p, k, op, r) => ({ transform: `${by(dx * p, dy * p, s, s)} rotate(${r}deg) scale(${k * m}, ${k})`, opacity: op }); run(el, [{ ...q(0, .2, 0, a), offset: 0 }, { ...q(.2, .8, top, a * .7), offset: .13 }, { ...q(.6, 1.02, top, 0), offset: .55 }, { ...q(.85, 1.1, top * .6, -a * .5), offset: .8 }, { ...q(1, 1.14, 0, -a), offset: 1 }], at, ms, 'linear', 'none').onfinish = () => el.remove(); };
    for (const [n, x, y, s, d, dx, dy] of [[1, -190, 20, 330, 330, -120, -120], [1, 190, 10, 350, 380, 130, -110], [4, -70, 110, 430, 420, -80, -20], [4, 110, 120, 400, 460, 110, -20], [1, 20, -170, 340, 520, 20, -150]]) smoke(cx + x * z, cy + y * z, s * 1.1 * z, BOOM + d, 2100, n, { dx: dx * z, dy: dy * z });
    boom('burnout', cx, by2, 900 * B, BOOM + 330, [[0, .5, 0, -5], [130, .72, 1, -3], [520, .86, 1, 0, 20], [1150, .97, 1, 3, 70], [1600, 1.04, .7, 5, 105], [2100, 1.1, 0, 7, 140]]);
    boom('ball', cx, by2, 1080 * B, BOOM + 90, [[0, .3, 0, 40], [40, .45, 1, 42], [150, .84, 1, 47], [330, .95, 1, 51], [560, 1, .9, 55], [760, 1.03, 0, 58]], true); boom('ball', cx, by2, 960 * B, BOOM + 60, [[0, .25, 0, -8], [40, .5, 1, -7], [140, 1.02, 1, -4], [230, .95, 1, -2], [430, 1, 1, 2], [620, 1.04, .85, 5], [820, 1.07, 0, 8]]);
    boom('flash', cx, by2, 1250 * B, BOOM - 50, [[0, .12, 1, -14], [70, .85, 1, -6], [130, 1.05, 1, 0], [200, 1.1, .9, 3], [290, 1.16, 0, 6]]);
    // two smaller blasts, then flames in the hole
    const POP = [[0, .2, 0, -10], [40, .55, 1, -8], [120, 1.1, 1, -3], [190, 1, 1, 0], [380, 1.05, 1, 5], [560, 1.12, 0, 9]]; [[-120, -30, 400, 560, 1], [130, -70, 360, 820, 1], [0, 0, 430, 1050, 4]].forEach(([x, y, s, d, n]) => { cellOf(boom('flames', hx + x * z, hy + y * z, s * z, BOOM + d, POP), n); smoke(hx + x * z, hy + (y - 30) * z, s * .8 * z, BOOM + d + 260, 1500, 1, { dy: -130 * z }); });
    [[-34, 0, 130, 3], [32, 6, 120, 5], [0, 14, 150, 3]].forEach(([x, y, s, n], i) => { const w = s * z, el = cellOf(img(put(air, 'pict', hx + x * z, hy + (y - s * .36) * z, w, w), 'flames'), n), M = 15; el.style.transformOrigin = '50% 92%'; run(el, [...Array(M)].map((_, j) => { const p = j / (M - 1), k = Math.min(1, p * 9) * (1 - p) ** .55; return { transform: `scale(${(k * (j % 2 ? .9 : 1.05) * (j % 4 < 2 ? 1 : -1)).toFixed(3)}, ${(k * (j % 2 ? 1.12 : .92)).toFixed(3)}) rotate(${j % 2 ? 3 : -3}deg)`, opacity: 1, easing: 'steps(1, end)' }; }), BOOM + 1250 + i * 70, 1750, 'linear', 'none'); });
    for (let i = 0; i < 4; i++) smoke(hx + rnd(-16, 16) * z, hy - 80 * z, (190 - i * 18) * z, BOOM + 1500 + i * 330, 1300, 0, { dx: rnd(-10, 40) * z, dy: -170 * z, top: .9 });
    for (let i = 0; i < 100; i++) show.out(BOOM + rnd(0, 70), cx, cy, rnd(0, 2 * Math.PI), rnd(500, 2400) * (.5 + z / 2), rnd(500, 1300), [HOT, WHITE, RED, HOT, i % 10 ? RED : G][i % 5], rnd(6, 12), { drag: 2.4, fall: 420 }); for (let i = 0; i < 60; i++) show.spark(BOOM + 700 + i * 34, hx + rnd(-30, 30) * z, hy, rnd(-70, 70), -rnd(120, 420) * z, rnd(500, 1000), i % 2 ? HOT : RED, 6, { drag: 1, fall: 200 });

    // the pieces: they fly all over the board, some like comets, bounce once, smoulder where they lie and are gone
    const deep = (y) => .66 + Math.max(0, y) / 1500 * .62, COUNT = 30, busy = Object.entries(c.L).filter(([n]) => view.s.stacks?.[n]?.length && n !== goal).map(([, q]) => q);
    for (let i = 0; i < COUNT; i++) {
      let a, R, tx, ty; for (let t = 0; t < 40; t++) { a = (far ? .02 + ((i + t * .37) / COUNT % 1) * 1.02 : -.56 + ((i + t * .37) / COUNT % 1) * .8) * Math.PI; R = 240 + rnd(0, 1) ** .8 * 1100; tx = hx + Math.cos(a) * R; ty = hy + Math.sin(a) * R * .95; if (ty > 190 && ty < 1540 && tx > -80 && tx < 1680 && !busy.some(([x, y]) => Math.abs(tx - x) < 105 && ty > y - 175 && ty < y + 60)) break; }
      const T = 620 + R * .5, H = rnd(150, 420), w = (i < 16 ? 112 : 74) * rnd(.85, 1.15), n = i < 20 ? i : i % 16, s0 = z * .6, s1 = deep(ty), sp = rnd(300, 800) * (i % 2 ? 1 : -1), T2 = 330, REST = 900 + rnd(0, 500), all = T + T2 + REST;
      const pos = (t) => { if (t < T) { const p = Math.max(0, t) / T, q = 1 - (1 - p) ** 1.9; return [cx + (tx - cx) * q, cy + (ty - cy) * q - H * 4 * p * (1 - p), (s0 + (s1 - s0) * p) * (1 + 1.1 * p * (1 - p) * 4 * (i % 4 === 0 ? 1 : .35)), sp * q]; } const p = Math.min(1, (t - T) / T2); return [tx + Math.cos(a) * 46 * p, ty - 40 * 4 * p * (1 - p) * s1, s1, sp + sp * .14 * p]; };
      const at = BOOM + 60 + rnd(0, 60); if (i % 3 === 0) { // a comet's tail behind it: the picture flies down to the left
        const s = w * 2.3, el = cellOf(img(put(air, 'pict', cx, cy, s, s), 'flames'), 2); el.style.transformOrigin = '30% 70%'; run(el, [...Array(15)].map((_, j) => { const t = j / 14 * T, [x, y, k] = pos(t), [x0, y0] = pos(t - 20), [x2, y2] = pos(Math.min(T - 1, t + 20)); return { transform: `${by(x - cx + s * .2, y - cy - s * .2, s, s)} rotate(${(Math.atan2(y2 - y0, x2 - x0) * 180 / Math.PI - 145).toFixed(1)}deg) scale(${(k * (j % 2 ? .92 : 1.06) * (1 - .35 * j / 14)).toFixed(3)})`, opacity: j < 14 ? 1 : 0, offset: j / 14 }; }), at, T, 'linear', 'none').onfinish = () => el.remove(); }
      const el = put(air, 'pict shard', cx, cy, w, w); img(el, `bits-${o}`); el.style.backgroundSize = '500% 400%'; el.style.backgroundPosition = `${n % 5 * 25}% ${Math.floor(n / 5) * 100 / 3}%`;
      const ts = [...[...Array(15)].map((_, j) => j / 14 * T), ...[1, 2, 3, 4, 5].map((j) => T + j / 5 * T2), all - 380, all]; run(el, ts.map((t, j) => { const [x, y, k, r] = pos(t); return { transform: `${by(x - cx, y - cy, w, w)} rotate(${r.toFixed(1)}deg) scale(${k.toFixed(3)})`, opacity: j === ts.length - 1 ? 0 : 1, offset: t / all }; }), at, all, 'linear', 'none').onfinish = () => el.remove();
      show.shed(at + 60, T - 60, (t) => pos(t + 30), [HOT, RED, WHITE], { every: i % 3 ? 40 : 26, spread: 8, size: 8, life: [260, 620], fall: 60 }); for (let j = 0; j < 9; j++) show.out(at + T, tx, ty, -rnd(.15, .85) * Math.PI, rnd(150, 420), rnd(200, 420), HOT, 6, { fall: 700 });
      if (i % 4 === 1) smoke(tx, ty - 30 * s1, 95 * s1, at + T + 60, 1100, i % 8 === 1 ? 0 : 1, { dy: -60, top: .85 });
    }
    air.append(canvas);

    let frame = 0, was = -1; const clock = run(canvas, [{ opacity: 1 }, { opacity: 1 }], 0, END, 'linear'); const paint = () => { if (!canvas.isConnected) return; frame = requestAnimationFrame(paint); const t = clock.currentTime ?? 0; if (t !== was) show.draw(was = t, charge); }; frame = requestAnimationFrame(paint); c.after(() => cancelAnimationFrame(frame));
    return END;
  },
  // The Shire: at dusk Dab the gardener pushes a cart of fireworks out from behind the winner's house. The rockets fly, out of the
  // biggest bursts a dragon of sparks, and it goes down the other house's chimney: the doors and the flag come out in the winner's colour.
  hills2d(c) {
    const { view, color, air, put, run, burst, made } = c, far = color === view.viewer, v = color[0], END = 8400, STOP = 1750, LIT = 2250, LAUNCH = 3150, BIRTH = 3750, DIVE = 2700, BOOM = BIRTH + DIVE;
    const img = (el, name) => { el.style.backgroundImage = `url(${url(`hills2d-w-${name}`)})`; return el; }, by = (x, y, w, h) => `translate(${(x / w * 100).toFixed(2)}%, ${(y / h * 100).toFixed(2)}%)`, sec = (x) => x / END;
    const inside = (host, cls, l, t, w, h) => { const el = document.createElement('div'); el.className = cls; el.style.cssText = `left:${l}%;top:${t}%;width:${w}%;height:${h}%`; host.append(el); return el; }, cell = (el, name, i, n) => { img(el, name); el.style.backgroundSize = `${n * 100}% 100%`; el.style.backgroundPosition = `${i / (n - 1) * 100}% 0`; return el; };
    const layer = () => { const el = document.createElement('div'); el.className = 'flow winshow'; view.$('.bl-static').append(el); return el; }, stay = layer(), ground = layer(); made.push(ground); view.fitBoard();
    const goal = Object.keys(view.m.nodes).find((n) => view.m.nodes[n].hq && view.m.nodes[n].hq !== color), holder = view.$('.board-holder');
    view.$(`.stack[data-node="${goal}"]`)?.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 150, duration: 350, fill: 'both' }); c.after(() => holder.classList.add(`won-${goal}`));
    const HOT = '255, 214, 120', WHITE = '255, 244, 214', { rgb: C, pale: C2 } = tone(color, v === 'r' ? { rgb: '255, 74, 60', pale: '255, 150, 60' } : { rgb: '70, 140, 255', pale: '110, 220, 255' }), PARTY = [[C, HOT], ['120, 255, 130', WHITE], [HOT, C], ['214, 120, 255', C2], [C2, WHITE], [C, WHITE], ['255, 130, 200', HOT]];

    // what stays: the doors (the far side has a second house) and the flag
    const last = [], door = (x, y, i, at) => { const el = cell(put(stay, 'pict', x, y, 130, 130), 'doors', i + (v === 'b' ? 1 : 0), 6); el.style.backgroundImage = `url(${url('hills2d-w-doors', color)})`; made.pop(); last.push(run(el, [{ opacity: 0 }, { opacity: 1 }], at, 1)); };
    const [dx, dy, dr, chx, chy] = far ? [805, 133, 38, 757, 12] : [803, 1483, 54, 752, 1310]; door(dx, dy, far ? 0 : 2, BOOM + 170); if (far) door(181, 302, 4, BOOM + 620);
    const banner = view.$('.bl-static').querySelectorAll('.shire .banner')[far ? 1 : 0], cloth = banner?.firstElementChild;
    if (cloth) { const theirs = cloth.cloneNode(); theirs.style.top = v === 'b' ? '-100%' : 0; theirs.style.backgroundImage = `url(${url('hills2d-flags', color)})`; theirs.style.opacity = 0; cloth.after(theirs); last.push(run(cloth, [{ opacity: 1 }, { opacity: 0 }], BOOM + 520, 1), run(theirs, [{ opacity: 0 }, { opacity: 1 }], BOOM + 520, 1)); banner.style.transformOrigin = '5% 50%'; run(banner, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)', offset: .3 }, { transform: 'scaleX(0)', offset: .4 }, { transform: 'scale(1.3, 1.2)', offset: .7 }, { transform: 'scaleX(1)' }], BOOM + 320, 620, 'ease-in-out', 'none'); }
    c.after(() => last.forEach((a) => a.finish()));

    // dusk, with lamplight showing in it, and the light the bursts throw on the grass
    const night = [{ opacity: 0 }, { opacity: 1, offset: sec(650) }, { opacity: 1, offset: sec(7450) }, { opacity: 0 }], dusk = (k) => night.map((f) => ({ ...f, opacity: f.opacity * k }));
    run(put(ground, 'evening', 800, 800, 3200, 3200), dusk(.62), 0, END, 'linear');
    [[704, 1477, 1.3], ...(far ? [] : [[914, 1477, 1.3]]), [733, 122, 1], [878, 122, 1], [343, 460, 1], [470, 460, 1], [1147, 787, 1.1], [1288, 787, 1.1], [101, 299, 1], [257, 285, 1]].forEach(([x, y, k]) => run(put(ground, 'lamplit', x, y, 150 * k, 150 * k), night, 0, END, 'linear'));
    const shineOn = (x, y, at, size, col, o = .5) => { const el = put(ground, 'shineon', x, y, size, size); el.style.setProperty('--c', col); run(el, [{ opacity: 0 }, { opacity: o, offset: .12 }, { opacity: 0 }], at, 900); };

    // Dab and his cart, coming round the hill. `wings` hides what is still behind it, and the hill's own edge lies over them
    const home = far, z = home ? 1.06 : .8, D = 216 * z, CT = 236 * z, foot = home ? 1462 : 206, edge = home ? 860 : 846, stopX = home ? 1214 : 1006, startX = edge - 130 * z, low = home ? 74 : -34, host = home ? air : ground, WW = 700, WH = 700;
    const wings = put(host, 'pit', edge + WW / 2, foot + 40 - WH / 2, WW, WH), at = (el, x, y, w, h) => Object.assign(el.style, { left: `${(x - edge - w / 2) / WW * 100}%`, top: `${(y - foot - 40 + WH - h / 2) / WH * 100}%`, width: `${w / WW * 100}%`, height: `${h / WH * 100}%` });
    const actor = (x, w, base) => { const el = document.createElement('div'); el.className = 'actor'; wings.append(el); at(el, x, foot - (base / 1024 - .5) * w, w, w); return el; };
    const cart = actor(stopX, CT, 940), dab = actor(stopX - 130 * z, D, 940), back = startX - stopX, T0 = 450, walk = STOP - T0;
    const roll = (w) => [...Array(21)].map((_, i) => { const p = i / 20, e = p < .85 ? p * 1.06 : 1 - (1 - p) ** 2 * 4.4; const x = back * (1 - e), hill = Math.max(0, 1 - e * 2.1); return { transform: `${by(x, low * hill * hill + (i % 2 ? -2.5 * z : 0), w, w)} rotate(${i === 20 ? 0 : (i % 2 ? .8 : -.8) - hill * 6}deg)`, offset: p }; });
    run(cart, roll(CT), T0, walk, 'linear'); [cart, dab].forEach((el) => run(el, [{ opacity: 1 }, { opacity: 1, offset: .94 }, { opacity: 0 }], 0, END, 'linear'));
    const box = cell(inside(cart, 'pict', 0, 0, 100, 100), 'cart', 0, 4), small = cell(inside(cart, 'pict', 0, 0, 100, 100), 'cart', 1, 4), big = cell(inside(cart, 'pict', 0, 0, 100, 100), 'cart', 2, 4); cart.append(big, small, box);
    const face = inside(cart, 'pict', (746 - 158) / 10.24, (765 - 158) / 10.24, 30.86, 30.86), wheel = img(inside(face, 'pict', 0, 0, 100, 100), 'wheel'); face.style.transformOrigin = wheel.style.transformOrigin = '50% 50%'; face.style.transform = 'scaleX(.753)'; run(wheel, [{ transform: 'rotate(-740deg)' }, { transform: 'rotate(0)' }], T0, walk, 'cubic-bezier(.3,.3,.6,1)');
    const pusher = inside(dab, 'actor', 0, 0, 100, 100), legs = [1, 2].map((i) => cell(inside(pusher, 'pict', 0, 0, 100, 100), 'dab', i, 4)), trunk = cell(inside(pusher, 'pict', 0, 0, 100, 100), 'dab', 0, 4), hooray = cell(inside(dab, 'pict', 0, 0, 100, 100), 'dab', 3, 4), TURN = STOP + 230;
    run(dab, roll(D), T0, walk, 'linear', 'backwards'); legs[0].style.transformOrigin = '40% 63%'; legs[1].style.transformOrigin = '55% 63%';
    const steps = 6; legs.forEach((el, i) => run(el, [...Array(steps + 1)].map((_, j) => ({ transform: `rotate(${j === steps ? 0 : j % 2 ? (i ? 46 : -44) : 0}deg)`, easing: 'ease-in-out' })), T0, walk, 'linear')); run(trunk, [...Array(13)].map((_, j) => ({ transform: `translateY(${j % 2 ? -2.4 : 0}%)`, easing: 'ease-in-out' })), T0, walk, 'linear');
    // he sees the fuse, jumps back and cheers
    const tick = (el, a, b) => run(el, [{ opacity: 1 }, { opacity: 1 }], a, b - a, 'linear', 'none'); tick(pusher, 0, TURN); tick(hooray, TURN, END); pusher.style.opacity = hooray.style.opacity = 0;
    const hop = (a, ms, x0, x1, h, r = 0) => [[a, x0, 0, 0], [a + ms * .25, x0 + (x1 - x0) * .25, -h * .75, r * .6], [a + ms * .5, (x0 + x1) / 2, -h, r], [a + ms * .75, x0 + (x1 - x0) * .75, -h * .75, r * .6], [a + ms, x1, 0, 0]], AWAY = (home ? -34 : -12) * z;
    const hops = [...hop(TURN - 60, 380, 0, AWAY, 46 * z, -8), ...[[2900, 1, 26], [3420, -1, 26], [3900, 1, 46], [4900, -1, 30], [5700, 1, 30], [6420, -1, 60], [6860, 1, 60], [7300, -1, 60], [7740, 1, 44]].flatMap(([a, s, h]) => hop(a, 380, AWAY, AWAY, h * z, s * 7))];
    const H0 = TURN - 60; run(dab, [...hops.map(([t, x, y, r]) => ({ transform: `${by(x, y, D, D)} rotate(${r}deg)`, offset: (t - H0) / (END - H0) })), { transform: by(AWAY, 0, D, D), offset: 1 }], H0, END - H0, 'linear', 'none');
    run(cart, [...Array(13)].map((_, i) => ({ transform: i === 12 ? 'none' : `${by((i % 2 ? 3 : -3) * z, i % 3 ? 0 : -3 * z, CT, CT)} rotate(${(i % 2 ? 1 : -1) * 1.3}deg)` })), LAUNCH - 560, 600, 'linear', 'none');
    const HB = home ? [edge + 80, 1440, 160, 300] : [edge + 65, 110, 130, 220], hill = img(put(host, 'pict', ...HB), `hide-${home ? 'near' : 'far'}`), shaded = put(host, 'evening', ...HB), gone = home ? END : STOP - 420, off = (list) => (home ? list : [...list.filter((f) => f.offset === undefined ? 0 : f.offset < sec(gone)), { opacity: list[1].opacity, offset: sec(gone) }, { opacity: 0, offset: sec(gone + 130) }, { opacity: 0 }]);
    run(hill, off([{ opacity: 1, offset: 0 }, { opacity: 1, offset: sec(650) }, { opacity: 1 }]), 0, END, 'linear', 'none'); shaded.style.maskImage = shaded.style.webkitMaskImage = hill.style.backgroundImage; shaded.style.maskSize = shaded.style.webkitMaskSize = '100% 100%'; run(shaded, off([{ opacity: 0, offset: 0 }, ...dusk(.62).slice(1)]), 0, END, 'linear', 'none');
    run(put(host, 'lamplit', home ? 914 : 878, home ? 1477 : 122, home ? 190 : 150, home ? 190 : 150), home ? night : off([{ opacity: 0, offset: 0 }, ...night.slice(1)]), 0, END, 'linear', 'none');

    // the sky: all the sparks are drawn on one canvas
    const sky = put(air, 'sparks', 800, 800, 2000, 2000); sky.remove(); const canvas = document.createElement('canvas'); canvas.className = 'sparks'; canvas.style.cssText = sky.style.cssText; air.append(canvas); const show = fireworks(canvas, [-200, -200, 2000, 2000]);
    const onCart = (X, Y) => [stopX + (X / 1024 - .5) * CT, foot + (Y - 940) / 1024 * CT];
    const FUSE = [[950, 620], [930, 540], [900, 470], [850, 462], [800, 500]], fuseAt = (t) => { const p = Math.min(3.999, t / (LIT - STOP + 120) * 4), i = Math.floor(p), f = p - i; return onCart(FUSE[i][0] + (FUSE[i + 1][0] - FUSE[i][0]) * f, FUSE[i][1] + (FUSE[i + 1][1] - FUSE[i][1]) * f); };
    show.shed(STOP - 120, LIT - STOP + 120, fuseAt, [HOT, WHITE], { every: 9, n: 2, spread: 3, life: [160, 380], size: 7 * z, fall: 120 }); for (let t = STOP - 120; t < LIT; t += 40) { const [x, y] = fuseAt(t - STOP + 120); show.spark(t, x, y, 0, 0, 90, HOT, 26 * z, { fall: 0, tail: 0 }); }
    // the rockets: [when it bursts, where, size]
    const [ox, oy] = onCart(560, 420), SPOTS = [[330, 480, .9], [1240, 640, .85], [760, 330, .9], [480, 1010, 1], [1130, 1010, .95], [820, 640, 1], [250, 760, .85]], KIND = ['flower', 'ring', 'crackle', 'star', 'willow', 'flower', 'ring'];
    const sheetW = 1150;
    const launch = (from, x, y, t0, ms, h, pic) => { const bigger = pic === 5, w = h * (bigger ? 300 / 420 : 170 / 420), el = img(put(air, 'pict skyrocket', from[0], from[1], w, h), 'rockets'), cw = bigger ? 300 : 170; el.style.backgroundSize = `${sheetW / cw * 100}% 100%`; el.style.backgroundPosition = `${pic * 170 / (sheetW - cw) * 100}% 0`;
      const mx = from[0] + (x - from[0]) * .35, my = Math.min(from[1], y) - (home ? 120 : 60) * (bigger ? 1.4 : 1), q = (p) => { const e = p < .5 ? 1.5 * p * p + .25 * p : 1 - (1 - p) * (1.15 - .15 * p) , u = Math.max(0, Math.min(1, e)); return [(1 - u) ** 2 * from[0] + 2 * u * (1 - u) * mx + u * u * x, (1 - u) ** 2 * from[1] + 2 * u * (1 - u) * my + u * u * y]; };
      run(el, [...Array(17)].map((_, i) => { const p = i / 16, [X, Y] = q(p), [A, B] = q(Math.min(1, p + .03)), [A0, B0] = q(Math.max(0, p - .03)); return { transform: `${by(X - from[0], Y - from[1], w, h)} rotate(${(Math.atan2(A - A0, B0 - B) * 180 / Math.PI).toFixed(1)}deg) scale(${(1 + p * (bigger ? .9 : .25)).toFixed(2)})`, opacity: 1 }; }), t0, ms, 'linear', 'none');
      show.shed(t0, ms, (t) => q(Math.max(0, t / ms - .04)), [HOT, WHITE, '255, 150, 60'], { every: bigger ? 5 : 9, n: 2, spread: bigger ? 9 : 5, size: bigger ? 9 : 6, life: [280, 640] }); };
    SPOTS.forEach(([x, y, k], i) => { const t0 = LIT + i * 118, ms = 560; launch([ox + (i * 37 % 90 - 45) * z, oy], x, y, t0, ms, 84 * z, [1, 2, 4][i % 3]); show.burst(t0 + ms, x, y, k, ...PARTY[i], KIND[i]); shineOn(x, y + 60, t0 + ms, 900, PARTY[i][0]); });
    run(small, [{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }], LIT, 7 * 118, 'steps(4, end)'); tick(big, 0, LAUNCH); tick(box, 0, END); small.style.opacity = 1; big.style.opacity = 0;
    for (let i = 0; i < 60; i++) { const [x, y] = onCart(560, 470); show.spark(LIT + i * 15, x, y, (Math.random() - .5) * 420 * z, -Math.random() * 420 * z, 420, i % 2 ? HOT : WHITE, 7 * z, { fall: 700 }); }

    // the biggest one, and the dragon that comes out of it
    const PTS = far ? [[0, 800, 840, .2], [330, 800, 650, .95], [820, 1130, 440, 1], [1240, 1180, 880, 1.1], [1680, 640, 990, 1.05], [2080, 380, 560, .9], [2420, 590, 180, .6], [DIVE, chx, chy, .1]] : [[0, 800, 760, .2], [330, 800, 570, .95], [820, 450, 390, .95], [1240, 350, 800, 1.05], [1680, 720, 1060, 1.1], [2060, 1120, 800, 1], [2420, 900, 960, .66], [DIVE, chx, chy, .1]];
    const [bx, by0] = [PTS[0][1], PTS[0][2]]; launch(onCart(700, 330), bx, by0, LAUNCH, BIRTH - LAUNCH, 118 * z, 5); show.burst(BIRTH, bx, by0, 1.5, C, HOT, 'flower'); show.burst(BIRTH + 60, bx, by0, 1.2, C2, WHITE, 'willow'); shineOn(bx, by0, BIRTH, 1900, C, .8);
    run(put(air, 'flash', bx, by0, 860, 860), [{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(.8)', opacity: .8, offset: .2 }, { transform: 'scale(1)', opacity: 0 }], BIRTH - 40, 620);
    const way = flight(PTS, DIVE, 30), DW = 720, wyrm = put(air, 'film4 wyrm', 0, 0, DW, DW), sheet = img(inside(wyrm, 'pict', 0, 0, 600, 400), `dragon-${v}`);
    run(wyrm, way.map((p, i) => ({ transform: `${by(p.x, p.y, DW, DW)} rotate(${(i < 2 ? 0 : p.r).toFixed(1)}deg) scale(${p.k.toFixed(3)})`, opacity: 1, offset: Math.min(1, p.t / DIVE) })), BIRTH, DIVE, 'linear', 'none');
    const loop = sheet.animate([...[...Array(24)].map((_, n) => ({ transform: `translate(${-(n % 6) * 100 / 6}%, ${-Math.floor(n / 6) * 25}%)`, offset: n / 24, easing: 'steps(1, end)' })), { transform: 'none', offset: 1 }], { duration: 760, iterations: Infinity }); c.keep(loop);
    const where = (t, side = 0) => { const p = way[Math.min(way.length - 1, Math.round(t / 30))], a = p.r * Math.PI / 180, off = side * DW * .4 * p.k, d = DW * (side ? -.08 : .3) * p.k; return [p.x + Math.cos(a) * off - Math.sin(a) * d, p.y + Math.sin(a) * off + Math.cos(a) * d]; };
    show.shed(BIRTH + 150, DIVE - 200, (t) => where(t + 150), [C, HOT, C2], { every: 9, n: 2, spread: 22, size: 9, life: [500, 1000] }); for (const s of [-1, 1]) show.shed(BIRTH + 300, DIVE - 500, (t) => where(t + 300, s), [C, HOT], { every: 20, spread: 14, size: 7, life: [400, 800] });
    for (let t = 200; t < DIVE - 200; t += 260) { const [x, y] = where(t); shineOn(x, y, BIRTH + t - 100, 800, C, .42); }

    // down the chimney: the house fills with light, sparks shoot out of the top, and the doors change
    burst(BOOM); const hz = far ? .8 : 1.15;
    run(put(air, 'flash', dx, dy - 40 * hz, 760 * hz, 760 * hz), [{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(.8)', opacity: 1, offset: .16 }, { transform: 'scale(1)', opacity: 0 }], BOOM - 30, 900); shineOn(dx, dy, BOOM, 1700 * hz, C, .9);
    run(put(air, 'rays', dx, dy, 1100 * hz, 1100 * hz), [{ transform: 'scale(.15) rotate(0)', opacity: 0 }, { transform: 'scale(.8) rotate(16deg)', opacity: .8, offset: .2 }, { transform: 'scale(1) rotate(44deg)', opacity: 0 }], BOOM + 60, 1500);
    run(put(air, 'blaze', dx, dy, dr * 2.5, dr * 2.5), [{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .45 }, { opacity: 0 }], BOOM - 20, 900); if (far) { run(put(air, 'blaze', 181, 302, 100, 100), [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: 0 }], BOOM + 480, 620); show.burst(BOOM + 560, 181, 290, .42, C, HOT, 'flower'); }
    for (let i = 0; i < 170; i++) show.spark(BOOM + i * 6, chx + (Math.random() - .5) * 14 * hz, chy, (Math.random() - .5) * 460 * hz, -(300 + Math.random() * 620) * hz, 700 + Math.random() * 600, [C, HOT, WHITE, C2][i % 4], 8 * hz, { fall: 760 * hz, drag: 1.2 });
    for (let i = 0; i < 50; i++) show.out(BOOM + 20, dx, dy, i / 50 * 2 * Math.PI, (380 + Math.random() * 420) * hz, 700 + Math.random() * 400, i % 2 ? C : HOT, 9 * hz);
    [[430, 620, 1.1, 'star'], [1190, 520, 1.1, 'flower'], [800, 860, 1.2, 'ring'], [330, 1080, 1, 'willow'], [1240, 1060, 1, 'crackle'], [800, 420, 1.1, 'flower']].forEach(([x, y, k, kind], i) => { const t = BOOM + 260 + i * 170; show.burst(t, x, y, k, i % 2 ? C2 : C, i % 2 ? C : HOT, kind); shineOn(x, y + 60, t, 1000, C); });

    let frame = 0, was = -1; const clock = run(canvas, [{ opacity: 1 }, { opacity: 1 }], 0, END, 'linear'); const paint = () => { if (!canvas.isConnected) return; frame = requestAnimationFrame(paint); const t = clock.currentTime ?? 0; if (t !== was) show.draw(was = t); }; frame = requestAnimationFrame(paint); c.after(() => cancelAnimationFrame(frame));
    return END;
  },
  // Battlefield: a toy plane in the winner's colour drops three crates on parachutes. Smoke bursts out of them, in it the sandcastle
  // falls to a heap, and up comes one in the winner's colour, which stays. The plane returns for a barrel roll while the towers fire flares.
  trenches2d(c) {
    const { view, color, flip, air, put, run, burst, made } = c, far = color === view.viewer, v = color[0], o = v === 'r' ? 'b' : 'r', END = 8300, FALL = 4420, HEAP = 4900, RISE = 5760, BACK = 6430;
    const img = (el, name) => { el.style.backgroundImage = `url(${url(name.startsWith('trenches') ? name : `trenches2d-w-${name}`)})`; return el; }, rnd = (a, b) => a + Math.random() * (b - a);
    const by = (x, y, w, h) => `translate(${(x / w * 100).toFixed(2)}%, ${(y / h * 100).toFixed(2)}%)`, inside = (host, cls, l, t, w, h) => { const el = document.createElement('div'); el.className = cls; el.style.cssText = `left:${l}%;top:${t}%;width:${w}%;height:${h}%`; host.append(el); return el; };
    const layer = () => { const el = document.createElement('div'); el.className = 'flow winshow'; view.$('.bl-static').append(el); return el; }, stay = layer(), ground = layer(); made.push(ground); view.fitBoard();
    // the castle that was taken: its picture's box on the board, middle, foot, height, size, and the heap's width and foot
    const K = far ? 'far' : 'near', [bx, by_, bw, bh, cx, foot, tall, z, hw, hf] = far ? [600, -80, 420, 420, 801, 222, 262, 1, 480, 256] : [560, 1200, 500, 440, 801, 1576, 350, 1.35, 640, 1610];
    const box = [bx + bw / 2, by_ + bh / 2, bw, bh], holder = view.$('.board-holder'), goal = Object.keys(view.m.nodes).find((n) => view.m.nodes[n].hq && view.m.nodes[n].hq !== color);
    view.$(`.stack[data-node="${goal}"]`)?.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 150, duration: 350, fill: 'both' }); c.after(() => holder.classList.add(`won-${goal}`));

    // what stays: the castle in the winner's colour with its two pennants
    const old = [...view.$('.bl-static').querySelectorAll('.wind .pennant')].filter((el, i) => (i > 1) === far), wind = document.createElement('div'); wind.className = `wind${flip ? ' back' : ''}`; wind.style.cssText = 'left:0;top:0;width:100%;height:100%;opacity:1;overflow:visible'; stay.append(wind);
    const last = old.map((el) => run(el, [{ opacity: 1 }, { opacity: 0 }], FALL, 60));
    (far ? [[709, -3, .74], [889, -3, .74]] : [[675, 1249, 1], [926, 1248, 1]]).forEach(([x, y, k], i) => {
      const pole = put(wind, 'mast', x + 44 * k, y - 44 * k, 110 * k, 100 * k); made.pop(); pole.innerHTML = `<div class="pennant"><u style="top:${v === 'b' ? -100 : 0}%;background-image:url(${url('trenches2d-flags', color)});animation-delay:${-i * .41}s"></u></div>`;
      last.push(run(pole, [{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1.25)', opacity: 1, offset: .5, easing: 'ease-in-out' }, { transform: 'scale(.94)', opacity: 1, offset: .75, easing: 'ease-in-out' }, { transform: 'scale(1)', opacity: 1 }], BACK + 40 + i * 170, 560));
    });
    const home = img(put(stay, 'pict', ...box), `${K}-${v}`); made.pop(); last.push(run(home, [{ opacity: 0 }, { opacity: 1 }], BACK, 1)); c.after(() => last.forEach((a) => a.finish()));

    // bare sand, the old castle going down into it, the heap, the new castle coming up
    const during = (el, a, b) => run(el, [{ opacity: 1 }, { opacity: 1 }], a, b - a, 'linear', 'none');
    during(img(put(ground, 'pict', ...box), `bare-${K}`), FALL, BACK);
    const ph = 700, pit = put(ground, 'pit', cx, foot - ph / 2, bw, ph), well = (name) => { const el = inside(pit, 'pict', (bx - cx + bw / 2) / bw * 100, (by_ - foot + ph) / ph * 100, 100, bh / ph * 100); return img(el, name); };
    const down = well(`${K}-${o}`), up = well(`${K}-${v}`), sway = (t, y, x, r) => ({ transform: `${by(x, y, bw, bh)} rotate(${r}deg)`, offset: t });
    during(down, FALL, HEAP); run(down, [sway(0, 0, 0, 0), ...[...Array(10)].map((_, i) => sway((i + 1) / 11, tall * ((i + 1) / 11) ** 1.8, (i % 2 ? -5 : 5) * z, (i % 2 ? -1 : 1) * .9 + i * .22)), sway(1, tall * 1.02, 0, 3)], FALL, HEAP - FALL, 'linear');
    during(up, RISE, BACK + 60); run(up, [{ ...sway(0, tall, 0, 0), easing: 'cubic-bezier(.3,.1,.4,1)' }, { ...sway(.72, -13 * z, 0, 0), easing: 'ease-in-out' }, { ...sway(.88, 4 * z, 0, 0), easing: 'ease-in-out' }, sway(1, 0, 0, 0)], RISE, BACK - RISE, 'linear');
    const hh = hw * .48, heap = img(put(ground, 'pict heap', cx, hf - hh / 2, hw, hh), `heap-${o}`);
    run(heap, [{ transform: 'scale(.7, .1)', opacity: 0 }, { transform: 'scale(.85, .4)', opacity: 1, offset: .13 }, { transform: 'scale(1.03, 1.06)', opacity: 1, offset: .3, easing: 'ease-in-out' }, { transform: 'scale(1)', opacity: 1, offset: .38 }, { transform: 'scale(1)', opacity: 1, offset: .62, easing: 'ease-in' }, { transform: 'scale(1.04, .5)', opacity: 1, offset: .84 }, { transform: 'scale(1.06, .15)', opacity: 0 }], FALL + 60, BACK - FALL, 'ease-out');
    if (far) during(img(put(ground, 'pict', ...box), 'deck'), FALL, BACK + 60);

    // smoke: one of four shapes, in the winner's colour or that of the sand. It swells up, drifts and thins out
    const worn = tone(color, {}).name || (v === 'r' ? 'Red' : 'Blue'), first = ['Red', 'Blue'].indexOf(worn), more = ['Green', 'Purple', 'Gold', 'Brown'].indexOf(worn);
    const smog = (host, x, y, size, at, ms, { sand, dx = 0, dy = -40, top = .95, from = .25, to = 1.3, hold = .5 } = {}) => {
      const el = put(host, 'smog', x, y, size, size), r = rnd(-40, 40); el.style.backgroundPosition = `${Math.floor(rnd(0, 4)) * 33.3333}% ${sand ? 100 : more < 0 ? first * 50 : more * 33.3333}%`; if (!sand && more >= 0) { img(el, 'puffs2'); el.style.backgroundSize = '400% 400%'; }
      const a = run(el, [{ transform: `scale(${from}) rotate(${r}deg)`, opacity: 0 }, { transform: `${by(dx * .45, dy * .3, size, size)} scale(${to * .72}) rotate(${r * .8}deg)`, opacity: top, offset: .16, easing: 'linear' }, { transform: `${by(dx * .8, dy * .7, size, size)} scale(${to * .9}) rotate(${r * .3}deg)`, opacity: top, offset: hold, easing: 'ease-in' }, { transform: `${by(dx, dy, size, size)} scale(${to}) rotate(${-r * .2}deg)`, opacity: 0 }], at, ms); a.onfinish = () => el.remove(); return el;
    };

    // the plane: `craft` flies along the path; the propeller turns before or behind the body
    const spin = (host, x, y, d, squash) => { const s = inside(host, 'airscrew', x - d / 2, y, d, 0); s.style.height = 'auto'; s.style.aspectRatio = 1; s.style.transform = `translateY(-50%) ${squash}`; const b = inside(s, 'blades', 0, 0, 100, 100); b.innerHTML = BLADES; b.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 310, iterations: Infinity }); };
    const PATH = far ? [[560, 500, 2080, 1.2], [1150, 660, 1330, 1], [1800, 850, 690, .78], [2500, 800, 120, .6], [3250, 660, -620, .46]] : [[560, 1130, -620, .44], [1300, 900, 40, .58], [2000, 740, 660, .8], [2700, 830, 1420, 1.08], [3350, 1060, 2300, 1.4]];
    const fly = flight(PATH.map(([t, ...p]) => [t - PATH[0][0], ...p]), PATH[4][0] - PATH[0][0]), T0 = PATH[0][0], T1 = PATH[4][0] - T0, PW = 640, PH = PW * (far ? 864 / 960 : 820 / 960), turn = (r) => (far ? r : ((r - 180) % 360 + 540) % 360 - 180) * .8;
    const pos = (t) => fly[Math.max(0, Math.min(fly.length - 1, Math.round((t - T0) / 50)))], path = (w, h, f) => fly.map((p) => ({ transform: f(p, w, h), offset: Math.min(1, p.t / T1) }));
    const shade = img(put(ground, 'pict', 0, 0, PW, PW * .9), 'shade'), high = (p) => 210 * p.k; run(shade, path(PW, PW * .9, (p, w, h) => `${by(p.x + 90 * p.k, p.y + high(p), w, h)} scale(${p.k * .92}, ${p.k * .66 * (far ? 1 : -1)}) rotate(${far ? turn(p.r) : -turn(p.r)}deg)`).map((f) => ({ ...f, opacity: .42 })), T0, T1, 'linear', 'none');
    for (let t = T0 + 200; t < T0 + 2300; t += 130) { const p = pos(t); if (p.y + high(p) > 60 && p.y < 1650) for (const s of [-1, 1]) smog(ground, p.x + 90 * p.k + s * rnd(60, 190) * p.k, p.y + high(p) + rnd(-20, 40) * p.k, 170 * p.k, t, 900, { sand: 1, dx: s * 120 * p.k, dy: -46 * p.k, top: .8, hold: .3 }); }

    c.hear('all', 0); c.hear(far ? 'go' : 'come', 0);
    // three crates: the first two come down beside the castle, the last one on it
    const D = far ? [[1650, 3560, 618, 316], [1830, 3860, 992, 322], [2010, 4180, 801, 160]] : [[1650, 3560, 548, 1572], [1830, 3860, 1058, 1590], [2010, 4180, 801, 1420]], CH = (far ? 236 : 262) * z, CW = CH * 700 / 1200;
    D.forEach(([at, land, x, y], i) => {
      const p = pos(at), s0 = far ? p.k * 1.5 : p.k * .95, ms = land - at, way = flight([[0, p.x, p.y + 50 * p.k, s0], [ms * .3, x + (p.x - x) * .42, far ? y - 110 + i * 40 : y - 660 + i * 20, 1 + (s0 - 1) * .5], [ms * .62, x + (i % 2 ? 26 : -26) * z, far ? y - 96 : y - 190 * z, 1], [ms, x, y, 1]], ms, 40);
      const drop = put(air, 'drop3', x, y - CH / 2, CW, CH); run(drop, way.map((q) => ({ transform: `${by(q.x - x, q.y - y, CW, CH)} scale(${q.k.toFixed(3)})`, opacity: 1, offset: Math.min(1, q.t / ms) })), at, ms, 'linear', 'none');
      const swing = inside(drop, 'swing', 0, 0, 100, 100), n = 7; run(swing, [...Array(n + 1)].map((_, j) => ({ transform: `rotate(${j === n ? 0 : (j % 2 ? 1 : -1) * (i % 2 ? -1 : 1) * 13 * (1 - j / n) ** .8}deg)`, easing: 'ease-in-out' })), at, ms);
      const silk = img(inside(swing, 'pict silk', 0, 0, 100, 100), `chute-${v}`), OPEN = [420, 520, 460][i]; run(silk, [{ transform: 'scale(.06, .02)', opacity: 0 }, { transform: 'scale(.22, .8)', opacity: 1, offset: .35 }, { transform: 'scale(1.14, .93)', opacity: 1, offset: .68, easing: 'ease-in-out' }, { transform: 'scale(.95, 1.04)', opacity: 1, offset: .85, easing: 'ease-in-out' }, { transform: 'scale(1)', opacity: 1 }], at + OPEN, 460);
      img(inside(swing, 'pict load', 0, 0, 100, 100), `chute-${v}`);
      run(put(ground, 'spot', x + 12 * z, y - 6 * z, 130 * z, 56 * z), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1)', opacity: .5 }], at + ms * .3, ms * .7, 'ease-in', 'none');
      // it lands: the silk sinks, the crate springs open, and smoke bursts out
      const limp = img(put(air, 'pict limp', x, y - CH / 2, CW, CH), `chute-${v}`); run(limp, [{ transform: 'scale(1)', opacity: 1 }, { transform: `${by(26 * z, 30 * z, CW, CH)} scale(1.1, .62) rotate(9deg)`, opacity: 1, offset: .5 }, { transform: `${by(54 * z, 40 * z, CW, CH)} scale(1.16, .2) rotate(16deg)`, opacity: 0 }], land, 520, 'ease-in', 'none');
      if (i < 2) { const w = 146 * z, open = img(put(air, 'pict', x + w * .01, y - w * .25, w, w * .933), 'open'); run(open, [{ transform: 'scale(.5, .7)', opacity: 1 }, { transform: 'scale(1.16, .92)', opacity: 1, offset: .04, easing: 'ease-in-out' }, { transform: 'scale(1)', opacity: 1, offset: .08 }, { transform: 'scale(1)', opacity: 1, offset: .82 }, { transform: 'scale(.9)', opacity: 0 }], land, BACK + 350 - land, 'ease-out', 'none'); }
      run(put(air, 'flash', x, y - 40 * z, 330 * z, 330 * z), [{ transform: 'scale(.1)', opacity: 0 }, { transform: 'scale(.8)', opacity: 1, offset: .25 }, { transform: 'scale(1)', opacity: 0 }], land - 30, 420);
      for (let j = 0; j < 9; j++) { const a = j / 9 * 2 * Math.PI + rnd(0, .5); smog(air, x + Math.cos(a) * 24 * z, y - 34 * z + Math.sin(a) * 16 * z, rnd(120, 170) * z, land + rnd(0, 70), rnd(1250, 1700), { dx: Math.cos(a) * 130 * z, dy: Math.sin(a) * 66 * z - 50 * z, hold: .4 }); }
    });
    burst(4180);
    // the cloud that hides the castle; it opens from the top, so the heap shows for a moment
    for (let j = 0; j < 24; j++) { const row = Math.floor(j / 5), x = cx + (j % 5 - 2) * hw * .2 + rnd(-34, 34) * z, y = foot + 4 * z - row * tall * .24 + rnd(-24, 24) * z, at = 4190 + (4 - row) * 34 + Math.abs(j % 5 - 2) * 36; smog(air, x, y, rnd(210, 340) * z, at, rnd(980, 1120) + row * -40 + 40, { dx: (x - cx) * .5, dy: -rnd(30, 90) * z, hold: .56, top: 1, to: 1.45 }); }
    for (let j = 0; j < 22; j++) { const s = j % 2 ? 1 : -1, x = cx + s * rnd(.1, .46) * hw; smog(ground, x, hf - rnd(6, 46) * z, rnd(90, 150) * z, RISE - 60 + j * 24, rnd(620, 900), { sand: 1, dx: s * rnd(30, 90) * z, dy: -rnd(20, 70) * z, hold: .3 }); }

    // over all that, the plane; on its way back it is seen from the side, rolls over once and leaves a trail of smoke
    const craft = put(air, 'craft', 0, 0, PW, PH); if (far) spin(craft, 50, 15.5, 37, 'scaleY(.36)'); img(inside(craft, 'pict', 0, 0, 100, 100), `${far ? 'back' : 'front'}-${v}`);
    if (!far) { spin(craft, 50, 80.5, 50, 'scaleY(.74)'); img(inside(craft, 'pict nose', 0, 0, 100, 100), `front-${v}`); }
    run(craft, path(PW, PH, (p, w, h) => `${by(p.x, p.y, w, h)} rotate(${turn(p.r).toFixed(2)}deg) scale(${p.k.toFixed(3)}, ${(p.k * (1 - Math.min(.12, Math.abs(turn(p.r)) / 260))).toFixed(3)})`).map((f) => ({ ...f, opacity: 1 })), T0, T1, 'linear', 'none');
    const R0 = 5950, R1 = 2000, SW = 560, lap = flight([[0, -420, 1130, .9], [560, 260, 1010, 1], [1080, 820, 740, 1.06], [1560, 1330, 560, 1], [2000, 2060, 470, .9]], R1), ROLL = [620, 860], tail = (p) => { const a = (p.r - 90) * Math.PI / 180; return [p.x - Math.cos(a) * SW * .4 * p.k, p.y - Math.sin(a) * SW * .4 * p.k]; };
    lap.forEach((p, i) => { if (p.x < -200 || p.x > 1850) return; for (const h of [0, 25]) { const n = lap[Math.min(i + 1, lap.length - 1)], [x, y] = tail(h ? { x: (p.x + n.x) / 2, y: (p.y + n.y) / 2, r: p.r, k: p.k } : p); smog(air, x + rnd(-8, 8), y + rnd(-8, 8), 118, R0 + p.t + h, 1150, { dx: rnd(-20, 20), dy: rnd(-26, 10), from: .4, to: 1.55, hold: .3, top: .92 }); } });
    const lapper = put(air, 'craft', 0, 0, SW, SW), film = inside(lapper, 'film4', 0, 0, 100, 100), sheet = img(inside(film, 'pict', 0, 0, 600, 400), `roll-${v}`), cell = (n) => `translate(${-(n % 6) * 100 / 6}%, ${-Math.floor(n / 6) * 25}%)`;
    run(sheet, [...[...Array(24)].map((_, n) => ({ transform: cell(n), offset: n / 24, easing: 'steps(1, end)' })), { transform: cell(0), offset: 1 }], R0 + ROLL[0], ROLL[1], 'linear');
    spin(lapper, 86.4, 55.7, 40, 'rotate(10.5deg) scaleX(.387)'); const hub = inside(lapper, 'film4 hub', 0, 0, 100, 100); img(inside(hub, 'pict', 0, 0, 600, 400), `roll-${v}`);
    run(lapper, lap.map((p) => ({ transform: `${by(p.x, p.y, SW, SW)} rotate(${(p.r - 100.5).toFixed(2)}deg) scale(${p.k.toFixed(3)})`, opacity: 1, offset: p.t / R1 })), R0, R1, 'linear', 'none');

    // the four green towers fire flares
    ['s1', 's2', 'e', 'h'].map((n) => c.L[n]).sort((a, b) => a[0] - b[0]).forEach(([x, y, k], i) => {
      const at = 6420 + i * 210, H = 300 * k, tx = x + (800 - x) * .12, hue = put(air, 'flare', x, y - 50, 70 * k, 220 * k); run(hue, [{ transform: 'translateY(0) scale(.4, .3)', opacity: 0 }, { opacity: 1, offset: .15 }, { transform: `${by(tx - x, -H, 70 * k, 220 * k)} scale(1, .8)`, opacity: 1, offset: .92 }, { transform: `${by(tx - x, -H, 70 * k, 220 * k)} scale(.6, .3)`, opacity: 0 }], at, 520, 'cubic-bezier(.2,.6,.5,1)');
      smog(air, x, y - 40, 90 * k, at - 20, 700, { sand: 1, dy: -20 }); burstOfLight(c, tx, y - 50 - H - 70 * k, at + 500, .42 * k, 14);
    });
    return END;
  },
  // Caribbean Sea: the winner's ship rolls out a cannon and fires on the ship that was taken. The noise wakes the Kraken: four arms, each
  // with a part of its own (kraken.js bends them), seize the ship and drag it under. The sea calms, and up comes a ship in the winner's
  // colour, which stays.
  bay2d(c) {
    const { view, color, air, put, run, burst, made } = c, far = color === view.viewer, v = c.flip ? 'b' : 'r', END = 7650, RISE = 2600, SLAM = 3900, PULL = 4550, GONE = 5250, UP = 5850;
    const img = (el, name) => { el.style.backgroundImage = `url(${url(name)})`; return el; }, pick = (t) => t[Math.floor(Math.random() * t.length)], rnd = (a, b) => a + Math.random() * (b - a), pcts = (x, y, w, h) => `translate(${(x / w * 100).toFixed(2)}%, ${(y / h * 100).toFixed(2)}%)`;
    // each boat: its place in the drawing order, x, y, width, height, over the land?, and its mast: x and y of the foot, x of the top
    const sea = view.$('.bl-static .sea'), holder = view.$('.board-holder'), nodes = view.m.nodes, NEAR = [.55, .74, .57], FAR = [.46, .62, .46], SHIP = c.flip ? { HB2: [1, 1218, 1087, 379, 420, 1, NEAR], HB1: [2, 8, 1088, 355, 387, 1, [.36, .7, .28]], HR: [0, 645, -32, 268, 292, 0, FAR] } : { HR: [2, 732, 1105, 379, 420, 1, NEAR], HB1: [0, 1017, 1, 275, 302, 0, FAR], HB2: [1, 299, 1, 258, 301, 0, FAR] };
    const ids = (mine) => Object.keys(nodes).filter((n) => nodes[n].hq && (nodes[n].hq === color) === mine), foes = ids(false), goal = foes.find((n) => view.s.stacks?.[n]?.at(-1)?.[0] === color[0]) || foes[0], boats = sea.querySelectorAll('u.boat:not(.winshow)');
    const [, sx, sy, sw, sh, over, mast] = SHIP[goal], cx = sx + sw / 2, foot = sy + sh, orig = boats[SHIP[goal][0]];

    // layers inside the sea, each as large as the board: under the boats, where the taken ship lies (beneath the bridges when far), the
    // dark of the storm, and the winner's ships over that, to be seen well
    const level = (before) => { const el = document.createElement('div'); el.className = 'winshow brine'; sea.insertBefore(el, before); made.push(el); return el; };
    const deep = level(boats[0].parentNode.querySelector('u')), low = level(over ? null : sea.querySelector('img:not(.lap)')), sky = level(null), deck = level(null), ground = document.createElement('div'); ground.className = 'flow winshow'; view.$('.bl-static').append(ground); made.push(ground); view.fitBoard();
    // a copy of a boat keeps bobbing exactly as the boat itself does
    const twin = (u, turned) => { const el = u.cloneNode(); el.style.visibility = ''; if (turned) el.style.backgroundImage = `url(${url(`bay2d-${v}-turned`, color)})`; return el; }, sync = (el, u) => { const a = el.getAnimations()[0], b = u.getAnimations()[0]; if (a && b) a.currentTime = b.currentTime; }, fill = (el) => { Object.assign(el.style, { left: 0, top: 0, width: '100%', height: '100%' }); return el; };
    for (const n of foes) { // the ships in their new colour, for good
      const u = boats[SHIP[n][0]], el = twin(u, true); el.classList.add('winshow'); el.style.opacity = 0; u.after(el); sync(el, u); c.after(() => { el.getAnimations().forEach((a) => a.effect?.getKeyframes().some((k) => 'opacity' in k) && a.cancel()); el.style.opacity = 1; u.style.visibility = 'hidden'; });
      if (n !== goal) run(el, [{ opacity: 0 }, { opacity: 1 }], UP + 450, 400);
    }
    view.$(`.stack[data-node="${goal}"]`)?.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 200, duration: 350, fill: 'both' }); c.after(() => holder.classList.add(`won-${goal}`));
    const storm = put(sky, 'dusk', 800, 740, 1700, 2000); storm.style.background = `radial-gradient(circle at ${(cx + 50) / 17}% ${(sy + sh / 2 + 260) / 20}%, #0c1a3c50 0 6%, #0a1430 32%)`; // lighter round the ship that all look at
    run(storm, [{ opacity: 0 }, { opacity: .5, offset: .1 }, { opacity: .58, offset: RISE / END }, { opacity: .58, offset: GONE / END }, { opacity: 0, offset: (UP + 500) / END }, { opacity: 0 }], 0, END, 'linear');

    // smoke and fire
    const puff = (kind, x, y, at, s, dx, up, ms = 900) => { const el = put(air, 'puff', x, y, s, s); el.style.backgroundPosition = `${pick(kind === 'fire' ? [0, 33.333] : [66.667, 100])}% 0`;
      run(el, [{ transform: 'scale(.3)', opacity: 0 }, { opacity: 1, offset: .16 }, { transform: `${pcts(dx, -up, s, s)} scale(1.2) rotate(${rnd(-30, 30).toFixed(0)}deg)`, opacity: 0 }], at, ms, 'cubic-bezier(.15,.6,.5,1)').onfinish = () => el.remove(); };
    // everything that comes out of the water is cut off at its own waterline; `well` inside is as large as the board again
    const pit = (host, x, floor, w, round) => { const h = 1100, el = put(host, 'pit', x, floor - h / 2, w, h), well = document.createElement('div'); el.style.borderRadius = `0 0 50% 50% / 0 0 ${round / h * 100}% ${round / h * 100}%`; well.className = 'well';
      well.style.cssText = `left:${-(x - w / 2) / w * 100}%;top:${-(floor - h) / h * 100}%;width:${W / w * 100}%;height:${W / h * 100}%`; el.append(well); return well; };
    // a ring of foam; in two halves when something stands in it. frames: [offset, wide, high, opacity]
    // behind and front: where the far and the near half go. A canvas stands for: one half behind it, the other before it
    const ring = (behind, front, x, y, w, frames, from, ms) => (behind === front && !front.getContext ? [front] : [behind, front]).forEach((host, i, t) => { const arms = host.getContext && host, el = img(put(arms ? host.parentNode : host, 'froth', x, y, w, w * .42), 'bay2d-foam'); if (arms) arms[i ? 'after' : 'before'](el); if (t[1]) el.style.clipPath = i ? 'inset(49% 0 0 0)' : 'inset(0 0 49% 0)'; run(el, frames.map(([o, a, b, q]) => ({ offset: o, transform: `scale(${a}, ${b})`, opacity: q })), from, ms, 'ease-in-out', 'none').onfinish = () => el.remove(); });
    const churn = (behind, front, x, floor, w, from, to) => { const y = floor - w * .135, n = Math.round((to - from) / 420), e = 1 - 170 / (to - from), f = [[0, .3, .3, 0]]; for (let i = 1; i <= n; i++) f.push([i / n * e, i % 2 ? 1 : 1.09, i % 2 ? 1.05 : .9, .95]); f.push([1, .6, .5, 0]); ring(behind, front, x, y, w, f, from, to - from); };
    // a splash: the water shoots up, hangs, breaks up and falls back, and foam spreads where it was
    const splash = (host, x, y, at, w, flip = 1, ms = 950, arms = null) => {
      const h = w * 401 / 330, el = put(host, 'splash', x, y + h * .03 - h / 2, w, h), reel = img(document.createElement('div'), 'bay2d-splash'), P = (a, b) => `scale(${a * flip}, ${b})`; el.append(reel);
      run(el, [{ transform: P(.45, .12), opacity: 0, easing: 'cubic-bezier(.1,.7,.4,1)' }, { opacity: 1, offset: .05 }, { transform: P(.98, 1), opacity: 1, offset: .3, easing: 'cubic-bezier(.45,0,.8,.6)' }, { transform: P(1.12, .62), opacity: 1, offset: .72 }, { transform: P(1.24, .22), opacity: 0 }], at, ms, 'linear', 'none').onfinish = () => el.remove();
      reel.animate([0, .42, .56, .7, .84].flatMap((o, i, t) => [{ transform: `translateX(-${i * 20}%)`, offset: o }, { transform: `translateX(-${i * 20}%)`, offset: t[i + 1] ?? 1 }]), { delay: at, duration: ms, fill: 'both' });
      for (let i = 0; i < 8; i++) { const s = rnd(.022, .045) * w, a = rnd(-1, 1), r = a * w * rnd(.4, .8), top = h * rnd(.7, 1.15), d = put(host, 'drop', x + a * w * .15, y - h * .2, s, s * 1.25); run(d, [{ transform: 'none', opacity: 0, easing: 'cubic-bezier(.1,.6,.4,1)' }, { opacity: 1, offset: .12 }, { transform: `${pcts(r * .6, -top + h * .2, s, s * 1.25)}`, opacity: 1, offset: .42, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `${pcts(r, h * .2, s, s * 1.25)}`, opacity: .9 }], at + rnd(30, 110), ms * rnd(.8, 1), 'linear', 'none').onfinish = () => d.remove(); }
      ring(arms || host, arms || host, x, y - (arms ? w * .17 : 0), w * 1.25, [[0, .25, .25, 0], [.2, .6, .6, .9], [1, 1.25, 1.15, 0]], at + ms * .12, ms * 1.5);
    };
    const bubbles = (from, to, n, spread) => { for (let i = 0; i < n; i++) { const s = rnd(16, 44) * (far ? .8 : 1.1), el = put(low, 'bubble', cx + rnd(-1, 1) * spread, foot - sh * .12 + rnd(-.09, .1) * sh, s, s); run(el, [{ transform: 'scale(.2)', opacity: 0 }, { opacity: 1, offset: .3 }, { transform: `translateY(-${rnd(40, 110).toFixed(0)}%) scale(1)`, opacity: 1, offset: .85 }, { transform: 'translateY(-110%) scale(1.35)', opacity: 0 }], from + (to - from) * i / n, rnd(420, 700)).onfinish = () => el.remove(); } };

    // the guns: seen from behind when they fire away from the player, from the front when at the player
    const guns = ids(true).map((n) => { const [i, x, y, w, h] = SHIP[n], u = boats[i], box = twin(u), gun = document.createElement('div'), side = cx > x + w / 2 ? 1 : -1, [k, r] = far ? [.52, 410 / 360] : [.55, 370 / 360], gw = w * k, gh = gw * r, bot = far ? .84 : .76; deck.append(box); box.style.top = `${y / 16}%`; box.style.height = `${h / 16}%`; box.style.opacity = 1; sync(box, u);
      img(gun, `bay2d-gun-${far ? 'near' : 'far'}`).className = 'gun'; gun.style.cssText += `left:${50 - k * 50 - side * 4}%;top:${(bot - gh / h) * 100}%;width:${k * 100}%;height:${gh / h * 100}%`; box.append(gun);
      return { gun, side, shots: [], w, x: x + w * (.5 - side * .04) + side * gw * (far ? .3 : .31), y: y + h * bot - gh * (far ? .86 : .8) }; });
    // the shots: one falls short, the others hit. A ball is high up, and so large, half way
    c.hear('all', 0); if (guns.length > 1) c.hear('shot', 1560);
    const FLY = 640, shots = [[600, 0], [980, 1], [1360, 1]].concat(guns.length > 1 ? [[1560, 1]] : []), rock = []; let last = 0;
    shots.forEach(([t, hit], i) => {
      const g = guns[i % guns.length], tx = hit ? cx + [0, -.16, .18, 0][i] * sw : cx + (cx > 800 ? -1 : 1) * sw * .95, ty = hit ? sy + sh * [0, .62, .56, .7][i] : foot + (far ? 60 : -90), s0 = g.w * .2, s1 = sw * .2, D = far ? 330 : 380; g.shots.push(t); last = t + FLY;
      const ball = put(air, 'ball', 800, 800, 60, 60), shade = put(ground, 'ballshade', 800, 800, 60, 60), path = [], dark = []; for (let k = 0; k <= 24; k++) { const q = k / 24, e = 4 * q * (1 - q), x = g.x + (tx - g.x) * q, y = g.y + (ty - g.y) * q, s = (s0 + (s1 - s0) * q) / 60; path.push({ transform: `${pcts(x - 800, y - 800 - D * e, 60, 60)} scale(${(s * (1 + .75 * e)).toFixed(3)})`, opacity: 1 }); dark.push({ transform: `${pcts(x - 800, y - 770, 60, 60)} scale(${(s * 1.3).toFixed(3)}, ${(s * .55).toFixed(3)})`, opacity: .45 * Math.min(1, e * 2) }); }
      run(ball, path, t, FLY, 'linear', 'none').onfinish = () => ball.remove(); run(shade, dark, t, FLY, 'linear', 'none');
      for (let k = 1; k < 6; k++) { const q = k / 7, e = 4 * q * (1 - q); puff('smoke', g.x + (tx - g.x) * q, g.y + (ty - g.y) * q - D * e, t + FLY * q, 70 + 50 * e, 0, 14, 520); }
      puff('fire', g.x, g.y, t - 20, g.w * .5, g.side * 26, 26, 340); for (let k = 0; k < 4; k++) puff('smoke', g.x, g.y, t + k * 25, g.w * rnd(.45, .7), g.side * rnd(20, 100), rnd(20, 90), rnd(800, 1200));
      const T = t + FLY; if (!hit) { splash(ground, tx, ty, T, far ? 170 : 250); return; }
      rock.push(T); puff('fire', tx, ty, T - 20, sw * .75, 0, 30, 460); puff('fire', tx + sw * .12, ty - 20, T + 50, sw * .5, 20, 60, 480); for (let k = 0; k < 4; k++) puff('smoke', tx + rnd(-40, 40), ty, T + 60 + k * 50, sw * rnd(.4, .65), rnd(-60, 60), rnd(60, 150), 1100);
    });
    for (let t = last, i = 0; t < SLAM - 200; t += 170, i++) puff('smoke', cx + (i % 2 ? .16 : -.14) * sw, sy + sh * .5, t, sw * .34, 24, sh * .42, 1100); // it smoulders
    for (const g of guns) { const tilt = 0, P = (x, y, r) => `scaleX(${g.side}) translate(${x}%, ${y}%) rotate(${r}deg)`, f = [[0, -30, 6, 0, 0], [150, -30, 6, 0, 0], [240, -21, 4, 0, 1], [470, 2, 0, tilt, 1], [530, 0, 0, tilt, 1]]; g.shots.forEach((t) => f.push([t - 60, 2, -1, tilt, 1], [t + 45, -15, 7, tilt - 6, 1], [t + 170, -11, 5, tilt, 1], [t + 300, 0, 0, tilt, 1])); const e = g.shots.at(-1) + 700; f.push([e, 0, 0, tilt, 1], [e + 330, -30, 6, 0, 0], [END, -30, 6, 0, 0]); run(g.gun, f.map(([t, x, y, r, o]) => ({ transform: P(x, y, r), opacity: o, offset: t / END, easing: 'ease-in-out' })), 0, END, 'linear'); }

    // the shadow of something huge glides in beneath the ship, and the water starts to boil
    const lw = sw * 3.1, lh = lw * .74, lurk = document.createElement('canvas'), dx0 = cx > 800 ? -620 : 620, dy0 = far ? 520 : -520, come = Math.atan2(-dy0 / .66, -dx0), shadow = shade(lurk, lw, lh), SEEN = 1250; let odd = false; lurk.className = 'lurk'; Object.assign(lurk.style, { left: pc(cx - lw / 2), top: pc(foot - sh * .14 - lh / 2), width: pc(lw), height: pc(lh) }); deep.append(lurk);
    const swim = (t) => { // glides in on a curve, in strokes; opens its arms under the ship; folds them again and sinks out of sight
      const q0 = Math.min(1, Math.max(0, (t - SEEN) / 1600)), q = 1 - (1 - q0) ** 2.2, bow = Math.sin(q * Math.PI) * 130 * (dx0 > 0 ? 1 : -1), away = S(t, GONE - 150, GONE + 650), drift = Math.sin(t / 520) * 12 * q; lurk.style.opacity = (.86 * S(t, SEEN, SEEN + 450) * (1 - away)).toFixed(3);
      lurk.style.transform = `${pcts(dx0 * (1 - q) + bow * .5 + drift, dy0 * (1 - q) + bow * .5 + away * 30, lw, lh)} scale(${(.72 + .28 * q - .4 * away).toFixed(3)})`;
      if (odd = !odd) shadow({ size: sw * 1.22, head: come + .5 * Math.cos(q * Math.PI) * (dx0 * dy0 > 0 ? 1 : -1) * (1 - q) + .1 * Math.sin(t / 600) + S(t, 2700, GONE) * .5, open: S(t, 2250, 3150) * (1 - .75 * away), t }); };
    bubbles(2050, RISE + 250, 18, sw * .62);

    // how the ship moves: rocked by the hits, seized, dragged under. [time, down in % of its height, turn]
    const sway = [[0, 0, 0]]; rock.forEach((t, i) => { const m = i % 2 ? -1 : 1; sway.push([t, 0, 0]); [[60, 3, 6], [190, -1, -4.5], [320, 1, 2.6]].forEach(([d, y, r]) => { if (!rock[i + 1] || t + d < rock[i + 1] - 20) sway.push([t + d, y, r * m]); }); }); sway.push([rock.at(-1) + 470, 0, 0]);
    const M = cx > 700 ? 1 : -1; // the arm that strikes comes up on the side with more room: 1 = the left
    for (let t = Math.max(RISE, rock.at(-1) + 520), i = 0; t < 3650; t += 240, i++) sway.push([t, i % 2 ? .8 : 0, i % 2 ? 1.6 : -1.6]);
    sway.push([3700, 0, 0], [3790, 1, -5 * M], [SLAM - 10, 0, 0], [SLAM + 80, 10, 6 * M], [SLAM + 240, 3, -2 * M], [4240, 4, 0], [4330, 6, -6 * M], [4450, 5, 1 * M], [PULL, 5, 0], [PULL + 200, 28, -6 * M], [PULL + 340, 21, 5 * M], [GONE, 114, 15 * M], [END, 114, 15 * M]);
    const S = (t, a, b) => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); }, key = (t, f) => { let i = 0; while (i < f.length - 2 && t > f[i + 1][0]) i++; const [a, b] = [f[i], f[i + 1]], q = S(t, a[0], b[0]); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * q); };

    // the arms. `free` = the shape in the picture with a ripple running up it; the others are the shapes it takes. Angles from straight up, u = 0 at the foot, 1 at the tip
    const J = JOINTS, rest = Object.fromEntries(['reach', 'whip', 'back', 'coil'].map((n) => [n, bones(n)])), F = foot - sh * .02, K = far ? 1.42 : 1.85, sea0 = F - sh * .2, LB = (sea0 - Math.max(-45, sy - sh * (far ? .1 : .42))) / .76, L1 = sw * K, L2 = sw * (far ? 1.36 : 1.8), up = (t, t0) => { const q = Math.min(1, Math.max(0, (t - t0) / 620)); return (1 - q) ** 3 - .05 * Math.sin(q * 3.14); };
    const lay2 = (name, x, floor, L, m, thick, y, angle, wide) => { const pts = [[x, floor + y]]; let a = x, b = floor + y; for (let i = 1; i <= J; i++) { const w = angle(i / J, rest[name][i]); a += Math.sin(w) * m * L / J; b -= Math.cos(w) * L / J; pts.push([a, b]); } return { name, pts, size: L * thick, floor, side: m, round: [x, wide * .44, wide * .17] }; };
    // the one that climbs the mast: up the hull, then round and round
    const mx = sx + sw * mast[0], m1 = sx + sw * mast[2], y0 = sy + sh * mast[1], y1 = sy + sh * .12, way = [[mx + sw * .2 * M, F + 40, true]]; way.push([mx + sw * .21 * M, sy + sh * .84, true]);
    for (let i = 0; i <= 90; i++) { const q = i / 90, f = q * 2.4 * 6.283, r = sw * (.18 - .1 * q), s = Math.sin(f); way.push([mx + (m1 - mx) * q + M * r * Math.cos(f), y0 + (y1 - y0) * q + r * .34 * s, s > -.02]); }
    const len = [0]; for (let i = 1; i < way.length; i++) len.push(len[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1])); const LC = len.at(-1);
    const coil = (t) => { const head = LC * S(t, 3050, 4150), [dy, tilt] = key(t, sway), a = tilt * Math.PI / 180, ox = cx, oy = sy + sh * .82, pts = []; let i = 0;
      for (let n = 0; n <= J; n++) { const at = head - LC * (1 - n / J); if (at <= 0) { pts.push([way[0][0], way[0][1] - at, true]); continue; } while (i < len.length - 2 && len[i + 1] < at) i++; const q = (at - len[i]) / (len[i + 1] - len[i] || 1), A = way[i], B = way[i + 1], loose = Math.max(0, n / J - .82) * 90 * (sw / 300), x = A[0] + (B[0] - A[0]) * q + Math.sin(t / 130 + n * .2) * loose - ox, y = A[1] + (B[1] - A[1]) * q - oy; pts.push([ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a) + dy / 100 * sh, A[2]]); }
      return { name: 'coil', pts, size: LC * .88, floor: F, side: 1, round: [way[0][0], sw * .15, sw * .055] }; };
    const arms = (t) => {
      const drop = (key(t, sway)[0] - 5) / 100 * sh * (t > PULL ? 1 : 0), sink = Math.max(0, drop);
      const lean = S(t, 3500, 4200) * .22 + S(t, PULL, GONE) * .3, wind = S(t, 3480, 3720) - S(t, 3740, 3860), hit = S(t, 3730, SLAM), lash = key(t, [[3380, 0], [3700, 1], [3840, 1], [4040, .2], [4240, 1], [9e3, 1]])[0], wind2 = S(t, 3260, 3500) - S(t, 3520, 3640) + .7 * (S(t, 3900, 4060) - S(t, 4080, 4180));
      const list = { back: [], front: [] };
      let over; // the one behind sways, leans back, then arches over the sail and clamps down round the mast, before the ship from its bend on
      if (t > RISE) {
        const grab = S(t, 3960, 4210), back = S(t, 3660, 3930) * (1 - grab), [dy, tilt] = key(t, sway), A = tilt * Math.PI / 180, ox = cx, oy = sy + sh * .82, UB = .42;
        const k = lay2('back', cx + M * sw * .2, sea0, LB * (1 + (far ? .3 : 0) * grab), -M, .98, up(t, RISE) * LB * .95 + sink, (u, r) => { const free = r * (u > .6 ? 1 + (u - .6) * .8 * Math.sin(t / 380) : 1) * (1 - .35 * up(t, RISE)) + .36 * u * Math.sin(t / 250 - u * 4) - .55 * back * u, hold = -.16 + (far ? 3.05 * S(u, .3, .72) + 2.3 * S(u, .74, 1) : 3 * S(u, .33, .64) + 2.5 * S(u, .64, .92)) + .05 * u * Math.sin(t / 70); return free + (hold - free) * grab; }, LB * .36);
        k.pts.forEach((p, i) => { const u = i / J, w = S(u, .4, .7) * grab, x = p[0] - ox, y = p[1] - sink - oy; p[0] += (x * Math.cos(A) - y * Math.sin(A) - x) * w; p[1] += (x * Math.sin(A) + y * Math.cos(A) - y + Math.min(dy, 5) / 100 * sh) * w; p[2] = t > 3960 && u > UB; });
        list.back.push(k); if (t > 3960) over = { ...k, floor: F, round: null };
      }
      if (t > 3050) { const k = coil(t); list.back.push(k); list.front.push(k); }
      if (over) list.front.push(over);
      if (t > 2820) list.front.push(lay2('whip', Math.max(110, Math.min(1500, cx + M * sw * .68)), F + sh * .02, L2, M, 1.32, up(t, 2820) * L2 * 1.02 + sink, (u, r) => { const w = .5 * u * Math.sin(t / 175 - u * 5.6), free = r + w + wind2 * .9 * u, grab = -(2 * S(u, .1, .62) + 1.3 * S(u, .66, 1)) + .3 * w; return free + (grab - free) * lash; }, L2 * .22));
      if (t > 2700) list.front.push(lay2('reach', Math.max(110, Math.min(1500, cx - M * sw * .66)), F + sh * .03, L1, M, .98, up(t, 2700) * L1 * .95 + sink, (u, r) => { const free = r * .9 - .08 + .24 * u * Math.sin(t / 240 - u * 4.4) - .5 * wind * u, grab = -.14 + 2.45 * S(u, .13, .6) + 1.2 * S(u, .7, 1) + .07 * u * Math.sin(t / 62); return free + (grab - free) * hit; }, L1 * .36));
      return list;
    };

    // back to front: the arm behind, the ship, the arms before it
    const flow = view.$('.bl-static .flow').getBoundingClientRect().width / W, px = flow * Math.min(window.devicePixelRatio || 1, 2.5), box = [Math.max(30, cx - sw * 1.45), sy - sh * (far ? .3 : .62)], area = [Math.min(1570, cx + sw * 1.45) - box[0], foot + sh * .1 - box[1]];
    const canvas = (host) => { const el = document.createElement('canvas'); el.className = 'arms'; Object.assign(el.style, { left: pc(box[0]), top: pc(box[1]), width: pc(area[0]), height: pc(area[1]) }); host.append(el); return el; }, seen = (name) => pics[`bay2d-arm-${name}`];
    const c1 = canvas(low); churn(c1, c1, cx + M * sw * .2, sea0, LB * .36, RISE - 60, GONE); splash(low, cx + M * sw * .2, sea0, RISE - 30, sw * .62, -1, 950, c1);
    ring(low, air, cx, foot - sh * .13, sw * 1.55, [[0, .4, .4, 0], [.3, 1, 1, .9], [.55, .92, 1.05, .9], [.93, 1.04, .95, .95], [1, .9, .8, 0]], SLAM - 60, GONE + 220 - SLAM);
    ring(ground, ground, cx, foot - sh * .17, sw * 1.12, [[0, 1.2, 1.1, 0], [.2, 1.08, 1.08, .95], [.5, .98, 1, .95], [.8, 1.06, 1.04, .95], [1, 1.3, 1.2, 0]], GONE - 260, UP + 560 - GONE); // foam where the ship was
    const well = pit(low, cx, foot, sw * 1.6, sh * .1), old = put(well, 'hull', cx, sy + sh / 2, sw, sh), fresh = put(well, 'hull', cx, sy + sh / 2, sw, sh), o1 = fill(twin(orig)), o2 = fill(twin(orig, true)); old.append(o1); fresh.append(o2); sync(o1, orig); sync(o2, orig); orig.style.visibility = 'hidden';
    run(old, sway.map(([t, y, r]) => ({ transform: `translateY(${y}%) rotate(${r}deg)`, opacity: 1, offset: t / END, easing: 'cubic-bezier(.36,0,.64,1)' })), 0, END, 'linear');
    // the new one shoots up, falls back and settles
    run(fresh, [[0, 112, 0], [UP, 112, -6, 'cubic-bezier(.12,.7,.35,1)'], [UP + 340, -30, 5, 'cubic-bezier(.55,0,.9,.5)'], [UP + 620, 5, -3, 'ease-in-out'], [UP + 800, -4, 2, 'ease-in-out'], [UP + 1020, 1.5, -1, 'ease-in-out'], [UP + 1260, 0, 0], [END, 0, 0]].map(([t, y, r, e]) => ({ transform: `translateY(${y}%) rotate(${r}deg)`, opacity: 1, offset: t / END, easing: e || 'linear' })), 0, END, 'linear');
    const c2 = canvas(air), layers = [c1, c2].map((el) => layer(el, [...box, ...area], px, seen)), clock = run(c2, [{ opacity: 1 }, { opacity: 1 }], 0, END, 'linear'); c1.style.opacity = 1; c1.style.visibility = c2.style.visibility = 'hidden'; let awake = false, asleep = false;
    let frame, was = -1; const names = ['back', 'coil', 'reach', 'whip'], paint = () => {
      if (!c2.isConnected) return; frame = requestAnimationFrame(paint); const t = clock.currentTime ?? 0; if (t === was) return; was = t; if (t > SEEN && t < GONE + 700) swim(t); else if (t > GONE) lurk.style.opacity = 0;
      if (t < RISE - 80) { const n = names[Math.floor(t / 90) - 3]; if (n) layers.forEach((l, i) => (i || n === 'back' || n === 'coil') && l?.load(n)); return; } // the pictures go to the graphics chip one by one beforehand
      if (!awake) { awake = true; c1.style.visibility = c2.style.visibility = ''; }
      if (t > GONE + 700) return cancelAnimationFrame(frame);
      if (t > GONE + 60 && asleep) return;
      const list = t < GONE + 60 ? arms(t) : { back: [], front: [] }; layers[0]?.draw(list.back, false); layers[1]?.draw(list.front, true); if (t > GONE + 60) { asleep = true; c1.style.display = c2.style.visibility = 'hidden'; }
    }; frame = requestAnimationFrame(paint); c.after(() => { cancelAnimationFrame(frame); layers.forEach((l) => l?.end()); });

    // foam round the arms, and a few big splashes: as the first arms break through, as they strike, as the ship goes, and as the new one comes
    const xr = Math.max(110, Math.min(1500, cx - M * sw * .66)), xw = Math.max(110, Math.min(1500, cx + M * sw * .68)); churn(c2, c2, xr, F + sh * .03, L1 * .36, 2640, GONE + 190); churn(c2, c2, xw, F + sh * .02, L2 * .22, 2780, GONE + 190); churn(c2, c2, way[0][0], F + sh * .02, sw * .34, 3080, GONE + 190);
    splash(air, xr, F + sh * .05, 2680, sw * .72, 1, 950, c2); splash(air, xw, F + sh * .04, 2820, sw * .42, -1, 950, c2);
    splash(air, cx + M * sw * .2, foot + sh * .02, SLAM - 20, sw * .6, -1); splash(air, cx, foot + sh * .03, GONE - 170, sw * 1.05, 1, 1100); burst(GONE - 80);
    bubbles(GONE + 200, UP + 60, 12, sw * .3);
    for (const m of [-1, 1]) splash(air, cx + m * sw * .36, foot + sh * .03, UP - 20 + m * 25, sw * (.68 + m * .07), m, 1000); splash(air, cx - sw * .42, foot + sh * .03, UP + 590, sw * .45); splash(air, cx + sw * .42, foot + sh * .03, UP + 610, sw * .4, -1);

    // and it rains gold
    for (let i = 0; i < 32; i++) { const s = rnd(48, 78) * (far ? .9 : 1.1), el = put(air, 'coin', 800, 800, s, s), x0 = cx, y0 = sy + sh * .5, a = rnd(0, 1) * 2 - 1, x1 = x0 + a * (far ? 520 : 560), top = far ? rnd(-60, 60) : y0 - rnd(420, 900), y1 = far ? rnd(420, 900) : foot + rnd(-60, 40), P = (x, y, f, r) => `${pcts(x - 800, y - 800, s, s)} rotate(${r.toFixed(0)}deg) scaleX(${f})`, r = rnd(-60, 60), fr = [{ transform: P(x0, y0, .4, 0), opacity: 0 }, { opacity: 1, offset: .04 }]; // spins as it flies
      for (let k = 1; k <= 14; k++) { const q = k / 14, u = q < .32 ? 1 - (1 - q / .32) ** 2 : 1, d = q < .32 ? 0 : ((q - .32) / .68) ** 1.8, y = q < .32 ? y0 + (top - y0) * u : top + (y1 - top) * d, x = x0 + (x1 - x0) * (1 - (1 - q) ** 1.6); fr.push({ transform: P(x, y, Math.cos(k * 1.25 + i).toFixed(2), r * q), opacity: k === 14 ? 0 : 1, offset: q }); }
      run(el, fr, UP + 230 + rnd(0, 420), rnd(1150, 1500), 'linear', 'none').onfinish = () => el.remove(); }
    return END;
  },
  // Volcanic Jungle: the ground rumbles and the volcano bursts. Lava and boulders fly up and come down on the loser's temple: it cracks, the biggest
  // boulder knocks it down into a pool of lava, where it melts away. Up out of the pool comes the winner's.
  lava2d(c) {
    const { view, color, air, put, run, burst, made } = c, far = color === view.viewer, v = color[0], o = v === 'r' ? 'b' : 'r', K = far ? 'far' : 'near', z = far ? .92 : 1;
    const BLOW = 800, HIT = 2330, TILT = 3560, LOW = 4430, CRUST = 5150, RISE = 5950, UP = 6650, END = 8400, VX = 1156, VY = 965;
    const [bx, by_, w, h] = far ? [1050, 0, 330, 280] : [140, 1336, 330, 300], cx = far ? 1213 : 303, cy = far ? 252 : 1580, box = [bx + w / 2, by_ + h / 2, w, h], rnd = (a, b) => a + Math.random() * (b - a);
    const img = (el, name, cells = 1, n = 0) => { el.style.backgroundImage = `url(${url(/2d/.test(name) ? name : `lava2d-w-${name}`)})`; el.style.backgroundSize = `${cells * 100}% 100%`; el.style.backgroundPosition = `${cells > 1 ? n / (cells - 1) * 100 : 0}% 0`; return el; };
    const by = (x, y, w, h = w) => `translate(${(x / w * 100).toFixed(2)}%, ${(y / h * 100).toFixed(2)}%)`, inside = (host, cls, l, t, w, h) => { const el = document.createElement('div'); el.className = cls; el.style.cssText = `left:${l}%;top:${t}%;width:${w}%;height:${h}%`; host.append(el); return el; };
    const layer = () => { const el = document.createElement('div'); el.className = 'flow winshow'; view.$('.bl-static').append(el); return el; }, stay = layer(), ground = layer(); made.push(ground); view.fitBoard();
    const holder = view.$('.board-holder'), goal = Object.keys(view.m.nodes).find((n) => view.m.nodes[n].hq && view.m.nodes[n].hq !== color), during = (el, a, b) => run(el, [{ opacity: 1 }, { opacity: 1 }], a, b - a, 'linear', 'none');
    view.$(`.stack[data-node="${goal}"]`)?.animate([{ opacity: 1 }, { opacity: 0 }], { delay: HIT - 60, duration: 260, fill: 'both' }); c.after(() => holder.classList.add(`won-${goal}`));
    const home = img(put(stay, 'pict', ...box), `${K}-${v}`); made.pop(); const kept = run(home, [{ opacity: 0 }, { opacity: 1 }], UP, 1); c.after(() => kept.finish()); // it stays
    // pictures in which the lava flows: a window, and behind it a sheet that steps along
    const film = (el, name, from, cols, rows = 1, ms = 75) => { const n = cols * rows, u = img(inside(el, 'lavaroll', 0, 0, cols * 100, rows * 100), name), at = (i) => `translate(${-(i % cols) / cols * 100}%, ${-Math.floor(i / cols) / rows * 100}%)`; el.classList.add('lavafilm'); u.style.backgroundSize = '100% 100%';
      u.animate([...[...Array(n)].map((_, i) => ({ transform: at(i), offset: i / n, easing: 'steps(1, end)' })), { transform: at(0), offset: 1 }], { delay: from, duration: n * ms, iterations: Infinity }); return el; };
    const gone = (el) => (a) => { a.onfinish = () => el.remove(); return a; };

    // the whole board trembles, and jolts at each blow
    const tremble = (at, ms, a, grow) => { const n = Math.round(ms / 45), f = [...Array(n + 1)].map((_, i) => { const k = i === n ? 0 : a * (grow ? i / n : (1 - i / n) ** 1.4); return { transform: `translate(${((i % 2 ? 1 : -1) * k).toFixed(2)}px, ${(Math.sin(i * 2.3) * k * .8).toFixed(2)}px)` }; }); c.keep(holder.animate(f, { delay: at, duration: ms, composite: 'add' })); };
    tremble(60, BLOW - 60, 2.4, true); tremble(BLOW, 1100, 5); tremble(RISE - 420, 420, 2.2, true); tremble(RISE, 600, 3.5);

    // smoke, drops, stones and splashes; `host` is the layer they are on
    const smoke = (host, x, y, s, at, ms, dx, dy, top = .95, to = 1.25) => { const r = rnd(-8, 8), m = Math.random() < .5 ? -1 : 1, el = img(put(host, 'pict', x, y, s, s * .733), 'smoke'), q = (k, g, t) => `${by(dx * k, dy * k, s, s * .733)} scale(${(g * m).toFixed(2)}, ${g}) rotate(${t}deg)`; gone(el)(run(el, [{ transform: q(0, .25, r), opacity: 0 }, { transform: q(.4, .75 * to, r * .6), opacity: top, offset: .2, easing: 'linear' }, { transform: q(.75, .92 * to, 0), opacity: top * .85, offset: .6, easing: 'ease-in' }, { transform: q(1, to, -r), opacity: 0 }], at, ms, 'ease-out', 'none')); };
    const toss = (host, name, cells, n, x, y, s, at, vx, vy, ms, { g = 1500, spin = 0, aim = false, cool = .3 } = {}) => { const el = img(put(host, 'thrown', x, y, s, s), name, cells, n), T = ms / 1000, N = 10; gone(el)(run(el, [...Array(N + 1)].map((_, i) => { const t = i / N * T, uy = vy + g * t, r = aim ? Math.atan2(vx, -uy) * 57.3 - 40 : spin * t; return { transform: `${by(vx * t, vy * t + g * t * t / 2, s)} rotate(${r.toFixed(0)}deg) scale(${i === N ? cool : i ? 1 : .5})`, opacity: i === N ? 0 : 1 }; }), at, ms, 'linear', 'none')); };
    const spray = (host, x, y, at, n, k, up = 1) => { for (let i = 0; i < n; i++) { const a = rnd(-1, 1), stone = i % 4 === 3; toss(host, 'drops', 12, stone ? [0, 3, 4, 5][i % 16 >> 2] : i % 3 ? 8 + i % 4 : 6, x + a * 60 * k, y, rnd(26, 52) * k, at + rnd(0, 110), a * 560 * k, -rnd(380, 880) * k * up, rnd(650, 1050), { aim: !stone && i % 3 === 0, spin: stone ? a * 600 : 0 }); } };
    const splash = (host, x, y, s, at, n = 0, ms = 620) => { const el = img(put(host, 'lavasplash', x, y - s * .25, s, s * .625), 'splash', 2, n); gone(el)(run(el, [{ transform: 'scale(.3, .1)', opacity: 1 }, { transform: 'scale(.95, 1.12)', opacity: 1, offset: .26, easing: 'ease-in-out' }, { transform: 'scale(1.06, .95)', opacity: 1, offset: .5, easing: 'ease-in' }, { transform: 'scale(1.1, .62)', opacity: .9, offset: .8, easing: 'linear' }, { transform: 'scale(1.13, .42)', opacity: 0 }], at, ms, 'cubic-bezier(.1,.7,.3,1)', 'none')); };

    // the light goes down a little; the crater glows, smokes and spits, and bursts
    run(put(ground, 'dusk', 800, 800, 3200, 3200), [{ opacity: 0 }, { opacity: .38, offset: .1 }, { opacity: .38, offset: .7 }, { opacity: 0, offset: .85 }, { opacity: 0 }], 0, END, 'linear');
    run(put(ground, 'glowfire', VX, VY - 70, 400, 260), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(.7)', opacity: .5, offset: .16 }, { transform: 'scale(1.15)', opacity: .6, offset: .22 }, { transform: 'scale(1)', opacity: .45, offset: .7 }, { transform: 'scale(.5)', opacity: 0 }], 60, 4300, 'ease-in-out');
    [[140, 150, -30], [330, 180, 40], [540, 210, -10]].forEach(([at, s, dx], i) => { smoke(air, VX, VY - 40, s, at, 1200, dx, -210, .9); splash(air, VX + [-10, 12, 0][i], VY + 22, 130 + i * 34, at + 30, i % 2, 420); spray(air, VX, VY - 20, at + 40, 5, .6); });
    for (const [dx, dy, s, at] of [[-190, -560, 300, 160], [170, -590, 330, 330], [-60, -700, 340, 640], [210, -640, 300, 1150], [-210, -620, 320, 1500], [30, -720, 340, 2000]]) smoke(ground, VX + dx * .3, VY - 380, s, BLOW + at, 2300, dx * .8, dy * .42);
    const EW = 520, EH = 618, STOP = 3900, jet = film(put(air, 'jet', VX - 6, VY + 48 - EH / 2, EW, EH), 'erupt', BLOW, 8, 1, 65), js = [{ transform: 'scale(.3, .04)', opacity: 1, easing: 'cubic-bezier(.15,.7,.3,1)' }, { transform: 'scale(.94, 1.13)', opacity: 1, offset: .075, easing: 'ease-in-out' }, { transform: 'scale(1.05, .94)', opacity: 1, offset: .14 }];
    for (let t = .22, i = 0; t < .84; t += .085, i++) js.push({ transform: `scale(${i % 2 ? 1.03 : .97}, ${i % 2 ? .95 : 1.05})`, opacity: 1, offset: +t.toFixed(3), easing: 'ease-in-out' });
    gone(jet)(run(jet, [...js, { transform: 'scale(1.03, .9)', opacity: 1, offset: .87, easing: 'ease-in' }, { transform: 'scale(.85, .08)', opacity: 1, offset: .985 }, { transform: 'scale(.8, .03)', opacity: 0 }], BLOW, STOP - BLOW, 'linear', 'none'));
    spray(air, VX, VY - 260, BLOW + 40, 20, 1.05); for (let i = 0; i < 7; i++) spray(air, VX, VY - 330, BLOW + 330 + i * 300, 4, .85);
    // the crater's near edge stands before all that comes out of it, dimmed like the board, lit from within
    const edge = (n) => { const el = img(put(air, 'pict', 1130, 985, 280, 190), 'rim', 2, n); el.style.zIndex = 1; return el; }; during(edge(0), 0, STOP + 1200); run(edge(1), [{ opacity: 0 }, { opacity: .38, offset: .1 }, { opacity: .38, offset: .7 }, { opacity: 0, offset: .85 }, { opacity: 0 }], 0, END, 'linear', 'none');
    const heat = put(air, 'glowfire', VX, VY - 14, 330, 170); heat.style.zIndex = 1; run(heat, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(.8)', opacity: .35, offset: .18 }, { transform: 'scale(1.15)', opacity: .6, offset: .25 }, { transform: 'scale(1)', opacity: .42, offset: .5 }, { transform: 'scale(1.08)', opacity: .5, offset: .75 }, { transform: 'scale(.6)', opacity: 0 }], 60, STOP + 500, 'ease-in-out');
    for (let i = 0; i < 8; i++) splash(air, VX + [-16, 14, 0][i % 3], VY + 34, 210 + (i ? 0 : 50), BLOW - 20 + i * 360, i % 2, 560); smoke(air, VX, VY - 90, 330, STOP - 260, 1500, 20, -220, .85);

    // what the volcano throws at the temple: blobs of lava and boulders, up out of the fountain, over the top, and down; each comes nearer to us as it
    // flies and trails drops and smoke. [leaves at, lands at, where (from the temple's middle), size, boulder or not]
    const top = far ? 128 : 1440, shots = [[1130, 2020, -50, 0, 96], [1230, 2180, 62, 34, 104], [1330, HIT, -88, 62, 122, 1], [1480, 2480, 20, -34, 118], [1600, 2660, 92, 46, 136, 1], [1730, 2800, -34, 70, 122], [1850, 2960, -96, 8, 118, 1], [1980, 3110, 50, 10, 128], [2060, 3270, -6, 58, 116], [2180, TILT, 4, 4, 214, 1]].filter((_, i) => !far || (i !== 3 && i !== 8)); // the far temple is small: fewer
    shots.forEach(([from, to, dx, dy, s0, stone], i) => {
      const s = s0 * z, x = cx + dx * z, y = top + dy * z, sx = VX + (i % 2 ? 14 : -14), sy = VY - 400, last = i === shots.length - 1, bend = far ? [-230, 215, -170, 235, -245, -150, 190, 250][i] : 0;
      const mx = far ? (sx + x) / 2 + bend : sx + (x - sx) * .42, my = far ? -190 : sy - [210, 330, 260, 380, 300, 230, 350, 280, 320, 400][i], ms = to - from, M = 22;
      const at = (t) => { const a = (1 - t) ** 2, b = 2 * t * (1 - t), d = t * t; return [a * sx + b * mx + d * x, a * sy + b * my + d * y, .5 + (far ? .5 : .72) * Math.sin(Math.PI * Math.min(1, t * .8)) - .1 * t]; }, pace = (t) => t * .8 + t * t * .2;
      const frames = (turn) => [...Array(M + 1)].map((_, j) => { const p = pace(j / M), [X, Y, k] = at(p), [X2, Y2] = at(p + .02); return { transform: `${by(X - 800, Y - 800, s)} rotate(${turn(p, X2 - X, Y2 - Y).toFixed(1)}deg) scale(${k.toFixed(3)})`, opacity: 1 }; });
      for (let t = 90; t < ms - 40; t += stone ? 52 : 74) { const [X, Y, k] = at(pace(t / ms)), n = Math.round(t / 10); // its trail
        if (stone && n % 3 === 0) smoke(air, X, Y, s * k * .95, from + t + 30, 620, rnd(-14, 14), -rnd(10, 40), .7, 1); toss(air, 'drops', 12, 8 + n % 4, X + rnd(-.2, .2) * s, Y + rnd(-.2, .2) * s, s * k * rnd(.24, .4), from + t, rnd(-50, 50), rnd(-30, 60), 420, { g: 500, cool: .2 }); }
      if (stone) { const glow = put(air, 'glowfire', 800, 800, s, s); gone(glow)(run(glow, frames(() => 0).map((f) => ({ ...f, transform: `${f.transform} scale(1.75)`, opacity: .85 })), from, ms, 'linear', 'none')); }
      const el = stone ? img(put(air, 'thrown', 800, 800, s, s), 'boulders', 3, i % 3 === 1 ? 2 : 0) : img(put(air, 'thrown', 800, 800, s, s), 'drops', 12, 6); let lead = null;
      gone(el)(run(el, frames((p, vx, vy) => { if (stone) return (x < sx ? -1 : 1) * p * 430; let r = Math.atan2(vx, -vy) * 57.3 - 38; if (lead !== null) { while (r - lead > 180) r -= 360; while (r - lead < -180) r += 360; } return lead = r; }), from, ms, 'linear', 'none')); // a drop falls thick end first
      const big = last ? 1.7 : stone ? 1 : .8; splash(air, x, y + 26 * z, 215 * z * big, to - 25, i % 2, last ? 760 : 560); spray(air, x, y, to, last ? 20 : stone ? 7 : 5, last ? 1.05 : .72); tremble(to, last ? 800 : 260, last ? 7 : stone ? 3.4 : 1.4);
      if (stone) for (let j = 0; j < (last ? 16 : 6); j++) { const a = last ? (j + .5) / 8 - 1 : rnd(-1, 1); toss(air, `bits-${o}`, 4, j % 4, x + a * 30, y, rnd(54, 86) * z, to + rnd(0, 60), a * 560, -rnd(340, 780), rnd(800, 1100), { spin: a * 620, cool: .8 }); }
      if (stone) for (let j = 0; j < 4; j++) { const a = rnd(-1, 1); toss(air, 'boulders', 3, j % 3, x, y, rnd(38, 60) * (last ? 1.3 : 1), to, a * 470, -rnd(300, 640), 900, { spin: a * 500, cool: .7 }); }
    });
    burst(TILT);

    // the temple: cracked by the first boulder, knocked down by the last, and gone into the lava: three pictures, each sinking into the next
    const bare = img(put(ground, 'pict', ...box), `bare-${K}`); ground.prepend(bare); during(bare, HIT + 60, UP);
    const FW = 375 * z, FH = 400 * z, FY = far ? 158 : 1512, pic = (n) => { const el = film(put(ground, 'fall', cx - (far ? 0 : 1), FY, FW, FH), `fall${n}-${o}`, HIT, 6, 1, 85); return el; }, q = (x, y, r = 0, sx = 1, sy = 1) => `${by(x, y, FW, FH)} rotate(${r}deg) scale(${sx}, ${sy})`;
    run(put(ground, 'glowfire', cx, cy - 20, 640 * z, 340 * z), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1)', opacity: .45, offset: .1 }, { transform: 'scale(.94)', opacity: .6, offset: .5 }, { transform: 'scale(1)', opacity: .45, offset: .85 }, { transform: 'scale(.8)', opacity: 0 }], HIT, UP + 300 - HIT, 'ease-in-out', 'none');
    const [f3, f2, f1] = [pic(3), pic(2), pic(1)];
    const on = TILT + 130 - HIT, jolt = [{ transform: q(0, 0), opacity: 0, offset: 0 }, { transform: q(0, 6, 0, 1.02, .965), opacity: 1, offset: 90 / on }]; [HIT, ...shots.map((t) => t[1]).filter((t) => t > HIT && t < TILT)].forEach((t, i) => { const a = shots.find((e) => e[1] === t)[5] ? 1 : .45, d = i % 2 ? 1 : -1; if (i) jolt.push({ transform: q(0, 0), opacity: 1, offset: (t - HIT - 5) / on }, { transform: q(4 * a * d, 7 * a, .7 * a * d, 1 + .025 * a, 1 - .045 * a), opacity: 1, offset: (t - HIT + 45) / on }); jolt.push({ transform: q(-2 * a * d, -2 * a, 0, 1, 1 + .012 * a), opacity: 1, offset: (t - HIT + 118) / on }); });
    gone(f1)(run(f1, [...jolt, { transform: q(0, 0), opacity: 1, offset: (TILT - HIT - 5) / on }, { transform: q(5, 26, 2, 1.05, .82), opacity: 1, offset: (TILT - HIT + 60) / on }, { transform: q(8, 40, 3, 1.06, .74), opacity: 0 }], HIT, on, 'linear', 'none'));
    gone(f2)(run(f2, [{ transform: q(0, 0, 0, 1.03, 1.05), opacity: 0 }, { transform: q(0, 8, -.6, 1.05, .9), opacity: 1, offset: .08, easing: 'ease-out' }, { transform: q(0, -3, 0, .99, 1.03), opacity: 1, offset: .2, easing: 'ease-in-out' }, { transform: q(0, 0), opacity: 1, offset: .3, easing: 'ease-in-out' }, { transform: q(3, 5, .8, 1.01, .97), opacity: 1, offset: .6, easing: 'ease-in' }, { transform: q(7, 16, 1.8, 1.02, .89), opacity: 1, offset: .86, easing: 'ease-in' }, { transform: q(10, 34, 3, 1.03, .76), opacity: 0 }], TILT + 30, LOW + 160 - TILT, 'linear', 'none'));
    gone(f3)(run(f3, [{ transform: q(0, -16, -2, .99, 1.06), opacity: 0 }, { transform: q(0, -4, -.6), opacity: 1, offset: .2, easing: 'ease-out' }, { transform: q(0, 0), opacity: 1, offset: .4, easing: 'ease-in-out' }, { transform: q(2, 6, 1, 1.01, .95), opacity: 1, offset: .75, easing: 'ease-in' }, { transform: q(3, 14, 3, .97, .6), opacity: 1, offset: .92 }, { transform: q(3, 16, 4, .94, .42), opacity: 0 }], LOW - 60, CRUST + 260 - LOW + 60, 'linear', 'none'));
    for (const [t, s] of [[TILT + 60, 1], [LOW, .9]]) { splash(ground, cx - 110 * z, cy + 40 * z, 250 * z * s, t - 130, 0, 760); splash(ground, cx + 110 * z, cy + 48 * z, 230 * z * s, t - 40, 1, 760); splash(ground, cx, cy + 70 * z, 260 * z * s, t + 30, 0, 700); spray(air, cx, cy, t - 60, 12, .85); smoke(ground, cx - 130 * z, cy - 90, 190 * z, t - 60, 1500, -90, -160, .75); smoke(ground, cx + 130 * z, cy - 90, 190 * z, t + 80, 1500, 90, -170, .75); }
    for (let i = 0; i < 8; i++) spray(ground, cx + rnd(-140, 140) * z, cy + rnd(10, 60) * z, TILT + 300 + i * 170, 2, .55, .8);

    // the pool it goes down in opens as the last boulder strikes, and closes when the winner's temple has come up out of it. A tall box, cut off along
    // the pool's near edge, holds that temple
    const PW = 460 * z, PH = PW * 672 / 1498, py = cy - (far ? 6 : 34), foot = py + PH * .33, SPAN = UP + 480 - TILT, o_ = (t) => (t - TILT) / SPAN, open = [{ transform: 'scale(.35, .2)', opacity: 0, easing: 'cubic-bezier(.15,.7,.3,1)' }, { transform: 'scale(.7, .6)', opacity: 1, offset: o_(TILT + 110) }, { transform: 'scale(1.05, 1.07)', opacity: 1, offset: o_(TILT + 330), easing: 'ease-in-out' }, { transform: 'scale(1)', opacity: 1, offset: o_(TILT + 520) }, { transform: 'scale(1)', opacity: 1, offset: o_(RISE - 60) }, { transform: 'scale(1.04, 1.07)', opacity: 1, offset: o_(RISE + 90), easing: 'ease-in-out' }, { transform: 'scale(1)', opacity: 1, offset: o_(RISE + 330) }, { transform: 'scale(1)', opacity: 1, offset: o_(UP + 60), easing: 'ease-in' }, { transform: 'scale(.72, .5)', opacity: 0 }];
    const lake = film(put(ground, 'pict', cx, py, PW, PH), 'pool', TILT, 8, 1, 95); ground.insertBefore(lake, f3); run(lake, open, TILT, SPAN, 'linear', 'none');
    const CH = 700, CW = PW * .8, bow = PH * .33, cut = put(ground, 'pit basin2', cx, foot - CH / 2, CW, CH); cut.style.borderRadius = `0 0 50% 50% / 0 0 ${(bow / CH * 100).toFixed(1)}% ${(bow / CH * 100).toFixed(1)}%`;
    const riser = img(inside(cut, 'pict', (bx - cx + CW / 2) / CW * 100, (by_ - foot + CH) / CH * 100, w / CW * 100, h / CH * 100), `${K}-${v}`); run(riser, [{ transform: by(0, 320, w, h), opacity: 1, easing: 'cubic-bezier(.2,.6,.35,1)' }, { transform: by(0, -14, w, h), opacity: 1, offset: .74, easing: 'ease-in-out' }, { transform: by(0, 4, w, h), opacity: 1, offset: .89, easing: 'ease-in-out' }, { transform: 'none', opacity: 1 }], RISE, UP - RISE, 'linear', 'none');
    during(img(put(ground, 'pict', ...box), `${K}-${v}`), UP, END); run(img(put(ground, 'pict', cx, py, PW, PH), 'lip'), open, TILT, SPAN, 'linear', 'none');
    // it bubbles while it is empty, and splashes as the new one breaks through
    for (let i = 0; i < 9; i++) { const x = cx + [-90, 60, -20, 110, -60, 30, -120, 84, 0][i] * z, y = py + [-10, 14, -26, 0, 24, -14, 8, -22, 20][i] * z, t = LOW + 250 + i * 140; splash(ground, x, y, rnd(56, 84) * z, t, i % 2, 460); spray(ground, x, y - 6, t, 2, .42, .8); }
    splash(ground, cx - 110 * z, foot - 6, 230 * z, RISE - 20, 0, 720); splash(ground, cx + 110 * z, foot - 6, 230 * z, RISE + 60, 1, 720); splash(air, cx, foot + 10 * z, 360 * z, RISE - 20, 0, 620); spray(air, cx, cy, RISE, 20, 1); spray(air, cx, cy - 20, RISE + 200, 10, .8);
    for (const [x, t] of [[-150, 0], [150, 70]]) smoke(ground, cx + x * z, cy - 30, 170 * z, UP + t, 1100, x * .4, -110, .6);

    burstOfLight(c, cx, cy - (far ? 120 : 160), UP - 90, far ? .75 : .9, 26);
    const tint = paperOf(color);
    for (let i = 0; i < 50; i++) { const w = rnd(26, 42), h = w * .6, el = put(air, 'bit', cx, cy - 60, w, h), a = Math.PI * (far ? rnd(-.1, 1.5) : -Math.random()), r0 = rnd(180, 620), dx = Math.cos(a) * r0, dy = Math.sin(a) * r0 * (far ? .6 : 1), r = rnd(0, 360), q = (x, y, t, f) => `${by(x, y, w, h)} rotate(${(r + t).toFixed(0)}deg) scaleY(${f})`; el.style.background = tint[i % 4];
      run(el, [{ transform: q(0, 0, 0, 1), opacity: 0, easing: 'cubic-bezier(.1,.7,.4,1)' }, { opacity: 1, offset: .05 }, { transform: q(dx * .85, dy, 200, .3), opacity: 1, offset: .34, easing: 'ease-in' }, { transform: q(dx + 18, dy + 110, 290, 1), offset: .55 }, { transform: q(dx - 16, dy + 220, 380, .3), offset: .76 }, { transform: q(dx + 12, dy + 340, 470, 1), opacity: 0 }], UP - 60 + rnd(0, 120), rnd(1500, 1850), 'linear'); }
    return END;
  },
  // Winter Wonderland: Santa's sleigh flies in from the winner's side of the screen and drops presents on the other one, the last so big that it
  // hides the whole house. It wobbles, bursts open, and there stands a cabin in the winner's colour, which stays; Santa waves goodbye.
  winter2d(c) {
    const { view, color, flip, air, put, run, burst, made } = c, far = color === view.viewer, v = flip ? 'b' : 'r', END = 7400, BIG = 2360, LAND = 2900, OPEN = 4150, WAVE = 4700;
    const img = (el, name) => { el.style.backgroundImage = `url(${url(`winter2d-${name}`)})`; return el; }, pick = (t) => t[Math.floor(Math.random() * t.length)];
    const layer = () => { const el = document.createElement('div'); el.className = 'flow winshow'; view.$('.bl-static').append(el); return el; }, stay = layer(), ground = layer(); made.push(ground); view.fitBoard();
    const [px, py, pw, ph] = far ? [950, -120, 370, 330] : [76, 1190, 420, 404], cabin = img(put(stay, 'cabin', px + pw / 2, py + ph / 2, pw, ph), `cabin-${v}${far ? 'f' : 'n'}2`); made.splice(made.indexOf(cabin), 1);
    const kept = run(cabin, [{ opacity: 1 }, { opacity: 1 }], LAND + 250, 1, 'linear', 'forwards'), holder = view.$('.board-holder'), goal = Object.keys(view.m.nodes).find((n) => view.m.nodes[n].hq && view.m.nodes[n].hq !== color);
    view.$(`.stack[data-node="${goal}"]`)?.animate([{ opacity: 1 }, { opacity: 0 }], { delay: 1150, duration: 350, fill: 'both' }); c.after(() => { kept.finish(); holder.classList.add(`won-${goal}`); }); // it stays
    const night = put(ground, 'dusk', 800, 800, 3200, 3200); run(night, [{ opacity: 0 }, { opacity: .5, offset: .1 }, { opacity: .5, offset: .9 }, { opacity: 0 }], 0, END, 'linear');
    for (const [cls, ms, o] of [['snow', 5200, .95], ['snow small', 8200, .8]]) { const box = put(air, 'snowfall', 800, 700, 2000, 2400), el = document.createElement('div'); el.className = cls; box.append(el); el.animate([{ transform: 'translate(-3%, -25%)' }, { transform: 'none' }], { duration: ms, iterations: Infinity }); run(box, [{ opacity: 0 }, { opacity: o, offset: .12 }, { opacity: o, offset: .9 }, { opacity: 0 }], 0, END, 'linear'); }

    run(img(put(ground, 'cabin', px + pw / 2, py + ph / 2, pw, ph), `cabin-${v}${far ? 'f' : 'n'}2`), [{ opacity: 1 }, { opacity: 1 }], LAND + 250, END - LAND - 250, 'linear', 'none'); // over the dusk, so that it shines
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

    const tint = paperOf(color);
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
    const keep = kept.map((el) => run(el, [{ opacity: 1 }, { opacity: 1 }], BACK, 1, 'linear', 'forwards')); c.after(() => keep.forEach((a) => a.finish())); // it stays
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
    const tint = paperOf(color);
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
    const tint = paperOf(color);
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
      const box = document.createElement('div'), cloth = document.createElement('u'), rod = put(ground, 'rod', x, y + top, w + 14, 15); box.className = 'banner'; box.style.cssText = `left:${pc(x - 100)};top:${pc(y - 100)};width:12.5%;height:12.5%`; cloth.style.backgroundPosition = `${cell * 100 / 6}% ${row * 100}%`; cloth.style.backgroundImage = `url(${url('fort2d-banners', color)})`; box.append(cloth); ground.insertBefore(box, rod);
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
    bow.style.cssText = `left:${pc((flip ? 1229 - 617.5 : 617.5) * W / 1230 - 200)};top:0;width:25%;height:${(2240 / 2280 * 100).toFixed(3)}%;background-image:url(${url(`clouds2d-bow-${color[0]}`)})`;
    sky.querySelector('.bow')?.remove(); sky.prepend(bow); run(bow, [{ opacity: 0 }, { opacity: 1 }], HIT, 900);
    temples.forEach((n, i) => {
      const at = FIRST + STEP * i, beam = templeBeam(m, flip, n), [x, y, k] = L[n], [x2, y2] = i < 3 ? [L[temples[i + 1]][0], L[temples[i + 1]][1] - 40] : gate;
      beam.classList.add('win'); beam.style.setProperty('--at', `${at}ms`); beam.style.setProperty('--c', rgbOf(color)); beam.querySelectorAll('u').forEach((u) => { u.style.animationDelay = `${at + 200 + parseFloat(u.style.animationDelay) * 700}ms`; });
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
