// The rose of a castle on the map Princesses: it rises from the castle under its glass, bare; the petals lying on the wood float up round
// the stem and close into the flower again, one after another; it flashes, and then a discard comes back. The pictures are the player's:
// tools/render/princess/rose.py cuts them up (WHERE: x, y, w, h on the sheet, then where it belongs in the whole, 512 x 768).
import { sfx } from './sfx.js';

const WHERE = { glass: [0, 0, 418, 584, 46, 12], stem: [422, 0, 236, 378, 150, 268], wood: [0, 588, 506, 170, 4, 594], cup: [668, 762, 164, 86, 172, 182], leaf: [279, 891, 170, 58, 170, 228] };
// every petal: as it lies there, as it is in the flower; those at the back come first
const PETALS = [[[0, 891, 123, 80], [599, 891, 62, 32, 220, 98]], [[156, 762, 83, 123], [127, 891, 74, 78, 264, 100]], [[504, 762, 160, 102], [453, 891, 58, 50, 176, 110]], [[836, 762, 112, 86], [515, 891, 80, 40, 196, 122]],
  [[369, 762, 131, 104], [205, 891, 70, 66, 242, 112]], [[0, 762, 152, 125], [243, 762, 122, 114, 190, 146]], [[510, 588, 133, 139], [885, 588, 86, 128, 148, 136]], [[647, 588, 130, 139], [781, 588, 100, 132, 268, 134]]];
