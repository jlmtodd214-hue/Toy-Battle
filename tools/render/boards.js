// 3D board dioramas, rendered top-down (orthographic) into images.
// World units = board pixels: x = node.x - 500, z = node.y - 800, y = up.
import { THREE, TEAM, plastic, matte, metal, glow, mesh, G, group, at, prng, canvasTex, noiseTex } from './lib.js';
import { renderer, envTex, renderHQ, LOOK } from './stage.js';
import { MAP_LIST, MAPS } from '../../js/maps.js';
import { loadScenery, sc, pick } from './scenery.js';
export { loadScenery };

export const MAP_IDS = MAP_LIST.filter((m) => !m.flat).map((m) => m.id); // flat boards are pictures, not 3D renders
const BW = 1000, BH = 1600, BASE = 128;
// Rendered image space: square, so wide phone screens still show real terrain at the sides.
export const IW = 1600, IH = 1600;

// ------------------------------------------------------------ texture painters
function speckle(g, w, h, r, n, cols, smin = 1, smax = 3) {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; const s = smin + r() * (smax - smin); g.beginPath(); g.arc(r() * w, r() * h, s, 0, 7); g.fill(); }
}
function blotches(g, w, h, r, n, cols, rmin, rmax, alpha = 0.25) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rad = rmin + r() * (rmax - rmin);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const c = cols[Math.floor(r() * cols.length)];
    gr.addColorStop(0, c); gr.addColorStop(1, c + '00');
    g.globalAlpha = alpha; g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.globalAlpha = 1;
  }
}
const groundTex = (seed, draw) => { const r = prng(seed); return canvasTex(1250, 2000, (g, w, h) => draw(g, w, h, r)); };

