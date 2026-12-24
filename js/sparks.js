// Fireworks on a canvas. Every spark is set out beforehand and its place follows from the time alone, so the show can start
// anywhere and needs no steps in between. x, y in board units; box = the part of the board the canvas covers.
const TAU = 2 * Math.PI, rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)];
export function fireworks(canvas, [bx, by, bw, bh]) {
  const px = Math.min(1200, Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2))) || 800, k = px / bw, g = canvas.getContext('2d'), all = [], glow = {};
  canvas.width = px; canvas.height = Math.round(px * bh / bw);
  const lit = (c) => glow[c] ||= (() => { const s = document.createElement('canvas'); s.width = s.height = 32; const q = s.getContext('2d'), r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(.22, `rgb(${c})`); r.addColorStop(.5, `rgba(${c}, .28)`); r.addColorStop(1, `rgba(${c}, 0)`); q.fillStyle = r; q.fillRect(0, 0, 32, 32); return s; })();
  // one spark: born at `at`, shines for `life` ms; air slows it (drag), then it sinks
  const spark = (at, x, y, vx, vy, life, c, size = 7, { drag = 3, fall = 150, tail = .09, blink = 0 } = {}) => all.push({ at, x, y, vx, vy, life, c, size, drag, fall, tail, blink });
  const spot = (s, t) => { const u = Math.max(0, t), e = (1 - Math.exp(-s.drag * u)) / s.drag; return [s.x + s.vx * e, s.y + s.vy * e + s.fall * u * u / 2]; };
  const out = (at, x, y, a, v, ...r) => spark(at, x, y, Math.cos(a) * v, Math.sin(a) * v, ...r);
  const KINDS = {
    flower: (at, x, y, k, c, c2) => { for (let i = 0; i < 44; i++) out(at, x, y, i / 44 * TAU + rnd(-.05, .05), rnd(760, 860) * k, rnd(1000, 1350), c, 8 * k + 2); for (let i = 0; i < 20; i++) out(at + 40, x, y, i / 20 * TAU, rnd(330, 400) * k, rnd(850, 1100), c2, 7 * k + 2); },
    ring: (at, x, y, k, c, c2) => { const tilt = rnd(-.5, .5); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, u = Math.cos(a) * 900 * k, v = Math.sin(a) * 380 * k; spark(at, x, y, u * Math.cos(tilt) - v * Math.sin(tilt), u * Math.sin(tilt) + v * Math.cos(tilt), 1150, c, 8 * k + 2); } for (let i = 0; i < 26; i++) out(at, x, y, rnd(0, TAU), rnd(200, 520) * k, rnd(700, 1100), c2, 7 * k + 2); },
    willow: (at, x, y, k, c) => { for (let i = 0; i < 46; i++) out(at, x, y, rnd(0, TAU), rnd(420, 860) * k, rnd(1300, 1800), i % 4 ? '255, 190, 70' : c, 6 * k + 2, { tail: .2, fall: 230, drag: 2.6 }); },
    star: (at, x, y, k, c, c2) => { for (let i = 0; i < 50; i++) { const p = i / 5, n = Math.floor(p), f = p - n, r = (j) => (j % 2 ? .42 : 1), pt = (j) => [Math.cos(j * TAU / 10 - TAU / 4) * r(j), Math.sin(j * TAU / 10 - TAU / 4) * r(j)], [ax, ay] = pt(n), [cx, cy] = pt(n + 1); spark(at, x, y, (ax + (cx - ax) * f) * 860 * k, (ay + (cy - ay) * f) * 860 * k, rnd(1100, 1250), i % 2 ? c : c2, 8 * k + 2, { fall: 90 }); } },
    crackle: (at, x, y, k, c, c2) => { for (let i = 0; i < 30; i++) out(at, x, y, rnd(0, TAU), rnd(300, 800) * k, rnd(500, 800), c, 6 * k + 2); for (let i = 0; i < 44; i++) { const a = rnd(0, TAU), d = rnd(60, 250) * k; spark(at + rnd(380, 1000), x + Math.cos(a) * d, y + Math.sin(a) * d + 20, 0, 0, rnd(130, 260), c2, 15 * k + 3, { fall: 0, tail: 0 }); } },
  };
  return {
    spark, out,
    burst(at, x, y, size, c, c2, kind = any(Object.keys(KINDS))) { KINDS[kind](at, x, y, size, c, c2); spark(at - 20, x, y, 0, 0, 340, c, 230 * size, { fall: 0, tail: 0 }); },
    // sparks shed on the way: where(t) gives [x, y] for t from 0 to ms
    shed(at, ms, where, c, { every = 14, n = 1, spread = 14, life = [420, 800], size = 6, fall = 190 } = {}) { for (let t = 0; t < ms; t += every) for (let i = 0; i < n; i++) { const [x, y] = where(t); spark(at + t, x + rnd(-spread, spread), y + rnd(-spread, spread), rnd(-70, 70), rnd(-60, 60), rnd(...life), Array.isArray(c) ? any(c) : c, size * rnd(.7, 1.2), { drag: 2, fall, tail: .05 }); } },
    draw(t, more) {
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); g.setTransform(k, 0, 0, k, -bx * k, -by * k); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; more?.(g, t, lit);
      for (const s of all) {
        const u = t - s.at; if (u < 0 || u > s.life) continue; const p = u / s.life, a = Math.min(1, (1 - p) * 1.7) * (p > .55 ? .72 + .28 * Math.sin(u / 23 + s.x + s.vx) : 1), [x, y] = spot(s, u / 1000), d = s.size * (s.tail ? 1 - p * .45 : 1 - p * .6);
        if (s.tail) { const [q, w] = spot(s, u / 1000 - s.tail); g.globalAlpha = a * .6; g.strokeStyle = `rgb(${s.c})`; g.lineWidth = d * .62; g.beginPath(); g.moveTo(q, w); g.lineTo(x, y); g.stroke(); }
        g.globalAlpha = a; g.drawImage(lit(s.c), x - d * 1.7, y - d * 1.7, d * 3.4, d * 3.4);
      }
    },
  };
}