const HEAD = [2, -13], W = 512, H = 768, TAU = 2 * Math.PI;                                            // (how far the flower moves to sit on this stem)
const RISE = 620, LIE = 760, EACH = 2000, APART = 230, SHUT = LIE + 7 * APART + EACH, FLASH = SHUT + 140, LEAVE = 420;
export const BLOOM = FLASH + 1000, CARRY = 680;   // ms until the card may be chosen or comes back; and how long that takes
let pic = null; export const roseReady = () => { if (!pic) { pic = new Image(); pic.src = 'assets/boards/princess2d-rose.webp'; } return pic.decode().catch(() => {}); };
const clamp = (v) => Math.min(1, Math.max(0, v)), soft = (t) => { const u = clamp(t); return u * u * (3 - 2 * u); }, mix = (a, b, t) => a + (b - a) * t;
const star = (g, x, y, z, a, c) => { if (z <= 0 || a <= 0) return; g.globalAlpha = Math.min(1, a); g.fillStyle = c; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, d = i % 2 ? z * .28 : z; g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d); } g.fill(); };
const glow = (g, x, y, r, a, c) => { if (a <= .004 || r <= 0) return; const s = g.createRadialGradient(x, y, 0, x, y, r); c.forEach(([at, col, k]) => s.addColorStop(at, `rgba(${col}, ${k * a})`)); g.globalAlpha = 1; g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
const sheet = (layer) => { const k = Math.min(2, devicePixelRatio || 1), c = document.createElement('canvas'), g = c.getContext('2d'), A = layer.clientWidth, B = layer.clientHeight; c.width = A * k; c.height = B * k; c.className = 'spell'; layer.append(c); return { c, g, A, B, k }; };

// from: the castle, [x, y]; at: where its middle comes to stand; high: how tall it is there. then: when it has flashed. Gives a way to go straight to the flash.
export function bloomRose(layer, { from, at, high, then }) {
  roseReady(); const { c, g, A, B, k } = sheet(layer), S = high / H, motes = []; let start = 0, ahead = 0, last = 0, rung = 0, flashed = false, told = false;
  const q = (i, n) => { const v = Math.sin((i + 1) * n) * 9973; return v - Math.floor(v); };
  const put = ([x, y, w, h, X, Y], dx = 0, dy = 0) => g.drawImage(pic, x, y, w, h, X + dx, Y + dy, w, h);
  const burst = Array.from({ length: 34 }, (_, i) => ({ a: q(i, 3.7) * TAU, v: 110 + q(i, 5.1) * 330, z: 5 + q(i, 7.3) * 11, at: q(i, 9.1) * 120, life: 620 + q(i, 2.3) * 620, c: ['#ffffff', '#ffd9e2', '#ffe9a8', '#bff3ff'][i % 4] }));
  const petal = (i, t) => { // where petal i is: [x, y, turn, size, how narrow it looks, how far it is its piece of the flower, nearer than the stem]
    const [l, p] = PETALS[i], u = clamp((t - LIE - i * APART) / EACH), up = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2, a0 = i * 2.4 + .5, a = a0 + up * 5.2, tx = p[4] + p[2] / 2 + HEAD[0], ty = p[5] + p[3] / 2 + HEAD[1];
    const far = mix(128 + 24 * q(i, 4.3), 105, up), home = soft((u - .66) / .34), lie = i % 2 ? -1 : 1, x0 = 256 + Math.cos(a0) * 140 + (Math.abs(Math.cos(a0)) < .3 ? 60 * lie : 0), y0 = 640 + Math.sin(a0) * 20;
    const x = mix(mix(x0, 256 + Math.cos(a) * far, soft(u / .25)), tx, home), y = mix(mix(y0, ty + 14, up) + Math.sin(a) * 16 * soft(u / .2), ty, home), size = Math.max(p[2] / l[2], p[3] / l[3]) * 1.04;
    const sway = (1 - home) * Math.sin(t / 430 + i * 1.7), still = soft(u / .2);
    return { x, y, u, turn: (1 - home) * (mix((q(i, 6.1) - .5) * 1.1, Math.sin(a) * .7, still) + sway * .22 * still) + (u === 0 && t > LIE - 260 ? Math.sin(t / 26 + i) * .03 * soft((t - LIE + 260) / 260) : 0), size: mix(mix(.52, .68, still), size, home), thin: mix(mix(.62, 1, still), 1, home) * (1 - .22 * (1 - home) * still * (1 + sway) / 2), as: soft((u - .8) / .18), near: Math.sin(a) > 0 || u > .7 || u < .12 };
  };
  const drawPetal = (i, m) => {
    const [l, p] = PETALS[i]; g.save(); g.translate(m.x, m.y); g.rotate(m.turn); const was = g.globalAlpha;
    if (m.as < 1) { g.save(); g.scale(m.size, m.size * m.thin); g.globalAlpha = was * clamp(2 - 2 * m.as); g.drawImage(pic, l[0], l[1], l[2], l[3], -l[2] / 2, -l[3] / 2, l[2], l[3]); g.restore(); }
    if (m.as > 0) { g.globalAlpha = was * clamp(2 * m.as); g.drawImage(pic, p[0], p[1], p[2], p[3], -p[2] / 2, -p[3] / 2, p[2], p[3]); }
    g.restore();
  };
  sfx('lift', { rate: .8, soft: .8 });
  const frame = (T) => {
    if (!c.isConnected) return; start ||= T; const t = T - start + ahead; if (t > BLOOM + LEAVE) return c.remove();
    requestAnimationFrame(frame); if (t >= BLOOM && !told) { told = true; then?.(); } if (!pic.naturalWidth) return;
    const dt = Math.min(50, T - (last || T)); last = T;
    while (rung < 8 && t >= LIE + rung * APART + EACH * .93) { if (!ahead) sfx('petal', { rate: 2 ** ([0, 2, 4, 7, 9, 12, 14, 16][rung] / 12) }); rung++; }
    if (t >= FLASH - 40 && !flashed) { flashed = true; sfx('bloom'); }
    const come = soft(t / RISE), go = soft((t - BLOOM) / LEAVE), seen = clamp(t / 180) * (1 - go), s = S * mix(mix(.12, 1, come), .86, go), x = mix(from[0], at[0], come), y = mix(from[1], at[1], come) + Math.sin(t / 620) * 2.5 * come, f = t - FLASH, done = rung / 8, hx = x, hy = y + (-H / 2 + 190) * s;
    g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, A, B);
    g.fillStyle = `rgba(14, 6, 34, ${.56 * come * (1 - go)})`; g.fillRect(0, 0, A, B);               // the evening round it
    const R = high * .9; glow(g, x, y, R * come, (.3 + .25 * done) * (1 - go), [[0, '255, 190, 214', .8], [.45, '214, 120, 190', .35], [1, '150, 90, 200', 0]]);
    if (f > 0) { // rays behind it
      const a = clamp(f / 140) * (1 - soft((f - 420) / 800)) * (1 - go), r = high * (.35 + .75 * (1 - (1 - clamp(f / 700)) ** 3)); g.save(); g.translate(hx, hy); g.rotate(f / 5200); g.globalCompositeOperation = 'lighter';
      const s2 = g.createRadialGradient(0, 0, 0, 0, 0, r); s2.addColorStop(0, `rgba(255, 236, 226, ${.75 * a})`); s2.addColorStop(.5, `rgba(255, 170, 196, ${.32 * a})`); s2.addColorStop(1, 'rgba(255, 150, 200, 0)'); g.fillStyle = s2; g.globalAlpha = 1;
      for (let i = 0; i < 14; i++) { const w = .05 + .06 * q(i, 8.3), l = r * (i % 2 ? .72 : 1), b = i * TAU / 14; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(b - w) * l, Math.sin(b - w) * l); g.lineTo(Math.cos(b + w) * l, Math.sin(b + w) * l); g.fill(); } g.restore();
    }
    g.save(); g.translate(x, y); g.scale(s, s); g.translate(-W / 2, -H / 2); g.globalAlpha = seen;
    const all = PETALS.map((_, i) => petal(i, t)), shut = soft((t - SHUT + 560) / 520);
    put(WHERE.wood);
    for (const [i, m] of all.entries()) { if (m.u < .5) { const h = m.u * 2; g.globalAlpha = seen * .3 * (1 - h); g.fillStyle = '#2a0a06'; g.beginPath(); g.ellipse(m.x + 3, Math.min(660, mix(m.y + 12, 655, Math.min(1, h * 3))), 32, 8, 0, 0, TAU); g.fill(); g.globalAlpha = seen; } if (!m.near) drawPetal(i, m); }
    put(WHERE.stem); g.globalAlpha = seen * (1 - soft((shut - .45) / .55)); put(WHERE.cup); g.globalAlpha = seen;
    for (const [i, m] of all.entries()) if (m.near) drawPetal(i, m);
    if (shut > 0) { g.globalAlpha = seen * clamp(shut * 2); put(WHERE.leaf, ...HEAD); g.globalAlpha = seen; }
    put(WHERE.glass); g.restore();
    // gold dust off the petals as they rise
    for (const [i, m] of all.entries()) if (m.u > .03 && m.u < .97 && Math.random() < dt / 95) motes.push({ x: x + (m.x - W / 2 + (Math.random() - .5) * 60) * s, y: y + (m.y - H / 2 + (Math.random() - .5) * 40) * s, t, z: 1.6 + Math.random() * 2.6, c: i % 3 ? '#ffe6a0' : '#ffd0dc' });
    g.globalCompositeOperation = 'lighter'; for (const m of motes) { const u = (t - m.t) / 900; if (u < 1) star(g, m.x, m.y + u * 12, m.z * 1.9 * Math.sin(Math.min(1, u + .12) * Math.PI), seen * (1 - u), m.c); }
    if (f > -260) { // the flash: it gathers in the flower, and goes out over everything
      glow(g, hx, hy, high * .2 * soft((f + 260) / 260), (f < 0 ? .8 : 1 - soft(f / 900)) * (1 - go), [[0, '255, 240, 236', 1], [.4, '255, 150, 170', .5], [1, '255, 90, 130', 0]]);
      if (f > 0) {
        const o = 1 - (1 - clamp(f / 520)) ** 3, a = clamp(f / 60) * (1 - soft((f - 90) / 560));
        glow(g, hx, hy, Math.max(A, high) * (.35 + .85 * o), a, [[0, '255, 255, 255', 1], [.1, '255, 240, 238', .8], [.26, '255, 196, 210', .5], [.58, '255, 150, 190', .2], [1, '180, 220, 255', 0]]);
        g.globalAlpha = .7 * (1 - o); g.strokeStyle = '#fff1f4'; g.lineWidth = 7 * (1 - o) + 1; g.beginPath(); g.arc(hx, hy, high * .78 * o, 0, TAU); g.stroke();
        for (const b of burst) { const u = (f - b.at) / b.life; if (u > 0 && u < 1) { const d = b.v * (1 - (1 - u) ** 2.4) * high / 420; star(g, hx + Math.cos(b.a) * d, hy + Math.sin(b.a) * d + u * u * 30, b.z * Math.sin(Math.min(1, u * 1.2 + .2) * Math.PI), (1 - u) * (1 - go), b.c); } }
      }
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  };
  requestAnimationFrame(frame);
  return () => { const t = start ? performance.now() - start + ahead : 0; if (t < FLASH - 60) ahead += FLASH - 60 - t; }; // the flower is whole, and flashes
}

