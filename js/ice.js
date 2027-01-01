// The Ice Castle's burst (the map Princesses): cold gathers at the castle, a stream of ice splinters flies to one card in the other
// player's hand and bursts there; the card stands in ice until its owner's next turn is over. On one canvas, gone when it is over.
import { sfx } from './sfx.js';

const TAU = 2 * Math.PI, rnd = (a, b) => a + Math.random() * (b - a);
const GATHER = 430, FLY = 330, STREAM = 230, AFTER = 950;
export const FROZEN = GATHER + FLY; // ms from its start until the first of it strikes
export const ICE = FROZEN + 750;    // and until all of it has been seen

export function iceBurst(layer, [x0, y0], [x1, y1], wait = 0) {
  const W = layer.clientWidth, H = layer.clientHeight, k = Math.min(2, devicePixelRatio || 1), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  canvas.width = W * k; canvas.height = H * k; canvas.className = 'spell'; layer.append(canvas);
  const dx = x1 - x0, dy = y1 - y0, far = Math.hypot(dx, dy) || 1, nx = -dy / far, ny = dx / far;
  const glow = (x, y, r, a, c = '120, 222, 255') => { if (a <= 0) return; const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(240, 253, 255, ${a})`); s.addColorStop(.35, `rgba(${c}, ${a * .6})`); s.addColorStop(1, `rgba(${c}, 0)`); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  // a splinter: long, pointed, one side in the light
  const splinter = (x, y, way, l, w, a) => {
    g.save(); g.translate(x, y); g.rotate(way); g.globalAlpha = a; const side = (s, c) => { g.beginPath(); g.moveTo(l * .55, 0); g.lineTo(l * .12, s * w); g.lineTo(-l * .45, 0); g.fillStyle = c; g.fill(); };
    side(-1.25, '#0a6fc4'); side(1.25, '#0a6fc4'); side(-1, '#f2fdff'); side(1, '#6fd4fb'); g.restore();
  };
  const star = (x, y, r, a, turn) => { // a snow crystal
    g.save(); g.translate(x, y); g.rotate(turn); g.globalAlpha = a; g.lineCap = 'round';
    for (const [w, c] of [[r * .15 + 2, '#1687d6'], [r * .09 + .6, '#f4feff']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (let i = 0; i < 6; i++) { const q = i * TAU / 6, ux = Math.cos(q), uy = Math.sin(q); g.moveTo(0, 0); g.lineTo(ux * r, uy * r); for (const s of [-1, 1]) { const b = q + s * .9; g.moveTo(ux * r * .58, uy * r * .58); g.lineTo(ux * r * .58 + Math.cos(b) * r * .34, uy * r * .58 + Math.sin(b) * r * .34); } } g.stroke(); }
    g.restore();
  };
  const motes = Array.from({ length: 26 }, () => ({ a: rnd(0, TAU), r: rnd(34, 74), at: rnd(0, GATHER * .55), s: rnd(1.2, 2.8) }));
  const shards = Array.from({ length: 34 }, (_, i) => ({ at: GATHER + STREAM * i / 33, bow: rnd(-1, 1) * Math.min(46, far * .1), end: [rnd(-9, 9), rnd(-9, 9)], l: i % 4 ? rnd(13, 23) : rnd(26, 36), w: i % 4 ? rnd(2.2, 3.8) : rnd(4.2, 5.8) }));
  const mist = Array.from({ length: 22 }, (_, i) => ({ at: GATHER + 25 + 20 * i, u: i / 21, off: rnd(-13, 13), r: rnd(15, 27), life: rnd(430, 700) }));
  const bits = Array.from({ length: 30 }, (_, i) => ({ a: i / 30 * TAU + rnd(-.1, .1), v: 90 + 250 * Math.random() ** 1.3, at: FROZEN + (i % 3) * 60, life: rnd(430, 800), l: rnd(8, 18), w: rnd(1.8, 3.6), turn: rnd(-2, 2) }));
  const flakes = Array.from({ length: 7 }, (_, i) => ({ a: i / 7 * TAU + rnd(-.3, .3), v: rnd(70, 150), at: FROZEN + 50 * (i % 3), life: rnd(650, 900), r: rnd(5, 9), turn: rnd(0, 1) }));
  const on = (sh, u) => { const e = u * u * .45 + u * .55, b = 4 * e * (1 - e) * sh.bow; return [x0 + dx * e + nx * b + sh.end[0] * e, y0 + dy * e + ny * b + sh.end[1] * e]; };
  sfx('ice', { wait: wait + GATHER - 120 }); sfx('freeze', { wait: wait + FROZEN - 15 });
  let start = 0;
  const frame = (t) => {
    start ||= t + wait; const now = t - start;
    if (!canvas.isConnected || now > FROZEN + AFTER) return canvas.remove();
    requestAnimationFrame(frame); if (now < 0) return;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.globalAlpha = 1;
    if (now < GATHER + STREAM + 200) { // the castle lights up as the cold is drawn in
      const p = Math.min(1, now / GATHER), out = 1 - Math.max(0, now - GATHER - STREAM) / 200; glow(x0, y0, 30 + 40 * p * p, p * .95 * out); g.globalAlpha = 1;
      for (const m of motes) { const u = (now - m.at) / (GATHER * .45); if (u <= 0 || u >= 1) continue; const r = m.r * (1 - u * u), q = m.a + u * .9; g.globalAlpha = Math.min(1, u * 4); g.fillStyle = '#f2fdff'; g.beginPath(); g.arc(x0 + Math.cos(q) * r, y0 + Math.sin(q) * r, m.s, 0, TAU); g.fill(); }
      g.globalAlpha = 1; if (p > .35) star(x0, y0, 20 * Math.min(1, (p - .35) / .5), (p - .35) / .65 * out, now / 1600);
    }
    for (const m of mist) { const u = (now - m.at) / m.life; if (u <= 0 || u >= 1) continue; glow(x0 + dx * m.u + nx * m.off, y0 + dy * m.u + ny * m.off - 8 * u, m.r * (.7 + .8 * u), .5 * Math.min(1, u * 5) * (1 - u), '170, 232, 255'); }
    for (const sh of shards) { const u = (now - sh.at) / FLY; if (u <= 0 || u >= 1) continue; const [x, y] = on(sh, u), [a, b] = on(sh, u + .02); splinter(x, y, Math.atan2(b - y, a - x), sh.l, sh.w, Math.min(1, u * 8)); }
    const p = (now - FROZEN) / 420; if (p > 0 && p < 1) { glow(x1, y1, 40 + 62 * Math.sqrt(p), (1 - p) * Math.min(1, p * 9)); g.globalAlpha = 1; star(x1, y1, 22 + 34 * Math.sqrt(p), (1 - p) * Math.min(1, p * 8), .2 + p * .25); }
    const go = (b) => { const a = (now - b.at) / 1000, q = a * 1000 / b.life; if (q <= 0 || q >= 1) return null; const d = b.v * (1 - Math.exp(-4.5 * a)) / 2.2; return [x1 + Math.cos(b.a) * d, y1 + Math.sin(b.a) * d + 170 * a * a, q > .6 ? (1 - q) / .4 : 1, q]; };
    for (const b of bits) { const s = go(b); if (s) splinter(s[0], s[1], b.a + b.turn * s[3], b.l, b.w, s[2]); }
    for (const b of flakes) { const s = go(b); if (s) star(s[0], s[1], b.r, s[2], b.turn + s[3]); }
    g.globalAlpha = 1;
  };
  requestAnimationFrame(frame);
}