const GROUNDS = {
  fort: (r) => groundTex(1, (g, w, h) => {
    g.fillStyle = '#5c9a38'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 120, ['#7cb84a', '#4a8a2c', '#8cc457', '#3f7a26'], 60, 220, 0.35);
    for (let i = 0; i < 60000; i++) {
      const x = r() * w, y = r() * h, l = 5 + r() * 9;
      g.strokeStyle = ['#4f8f2f', '#6aae3f', '#7fbf4a', '#3c7426', '#93cf5c'][Math.floor(r() * 5)];
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 4, y - l / 2, x + (r() - 0.5) * 6, y - l); g.stroke();
    }
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h; g.fillStyle = r() < 0.6 ? '#ffffff' : '#ffe066'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 2.2, 0, 7); g.fill(); } g.fillStyle = '#f2b705'; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  }),
  clouds: (r) => groundTex(2, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f7c4e0'); gr.addColorStop(0.5, '#dccdf7'); gr.addColorStop(1, '#f7c4e0');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa'].forEach((c, i) => { g.globalAlpha = 0.55; g.fillStyle = c; g.fillRect(w * 0.38 + i * w * 0.04, 0, w * 0.04 + 1, h); });
    g.globalAlpha = 1; g.filter = 'blur(10px)'; g.drawImage(g.canvas, 0, 0); g.filter = 'none';
    blotches(g, w, h, r, 90, ['#ffffff', '#fff0f8'], 60, 180, 0.6);
    speckle(g, w, h, r, 900, ['#ffffff', '#fff4c2'], 1, 2.5);
  }),
  lava: (r) => groundTex(3, (g, w, h) => {
    g.fillStyle = '#3d2a22'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 140, ['#5a3e30', '#2a1c16', '#6b4a36'], 50, 200, 0.4);
    speckle(g, w, h, r, 30000, ['#2a1d17', '#57402f', '#6e5240', '#1e1410'], 0.6, 2.2);
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      let x = r() * w, y = r() * h; g.strokeStyle = '#ff7a1a'; g.lineWidth = 1 + r() * 2; g.shadowColor = '#ff5a00'; g.shadowBlur = 8;
      g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke();
    }
    g.shadowBlur = 0;
  }),
  winter: (r) => groundTex(11, (g, w, h) => {
    g.fillStyle = '#d5e0f0'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 160, ['#bfcde6', '#eef3fb', '#aebfdd', '#ffffff', '#c9d6ec'], 60, 260, 0.5);
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.7 ? 'rgba(255,255,255,.9)' : 'rgba(170,190,225,.5)'; g.fillRect(r() * w, r() * h, 1.6, 1.6); }
  }),
  attic: (r) => groundTex(4, (g, w, h) => {
    g.fillStyle = '#2f4424'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 120, ['#3d5629', '#243619', '#47612e', '#1f2e17'], 60, 220, 0.45);
    blotches(g, w, h, r, 40, ['#5a4632', '#4a3a2a'], 40, 120, 0.35);
    for (let i = 0; i < 60000; i++) {
      const x = r() * w, y = r() * h, l = 5 + r() * 9;
      g.strokeStyle = ['#2f4620', '#3d572a', '#4a6631', '#243819', '#557340'][Math.floor(r() * 5)];
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 4, y - l / 2, x + (r() - 0.5) * 6, y - l); g.stroke();
    }
    for (let i = 0; i < 120; i++) { g.fillStyle = ['#c9c2b0', '#9a9384', '#d8d0bd'][Math.floor(r() * 3)]; g.beginPath(); g.arc(r() * w, r() * h, 1.5 + r() * 2.5, 0, 7); g.fill(); }
  }),

  bay: (r) => groundTex(5, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5cc3ee'); gr.addColorStop(0.5, '#3eaee0'); gr.addColorStop(1, '#5cc3ee');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.save();
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h; g.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.25})`; g.lineWidth = 1.5 + r() * 2.5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 20, y - 15, x + 40, y + 15, x + 60 + r() * 30, y + (r() - 0.5) * 20); g.stroke(); }
    g.restore();
  }),
  trenches: (r) => groundTex(6, (g, w, h) => {
    g.fillStyle = '#e4c584'; g.fillRect(0, 0, w, h);
    blotches(g, w, h, r, 120, ['#f2d89e', '#d4b06a', '#f7e3b5'], 60, 220, 0.4);
    for (let i = 0; i < 400; i++) { const x = r() * w, y = r() * h; g.strokeStyle = 'rgba(170,130,70,.35)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 30, y - 10, x + 60, y + 10, x + 100, y); g.stroke(); g.strokeStyle = 'rgba(255,248,225,.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 3); g.bezierCurveTo(x + 30, y - 7, x + 60, y + 13, x + 100, y + 3); g.stroke(); }
    speckle(g, w, h, r, 40000, ['#c9a462', '#f7e7c0', '#b38b4d', '#fff6dd'], 0.5, 1.4);
  }),
  pool: (r) => groundTex(7, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#45c0de'); gr.addColorStop(0.5, '#2aa8cf'); gr.addColorStop(1, '#45c0de');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.save();
    g.strokeStyle = 'rgba(210,250,255,.5)'; g.lineWidth = 2;
    for (let i = 0; i < 700; i++) { const x = r() * w, y = r() * h, s = 18 + r() * 30; g.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI * 2; const rr = s * (0.7 + r() * 0.5); k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.stroke(); }
    g.restore();
  }),
  rocket: (r) => groundTex(8, (g, w, h) => {
    g.fillStyle = '#262b40'; g.fillRect(0, 0, w, h);
    const pw = w / 4, ph = h / 8;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) {
      const v = 52 + (r() - 0.5) * 12; g.fillStyle = `rgb(${v},${v + 4},${v + 24})`; g.fillRect(i * pw + 4, j * ph + 4, pw - 8, ph - 8);
      for (let k = 0; k < 60; k++) { g.strokeStyle = `rgba(255,255,255,${r() * 0.05})`; g.beginPath(); const y = j * ph + 4 + r() * (ph - 8); g.moveTo(i * pw + 4, y); g.lineTo(i * pw + pw - 4, y); g.stroke(); }
      for (const [dx, dy] of [[14, 14], [pw - 14, 14], [14, ph - 14], [pw - 14, ph - 14]]) { g.fillStyle = '#8a92b0'; g.beginPath(); g.arc(i * pw + dx, j * ph + dy, 4.5, 0, 7); g.fill(); g.fillStyle = '#4a506a'; g.fillRect(i * pw + dx - 3, j * ph + dy - 0.8, 6, 1.6); }
    }
    g.fillStyle = 'rgba(125,249,255,.18)'; g.filter = 'blur(30px)'; g.fillRect(0, h / 2 - 50, w, 100); g.filter = 'none';
  }),
  hills: (r) => groundTex(9, (g, w, h) => {
    g.fillStyle = '#4a8a2b'; g.fillRect(0, 0, w, h);
    // soft patchwork of fields and meadows
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y = r() * h, fw = 160 + r() * 260, fh = 120 + r() * 220;
      g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 0.5);
      g.globalAlpha = 0.28; g.fillStyle = ['#8cc45a', '#4d8a2c', '#a3c65a', '#6fae43', '#c2c46a'][Math.floor(r() * 5)];
      g.fillRect(-fw / 2, -fh / 2, fw, fh);
      g.globalAlpha = 0.12; g.strokeStyle = '#2f5a1e'; g.lineWidth = 3;
      for (let k = -fh / 2 + 10; k < fh / 2; k += 16) { g.beginPath(); g.moveTo(-fw / 2, k); g.lineTo(fw / 2, k); g.stroke(); }
      g.restore();
    }
    g.globalAlpha = 1;
    blotches(g, w, h, r, 110, ['#6faa3e', '#336b1f', '#7fb84a', '#3f7c26'], 60, 220, 0.3);
    for (let i = 0; i < 60000; i++) {
      const x = r() * w, y = r() * h, l = 5 + r() * 9;
      g.strokeStyle = ['#43812a', '#5c9e36', '#6dae40', '#356a22', '#80bf50'][Math.floor(r() * 5)];
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 4, y - l / 2, x + (r() - 0.5) * 6, y - l); g.stroke();
    }
    // wildflowers
    for (let i = 0; i < 420; i++) { const x = r() * w, y = r() * h, c = ['#ffffff', '#ffe066', '#f7a1c4', '#b197fc', '#ff8787'][Math.floor(r() * 5)]; g.fillStyle = c; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.26) * 3, y + Math.sin(k * 1.26) * 3, 2.2, 0, 7); g.fill(); } g.fillStyle = '#f2b705'; g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); }
  }),
  stadium: (r) => groundTex(10, (g, w, h) => {
    const sh = h / 16;
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#4f9a32' : '#5fae3c'; g.fillRect(0, i * sh, w, sh + 1); }
    blotches(g, w, h, r, 80, ['#6cb848', '#3f8527'], 60, 200, 0.18);
    for (let i = 0; i < 50000; i++) {
      const x = r() * w, y = r() * h, l = 4 + r() * 7;
      g.strokeStyle = ['#4a922e', '#63ad3e', '#72bb48', '#3f8527'][Math.floor(r() * 4)];
      g.lineWidth = 1.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 4, y - l); g.stroke();
    }
  }),
};

// Pitch markings live on their own layer so the grass can continue past the board without repeating them.
const stadiumChalk = () => canvasTex(1250, 2000, (g, w, h) => {
    // chalk markings: oval boundary, center circle, end zones
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 9;
    g.beginPath(); g.ellipse(w / 2, h / 2, w * 0.47, h * 0.485, 0, 0, 7); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.13, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(w / 2, h / 2, 12, 0, 7); g.fill();
    for (const y of [h * 0.2, h * 0.8]) { g.beginPath(); g.moveTo(w * 0.12, y); g.lineTo(w * 0.88, y); g.stroke(); }
    g.lineWidth = 6; g.setLineDash([22, 18]);
    for (const [y, dir] of [[h * 0.075, 1], [h * 0.925, -1]]) { g.beginPath(); g.arc(w / 2, y, w * 0.2, dir > 0 ? 0 : Math.PI, dir > 0 ? Math.PI : Math.PI * 2); g.stroke(); }
    g.setLineDash([]);
});

// ------------------------------------------------------------ path styles
function edgeFrame(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
  return { len, mx: (a.x + b.x) / 2, mz: (a.z + b.z) / 2, ang: -Math.atan2(dz, dx), ux: dx / len, uz: dz / len };
}
function strip(a, b, width, h, mat, y = 0) {
  const f = edgeFrame(a, b);
  return mesh(G.box(f.len, h, width, Math.min(h / 2.2, 4), 2), mat, f.mx, y + h / 2, f.mz, { ry: f.ang });
}
function rod(a, b, r, mat, y) {
  const f = edgeFrame(a, b);
  const m = mesh(G.cyl(r, r, f.len, 24), mat, f.mx, y, f.mz);
  m.rotation.set(0, f.ang, Math.PI / 2);
  return m;
}
function along(a, b, step, fn, margin = 60) {
  const f = edgeFrame(a, b), out = [];
  for (let d = margin; d < f.len - margin; d += step) out.push(fn(a.x + f.ux * d, a.z + f.uz * d, f, d));
  return out;
}

const dirtTex = noiseTex(256, { blobs: 9000, contrast: 1, repeat: [1, 1], seed: 21 });

const grassBump = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#777'; g.fillRect(0, 0, w, h); const r = prng(33); for (let i = 0; i < 5000; i++) { const x = r() * w, y = r() * h; g.strokeStyle = r() < 0.5 ? '#fff' : '#333'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 4 - r() * 5); g.stroke(); } }, { srgb: false, repeat: [1, 1] });
const PATHS = {
  fort: (a, b, r) => [
    strip(a, b, 66, 1, matte('#6e5a36', { opacity: 0.6 })),
    strip(a, b, 50, 3, plastic('#c9a46a', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 3 })),
    ...along(a, b, 18, (x, z, f) => mesh(G.sphere(2 + r() * 3, 8, 6), matte(['#9c8d78', '#b3a58e', '#7d705e'][Math.floor(r() * 3)]), x + (r() - 0.5) * 40 * f.uz, 3, z - (r() - 0.5) * 40 * f.ux, { s: [1, 0.5, 1] })),
  ],
  clouds: (a, b) => [
    rod(a, b, 15, plastic('#ffffff', { rough: 0.3 }), 15),
    ...along(a, b, 26, (x, z, f) => { const m = mesh(G.torus(15.5, 3.2, Math.PI * 2, 24), plastic('#ff6fae', { rough: 0.3 }), x, 15, z); m.rotation.set(0, f.ang + Math.PI / 2, 0); return m; }, 40),
  ],
  lava: (a, b) => [
    ...[-1, 1].map((s) => { const f = edgeFrame(a, b); const m = rod({ x: a.x - f.uz * 26 * s, z: a.z + f.ux * 26 * s }, { x: b.x - f.uz * 26 * s, z: b.z + f.ux * 26 * s }, 2.5, matte('#8b6a3f'), 14); return m; }),
    ...along(a, b, 22, (x, z, f) => mesh(G.box(16, 6, 50, 2.5), plastic(['#b07c45', '#a06e3a', '#c08a50'][Math.floor(Math.random() * 3)], { rough: 0.8, clearcoat: 0 }), x, 8, z, { ry: f.ang }), 20),
  ],
  winter: (a, b, r) => [
    strip(a, b, 70, 1, matte('#ffffff', { opacity: 0.85 })),
    strip(a, b, 54, 2, plastic('#9a7a5a', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 3 })),
    ...along(a, b, 14, (x, z, f) => mesh(G.cyl(8 + r() * 4, 9 + r() * 4, 4, 7), plastic(['#c9a982', '#b8946c', '#d6b893', '#a88661'][Math.floor(r() * 4)], { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), x + (r() - 0.5) * 28 * f.uz, 4, z - (r() - 0.5) * 28 * f.ux, { s: [1.3, 1, 1], ry: r() * 3 }), 25),
  ],
  attic: (a, b, r) => [
    strip(a, b, 66, 1, matte('#2e2418', { opacity: 0.6 })),
    strip(a, b, 52, 2, plastic('#5e4b36', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 3 })),
    ...along(a, b, 15, (x, z, f) => mesh(G.cyl(8 + r() * 4, 9 + r() * 4, 4, 7), plastic(['#8e8a80', '#a29d92', '#7a766d', '#b1ab9f'][Math.floor(r() * 4)], { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), x + (r() - 0.5) * 26 * f.uz, 4, z - (r() - 0.5) * 26 * f.ux, { s: [1.3, 1, 1], ry: r() * 3 }), 25),
  ],
  bay: (a, b, r) => {
    // wooden plank bridge: deck planks, posts every so often, rope rails on both sides
    const f = edgeFrame(a, b), off = (p, d) => ({ x: p.x - f.uz * d, z: p.z + f.ux * d });
    const a2 = { x: a.x + f.ux * 58, z: a.z + f.uz * 58 }, b2 = { x: b.x - f.ux * 58, z: b.z - f.uz * 58 };
    const woods = ['#a8743f', '#986636', '#b5804a', '#8f5f33'];
    const planks = along(a, b, 15, (x, z) => mesh(G.box(12, 6, 52, 1.5), plastic(woods[Math.floor(r() * woods.length)], { rough: 0.85, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), x, 8 + (r() - 0.5) * 1.5, z, { ry: f.ang + (r() - 0.5) * 0.08 }), 50);
    const posts = along(a, b, 60, (x, z) => group(...[-1, 1].map((sd) => mesh(G.cyl(4, 4.5, 34, 10), plastic('#6e4626', { rough: 0.9, clearcoat: 0 }), x - f.uz * 28 * sd, 17, z + f.ux * 28 * sd))), 70);
    const rails = [-1, 1].map((sd) => rod(off(a2, 28 * sd), off(b2, 28 * sd), 1.6, matte('#d8c49a'), 28));
    const beams = [-1, 1].map((sd) => rod(off(a2, 20 * sd), off(b2, 20 * sd), 3, plastic('#6e4626', { rough: 0.9, clearcoat: 0 }), 4));
    return [...beams, ...planks, ...posts, ...rails];
  },
  trenches: (a, b) => [
    strip(a, b, 62, 2, matte('#6b4a28')),
    ...along(a, b, 15, (x, z, f) => mesh(G.box(12, 5, 46, 1.5), plastic(['#a8743f', '#986636', '#b5804a'][Math.floor(Math.random() * 3)], { rough: 0.85, clearcoat: 0 }), x, 4, z, { ry: f.ang }), 10),
  ],
  pool: (a, b) => [rod(a, b, 13, plastic('#f04e98', { rough: 0.35, clearcoat: 0.4 }), 13)],
  hills: (a, b, r) => [
    strip(a, b, 64, 1, matte('#6b5530', { opacity: 0.5 })),
    strip(a, b, 48, 3, plastic('#b8915a', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 3 })),
    ...along(a, b, 34, (x, z, f) => mesh(G.cyl(9 + r() * 4, 10 + r() * 4, 3, 10), plastic(['#c9bfa8', '#b7ab90', '#d6ccb4'][Math.floor(r() * 3)], { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), x + (r() - 0.5) * 18 * f.uz, 4, z - (r() - 0.5) * 18 * f.ux, { s: [1.3, 1, 1], ry: r() * 3 }), 70),
    ...along(a, b, 22, (x, z, f) => { const s = r() < 0.5 ? 1 : -1; return mesh(G.sphere(3 + r() * 2, 8, 6), matte(['#ffffff', '#ffe066', '#f7a1c4', '#b197fc'][Math.floor(r() * 4)]), x + s * 32 * f.uz, 3, z - s * 32 * f.ux, { s: [1, 0.6, 1] }); }, 50),
  ],
  stadium: (a, b, r) => [
    strip(a, b, 52, 1, matte('#2f6a1d', { opacity: 0.45 })),
    strip(a, b, 44, 4, plastic('#78c04a', { rough: 0.95, clearcoat: 0, bump: grassBump, bumpScale: 5 })),
    ...[-1, 1].map((s) => { const f = edgeFrame(a, b); return strip({ x: a.x - f.uz * 24 * s, z: a.z + f.ux * 24 * s }, { x: b.x - f.uz * 24 * s, z: b.z + f.ux * 24 * s }, 4, 4.5, plastic('#ffffff', { rough: 0.6, clearcoat: 0 })); }),
    ...along(a, b, 90, (x, z, f) => mesh(G.cone(8, 16, 16), plastic('#ff8a1d', { rough: 0.5 }), x, 8, z), 85),
  ],
  rocket: (a, b) => [
    strip(a, b, 38, 4, metal('#2d3150', 0.45)),
    strip(a, b, 8, 5.5, glow('#7df9ff', 1.8)),
    ...[-1, 1].map((s) => { const f = edgeFrame(a, b); return strip({ x: a.x - f.uz * 17 * s, z: a.z + f.ux * 17 * s }, { x: b.x - f.uz * 17 * s, z: b.z + f.ux * 17 * s }, 4, 7, metal('#8a92b0', 0.3)); }),
  ],
};
const rugTex = canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#7b2d3a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d9b25e'; g.fillRect(0, 14, w, 8); g.fillRect(0, h - 22, w, 8);
  g.fillStyle = '#2f4a6b'; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x + 16, 34); g.lineTo(x + 30, h / 2); g.lineTo(x + 16, h - 34); g.lineTo(x + 2, h / 2); g.closePath(); g.fill(); }
  g.fillStyle = '#d9b25e'; for (let x = 0; x < w; x += 32) { g.beginPath(); g.arc(x + 16, h / 2, 5, 0, 7); g.fill(); }
}, { repeat: [1, 1] });

// ------------------------------------------------------------ bases
function cobbleSlab(edge, mortar, stones, r) {
  const parts = [mesh(G.box(BASE, 14, BASE, 14), plastic(edge, { rough: 0.85, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), 0, 7, 0),
    mesh(G.box(BASE - 14, 2, BASE - 14, 1), matte(mortar), 0, 14.5, 0)];
  const cell = (BASE - 18) / 3;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const w = cell - 4 - r() * 4, d = cell - 4 - r() * 4;
    parts.push(mesh(G.box(w, 7 + r() * 3, d, 5), plastic(stones[Math.floor(r() * stones.length)], { rough: 0.75, clearcoat: 0.05, bump: dirtTex, bumpScale: 1.5 }),
      -BASE / 2 + 9 + cell * (i + 0.5) + (r() - 0.5) * 3, 16, -BASE / 2 + 9 + cell * (j + 0.5) + (r() - 0.5) * 3, { ry: (r() - 0.5) * 0.15 }));
  }
  return group(parts);
}
const spongeBump = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const r = prng(9); for (let i = 0; i < 90; i++) { g.fillStyle = `rgb(${60 + r() * 60},${60 + r() * 60},${60 + r() * 60})`; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 9, 3 + r() * 7, r() * 3, 0, 7); g.fill(); } }, { srgb: false });
const waffleBump = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#555'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let i = 0; i <= 6; i++) { g.fillRect(i * 42 - 5, 0, 10, h); g.fillRect(0, i * 42 - 5, w, 10); } }, { srgb: false });

const BASES = {
  fort: (r) => cobbleSlab('#6f7382', '#3a3c48', ['#a3a5b2', '#8f92a1', '#b0b1bb', '#868998'], r),
  clouds: () => group(mesh(G.box(BASE, 18, BASE, 20), plastic('#e9b45a', { rough: 0.6, clearcoat: 0.2, bump: waffleBump, bumpScale: 6 }), 0, 9, 0)),
  lava: (r) => cobbleSlab('#6e3424', '#331a12', ['#a4553a', '#b8643f', '#93482f', '#c06d47'], r),
  winter: (r) => group(cobbleSlab('#8d929a', '#5b6068', ['#d9dde3', '#c9ced6', '#e4e7ec', '#bfc5ce'], r),
    ...[...Array(2)].map(() => mesh(G.sphere(9 + r() * 5, 12, 8), plastic('#ffffff', { rough: 0.8, clearcoat: 0 }), (r() < 0.5 ? -1 : 1) * (48 + r() * 8), 15, (r() - 0.5) * 90, { s: [1.4, 0.3, 1.1], cast: false }))),
  attic: (r) => cobbleSlab('#6d716f', '#3c3f3d', ['#9a9e9b', '#8a8e8b', '#a9ada9', '#7f8480', '#8f9a86'], r),
  bay: (r) => group(mesh(G.box(BASE, 24, BASE, 18), plastic('#f2c534', { rough: 0.9, clearcoat: 0, bump: spongeBump, bumpScale: 10 }), 0, 12, 0),
    // a patch of green grass in the middle
    mesh(G.box(BASE - 34, 5, BASE - 34, 14), plastic('#4f9e3f', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), 0, 25, 0),
    ...[...Array(60)].map(() => mesh(G.cone(2.2, 8 + r() * 6, 5), plastic(['#3e8a35', '#5aa845', '#6cb84a', '#2f7429'][Math.floor(r() * 4)], { rough: 0.9, clearcoat: 0 }), (r() - 0.5) * (BASE - 44), 31 + r() * 2, (r() - 0.5) * (BASE - 44), { rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5, cast: false }))),
  trenches: (r) => {
    const inner = BASE - 22, plank = inner / 4;
    return group(
      mesh(G.box(BASE, 16, BASE, 10), plastic('#cdb27a', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), 0, 8, 0),
      ...[0, 1, 2, 3].map((i) => mesh(G.box(inner, 5, plank - 3, 1.5), plastic(['#a8743f', '#986636', '#b5804a'][Math.floor(r() * 3)], { rough: 0.85, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), 0, 18, -inner / 2 + plank / 2 + i * plank)),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.cyl(5, 5, 4, 12), metal('#5a4630', 0.5), sx * (inner / 2 - 8), 21, sz * (inner / 2 - 8))));
  },
  pool: () => group(mesh(G.torus(46, 18), plastic('#2c3040', { rough: 0.25, clearcoat: 1 }), 0, 18, 0, { rx: Math.PI / 2 })),
  hills: (r) => group(
    mesh(G.box(BASE, 14, BASE, 6), plastic('#8a5a32', { rough: 0.8, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), 0, 7, 0),
    mesh(G.box(BASE - 16, 3, BASE - 16, 1.5), plastic('#5c3a1e', { rough: 1, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 15, 0),
    ...[...Array(5)].map((_, i) => mesh(G.box(BASE - 20, 4, 14, 2), plastic(i % 2 ? '#62a23c' : '#74b548', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 17.5, -44 + i * 22)),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.cyl(6, 6, 20, 12), plastic('#6e4626', { rough: 0.8, clearcoat: 0 }), sx * (BASE / 2 - 4), 10, sz * (BASE / 2 - 4))),
    ...[...Array(4)].map(() => mesh(G.sphere(5, 10, 8), plastic(['#e8590c', '#fab005', '#e03131'][Math.floor(r() * 3)], { rough: 0.5 }), (r() - 0.5) * 80, 21, (r() - 0.5) * 80, { s: [1, 0.8, 1] }))),
  stadium: () => group(
    mesh(G.box(BASE, 12, BASE, 5), plastic('#b88a55', { rough: 0.8, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), 0, 6, 0),
    ...[0, 1, 2, 3, 4].map((i) => mesh(G.box(BASE - 2, 1, 2, 0.5), matte('#7a5532'), 0, 12.2, -BASE / 2 + 13 + i * 25.5)),
    mesh(G.box(BASE - 18, 4, BASE - 18, 2), plastic('#5aa83a', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 14, 0),
    ...[[0, -1], [0, 1], [-1, 0], [1, 0]].map(([sx, sz]) => mesh(G.box(sx ? 5 : BASE - 30, 1, sz ? 5 : BASE - 30, 0.4), matte('#ffffff'), sx * (BASE / 2 - 17), 16.3, sz * (BASE / 2 - 17))),
    mesh(G.cyl(7, 7, 1, 24), matte('#ffffff'), 0, 16.3, 0)),
  rocket: () => group(mesh(G.box(BASE, 14, BASE, 14), metal('#a9b4c2', 0.42), 0, 7, 0),
    ...[-22, 0, 22].map((dz) => mesh(G.box(70, 2, 8, 1), metal('#6e7a8c', 0.5), 0, 14.5, dz)),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.cyl(4.5, 4.5, 2, 16), metal('#5d6878', 0.4), sx * 50, 14.6, sz * 50))),
};

// ------------------------------------------------------------ specials
// Square stone castle tower that fills a whole base; troops stand on its flat, crenellated top.
const TOWER_H = 170;
const brickBump = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#333';
  for (let row = 0; row < 8; row++) { g.fillRect(0, row * 32, w, 4); for (let c = 0; c < 5; c++) g.fillRect(((c + (row % 2) * 0.5) * 64) % w, row * 32, 4, 32); }
}, { repeat: [1, 1], srgb: false });
function castleTower(r) {
  const S = 132, H = TOWER_H;
  const stone = (c, rep = 1) => { const b = brickBump.clone(); b.needsUpdate = true; b.wrapS = b.wrapT = THREE.RepeatWrapping; b.repeat.set(rep, rep * 1.3); return plastic(c, { rough: 0.9, clearcoat: 0, bump: b, bumpScale: 3 }); };
  const parts = [
    mesh(G.box(S + 10, 12, S + 10, 3), plastic('#555967', { rough: 0.9, clearcoat: 0 }), 0, 6, 0),
    mesh(G.box(S, H - 20, S, 3), stone('#888b99', 1.4), 0, 12 + (H - 20) / 2, 0),
    mesh(G.box(S + 14, 14, S + 14, 3), stone('#747786', 2), 0, H - 4, 0),
    mesh(G.box(S + 8, 4, S + 8, 1), plastic('#777a88', { rough: 0.85, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), 0, H + 4, 0),
    // arched door and arrow slits
    mesh(G.box(34, 46, 4, 2), matte('#2a1d14'), 0, 35, S / 2 + 1),
    mesh(G.cyl(17, 17, 4, 24), matte('#2a1d14'), 0, 58, S / 2 + 1, { rx: Math.PI / 2 }),
    mesh(G.box(38, 3, 5, 1), metal('#5a5f66', 0.5), 0, 46, S / 2 + 2),
  ];
  for (const [x, z, ry] of [[0, S / 2 + 1, 0], [S / 2 + 1, 0, Math.PI / 2], [-S / 2 - 1, 0, Math.PI / 2], [0, -S / 2 - 1, 0]]) {
    for (const y of (z > 0 ? [118] : [70, 118])) parts.push(mesh(G.box(9, 30, 4, 2), matte('#1d1612'), x, y, z, { ry }));
  }
  // crenellations: 4 merlons per side around the flat top
  const M = 4, step = (S + 14) / M;
  for (let i = 0; i < M; i++) for (const side of [0, 1, 2, 3]) {
    const u = -(S + 14) / 2 + step * (i + 0.5);
    const [x, z] = [[u, (S + 14) / 2 - 7], [(S + 14) / 2 - 7, -u], [-u, -(S + 14) / 2 + 7], [-(S + 14) / 2 + 7, u]][side];
    parts.push(mesh(G.box(step * 0.55, 22, 14, 2), stone('#9c9eab', 0.4), x, H + 14 + (r() - 0.5) * 1.5, z));
  }
  return group(parts);
}

const SPECIALS = {
  retreat: (r, theme) => theme === 'fort' ? castleTower(r) : group(BASES[theme](r),
    mesh(G.cyl(30, 34, 70, 32), plastic('#b0aaa1', { rough: 0.85, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 30, 50, -30),
    ...[...Array(8)].map((_, i) => mesh(G.box(12, 14, 12, 2), plastic('#bdb7ae', { rough: 0.85, clearcoat: 0 }), 30 + Math.cos(i / 8 * Math.PI * 2) * 28, 90, -30 + Math.sin(i / 8 * Math.PI * 2) * 28)),
    mesh(G.cyl(2, 2, 60), metal('#5a4630', 0.6), 30, 120, -30),
    mesh(new THREE.PlaneGeometry(38, 22), plastic('#e8c34a', { side: THREE.DoubleSide }), 50, 140, -30)),
  draw: (r, theme) => theme === 'hills' ? group(BASES.hills(r), group(burrow('#f2c230', 0.75)).translateZ(-120),
    ...[[-40, 50], [44, 52]].map(([x, z]) => mesh(G.cyl(14, 14, 10, 24), plastic('#f6d36b', { rough: 0.5 }), x, 5, z)),
    mesh(G.sphere(13, 20, 14), plastic('#f08c2e', { rough: 0.6 }), -62, 11, -10, { s: [1, 0.75, 1] }),
    mesh(G.cyl(7, 8, 18, 16), plastic('#c06a3a', { rough: 0.4, clearcoat: 0.5 }), 62, 9, 6)) : group(
    mesh(G.cyl(52, 40, 50, 24), plastic('#c98a46', { rough: 0.7, clearcoat: 0 }), 0, 25, 0),
    mesh(G.sphere(58, 32, 24), plastic('#ffb3d6', { rough: 0.4 }), 0, 56, 0, { s: [1, 0.55, 1] }),
    mesh(G.sphere(36, 32, 24), plastic('#ffc6e0', { rough: 0.4 }), 0, 78, 0, { s: [1, 0.6, 1] }),
    mesh(G.sphere(13), plastic('#d4222f', { rough: 0.15, clearcoat: 1 }), 0, 98, 0),
    ...[...Array(26)].map((_, i) => { const a = i * 2.4, rr = 12 + (i % 5) * 9; return mesh(G.cap(1.6, 6), plastic(['#ffd43b', '#4dabf7', '#69db7c', '#fff'][i % 4]), Math.cos(a) * rr, 74 + (i % 3) * 4, Math.sin(a) * rr, { rz: a, rx: 1.2 }); })),
  push: () => group(
    mesh(G.cone(66, 80, 32), plastic('#5e3a26', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), 0, 40, 0),
    mesh(G.cyl(22, 22, 4, 32), new THREE.MeshBasicMaterial({ map: lavaTex }), 0, 78, 0),
    ...[0, 2.1, 4.2].map((a) => mesh(G.cap(5, 34), glow('#ff4a00', 1.0), Math.cos(a) * 30, 58, Math.sin(a) * 30, { rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9 }))),
  revive: (r, theme) => theme === 'winter' ? group(
    mesh(G.cyl(76, 82, 14, 40), plastic('#9aa0a8', { rough: 0.85, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), 0, 7, 0),
    mesh(G.cyl(66, 66, 4, 40), plastic('#ffffff', { rough: 0.8, clearcoat: 0 }), 0, 15, 0),
    (() => { const t = sc('xmaslit', 215, r, { ry: 0.6 }); t.position.y = 14; return t; })()) : (() => {
    // jack-o'-lantern: ribbed orange body, curly stem, glowing carved face toward the camera
    const R = 60, SY = 0.8, CY = R * SY;
    const geo = new THREE.SphereGeometry(R, 64, 40), pos = geo.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const k = 1 - 0.07 * Math.abs(Math.cos(5 * Math.atan2(v.z, v.x))) * (1 - Math.abs(v.y) / R);
      pos.setXYZ(i, v.x * k, v.y * SY, v.z * k);
    }
    geo.computeVertexNormals();
    const body = mesh(geo, plastic('#b8470a', { rough: 0.55, clearcoat: 0.3 }), 0, CY, 0);
    const stem = mesh(G.cyl(6, 9, 24, 12), plastic('#4f6b2a', { rough: 0.8, clearcoat: 0 }), 2, CY * 2 + 6, 0, { rz: 0.25 });
    const leaf = mesh(G.sphere(12, 12, 8), plastic('#5e8a2e', { rough: 0.7 }), 15, CY * 2 + 1, 6, { s: [1.3, 0.25, 0.8], rz: -0.3 });
    // face drawn on a patch of the surface tilted up toward the angled camera
    const fire = glow('#ffcf3a', 2.4), dark = matte('#5a2a08');
    const tri = (w, h, x, y, flip) => mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, flip ? h / 2 : -h / 2), new THREE.Vector2(w / 2, flip ? h / 2 : -h / 2), new THREE.Vector2(0, flip ? -h / 2 : h / 2)])), fire, x, y, 0.6, { cast: false });
    const mouthShape = new THREE.Shape(); mouthShape.moveTo(-30, 6); mouthShape.quadraticCurveTo(0, -22, 30, 6); mouthShape.lineTo(18, 2); mouthShape.lineTo(12, 8); mouthShape.lineTo(5, 1); mouthShape.lineTo(-5, 1); mouthShape.lineTo(-12, 8); mouthShape.lineTo(-18, 2); mouthShape.closePath();
    const face = group(tri(20, 18, -19, 14), tri(20, 18, 19, 14), tri(9, 8, 0, 1, true), mesh(new THREE.ShapeGeometry(mouthShape), fire, 0, -10, 0.6, { cast: false }));
    const el = 0.42; // radians up from horizontal
    const outer = (yy) => R * Math.cos(Math.asin(Math.min(0.95, yy)));
    face.position.set(0, CY + Math.sin(el) * R * SY, outer(Math.sin(el)) * 0.96 + 1);
    face.rotation.x = -el * 1.3;
    void dark;
    return group(body, stem, leaf, face);
  })(),
  mystery: (r, theme, n, p) => SPECIALS.snipe(r, theme, n, p),
  snipe: (r, theme, n, p) => theme === 'stadium' ? group(BASES.stadium(r), (() => { const t = standTower(n.y > 800 ? ['#8a1515', '#f4f1e6'] : ['#165824', '#f4f1e6'], 1, true); t.scale.set(1.25, 1.5, 1.25); return t; })()) : group(
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.cyl(4, 5, 90, 12), plastic('#7a5a34', { rough: 0.8, clearcoat: 0 }), sx * 40, 45, sz * 40)),
    mesh(G.box(110, 8, 110, 3), plastic('#8d6a3e', { rough: 0.8, clearcoat: 0 }), 0, 92, 0),
    mesh(G.cone(78, 34, 4), plastic('#4f7a3a', { rough: 0.7, clearcoat: 0 }), 0, 125, 0, { ry: Math.PI / 4 })),
  shield: () => group(
    mesh(G.box(BASE, 12, BASE, 12), metal('#5a6a80', 0.4), 0, 6, 0),
    mesh(G.box(BASE - 16, 10, BASE - 16, 10), glow('#7df9ff', 1.2), 0, 14, 0),
    mesh(G.box(BASE + 10, 40, BASE + 10, 16), plastic('#9ff6ff', { opacity: 0.25, rough: 0.05, emissive: '#3ad7ff', ei: 0.6 }), 0, 30, 0)),
  restrict: () => group(
    ...[[0, -46, 128, 36], [0, 46, 128, 36], [-46, 0, 36, 128], [46, 0, 36, 128]].map(([x, z, w, d]) => mesh(G.box(w, 30, d, 15), plastic('#f5a623', { rough: 0.3 }), x, 15, z)),
    ...[[0, -46, 20, 38], [0, 46, 20, 38], [-46, 0, 38, 20], [46, 0, 38, 20]].map(([x, z, w, d]) => mesh(G.box(w, 31, d, 10), plastic('#ffffff', { rough: 0.3 }), x, 15.5, z))),
};

// ------------------------------------------------------------ H.Q.
// Snowy timber cottage: log walls, snow-covered gable roof, chimney, glowing windows and a wreath on the door.
function cottage(roof = '#b23a3a', trim = '#7a2020', hq = false, s = 1) {
  const wood = plastic('#8a5a34', { rough: 0.8, clearcoat: 0, bump: dirtTex, bumpScale: 2 });
  const W2 = 180, D2 = 130, WH = 92;
  // roof: two coloured slopes, each with a snow blanket over its upper part (coloured eaves stay visible)
  const pitch = Math.atan2(70, 104), slope = Math.hypot(104, 70) + 14;
  const roofSide = (sd) => group(
    mesh(G.box(slope, 10, D2 + 34, 3), plastic(roof, { rough: 0.6, clearcoat: 0.1 }), 0, 0, 0),
    mesh(G.box(slope * 0.84, 9, D2 + 32, 4), plastic('#ffffff', { rough: 0.75, clearcoat: 0 }), -sd * slope * 0.08, 7, 0)).translateX(sd * 52).translateY(WH + 36).rotateZ(-sd * pitch);
  const g = group(
    mesh(G.box(W2, WH, D2, 6), wood, 0, WH / 2, 0),
    ...[...Array(6)].map((_, i) => mesh(G.cyl(5, 5, W2 + 6, 10), plastic('#73472a', { rough: 0.85 }), 0, 10 + i * 15, D2 / 2 + 2, { rz: Math.PI / 2 })),
    mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-98, 0), new THREE.Vector2(98, 0), new THREE.Vector2(0, 66)]), { depth: D2, bevelEnabled: false }).translate(0, 0, -D2 / 2), wood, 0, WH, 0),
    roofSide(-1), roofSide(1),
    mesh(G.box(26, 60, 26, 3), plastic('#8b8f96', { rough: 0.9, bump: dirtTex, bumpScale: 2 }), 52, WH + 62, -20),
    mesh(G.box(32, 8, 32, 3), plastic('#ffffff', { rough: 0.8 }), 52, WH + 94, -20),
    mesh(G.box(44, 62, 8, 3), plastic(trim, { rough: 0.6 }), 0, 31, D2 / 2 + 6),
    ...[-62, 62].map((x) => mesh(G.box(32, 32, 6, 2), glow('#ffc766', 1.6), x, 56, D2 / 2 + 4)),
    ...[-62, 62].map((x) => mesh(G.box(38, 5, 9, 1), plastic('#ffffff'), x, 38, D2 / 2 + 6)));
  if (hq) { const w = sc('wreath', 30, () => 0.5, { ry: 0 }); w.position.set(0, 70, D2 / 2 + 10); g.add(w); }
  g.scale.setScalar(s);
  return g;
}

const GOLDM = () => metal('#e2b04a', 0.25);
const HQS = {
  fort: (t) => group(
    mesh(G.cone(118, 160, 4), plastic(t.main, { rough: 0.75, clearcoat: 0, bump: dirtTex, bumpScale: 1 }), 0, 80, 0, { ry: Math.PI / 4 }),
    mesh(G.box(40, 70, 8, 4), matte('#2a1d14'), 0, 35, 82),
    mesh(G.cyl(3, 3, 60), metal('#5a4630', 0.6), 0, 185, 0),
    mesh(new THREE.PlaneGeometry(50, 28), plastic(t.light, { side: THREE.DoubleSide }), 26, 200, 0),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.cyl(3, 3, 14), matte('#8d7a5c'), sx * 110, 7, sz * 110))),
  clouds: (t) => group(
    mesh(G.box(170, 80, 120, 14), plastic(t.main, { rough: 0.35 }), 0, 40, 0),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => group(mesh(G.cyl(28, 28, 110, 32), plastic(t.light, { rough: 0.35 }), 0, 55, 0), mesh(G.cone(34, 50, 32), plastic(t.main, { rough: 0.35 }), 0, 135, 0), mesh(G.sphere(8), plastic('#f4c430', { rough: 0.2 }), 0, 162, 0)).translateX(sx * 80).translateZ(sz * 55)),
    ...[...Array(6)].map((_, i) => mesh(G.sphere(10), plastic(['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7'][i % 4], { rough: 0.2 }), -50 + i * 20, 84, 0, { s: [1, 0.7, 1] }))),
  lava: (t) => group(
    mesh(G.box(180, 40, 180, 6), plastic('#8c6a4c', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 20, 0),
    mesh(G.box(140, 40, 140, 6), plastic('#a07c5a', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 60, 0),
    mesh(G.box(100, 40, 100, 6), plastic('#b08c68', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 100, 0),
    mesh(G.box(70, 14, 70, 6), plastic(t.main, { rough: 0.4 }), 0, 127, 0),
    mesh(G.box(50, 60, 10, 4), plastic(t.dark), 0, 50, 91)),
  winter: (t) => cottage(t.main, t.dark, true),
  attic: (t) => {
    const stone = plastic('#8d918e', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 3 });
    const roofGeo = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-100, 0), new THREE.Vector2(100, 0), new THREE.Vector2(0, 70)]), { depth: 150, bevelEnabled: false });
    roofGeo.translate(0, 0, -75);
    const blocks = [];
    for (let row = 0; row < 5; row++) for (let i = 0; i < 6; i++) blocks.push(mesh(G.box(26, 14, 3, 1.5), plastic(['#9ea29f', '#848885', '#a8aca9'][(row + i) % 3], { rough: 0.9, clearcoat: 0 }), -78 + i * 31 + (row % 2) * 12, 12 + row * 17, 66));
    return group(
      mesh(G.box(180, 100, 130, 4), stone, 0, 50, 0),
      ...blocks,
      mesh(roofGeo, plastic(t.main, { rough: 0.7, clearcoat: 0 }), 0, 100, 0),
      mesh(G.box(206, 8, 156, 2), plastic(t.dark, { rough: 0.7 }), 0, 102, 0),
      mesh(G.box(24, 50, 24, 3), stone, 50, 140, -20),
      mesh(G.box(44, 64, 8, 3), plastic('#4a3020', { rough: 0.8 }), 0, 32, 68),
      mesh(G.sphere(3), metal('#d4a838', 0.3), 12, 32, 73),
      ...[-58, 58].map((x) => mesh(G.box(26, 26, 6, 2), glow('#ffcf6a', 1.4), x, 62, 68)),
      ...[-58, 58].map((x) => mesh(G.box(30, 4, 8, 1), stone, x, 47, 70)));
  },
  bay: (t) => group(
    mesh(G.shape([[-70, -95], [70, -95], [80, 40], [0, 105], [-80, 40]], 34, 8), plastic(t.main, { rough: 0.3 }), 0, 0, 0, { rx: -Math.PI / 2 }),
    mesh(G.box(150, 6, 6, 3), plastic('#ffffff'), 0, 30, 60),
    mesh(G.box(70, 34, 56, 10), plastic(t.light, { rough: 0.35 }), 0, 51, 24),
    mesh(G.box(74, 6, 60, 3), plastic(t.dark), 0, 70, 24),
    ...[-28, 0, 28].map((x) => mesh(G.cyl(8, 8, 3, 20), plastic('#8fd0ee', { rough: 0.05 }), x, 60, 56, { rx: Math.PI / 2 })),
    mesh(G.cyl(4, 4, 150), metal('#6b4a2a', 0.6), 0, 110, -20),
    mesh(G.shape([[0, 0], [0, 120], [70, 10]], 2, 0), plastic('#ffffff', { side: THREE.DoubleSide, rough: 0.7, clearcoat: 0 }), 4, 50, -20)),
  trenches: (t) => group(
    mesh(G.box(180, 60, 140, 8), plastic('#e3bf78', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), 0, 30, 0),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => group(mesh(G.cyl(28, 32, 100, 24), plastic('#ecca86', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), 0, 50, 0),
      ...[...Array(6)].map((_, i) => mesh(G.box(12, 14, 12, 2), plastic('#ecca86', { rough: 0.95, clearcoat: 0 }), Math.cos(i * 1.047) * 24, 106, Math.sin(i * 1.047) * 24))).translateX(sx * 82).translateZ(sz * 62)),
    mesh(G.box(96, 30, 76, 6), plastic('#ecca86', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), 0, 75, 0),
    mesh(G.box(80, 10, 60, 4), plastic(t.main), 0, 95, 0),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.cone(30, 30, 24), plastic(t.main), sx * 82, 128, sz * 62)),
    mesh(G.cyl(3, 3, 80), metal('#5a4630', 0.6), 0, 120, 0),
    mesh(new THREE.PlaneGeometry(50, 28), plastic(t.main, { side: THREE.DoubleSide }), 26, 148, 0)),
  pool: (t, n) => group(
    mesh(G.box(172, 40, 152, 40), plastic(t.main, { rough: 0.2, clearcoat: 1 }), 0, 20, 0),
    mesh(G.box(110, 14, 92, 20), plastic(t.light, { rough: 0.2, clearcoat: 1 }), 0, 34, 0),
    ...[-40, 0, 40].map((x) => mesh(G.box(3, 41, 152, 1), plastic(shade(t.main)), x, 20, 0))),
  rocket: (t) => group(
    mesh(G.box(176, 16, 176, 20), metal(t.dark, 0.45), 0, 8, 0),
    mesh(G.box(150, 4, 150, 14), metal('#c9d2dd', 0.4), 0, 18, 0),
    ...[...Array(4)].map((_, i) => mesh(G.box(150, 4.4, 14, 2), plastic(i % 2 ? '#1d1d1d' : '#e8b931'), 0, 18.2, -60 + i * 40)),
    mesh(G.lathe([[0, 0], [34, 0], [38, 40], [34, 110], [20, 150], [0, 170]]), plastic('#eef1f5', { rough: 0.25 }), 0, 20, 0),
    ...[0, 1, 2, 3].map((i) => mesh(G.box(6, 50, 46, 3), plastic(t.main), Math.cos(i * Math.PI / 2) * 40, 40, Math.sin(i * Math.PI / 2) * 40, { ry: -i * Math.PI / 2 })),
    mesh(G.sphere(14), plastic('#7df9ff', { rough: 0.05 }), 0, 120, 30)),
  hills: (t) => group(
    burrow(t.main, 1.15, true),
    mesh(G.cyl(3, 3, 120), metal('#5a4630', 0.6), 62, 60, -40),
    mesh(new THREE.PlaneGeometry(46, 28), plastic(t.light, { side: THREE.DoubleSide }), 86, 104, -40)),
  stadium: (t) => group(
    mesh(G.cyl(96, 104, 14, 48), plastic('#b88a55', { rough: 0.8, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), 0, 7, 0),
    mesh(G.cyl(86, 86, 3, 48), plastic(t.main, { rough: 0.5 }), 0, 15, 0),
    mesh(G.torus(86, 3, Math.PI * 2, 64), plastic('#ffffff', { rough: 0.5 }), 0, 16, 0, { rx: Math.PI / 2 }),
    ...[[-58, 150], [0, 205], [58, 150]].map(([x, hgt]) => group(
      mesh(G.cyl(4.5, 5.5, hgt, 16), metal('#d9b44a', 0.3), 0, hgt / 2, 0),
      mesh(G.torus(26, 4.5, Math.PI * 2, 40), metal('#e8c24a', 0.25), 0, hgt + 26, 0),
      mesh(G.cyl(9, 11, 10, 20), plastic(t.dark, { rough: 0.5 }), 0, 20, 0)).translateX(x).translateZ(-20))),
};
// Tall spectator tower: stilts, a railed box with bunting, striped peaked roof.
// Tiered wooden bleachers following the outside of the chalk oval, with a cheering crowd.
function stadiumBleachers(r, redZ, towers = []) {
  const RX = 470 + 62, RZ = 776 + 62, out = [], N = 40;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N * Math.PI * 2, x = RX * Math.cos(t), z = RZ * Math.sin(t);
    const tx = -RX * Math.sin(t), tz = RZ * Math.cos(t);
    const len = Math.hypot(tx, tz) * (Math.PI * 2 / N) + 4;
    const seat = z * redZ > 0 ? '#8a1515' : '#165824';
    const parts = [];
    for (let k = 0; k < 4; k++) {
      parts.push(mesh(G.box(len, 12 + k * 16, 24, 1.5), plastic(k % 2 ? '#a6774a' : '#8f6440', { rough: 0.8, clearcoat: 0 }), 0, (12 + k * 16) / 2, -k * 24));
      parts.push(mesh(G.box(len, 3, 8, 1), plastic(seat, { rough: 0.6 }), 0, 13.5 + k * 16, -k * 24 + 6));
      for (let q = 0; q < 4; q++) if (r() < 0.8) parts.push(group(
        mesh(G.cap(6, 10), plastic(['#ffd43b', '#4dabf7', '#ff8787', '#f4f1e6', seat, seat][Math.floor(r() * 6)], { rough: 0.6 }), 0, 0, 0),
        mesh(G.sphere(5.5, 12, 10), plastic(['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'][Math.floor(r() * 5)], { rough: 0.6 }), 0, 13, 0)).translateX(-len / 2 + (q + 0.5) * len / 4 + (r() - 0.5) * 6).translateY(23 + k * 16).translateZ(-k * 24 - 2));
    }
    parts.push(mesh(G.box(len, 70, 6, 1), plastic('#7a5532', { rough: 0.8, clearcoat: 0 }), 0, 35, -4 * 24 + 6));
    const g = group(parts); g.position.set(x, 0, z); g.rotation.y = -Math.atan2(tz, tx); out.push(g);
  }
  return out;
}
const checkerTex = (a, b, nx, ny) => canvasTex(nx * 32, ny * 32, (g) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { g.fillStyle = (i + j) % 2 ? b : a; g.fillRect(i * 32, j * 32, 32, 32); } });
function standTower(cols, s = 1, skirt = false) {
  const H = 120;
  // checkerboard cloth filling the space between the stilts, and a checkerboard roof
  const cloth = skirt ? [0, 1, 2, 3].map((side) => { const ang = side * Math.PI / 2;
    return mesh(G.box(68, H - 4, 3, 0.5), plastic('#ffffff', { map: checkerTex(cols[0], cols[1], 4, 7), rough: 0.7, clearcoat: 0 }), Math.sin(ang) * 34, (H - 4) / 2, Math.cos(ang) * 34, { ry: ang }); }) : [];
  const roofTex = checkerTex(cols[0], cols[1], 8, 2);
  const g = group(...cloth,
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.cyl(4, 5, H, 12), plastic('#8a5f38', { rough: 0.8, clearcoat: 0 }), sx * 34, H / 2, sz * 34)),
    ...(skirt ? [] : [30, 70]).map((y) => mesh(G.box(76, 4, 4, 1), plastic('#8a5f38', { rough: 0.8, clearcoat: 0 }), 0, y, 34, { rz: y === 30 ? 0.5 : -0.5 })),
    mesh(G.box(90, 8, 90, 3), plastic('#a6774a', { rough: 0.8, clearcoat: 0 }), 0, H, 0),
    ...[...Array(8)].map((_, i) => { const side = Math.floor(i / 2), half = i % 2; const ang = side * Math.PI / 2;
      return mesh(G.box(44, 26, 3, 1), plastic(cols[(side + half) % 2], { rough: 0.6 }), Math.sin(ang) * 45 + Math.cos(ang) * (half ? 22 : -22), H + 17, Math.cos(ang) * 45 - Math.sin(ang) * (half ? 22 : -22), { ry: ang }); }),
    mesh(new THREE.ConeGeometry(66, 50, 8, 2), plastic('#ffffff', { map: roofTex, rough: 0.6 }), 0, H + 58, 0),
    mesh(G.sphere(5), plastic(cols[1], { rough: 0.4 }), 0, H + 84, 0));
  g.scale.setScalar(s); return g;
}
// Grassy hill home with a round door in a stone arch, round windows and a chimney.
function burrow(door, s = 1, big = false) {
  const R = 78, back = -18;
  const stone = plastic('#b3a68c', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 3 });
  const parts = [
    mesh(G.hemi(R), plastic('#4a8a2a', { rough: 0.95, clearcoat: 0, bump: dirtTex, bumpScale: 6 }), 0, 0, back, { s: [1.15, 0.62, 1] }),
    // stone archway face with the round door
    mesh(G.torus(30, 5, Math.PI * 2, 32), plastic('#b3a68c', { rough: 0.8, clearcoat: 0 }), 0, 27, 59, { rx: -0.3 }),
    mesh(G.cyl(28, 28, 6, 40), plastic(door, { rough: 0.4, clearcoat: 0.4 }), 0, 27, 58, { rx: Math.PI / 2 - 0.3 }),
    mesh(G.sphere(4.5), metal('#e0b440', 0.3), 0, 28, 62),
    mesh(G.box(34, 3, 16, 1), stone, 0, 1.5, 68),
    ...[-1, 1].map((sx) => group(mesh(G.cyl(12, 12, 6, 24), stone, 0, 0, 0, { rx: Math.PI / 2 }), mesh(G.cyl(8.5, 8.5, 7, 24), plastic('#ffe39a', { rough: 0.2, emissive: '#ffc85a', ei: 0.5 }), 0, 0, 0.6, { rx: Math.PI / 2 }))
      .translateX(sx * 60).translateY(20).translateZ(34).rotateY(sx * 0.7)),
    mesh(G.cyl(8, 9, 30, 12), plastic('#8f8471', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 2 }), -34, 52, -30),
    ...[...Array(big ? 10 : 6)].map((_, i) => mesh(G.sphere(6 + (i % 3) * 2, 10, 8), plastic(['#ffffff', '#ffd43b', '#f783ac', '#ff6b6b'][i % 4], { rough: 0.6 }), (i < (big ? 5 : 3) ? -1 : 1) * (34 + (i % (big ? 5 : 3)) * 11), 4, 60 + (i % 2) * 5, { s: [1, 0.7, 1] })),
  ];
  const g = group(parts); g.scale.setScalar(s); return g;
}
function shade(hex) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, -0.12); return '#' + c.getHexString(); }

// ------------------------------------------------------------ props
function bush(r, s = 1, greens = ['#2f6f2a', '#3e8a35', '#4f9e3f', '#367d2e']) {
  const g = group(...[...Array(7)].map(() => mesh(G.sphere(16 + r() * 12, 16, 12), plastic(greens[Math.floor(r() * greens.length)], { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), (r() - 0.5) * 48, 14 + r() * 24, (r() - 0.5) * 48)));
  g.scale.setScalar(s); return g;
}
const rock = (r, s = 1, col = '#8d939a') => mesh(new THREE.DodecahedronGeometry(18, 0), plastic(col, { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 6, 0, { s: [s * (1 + r() * 0.5), s * 0.6, s], ry: r() * 6 });
const margins = (r, n, fn, inset = 75) => [...Array(n)].map(() => { const o = fn(); o.position.x += (r() < 0.5 ? -BW / 2 + 15 + r() * inset : BW / 2 - 15 - r() * inset); o.position.z += (r() - 0.5) * BH * 0.98; return o; });

const lavaTex = canvasTex(256, 256, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, '#ffe27a'); gr.addColorStop(0.4, '#ff9a1a'); gr.addColorStop(0.8, '#e8420a'); gr.addColorStop(1, '#8a1e00');
  g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = prng(4);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(120,20,0,${0.3 + r() * 0.4})`; g.lineWidth = 2 + r() * 4; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - 0.5) * 50; y += (r() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
});
function lavaPool(r) {
  const s = new THREE.Shape(); const n = 14;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = 70 + r() * 30; const x = Math.cos(a) * rr * 1.3, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const rim = mesh(new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: true, bevelSize: 10, bevelThickness: 4 }), plastic('#2a1a12', { rough: 0.9, clearcoat: 0 }), 0, 0, 0, { rx: -Math.PI / 2 });
  const lava = mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ map: lavaTex }), 0, 10.5, 0, { rx: -Math.PI / 2, s: [0.86, 0.86, 1], cast: false });
  return group(rim, lava, ...[...Array(5)].map(() => mesh(G.sphere(5 + r() * 6), new THREE.MeshBasicMaterial({ color: '#ffcf4a' }), (r() - 0.5) * 120, 11, (r() - 0.5) * 80, { s: [1, 0.4, 1], cast: false })));
}

