// The Quidditch pitch's flyers. A link is often looked at for only 20 to 30 seconds, so every time a board opens
// a new show is made up: the riders and the snitch in a new order, on new paths. Red flies left to right and blue
// right to left. After the first round the acts come further apart. Only transforms move, so nothing is redrawn.
import { dressed } from './army.js';
const H = 1600, SIZE = 300, SNITCH = [112, 80];
// ways over the pitch, seen flying to the right: [how far across the view, height on the board]
export const PATHS = {
  dive: [[0, 90], [.22, 190], [.5, 740], [.77, 1210], [1, 1010]],
  climb: [[0, 1230], [.25, 1130], [.52, 700], [.78, 270], [1, 130]],
  swoop: [[0, 330], [.27, 800], [.5, 1060], [.73, 800], [1, 270]],
  arch: [[0, 1060], [.27, 560], [.5, 360], [.73, 560], [1, 1100]],
  weave: [[0, 460], [.2, 330], [.42, 660], [.64, 1050], [.83, 900], [1, 620]],
  skim: [[0, 1010], [.22, 1190], [.48, 1260], [.75, 1120], [1, 760]],
  far: [[0, 190], [.25, 70], [.5, 150], [.75, 60], [1, 150]],
};
const SPOTS = [[1190, 546], [698, 532], [412, 846], [402, 564], [1165, 1046], [700, 850]]; // open grass, clear of coins and bases

const shuffle = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// One round: every kind of act once, no way flown twice, and not opening as the last show did.
export function makeRound(rnd = Math.random, last = '') {
  let acts, ways;
  do {
    acts = shuffle(['red', 'blue', 'both', 'chase', 'snitch'], rnd); ways = shuffle(Object.keys(PATHS), rnd);
  } while (acts[0] === last.split(' ')[0] || ways[0] === last.split(' ')[1] || acts[0] === 'snitch' || ways[0] === 'far');
  // each side has two riders, who take turns, so a round shows all four
  const first = +last.split(' ')[2], turn = { red: first === 1 ? 0 : first === 0 ? 1 : +(rnd() < .5), blue: +(rnd() < .5) }, side = acts[0] === 'blue' ? 'blue' : 'red';
  if (side === 'blue') [turn.red, turn.blue] = [turn.blue, turn.red];
  const rider = (c) => { turn[c] = 1 - turn[c]; return 1 - turn[c]; };
  let w = 0; const way = () => ways[w++ % ways.length];
  return acts.map((kind) => {
    if (kind === 'snitch') return { kind, spots: shuffle(SPOTS, rnd).slice(0, 2), from: rnd() < .5 ? 0 : 1 };
    if (kind === 'both') return { kind, red: way(), blue: way(), riders: { red: rider('red'), blue: rider('blue') } };
    const who = kind === 'chase' ? (rnd() < .5 ? 'red' : 'blue') : kind;
    return { kind, who, [who]: way(), riders: { [who]: kind === 'chase' ? 0 : rider(who) } }; // the first of each side are the ones who hunt the snitch
  });
}

