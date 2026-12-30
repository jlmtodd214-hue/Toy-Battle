// The bolt a random ability shoots (the Quidditch towers): light gathers at the tower, a crackling bolt flies to what it is
// meant for with sparks like the jewel's coming off it, and bursts there. All of it is drawn on one canvas, gone when it is over.
import { sfx } from './sfx.js';

const TAU = 2 * Math.PI, rnd = (a, b) => a + Math.random() * (b - a);
const GATHER = 170, FLY = 290, AFTER = 560;
export const STRIKE = GATHER + FLY; // ms from its start until it strikes
export const RED = ['255, 44, 52', '255, 150, 120'], CYAN = ['0, 196, 255', '150, 240, 255'];

export function bolt(layer, [x0, y0], [x1, y1], [deep, pale], wait = 0) {
  const W = layer.clientWidth, H = layer.clientHeight, k = Math.min(2, devicePixelRatio || 1), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  canvas.width = W * k; canvas.height = H * k; canvas.className = 'spell'; layer.append(canvas);
  const dx = x1 - x0, dy = y1 - y0, far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far, way = Math.atan2(uy, ux), sparks = [];
  const dot = (x, y, r, a) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(255, 255, 255, ${a})`); s.addColorStop(.22, `rgba(${pale}, ${a * .85})`); s.addColorStop(.5, `rgba(${deep}, ${a * .45})`); s.addColorStop(1, `rgba(${deep}, 0)`); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const line = (pts, widths) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); for (const [w, c] of widths) { g.lineWidth = w; g.strokeStyle = c; g.stroke(); } };
  const throwOff = (x, y, a, v, life, size) => sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, size, at: now, gold: Math.random() < .3 });
  // the crooked line between two places along its way: a new one every few frames
  const crooked = (a, b, sway) => { const n = Math.max(2, Math.round((b - a) / 15)), out = []; for (let i = 0; i <= n; i++) { const d = a + (b - a) * i / n, off = i && i < n ? rnd(-sway, sway) : 0; out.push([x0 + ux * d - uy * off, y0 + uy * d + ux * off]); } return out; };
  let now = 0, start = 0, shape = [], fork = [], drawn = -99, shed = 0, burst = false;
  sfx('zap', { wait: wait + GATHER - 40 });
  const frame = (t) => {
    start ||= t + wait; now = t - start;
    if (!canvas.isConnected || now > STRIKE + AFTER) return canvas.remove();
    requestAnimationFrame(frame); if (now < 0) return;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    if (now < GATHER + 130) { const p = Math.min(1, now / GATHER), out = Math.max(0, (now - GATHER) / 130); dot(x0, y0, 16 + 26 * p, p * (1 - out)); }
    const u = (now - GATHER) / FLY;
    if (u > 0 && u < 1.45) {
      const head = far * Math.min(1, u * u * .35 + u * .65), tail = far * Math.min(1, Math.max(0, (u - .42) / 1.03)), new_ = now - drawn > 34;
      if (new_) { drawn = now; shape = crooked(tail, head, 7); fork = []; for (let i = 0; i < 2 && head - tail > 40; i++) { const d = rnd(tail + 10, head - 10), s = Math.random() < .5 ? -1 : 1, a = way + s * rnd(.5, 1), px = x0 + ux * d, py = y0 + uy * d, l = rnd(12, 26); fork.push([[px, py], [px + Math.cos(a) * l * .5 + rnd(-3, 3), py + Math.sin(a) * l * .5 + rnd(-3, 3)], [px + Math.cos(a) * l, py + Math.sin(a) * l]]); } }
      const fade = u > 1 ? 1 - (u - 1) / .45 : 1;
      if (head - tail > 3) line(u < 1 ? [...shape.filter(([x, y]) => (x - x0) * ux + (y - y0) * uy < head - 4), [x0 + ux * head, y0 + uy * head]] : shape, [[17, `rgba(${deep}, ${.2 * fade})`], [9, `rgba(${deep}, ${.55 * fade})`], [4.5, `rgba(${pale}, ${.8 * fade})`], [2, `rgba(255, 255, 255, ${fade})`]]);
      for (const f of fork) line(f, [[4, `rgba(${deep}, ${.5 * fade})`], [1.3, `rgba(${pale}, ${.9 * fade})`]]);
      if (u < 1) { dot(x0 + ux * head, y0 + uy * head, 24, 1); for (; shed < head; shed += 11) throwOff(x0 + ux * shed, y0 + uy * shed, way + Math.PI + rnd(-1.5, 1.5), rnd(30, 130), rnd(220, 460), rnd(.7, 1.3)); }
    }
    if (u >= 1) {
      if (!burst) { burst = true; for (let i = 0; i < 26; i++) throwOff(x1, y1, i / 26 * TAU + rnd(0, .25), 70 + 330 * Math.random() ** 1.6, rnd(260, 540), rnd(.8, 1.7)); }
      const p = Math.min(1, (now - STRIKE) / 330); if (p < 1) dot(x1, y1, 34 + 46 * Math.sqrt(p), (1 - p) * (p < .1 ? p * 10 : 1));
    }
    for (const s of sparks) { // thrown out fast, slowed by the air, pulled down, burnt out
      const a = (now - s.at) / 1000, p = a * 1000 / s.life; if (p >= 1) continue;
      const e = Math.exp(-5 * a), go = (1 - e) / 5, x = s.x + s.vx * go, y = s.y + s.vy * go + 190 * a * a, vx = s.vx * e, vy = s.vy * e + 380 * a, v = Math.hypot(vx, vy) || 1, l = Math.min(13, 3 + v * .05) * (1 - .5 * p), o = p > .55 ? (1 - p) / .45 : 1;
      line([[x, y], [x - vx / v * l, y - vy / v * l]], [[s.size * 2.6, `rgba(${s.gold ? '255, 170, 50' : deep}, ${.55 * o})`], [s.size * 1.1, `rgba(${s.gold ? '255, 236, 170' : '255, 255, 255'}, ${o})`]]);
    }
  };
  requestAnimationFrame(frame);
}