const CANDY = ['cupcake', 'donut', 'lolly', 'swirl', 'icecream', 'sundae', 'cake', 'candybar', 'cookie', 'popsicle', 'wrapped', 'candybucket'];
const LAVA_ROCKS = ['lavaspire', 'lavastone', 'boulder', 'craterrock'];
const BOATS = ['sail', 'rowboat', 'fishing', 'canoe'];
const GRAVES = ['grave1', 'grave2', 'grave3', 'grave4', 'grave5', 'cross'];
const SPACE = ['dome', 'pod', 'solar', 'radar', 'rover', 'ship', 'crate', 'moonrock', 'planet', 'alienplant'];
const cloud = (r, k = 1) => group(...[...Array(6)].map(() => mesh(G.sphere((22 + r() * 18) * k), plastic('#ffffff', { rough: 0.8, clearcoat: 0 }), (r() - 0.5) * 70 * k, (10 + r() * 20) * k, (r() - 0.5) * 50 * k)));
const SNOWPINES = ['xmaspine'];

// Winter scenery laid out so nothing overlaps: each item has a footprint radius and is only placed
// where it clears the bases, the paths, the board's playing area and everything already placed.
function winterDecor(r, nodes, edges) {
  const out = [], taken = [];
  const segDist = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a.x - t * dx, z - a.z - t * dz); };
  const free = (x, z, rad) => Object.values(nodes).every((p) => Math.hypot(x - p.x, z - p.z) > 120 + rad)
    && edges.every(([u, v]) => segDist(x, z, nodes[u], nodes[v]) > 45 + rad)
    && taken.every(([tx, tz, tr]) => Math.hypot(x - tx, z - tz) > 0.85 * (tr + rad));
  const put = (o, x, z, rad) => { o.position.x = x; o.position.z = z; taken.push([x, z, rad]); out.push(o); return o; };
  // where things may go: the board's side margins, and the table around the board
  const spot = (inBoard) => inBoard
    ? [(r() < 0.5 ? -1 : 1) * (BW / 2 - 20 - r() * 70), (r() - 0.5) * BH * 0.95]
    : [(r() < 0.5 ? -1 : 1) * (BW / 2 + 40 + r() * 560), (r() - 0.5) * 2300];
  const scatter = (n, make, rad, inBoard, tries = 400) => {
    for (let k = 0; k < n; k++) for (let t = 0; t < tries; t++) { const [x, z] = spot(inBoard); if (free(x, z, rad)) { put(make(), x, z, rad); break; } }
  };
  // fixed pieces: the sleigh on the left, one reindeer on each side, well apart
  put(sc('sleigh', 200, r, { ry: Math.PI / 2 + 0.25 }), -BW / 2 - 80, 40, 90);
  put(sc('reindeer2', 170, r, { ry: 0.9 }), -BW / 2 - 90, -430, 50);
  put(sc('reindeer2', 170, r, { ry: -2.2 }), BW / 2 + 110, 380, 50);
  // ponds first (big), then lit trees, then a dense forest of big pines, then the small things
  scatter(2, () => frozenPond(r, 1.3), 170, false);
  scatter(4, () => sc('xmaslit', 320, r), 70, false);
  scatter(48, () => sc('xmaspine', 260 + r() * 160, r), 55, false);
  scatter(12, () => sc('xmaspine', 140 + r() * 50, r), 34, true);
  scatter(2, () => sc('snowmanhat', 105, r, { ry: (r() - 0.5) * 0.8 }), 30, true);
  scatter(4, () => sc('hklantern', 80, r), 14, true);
  scatter(2, () => sc('hkbench', 85, r, { ry: Math.PI / 2 }), 30, true);
  scatter(5, () => sc(pick(r, GIFTS), 44, r), 14, true);
  scatter(3, () => sc('caneR', 65, r), 12, true);
  scatter(3, () => sc('snowman', 135, r, { ry: (r() - 0.5) * 0.8 }), 40, false);
  scatter(4, () => sc('hklantern', 120, r), 22, false);
  scatter(2, () => sc('nutcracker', 120, r, { ry: (r() - 0.5) * 0.8 }), 28, false);
  scatter(3, () => sc('hkbench', 125, r), 45, false);
  scatter(6, () => sc(pick(r, GIFTS), 60, r), 20, false);
  scatter(5, () => sc('snowpile', 130, r), 40, false);
  return out;
}
function frozenPond(r, s = 1) {
  const sh = new THREE.Shape(); const n = 18;
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = 80 + r() * 18; const x = Math.cos(a) * rr * 1.4, y = Math.sin(a) * rr; i ? sh.lineTo(x, y) : sh.moveTo(x, y); }
  const g = group(
    mesh(new THREE.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: true, bevelSize: 12, bevelThickness: 6 }), plastic('#ffffff', { rough: 0.8, clearcoat: 0 }), 0, 0, 0, { rx: -Math.PI / 2 }),
    mesh(new THREE.ShapeGeometry(sh), plastic('#7fb4e0', { rough: 0.08, clearcoat: 1 }), 0, 11, 0, { rx: -Math.PI / 2, s: [0.9, 0.9, 1], cast: false }),
    ...[...Array(6)].map(() => mesh(G.box(40 + r() * 50, 0.6, 2, 0.2), plastic('#e9f4ff', { opacity: 0.6 }), (r() - 0.5) * 140, 11.5, (r() - 0.5) * 80, { ry: r() * 3, cast: false })));
  g.scale.setScalar(s); return g;
}
const GIFTS = ['gift1', 'gift2', 'gift3', 'gift4'];
const PROPS = {
  winter: () => [], // placed by winterDecor (no overlaps)
  fort: (r) => [...margins(r, 16, () => sc('flowerbush', 70 + r() * 40, r)), ...margins(r, 4, () => sc('fence', 150, r, { ry: Math.PI / 2 + (r() - 0.5) * 0.3 }), 40), ...margins(r, 6, () => rock(r, 1 + r()))],
  clouds: (r) => [...margins(r, 10, () => cloud(r), 80), ...margins(r, 10, () => sc(pick(r, CANDY), 75 + r() * 35, r), 70)],
  lava: (r, m, P) => [...margins(r, 10, () => sc(pick(r, LAVA_ROCKS), 50 + r() * 40, r)), ...margins(r, 4, () => sc('lavaplant', 50 + r() * 15, r)),
    ...m.regions.filter((_, i) => i % 2 === 0).map((rg) => { const p = P({ x: rg.x, y: rg.y }); const g = lavaPool(r); g.position.set(p.x, 0, p.z); return g; })],
  attic: (r) => [...margins(r, 14, () => sc(pick(r, GRAVES), 65 + r() * 20, r, { ry: (r() - 0.5) * 0.6 })), ...margins(r, 4, () => sc('jack', 45 + r() * 12, r)),
    ...margins(r, 4, () => sc('lantern', 40, r)), ...margins(r, 3, () => sc('gyrocks', 45, r))],
  bay: (r) => [...[...Array(40)].map(() => mesh(G.sphere(5 + r() * 14), plastic('#ffffff', { opacity: 0.35, rough: 0.05, clearcoat: 1 }), (r() - 0.5) * 880, 6, (r() - 0.5) * 1480, { cast: false })),
    group(mesh(G.cyl(22, 22, 40, 24), metal('#c7cfd8', 0.2), 0, 30, 0), mesh(G.cyl(9, 9, 100, 16), metal('#c7cfd8', 0.2), -50, 50, 0, { rz: Math.PI / 2 })).translateX(BW / 2 - 40).translateZ(0),
    ...margins(r, 4, () => sc(pick(r, BOATS), 95 + r() * 25, r), 60), ...margins(r, 4, () => sc('flagbuoy', 55, r), 60)],
  trenches: (r) => [...margins(r, 9, () => mesh(G.star(26, 11, 6, 3), plastic('#f08a5d', { rough: 0.6, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 2, 0, { rx: -Math.PI / 2, rz: r() * 6 })),
    ...margins(r, 8, () => mesh(G.hemi(16), plastic('#f3a5c0', { rough: 0.4 }), 0, 0, 0, { s: [1, 0.5, 1.2] })), ...margins(r, 10, () => rock(r, 0.6, '#b5a184'))],
  pool: (r) => [group(mesh(G.sphere(40), plastic('#ffffff', { map: beachTex, rough: 0.2 }), 0, 40, 0)).translateX(-BW / 2 + 130).translateZ(BH / 2 - 130),
    ...margins(r, 4, () => sc('buoy', 45, r), 50), ...margins(r, 2, () => sc('speedboat', 90, r, { ry: (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.4 }), 40)],
  stadium: (r, m, P) => stadiumBleachers(r, Math.sign(P({ x: 500, y: 1600 }).z), Object.values(m.nodes).filter((n) => (n.special === 'snipe' || n.special === 'mystery')).map(P)),
  hills: (r) => [...margins(r, 10, () => bush(r, 0.5 + r() * 0.3, ['#2f6f2a', '#3e8a35', '#4f9e3f']), 30), ...margins(r, 6, () => sc('carrot', 35, r), 30), ...margins(r, 5, () => sc('toadstools', 45, r), 30)],
  rocket: (r) => [...margins(r, 4, () => sc('crate', 45 + r() * 10, r)), ...margins(r, 2, () => sc('solar', 70, r)), ...margins(r, 3, () => sc('moonrock', 50, r)),
    ...[...Array(6)].map((_, i) => mesh(G.box(8, 3, 70, 2), glow(i % 2 ? '#7df9ff' : '#ff5c9a', 1.5), i < 3 ? -BW / 2 + 30 : BW / 2 - 30, 2, -500 + (i % 3) * 500))],
};
function tree(r, s = 1) {
  const g = group(mesh(G.cyl(10, 15, 80, 12), plastic('#6b4423', { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 3 }), 0, 40, 0),
    ...[...Array(9)].map(() => mesh(G.sphere(30 + r() * 18, 16, 12), plastic(['#3c8a33', '#4f9e3f', '#2f7429', '#5aa845'][Math.floor(r() * 4)], { rough: 0.9, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), (r() - 0.5) * 80, 95 + r() * 50, (r() - 0.5) * 80)));
  g.scale.setScalar(s); return g;
}
function fence(r, len = 160) {
  return group(...[0, 1].map((k) => mesh(G.box(len, 5, 4, 1), plastic('#a6774a', { rough: 0.85, clearcoat: 0 }), 0, 12 + k * 14, 0)),
    ...[...Array(Math.round(len / 40) + 1)].map((_, i) => mesh(G.box(7, 36, 7, 1.5), plastic('#8a5f38', { rough: 0.85, clearcoat: 0 }), -len / 2 + i * (len / Math.round(len / 40)), 18, 0)));
}
function veggieRows(r) {
  return group(mesh(G.box(150, 6, 110, 3), plastic('#5c3a1e', { rough: 1, clearcoat: 0, bump: dirtTex, bumpScale: 4 }), 0, 3, 0),
    ...[...Array(4)].flatMap((_, row) => [...Array(6)].map((__, i) => mesh(G.sphere(8 + r() * 3, 10, 8), plastic(row % 2 ? '#4f9e3f' : (r() < 0.4 ? '#f08c2e' : '#6cb84a'), { rough: 0.8 }), -60 + i * 24, 10, -38 + row * 25, { s: [1, 0.8, 1] }))));
}
const beachTex = canvasTex(256, 128, (g, w, h) => { ['#e5484d', '#ffffff', '#3b7dd8', '#ffffff', '#ffd34d', '#ffffff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 6, 0, w / 6 + 1, h); }); });

// Decorations on the "table" around the board, seen at the sides on wide screens.
function surroundProps(theme, r) {
  const out = [];
  const place = (o) => { o.position.x += (r() < 0.5 ? -1 : 1) * (560 + r() * 520); o.position.z += (r() - 0.5) * 2200; out.push(o); return o; };
  const greens = { fort: ['#2f6f2a', '#3e8a35', '#4f9e3f', '#367d2e'], lava: ['#1f5a2a', '#2c7a36', '#3c8d40'] };
  const n = 46;
  for (let i = 0; i < n; i++) {
    const k = r();
    switch (theme) {
      case 'fort': place(k < 0.35 ? sc('tree', 220 + r() * 100, r) : k < 0.7 ? sc('flowerbush', 110 + r() * 60, r) : k < 0.85 ? sc('fence', 200, r) : rock(r, 1.2 + r())); break;
      case 'lava': place(k < 0.45 ? sc(pick(r, LAVA_ROCKS), 100 + r() * 100, r) : k < 0.65 ? sc('deadtree', 200 + r() * 80, r) : k < 0.8 ? sc('twisted', 160 + r() * 80, r) : sc('lavaplant', 90 + r() * 50, r)); break;
      case 'clouds': place(k < 0.5 ? cloud(r, 1.25) : sc(pick(r, CANDY), 110 + r() * 90, r)); break;
      case 'winter': break; // placed by winterDecor
      case 'attic': place(k < 0.3 ? sc(pick(r, ['pine', 'pinecrooked']), 220 + r() * 120, r) : k < 0.65 ? sc(pick(r, GRAVES), 90 + r() * 40, r, { ry: (r() - 0.5) * 0.6 }) : k < 0.78 ? sc('ironfence', 140, r, { ry: r() < 0.5 ? 0 : Math.PI / 2 }) : k < 0.88 ? sc('jack', 60 + r() * 20, r) : k < 0.95 ? sc('lantern', 60, r) : sc('gyrocks', 70, r)); break;
      case 'bay': place(k < 0.7 ? mesh(G.sphere(8 + r() * 16), plastic('#ffffff', { opacity: 0.45, rough: 0.05, clearcoat: 1 }), 0, 8, 0, { cast: false }) : k < 0.88 ? sc(pick(r, BOATS), 120 + r() * 60, r) : sc('flagbuoy', 70, r)); break;
      case 'trenches': place(k < 0.18 ? sc(pick(r, ['palmshort', 'palmbend']), 200 + r() * 80, r) : k < 0.3 ? sc('sandspire', 100 + r() * 60, r) : k < 0.5 ? mesh(G.star(26, 11, 6, 3), plastic('#f08a5d', { rough: 0.6, clearcoat: 0 }), 0, 2, 0, { rx: -Math.PI / 2, rz: r() * 6 }) : k < 0.7 ? mesh(G.hemi(16), plastic('#f3a5c0', { rough: 0.4 }), 0, 0, 0, { s: [1, 0.5, 1.2] }) : rock(r, 0.7, '#b5a184')); break;
      case 'pool': if (i < 10) place(mesh(G.box(70, 6, 120, 4), plastic(['#e5484d', '#3b7dd8', '#ffd34d'][i % 3], { rough: 0.6, clearcoat: 0 }), 0, 3, 0, { ry: r() })); else if (i < 26) place(sc(pick(r, ['palm', 'palmbend']), 240 + r() * 100, r)); break;
      case 'hills': place(k < 0.25 ? sc('tree', 200 + r() * 100, r) : k < 0.45 ? group(burrow(['#2f7d4f', '#b8492f', '#3a6fb0', '#e0a526', '#7a4a9c'][Math.floor(r() * 5)], 0.9 + r() * 0.3)).rotateY((r() - 0.5) * 0.8) : k < 0.57 ? veggieRows(r) : k < 0.7 ? sc('plankfence', 150, r) : k < 0.8 ? sc('pumpkin', 50 + r() * 20, r) : k < 0.88 ? sc('carrot', 45, r) : sc('toadstools', 60 + r() * 20, r)); break;
      case 'rocket': if (i < 26) place(sc(pick(r, SPACE), 110 + r() * 100, r)); break;
    }
  }
  return out;
}

// ------------------------------------------------------------ assemble + render
const GROUND_TINT = { fort: '#bfe08e', hills: '#bfe08e', stadium: '#d3dcc0' }; // deeper grass
export function buildBoard(mapId, flip) {
  const m = MAPS[mapId];
  const r = prng(mapId.length * 977 + 13);
  const P = (n) => (flip ? { x: 500 - n.x, z: 800 - n.y } : { x: n.x - 500, z: n.y - 800 });
  const scene = new THREE.Scene();
  scene.environment = envTex; scene.environmentIntensity = LOOK.board.env / 0.4;
  const tex = GROUNDS[m.theme](r);
  // The board's own ground continues past its edges (mirrored tiles join without seams).
  const K = 5;
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping;
  const groundGeo = new THREE.PlaneGeometry(BW * K, BH * K);
  const uv = groundGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * K - (K - 1) / 2, uv.getY(i) * K - (K - 1) / 2);
  const ground = mesh(groundGeo, new THREE.MeshStandardMaterial({ map: tex, color: GROUND_TINT[m.theme] || '#ffffff', roughness: 0.95, metalness: 0, bumpMap: dirtTex, bumpScale: 0.6, envMapIntensity: 0.25 }), 0, 0, 0, { rx: -Math.PI / 2, cast: false });
  if (flip) ground.rotation.z = Math.PI;
  scene.add(ground);
  if (m.theme === 'stadium') {
    const chalk = mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshStandardMaterial({ map: stadiumChalk(), transparent: true, roughness: 0.9 }), 0, 0.4, 0, { rx: -Math.PI / 2, cast: false });
    if (flip) chalk.rotation.z = Math.PI;
    scene.add(chalk);
  }
  const SURROUND = { fort: '#3d7426', clouds: '#e7c3e6', lava: '#2a1c16', attic: '#2c3b22', winter: '#c9d6ec', bay: '#d9e1e8', trenches: '#cfa962', pool: '#e2c18a', rocket: '#181c2d', hills: '#3f7a26', stadium: '#5b4a3a' };
  scene.add(mesh(new THREE.PlaneGeometry(6000, 8000), new THREE.MeshStandardMaterial({ color: SURROUND[m.theme], roughness: 1, bumpMap: dirtTex, bumpScale: 0.6 }), 0, -0.5, 0, { rx: -Math.PI / 2, cast: false }));

  const nodes = {};
  for (const id in m.nodes) nodes[id] = P(m.nodes[id]);
  for (const [u, v] of m.edges) PATHS[m.theme](nodes[u], nodes[v], r).forEach((o) => scene.add(o));
  // medal sockets
  for (const rg of m.regions) {
    const c = P({ x: rg.x, y: rg.y });
    for (let k = 0; k < rg.medals; k++) scene.add(mesh(G.cyl(20, 20, 1.5, 32), matte('#000000', { opacity: 0.35 }), c.x + (k - (rg.medals - 1) / 2) * 46, 0.8, c.z, { cast: false }));
  }
  for (const id in m.nodes) {
    const n = m.nodes[id], p = nodes[id], nr = prng(id.charCodeAt(0) * 131 + (id.charCodeAt(1) || 0) * 7 + m.id.length);
    let obj;
    if (n.hq) obj = HQS[m.theme](m.theme === 'stadium' ? (n.hq === 'red' ? { main: '#961a1a', light: '#c95c5c', dark: '#5e0f0f' } : { main: '#165824', light: '#4fa866', dark: '#0e3a18' }) : TEAM[n.hq], n); // stadium: red end and green end
    else if (n.special && n.special !== 'restrict') obj = n.special === 'retreat' ? SPECIALS.retreat(nr, m.theme) : SPECIALS[n.special](nr, m.theme, n, p);
    else if (n.special === 'restrict') obj = SPECIALS.restrict();
    else obj = BASES[m.theme](nr);
    obj.position.set(p.x, 0, p.z);
    if (flip && n.hq && m.theme !== 'hills' && m.theme !== 'stadium') obj.rotation.y = Math.PI;
    scene.add(obj);
  }
  // keep edge decorations off the bases (side towers sit near the board edge)
  const clear = (o) => !['fort', 'trenches', 'clouds', 'rocket', 'lava', 'attic', 'pool', 'bay', 'winter'].includes(m.theme) || Object.values(nodes).every((p) => Math.hypot(o.position.x - p.x, o.position.z - p.z) > 130);
  for (const o of PROPS[m.theme](r, m, P) || []) if (clear(o)) scene.add(o);
  for (const o of surroundProps(m.theme, r)) scene.add(o);
  if (m.theme === 'winter') for (const o of winterDecor(r, nodes, m.edges)) scene.add(o);
  scene.traverse((o) => {
    if (!o.isMesh || o === ground) return;
    const mt = o.material;
    if (!mt.userData.boardAdj) { mt.userData.boardAdj = true; mt.envMapIntensity = (mt.envMapIntensity ?? 1) * 0.4; if (mt.emissiveIntensity > 1) mt.emissiveIntensity *= 0.55; }
  });

  // lit like the character cards (and from the same side as the toys that stand here): warm from the front, violet-blue from behind
  const L = LOOK.board, dim = ['rocket', 'attic', 'lava'].includes(m.theme) ? 0.8 : 1;
  const sun = new THREE.DirectionalLight('#ffe9c8', L.key);
  sun.position.set(860, 1150, 760);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -1100, right: 1100, top: 1200, bottom: -1200, near: 100, far: 3600 });
  sun.shadow.radius = 5; sun.shadow.bias = -0.0004;
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#6a6cff', L.rim);
  rim.position.set(-900, 420, -1000);
  scene.add(rim);
  scene.add(new THREE.HemisphereLight('#dfe6ff', '#4a3550', L.hemi * dim));
  return scene;
}

// Angled "arena" camera fitted so every base, H.Q. and standing troop is in frame.
function fitCamera(m, flip, aspect) {
  const P = (n) => (flip ? { x: 500 - n.x, z: 800 - n.y } : { x: n.x - 500, z: n.y - 800 });
  const cam = new THREE.PerspectiveCamera(34, aspect, 10, 30000);
  const el = (54 * Math.PI) / 180;
  const pts = [];
  for (const id in m.nodes) {
    const p = P(m.nodes[id]), r = m.nodes[id].hq ? 100 : 80;
    for (const [dx, dz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) pts.push(new THREE.Vector3(p.x + dx, 0, p.z + dz));
    pts.push(new THREE.Vector3(p.x, 170, p.z));
  }
  let tz = 0, d = 3000;
  const place = () => { cam.position.set(0, Math.sin(el) * d, tz + Math.cos(el) * d); cam.lookAt(0, 0, tz); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); };
  const extent = () => { let mx = 0, ymin = 9, ymax = -9; for (const v of pts) { const q = v.clone().project(cam); mx = Math.max(mx, Math.abs(q.x)); ymin = Math.min(ymin, q.y); ymax = Math.max(ymax, q.y); } return { mx, ymin, ymax }; };
  for (let it = 0; it < 8; it++) {
    let lo = 300, hi = 20000;
    for (let k = 0; k < 40; k++) { d = (lo + hi) / 2; place(); const e = extent(); (Math.max(e.mx, e.ymax, -e.ymin) > 0.97 ? (lo = d) : (hi = d)); }
    d = hi; place();
    const e = extent(), yc = (e.ymin + e.ymax) / 2;
    if (Math.abs(yc) < 0.003) break;
    tz -= yc * 400;
  }
  return { cam, P };
}

// Screen positions (in the 1000 x 1600 board image space) of every node and medal slot.
export function boardLayout(mapId, flip) {
  const m = MAPS[mapId];
  const { cam, P } = fitCamera(m, flip, IW / IH);
  const px = (v) => { const q = v.clone().project(cam); return [(q.x + 1) / 2 * IW, (1 - q.y) / 2 * IH]; };
  const r3 = (n) => Math.round(n * 100) / 100;
  const nodes = {};
  for (const id in m.nodes) {
    // troops on a fort's castle towers stand on the flat top
    const p = P(m.nodes[id]), y = m.nodes[id].hq ? 0 : m.theme === 'fort' && m.nodes[id].special === 'retreat' ? TOWER_H + 6 : 20;
    const c = px(new THREE.Vector3(p.x, y, p.z));
    const l = px(new THREE.Vector3(p.x - 64, y, p.z)), r = px(new THREE.Vector3(p.x + 64, y, p.z));
    const f = px(new THREE.Vector3(p.x, y, p.z - 64)), n = px(new THREE.Vector3(p.x, y, p.z + 64));
    nodes[id] = [r3(c[0]), r3(c[1]), r3((r[0] - l[0]) / 128), r3((n[1] - f[1]) / 128)];
    // tall special bases: placement rings circle the tower body rather than the hidden pad beneath it
    if (m.theme === 'stadium' && ['snipe', 'mystery'].includes(m.nodes[id].special)) nodes[id].push(r3(px(new THREE.Vector3(p.x, 120, p.z))[1]));
  }
  const medals = m.regions.map((rg) => {
    const c = P({ x: rg.x, y: rg.y });
    return [...Array(rg.medals)].map((_, k) => {
      const x = c.x + (k - (rg.medals - 1) / 2) * 46;
      const a = px(new THREE.Vector3(x, 1, c.z)), l = px(new THREE.Vector3(x - 23, 1, c.z)), rr = px(new THREE.Vector3(x + 23, 1, c.z));
      return [r3(a[0]), r3(a[1]), r3((rr[0] - l[0]) / 46)];
    });
  });
  return { nodes, medals };
}

// Maps whose image is rendered wider than square, so their scenery fills wide screens.
// The camera is the same as the square render; only the frame extends left and right.
export const WIDE = { pool: 1.5 };
// The ground beyond the board image, seen by the same camera: a strip that carries on below it (behind the
// chest) or above it (behind the HUD). It overlaps the image by EXT.lap and fades in there, so no seam shows.
export const EXT = { bot: 1000, top: 500, lap: 40 }; // in 1600-unit image space; keep in step with js/board.js
export function renderBoardExt(mapId, flip, side, scale = 1.5, quality = 0.8) {
  const wf = WIDE[mapId] || 1, fw = IW * wf, h = EXT[side] + EXT.lap;
  const w = Math.round(fw * scale), ph = Math.round(h * scale);
  const scene = buildBoard(mapId, flip);
  const { cam } = fitCamera(MAPS[mapId], flip, IW / IH);
  cam.setViewOffset(fw, IH, 0, side === 'bot' ? IH - EXT.lap : -EXT[side], fw, h); // also sets the aspect
  const canvas = renderHQ(scene, cam, w, ph, { ss: 2, ao: { radius: 26, thickness: 12, intensity: 0.85 }, clearAlpha: 1, look: LOOK.grade.board });
  const g = canvas.getContext('2d'), lap = EXT.lap * scale;
  const fade = side === 'bot' ? g.createLinearGradient(0, 0, 0, lap) : g.createLinearGradient(0, ph, 0, ph - lap);
  fade.addColorStop(0, '#0000'); fade.addColorStop(1, '#000');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = fade; g.fillRect(0, 0, w, ph);
  return canvas.toDataURL('image/webp', quality);
}
export function renderBoardImage(mapId, flip, width = 1200, quality = 0.86, wideOk = true) {
  const wf = wideOk ? (WIDE[mapId] || 1) : 1;
  const h = Math.round(width * IH / IW);
  width = Math.round(width * wf);
  renderer.setPixelRatio(1);
  renderer.setSize(width, h);
  renderer.setClearColor(0x000000, 1);
  const scene = buildBoard(mapId, flip);
  const { cam } = fitCamera(MAPS[mapId], flip, IW / IH);
  if (wf !== 1) { cam.aspect = (IW * wf) / IH; cam.updateProjectionMatrix(); }
  scene.fog = null;
  // supersampled, with ambient occlusion for soft contact shadows
  const big = width >= 1000;
  const canvas = renderHQ(scene, cam, width, h, { ss: big ? 2 : 1, ao: big ? { radius: 26, thickness: 12, intensity: 0.85 } : null, clearAlpha: 1, look: LOOK.grade.board });
  return canvas.toDataURL('image/webp', quality);
}
