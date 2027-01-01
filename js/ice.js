// The Ice Castle's burst (the map Princesses): cold gathers at the castle, a stream of ice mist blows from it over one card in the
// other player's hand; the card stands in ice until its owner's next turn is over. On one canvas, gone when it is over.
import { sfx } from './sfx.js';

const TAU = 2 * Math.PI, rnd = (a, b) => a + Math.random() * (b - a);
const GATHER = 430, FLY = 400, STREAM = 560, AFTER = 1350;
export const FROZEN = GATHER + FLY; // ms from its start until the first of it strikes
export const ICE = FROZEN + 1000;   // and until all of it has been seen

// Puffs of mist, each a heap of soft blobs: white ones, and blue ones for the shade behind them.
let puffs = null;
const puff = (light) => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 128;
  for (let i = 0; i < 46; i++) { const q = rnd(0, TAU), d = 44 * Math.sqrt(Math.random()), r = rnd(6, 19) * (1.2 - d / 90), x = 64 + Math.cos(q) * d, y = 64 + Math.sin(q) * d, s = g.createRadialGradient(x, y, 0, x, y, r), col = light ? (y < 66 ? '255, 255, 255' : '150, 222, 255') : '38, 150, 232'; s.addColorStop(0, `rgba(${col}, .42)`); s.addColorStop(.5, `rgba(${col}, .17)`); s.addColorStop(1, `rgba(${col}, 0)`); g.fillStyle = s; g.fillRect(0, 0, 128, 128); }
  return c;
};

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
  const motes = Array.from({ length: 26 }, () => ({ a: rnd(0, TAU), r: rnd(34, 74), at: rnd(0, GATHER * .55), s: rnd(1.2, 2.8) }));
  puffs ||= [1, 1, 1, 1, 0, 0].map(puff);
  const big = Math.min(1.25, Math.max(.85, far / 300)), N = 84;
  const mist = Array.from({ length: N }, (_, i) => ({ at: GATHER + STREAM * i / (N - 1) + rnd(-6, 6), off: rnd(-1, 1), r: rnd(.8, 1.25), pic: i % 2 ? i % 4 : 4 + (i >> 1) % 2, turn: rnd(0, TAU), spin: rnd(-1.4, 1.4), a: i / N * TAU * 5 + rnd(-.5, .5), v: rnd(18, 62), life: rnd(380, 640) })).sort((a, b) => b.pic - a.pic);
  const grains = Array.from({ length: 46 }, (_, i) => ({ at: GATHER + STREAM * i / 45, off: rnd(-1, 1), s: rnd(.9, 2.1), fly: FLY * rnd(.78, .95), ph: rnd(0, TAU) }));
  const bits = Array.from({ length: 10 }, (_, i) => ({ a: i / 10 * TAU + rnd(-.1, .1), v: 90 + 250 * Math.random() ** 1.3, at: FROZEN + 120 + (i % 3) * 110, life: rnd(430, 800), l: rnd(6, 11), w: rnd(1.2, 2.2), turn: rnd(-2, 2) }));
  // a place in the stream: thin where it leaves the castle, wider on its way, and it winds a little
  const on = (u, off, t) => { const w = (4 + 17 * u) * big * off + Math.sin(u * 6.5 - t / 105) * 7 * u * big; return [x0 + dx * u + nx * w, y0 + dy * u + ny * w]; };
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
      g.globalAlpha = 1;
    }
    for (const m of mist) { // blown along the stream, and where it ends it rolls out and clears
      const a = now - m.at; if (a <= 0) continue; const u = a / FLY; let x, y, r, o;
      if (u < 1) { [x, y] = on(u, m.off, now); r = (11 + 21 * u) * m.r * big; o = Math.min(1, u * 14) * .74; }
      else { const q = (a - FLY) / m.life; if (q >= 1) continue; const e = 1 - (1 - q) ** 2, [ax, ay] = on(1, m.off, m.at + FLY); x = ax + Math.cos(m.a) * m.v * e; y = ay + Math.sin(m.a) * m.v * .8 * e - 14 * q * q; r = (32 + 20 * e) * m.r * big; o = .74 * (1 - q) ** 1.5; }
      g.save(); g.globalAlpha = o; g.translate(x, y); g.rotate(m.turn + m.spin * a / 600); g.drawImage(puffs[m.pic], -r * 1.45, -r * 1.45, r * 2.9, r * 2.9); g.restore();
    }
    for (const m of grains) { const u = (now - m.at) / m.fly; if (u <= 0 || u >= 1) continue; const [x, y] = on(u, m.off * 1.25, now); g.globalAlpha = Math.min(1, u * 6) * (.55 + .45 * Math.sin(now / 45 + m.ph)); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, m.s, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
    const p = (now - FROZEN) / 760; if (p > 0 && p < 1) { glow(x1, y1, 40 + 40 * Math.sqrt(p), (1 - p) * .8 * Math.min(1, p * 9)); g.globalAlpha = 1; }
    const go = (b) => { const a = (now - b.at) / 1000, q = a * 1000 / b.life; if (q <= 0 || q >= 1) return null; const d = b.v * (1 - Math.exp(-4.5 * a)) / 2.2; return [x1 + Math.cos(b.a) * d, y1 + Math.sin(b.a) * d + 170 * a * a, q > .6 ? (1 - q) / .4 : 1, q]; };
    for (const b of bits) { const s = go(b); if (s) splinter(s[0], s[1], b.a + b.turn * s[3], b.l, b.w, s[2]); }
    g.globalAlpha = 1;
  };
  requestAnimationFrame(frame);
}
