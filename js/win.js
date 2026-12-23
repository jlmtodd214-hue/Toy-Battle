// What a 2D board does when somebody wins, before the result shows. Each show lies partly under the toys and partly over
// them, is written in board units (1600 x 1600), and moves only opacity and transform. The game view starts it (celebrate).
import { lay, templeBeam } from './board.js';

const W = 1600, pc = (v) => `${+(v / W * 100).toFixed(3)}%`, RGB = { red: '255, 62, 70', blue: '44, 128, 255' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const hasWin = (m) => !!SHOWS[m.id] && !still();

// Returns { done, end }: done settles when the show is over, end() tidies up (also halfway, after a tap).
export function playWin(view, onBurst) {
  const air = document.createElement('div'), made = [], timers = [];
  const color = view.s.winner, flip = view.viewer === 'blue';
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

const SHOWS = {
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