// Where a flyer is at every moment of a way: evenly timed steps of { x, y, a: angle, s: size }.
export function flight(way, [x0, x1], left, rnd = Math.random, steps = 110) {
  const dy = (rnd() - .5) * 130;
  const P = PATHS[way].map(([u, y]) => [x0 + (left ? 1 - u : u) * (x1 - x0), y + dy + (rnd() - .5) * 90]);
  const fine = [], at = (i) => P[Math.max(0, Math.min(P.length - 1, i))];
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < 40; k++) {
    const t = k / 40, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    fine.push([0, 1].map((j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  fine.push(P[P.length - 1]);
  const size = (y) => .42 + .58 * Math.max(0, Math.min(1, y / 1250)); // smaller, and slower, at the far end
  let turn = 0, prev = null; const T = [0], A = [];
  for (let i = 0; i < fine.length - 1; i++) {
    const [x, y] = fine[i], [u, v] = fine[i + 1], a = Math.atan2(v - y, (u - x) * (left ? -1 : 1));
    if (prev !== null) turn += ((a - prev + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; else turn = a;
    prev = a; A.push(turn); T.push(T[i] + Math.hypot(u - x, v - y) / (690 * size(y)));
  }
  A.push(turn);
  const soft = A.map((_, i) => { let s = 0, n = 0; for (let k = -12; k <= 12; k++) { s += A[Math.max(0, Math.min(A.length - 1, i + k))]; n++; } return s / n; });
  const secs = T[T.length - 1], out = [];
  for (let i = 0, j = 0; i <= steps; i++) {
    const t = secs * i / steps; while (j < T.length - 2 && T[j + 1] < t) j++;
    const f = Math.min(1, (t - T[j]) / (T[j + 1] - T[j])), mix = (a, b) => a + (b - a) * f, y = mix(fine[j][1], fine[j + 1][1]);
    out.push({ x: mix(fine[j][0], fine[j + 1][0]), y, a: mix(soft[j], soft[j + 1]) * .6 * (left ? -1 : 1), s: size(y) });
  }
  return { secs, at: out };
}

const move = (x, y, [w, h], rest = '') => `translate(${((x - w / 2) / w * 100).toFixed(2)}%, ${((y - h / 2) / h * 100).toFixed(2)}%)${rest}`;

export function playShow(root, { rnd = Math.random } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  let timer = 0, over = false, rounds = 0, queue = [], live = [];
  const $ = (s) => root.querySelector(s);
  const later = (f, s) => { clearTimeout(timer); timer = setTimeout(f, s * 1000); };
  // the sides of what can be seen, in board units, and a little beyond
  const sides = () => { const f = $('.flow.pitch').getBoundingClientRect(), g = $('.game').getBoundingClientRect(), k = f.width / H; return [(g.left - f.left) / k - 130, (g.right - f.left) / k + 130]; };
  const run = (el, frames, secs, wait = 0) => {
    if (!el) return;
    const a = el.animate(frames, { duration: secs * 1000, delay: wait * 1000, fill: 'backwards' }); live.push(a); el.classList.add('on');
    a.onfinish = a.oncancel = () => { live = live.filter((b) => b !== a); el.classList.remove('on'); };
  };
  const ride = (who, f, wait = 0) => {
    run($(`.rider.${who}`), f.at.map((p) => ({ transform: move(p.x, p.y, [SIZE, SIZE], ` rotate(${p.a.toFixed(3)}rad) scale(${p.s.toFixed(3)})`) })), f.secs, wait);
    run($(`.shade.${who}`), f.at.map((p) => ({ transform: move(p.x, p.y + 235 * p.s, [190, 56], ` scale(${p.s.toFixed(3)})`) })), f.secs, wait);
    return f.secs + wait;
  };
  const act = (a) => {
    for (const c in a.riders) $(`.rider.${c}`)?.classList.toggle('two', a.riders[c] === 1);
    const X = sides();
    if (a.kind === 'both') { const w = .3 + rnd() * .9; return Math.max(ride('red', flight(a.red, X, false, rnd)), ride('blue', flight(a.blue, X, true, rnd), w)); }
    if (a.kind === 'snitch') {
      const m = (x, y) => ({ transform: move(x, y, SNITCH) }), [p, q] = a.spots, dart = 'cubic-bezier(.55,0,.2,1)', out = 200 + rnd() * 800;
      run($('.snitch'), [
        { ...m(X[a.from], 300 + rnd() * 700), offset: 0, easing: dart }, { ...m(...p), offset: .16, easing: 'ease-in-out' }, { ...m(p[0] + 12, p[1] - 8), offset: .45, easing: dart },
        { ...m(...q), offset: .55, easing: 'ease-in-out' }, { ...m(q[0] - 10, q[1] + 8), offset: .84, easing: dart }, { ...m(X[1 - a.from], out), offset: 1 }], 5.6);
      return 5.6;
    }
    const f = flight(a[a.who], X, a.who === 'blue', rnd);
    if (a.kind !== 'chase') return ride(a.who, f);
    // the snitch keeps just ahead, jinking a little
    const j = rnd() * 6;
    run($('.snitch'), f.at.map((p, i) => ({ transform: move(p.x, p.y + 20 * p.s * Math.sin(i / 5 + j), SNITCH, ` scale(${(.45 + .75 * p.s).toFixed(3)})`) })), f.secs);
    return ride(a.who, f, .5);
  };
  const next = () => {
    if (over || !root.isConnected) return;
    if (document.hidden || !$('.flow.pitch') || $('.game.resting')) return later(next, 1);
    if (!queue.length) {
      let last = ''; try { last = localStorage.getItem('tt.show') || ''; } catch {}
      queue = makeRound(rnd, last); const a = queue[0]; rounds++;
      if (rounds === 1) try { localStorage.setItem('tt.show', `${a.kind} ${a.red || a.blue} ${a.riders.red ?? a.riders.blue}`); } catch {}
    }
    later(next, act(queue.shift()) + (rounds === 1 ? 2.6 + rnd() * 1.2 : 7 + rnd() * 6));
  };
  // coming back to the game, from a message say, starts another show
  const back = () => { if (document.hidden) { live.forEach((a) => a.cancel()); clearTimeout(timer); } else { queue = []; rounds = 0; later(next, .8); } };
  document.addEventListener('visibilitychange', back);
  const films = ['red', 'red2', 'blue', 'blue2'].map((n) => { const im = new Image(); im.src = dressed(`assets/boards/stadium2d-ride-${n}.webp`); return im.decode().catch(() => {}); }); // seen whole from the first moment
  Promise.all(films).then(() => { if (!over && !document.hidden) later(next, .8); });
  return () => { over = true; clearTimeout(timer); live.forEach((a) => a.cancel()); document.removeEventListener('visibilitychange', back); };
}