// The card comes back: from the discards in a bow to its owner, petals in its wake. card: lies at `from`, [x, y, width, turn], as wide as it gets; to: [x, y, width].
export function carryCard(layer, { from, to, card, wait = 0 }) {
  roseReady(); const { c, g, A, B, k } = sheet(layer); if (!wait) layer.append(card); let start = 0, left = 0; const wake = [], full = card.offsetWidth, dx = to[0] - from[0], dy = to[1] - from[1], far = Math.hypot(dx, dy), side = from[0] < A / 2 ? 1 : -1;
  const at = (u) => { const v = 1 - u, mx = from[0] + dx * .35 + side * far * .22, my = from[1] + dy * .3 - Math.min(90, far * .4); return [v * v * from[0] + 2 * u * v * mx + u * u * to[0], v * v * from[1] + 2 * u * v * my + u * u * to[1]]; };
  const pose = (x, y, w, turn) => { card.style.transform = `translate(${(x - from[0]).toFixed(1)}px, ${(y - from[1]).toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${(w / full).toFixed(3)})`; }; pose(from[0], from[1], from[2], from[3] || 0);
  sfx('pick', { wait: wait + 40 }); sfx('lift', { wait: wait + 120, rate: 1.15, soft: .7 });
  const frame = (T) => {
    if (!c.isConnected) { card.remove(); return; } start ||= T; const t = T - start - wait; if (t > CARRY + 700) { c.remove(); return; } requestAnimationFrame(frame); if (t < 0 || !pic.naturalWidth) return; if (card.isConnected && card !== layer.lastElementChild) layer.append(card); // (until then it lies under the dark)
    const raw = clamp(t / CARRY), u = raw < .5 ? 2 * raw * raw : 1 - 2 * (1 - raw) ** 2, [x, y] = at(u); pose(x, y, mix(from[2], to[2], soft(u * 1.3)) * (1 + .1 * Math.sin(u * Math.PI)), mix(from[3] || 0, 0, soft(u * 2)) + Math.sin(u * Math.PI) * 7 * side); if (raw === 1) card.style.opacity = 0;
    while (left < 11 && raw > (left + 1) / 13) { left++; wake.push({ x, y, t, i: left % 8, v: (left * 37 % 11 - 5) * 3.4, r: left * 1.9 }); }
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, A, B); if (raw < 1) glow(g, x, y, full * .95, .75 * Math.sin(Math.min(1, raw * 1.1 + .08) * Math.PI), [[0, '255, 225, 232', .9], [.5, '255, 130, 165', .4], [1, '255, 120, 160', 0]]);
    for (const m of wake) { const v = (t - m.t) / 760; if (v >= 1) continue; const l = PETALS[m.i][0], z = .15 * (1 - v * .3); g.save(); g.globalAlpha = 1 - v * v; g.translate(m.x + m.v * v * 2 + Math.sin(v * 5 + m.r) * 5, m.y + v * 34); g.rotate(m.r + Math.sin(v * 4 + m.r) * .5); g.scale(z, z * (.7 + .3 * Math.cos(v * 6))); g.drawImage(pic, l[0], l[1], l[2], l[3], -l[2] / 2, -l[3] / 2, l[2], l[3]); g.restore(); star(g, m.x - m.v * v, m.y + v * 16, 3.6 * (1 - v), 1 - v, '#ffe6a0'); }
    g.globalAlpha = 1;
  };
  requestAnimationFrame(frame); setTimeout(() => card.remove(), wait + CARRY + 60);
}
