// 3D toy models. Units: ground at y=0, toys ~2.3 tall, facing +z (toward camera).
import { THREE, TEAM, plastic, matte, metal, glow, mesh, G, group, at, noiseTex, photo, preloadPhotos } from './lib.js';

// Real photographed materials (Poly Haven, CC0) for fabric, leather and fur.
await preloadPhotos(['denim_fabric', 'brown_leather', 'faux_fur_geometric', 'terry_cloth']);
const DENIM = () => photo('denim_fabric', { repeat: [2, 2], normal: 1.6, env: 0.5 });
const LEATHER_P = (c = '#b98055') => photo('brown_leather', { repeat: [1.5, 1.5], color: c, normal: 1.2, env: 0.7 });
// keep our colour, borrow the photo's surface relief
const relief = (id, c, rep, n) => { const m = photo(id, { repeat: [rep, rep], normal: n, env: 0.35 }); m.map = null; m.color.set(c); m.roughness = 1; m.roughnessMap = null; return m; };
const FUR_P = (c) => relief('faux_fur_geometric', c, 3, 2.2);
const KNIT = (c) => relief('terry_cloth', c, 2, 2.5);

const SKIN = '#f1c6a0';
const GOLD = () => metal('#e2b04a', 0.25);
const STEEL = () => metal('#c9d1d9', 0.3);
const DARKMETAL = () => metal('#4b525a', 0.35);
const gloss = (c) => plastic(c, { rough: 0.12, clearcoat: 1 });
const eye = (x, y, z, r = 0.05) => mesh(G.sphere(r, 24, 16), gloss('#0d0d0d'), x, y, z);
const furBump = noiseTex(256, { blobs: 12000, contrast: 1.4, repeat: [3, 3], seed: 3 });
const fabricBump = noiseTex(256, { blobs: 6000, contrast: 0.6, repeat: [4, 4], seed: 5 });
const fur = (c) => plastic(c, { rough: 0.95, clearcoat: 0, bump: furBump, bumpScale: 4 });
const fabric = (c) => plastic(c, { rough: 0.8, clearcoat: 0, bump: fabricBump, bumpScale: 1.5 });

// Limb between two points.
function limb(a, b, r, mat, caps = true) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = mesh(caps ? G.cap(r, len) : G.cyl(r, r, len, 32), mat);
  m.position.copy(va.clone().add(vb).multiplyScalar(0.5));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}
const smile = (y, z, R = 0.1, col = '#7a2323') => mesh(G.torus(R, 0.016, Math.PI, 24), matte(col), 0, y, z, { rz: Math.PI });

// Group children around a joint so the joint can rotate/scale/move them.
// Children are built in toy coordinates; they are re-expressed relative to the joint.
function pv(jx, jy, jz, ...kids) {
  const g = new THREE.Group();
  g.position.set(jx, jy, jz);
  for (const k of kids.flat()) { if (!k) continue; k.position.x -= jx; k.position.y -= jy; k.position.z -= jz; g.add(k); }
  g.userData.rest = g.position.clone();
  return g;
}
const own = (m) => { m.material = m.material.clone(); return m; }; // private material (for pulsing glows)
const pos01 = (x) => 0.5 + 0.5 * x;
const spike = (t, at, w = 0.12) => Math.max(0, 1 - Math.abs(((t - at + 1.5) % 1) - 0.5) / w);
function toy(anim, ...kids) {
  const root = group(...kids);
  root.userData.anim = anim;
  return root;
}

// ------------------------------------------------------------------ 0 Bop: boing out of the box
function bop(t) {
  const helix = [];
  for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 12; helix.push([Math.cos(a) * 0.2, i / 120 * 0.55, Math.sin(a) * 0.2]); }
  const spring = new THREE.Group(); spring.position.set(0, 0.8, 0); spring.add(mesh(G.tube(helix, 0.032), STEEL()));
  const head = pv(0, 1.68, 0,
    mesh(G.sphere(0.42), plastic(SKIN, { rough: 0.35 }), 0, 1.68, 0),
    eye(-0.14, 1.74, 0.37, 0.055), eye(0.14, 1.74, 0.37, 0.055),
    mesh(G.sphere(0.07), matte('#ff8f8f'), -0.25, 1.6, 0.31, { s: [1, 0.6, 0.4] }),
    mesh(G.sphere(0.07), matte('#ff8f8f'), 0.25, 1.6, 0.31, { s: [1, 0.6, 0.4] }),
    mesh(G.sphere(0.05), gloss('#d6453d'), 0, 1.66, 0.42),
    smile(1.58, 0.38),
    mesh(G.hemi(0.44), KNIT(t.main), 0, 1.8, 0, { s: [1, 0.85, 1] }),
    mesh(G.torus(0.43, 0.065), KNIT(t.dark), 0, 1.8, 0, { rx: Math.PI / 2 }),
    mesh(G.box(0.1, 0.022, 0.02, 0.008), matte('#5a3a22'), -0.14, 1.83, 0.37, { rz: 0.2 }), mesh(G.box(0.1, 0.022, 0.02, 0.008), matte('#5a3a22'), 0.14, 1.83, 0.37, { rz: -0.2 }),
    mesh(G.sphere(0.13), fur('#f6f2ea'), 0, 2.2, 0));
  const crank = pv(0.74, 0.45, 0,
    mesh(G.cyl(0.04, 0.04, 0.3), STEEL(), 0.74, 0.45, 0, { rz: Math.PI / 2 }),
    mesh(G.box(0.05, 0.3, 0.06, 0.02), STEEL(), 0.88, 0.35, 0),
    mesh(G.sphere(0.07), plastic('#8b2b20'), 0.9, 0.2, 0.06));
  return toy((p) => {
    const a = p * Math.PI * 2, up = Math.abs(Math.sin(a));
    const sc = 0.45 + 0.85 * up;
    spring.scale.y = sc;
    head.position.y = 0.8 + 0.55 * sc + 0.33;
    head.rotation.z = 0.22 * Math.sin(2 * a);
    head.scale.set(1 + 0.08 * (1 - up), 1 - 0.08 * (1 - up), 1 + 0.08 * (1 - up));
    crank.rotation.x = -a;
  },
  mesh(G.box(1.2, 0.8, 1.2, 0.07), plastic(t.main), 0, 0.4, 0),
  mesh(G.box(1.26, 0.08, 1.26, 0.03), plastic(t.dark), 0, 0.78, 0),
  at(mesh(G.star(0.24, 0.1, 0.05), GOLD()), 0, 0.42, 0.6),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.box(0.06, 0.8, 0.06, 0.02), GOLD(), sx * 0.6, 0.4, sz * 0.6)),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => mesh(G.sphere(0.035), GOLD(), sx * 0.52, 0.7, sz * 0.61)),
  at(mesh(G.star(0.2, 0.08, 0.05), GOLD()), 0.6, 0.42, 0, { ry: Math.PI / 2 }),
  crank, spring, head);
}

// ------------------------------------------------------------------ 1 Rattles: sword slash, chattering jaw
function rattles(t) {
  const BONE = plastic('#efe6cf', { rough: 0.5, clearcoat: 0.2 });
  const legs = [];
  for (const s of [-1, 1]) {
    legs.push(limb([s * 0.16, 0.12, 0], [s * 0.17, 0.48, 0], 0.05, BONE), mesh(G.sphere(0.075), BONE, s * 0.17, 0.5, 0));
    legs.push(limb([s * 0.17, 0.5, 0], [s * 0.15, 0.8, 0], 0.055, BONE));
    legs.push(mesh(G.box(0.17, 0.08, 0.3, 0.035), BONE, s * 0.17, 0.05, 0.06));
  }
  const ribs = [1.08, 1.18, 1.28, 1.38].map((y, i) => { const r = mesh(G.torus(0.3 - i * 0.015, 0.034, Math.PI * 1.25), BONE, 0, y, -0.02); r.rotation.set(Math.PI / 2, 0, Math.PI / 2 - Math.PI * 0.125); return r; });
  const sword = group(
    mesh(G.box(0.08, 0.95, 0.025, 0.012), STEEL(), 0, 0.62, 0),
    mesh(G.box(0.018, 0.78, 0.03, 0.005), metal('#8b939c', 0.25), 0, 0.6, 0),
    mesh(G.cone(0.04, 0.12, 4), STEEL(), 0, 1.15, 0, { ry: Math.PI / 4, s: [1, 1, 0.3] }),
    mesh(G.box(0.3, 0.05, 0.06, 0.02), GOLD(), 0, 0.13, 0),
    mesh(G.cyl(0.03, 0.03, 0.18), matte('#6b3e1f'), 0, 0.02, 0),
    mesh(G.sphere(0.045), GOLD(), 0, -0.08, 0));
  sword.position.set(0.6, 1.0, 0.3); sword.rotation.z = -0.25;
  const swordArm = pv(0.36, 1.45, 0, limb([0.36, 1.45, 0], [0.52, 1.18, 0.1], 0.045, BONE), limb([0.52, 1.18, 0.1], [0.6, 1.0, 0.28], 0.04, BONE), mesh(G.sphere(0.06), BONE, 0.6, 1.0, 0.3), sword);
  const shieldArm = pv(-0.36, 1.45, 0,
    limb([-0.36, 1.45, 0], [-0.5, 1.15, 0.12], 0.045, BONE), limb([-0.5, 1.15, 0.12], [-0.55, 0.95, 0.3], 0.04, BONE),
    mesh(G.cyl(0.38, 0.38, 0.07, 64), plastic(t.main), -0.6, 1.0, 0.36, { rx: Math.PI / 2 }),
    mesh(G.torus(0.38, 0.035), GOLD(), -0.6, 1.0, 0.36),
    ...[...Array(10)].map((_, i) => mesh(G.sphere(0.022), GOLD(), -0.6 + Math.cos(i / 10 * Math.PI * 2) * 0.3, 1.0 + Math.sin(i / 10 * Math.PI * 2) * 0.3, 0.4)),
    mesh(G.sphere(0.1), GOLD(), -0.6, 1.0, 0.4, { s: [1, 1, 0.6] }),
    mesh(G.torus(0.22, 0.015), GOLD(), -0.6, 1.0, 0.405));
  const jaw = pv(0, 1.62, -0.02, mesh(G.box(0.32, 0.15, 0.24, 0.06), BONE, 0, 1.55, 0.06),
    ...[-0.09, -0.03, 0.03, 0.09].map((x) => mesh(G.box(0.045, 0.05, 0.02, 0.01), plastic('#fbf7ea'), x, 1.6, 0.18)));
  const skull = pv(0, 1.5, 0,
    mesh(G.sphere(0.3), BONE, 0, 1.8, 0, { s: [1, 1.05, 1] }), jaw,
    mesh(G.sphere(0.085), matte('#141414'), -0.11, 1.8, 0.25, { s: [1, 1.1, 0.5] }),
    mesh(G.sphere(0.085), matte('#141414'), 0.11, 1.8, 0.25, { s: [1, 1.1, 0.5] }),
    mesh(G.sphere(0.03), glow(t.light, 3), -0.11, 1.8, 0.29), mesh(G.sphere(0.03), glow(t.light, 3), 0.11, 1.8, 0.29),
    mesh(G.cone(0.035, 0.07, 3), matte('#141414'), 0, 1.68, 0.29, { rx: Math.PI }),
    mesh(G.hemi(0.33), plastic(t.main), 0, 1.86, 0, { s: [1, 0.85, 1.05] }),
    mesh(G.box(0.06, 0.2, 0.5, 0.03), plastic(t.light), 0, 2.15, 0),
    mesh(G.torus(0.33, 0.025), plastic(t.dark), 0, 1.87, 0, { rx: Math.PI / 2, s: [1, 1.05, 1] }));
  return toy((p) => {
    const a = p * Math.PI * 2;
    // wind up slowly, slash fast
    const wind = p < 0.7 ? p / 0.7 : 1 - (p - 0.7) / 0.3;
    const ease = wind * wind * (3 - 2 * wind);
    swordArm.rotation.z = 1.25 * ease;
    swordArm.rotation.x = -0.5 * ease;
    shieldArm.rotation.z = -0.12 * Math.sin(a);
    jaw.rotation.x = 0.28 * Math.max(0, Math.sin(4 * a));
    skull.rotation.z = 0.1 * Math.sin(a);
    skull.rotation.y = -0.15 * ease;
  }, legs, ribs,
  mesh(G.box(0.56, 0.16, 0.26, 0.07), BONE, 0, 0.84, 0),
  mesh(G.cyl(0.05, 0.05, 0.7), BONE, 0, 1.18, -0.06),
  mesh(G.box(0.06, 0.32, 0.05, 0.02), BONE, 0, 1.24, 0.28),
  mesh(G.cyl(0.04, 0.04, 0.72), BONE, 0, 1.46, -0.02, { rz: Math.PI / 2 }),
  shieldArm, swordArm, skull);
}

// ------------------------------------------------------------------ 2 Rumble: drumming
function rumble(t) {
  const zig = [];
  for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * 2; zig.push([Math.sin(a) * 0.365, (i % 2 ? 0.48 : 0.78), Math.cos(a) * 0.365 + 0.4]); }
  const arm = (s) => pv(s * 0.33, 1.25, 0,
    limb([s * 0.33, 1.25, 0], [s * 0.3, 0.98, 0.32], 0.075, plastic(t.main)),
    mesh(G.sphere(0.07), plastic(SKIN), s * 0.3, 0.96, 0.36),
    limb([s * 0.3, 0.98, 0.38], [s * 0.12, 0.84, 0.66], 0.022, matte('#b5803f'), false),
    mesh(G.sphere(0.035), plastic('#e9d2a8'), s * 0.11, 0.83, 0.67));
  const L = arm(-1), Rr = arm(1);
  const head = pv(0, 1.34, 0,
    mesh(G.sphere(0.24), plastic(SKIN, { rough: 0.4 }), 0, 1.56, 0),
    eye(-0.08, 1.6, 0.21, 0.035), eye(0.08, 1.6, 0.21, 0.035),
    mesh(G.sphere(0.05), matte('#ff8f8f'), -0.15, 1.5, 0.18, { s: [1, 0.6, 0.4] }), mesh(G.sphere(0.05), matte('#ff8f8f'), 0.15, 1.5, 0.18, { s: [1, 0.6, 0.4] }),
    smile(1.49, 0.22, 0.06),
    mesh(G.cyl(0.21, 0.19, 0.42), gloss('#171717'), 0, 1.93, 0),
    mesh(G.torus(0.21, 0.018), GOLD(), 0, 2.14, 0, { rx: Math.PI / 2 }),
    mesh(G.box(0.36, 0.04, 0.16, 0.02), gloss('#111'), 0, 1.73, 0.2, { rx: 0.25 }),
    at(mesh(G.shape([[-0.07, 0], [0.07, 0], [0.07, 0.1], [0, 0.15], [-0.07, 0.1]], 0.02, 0.01), GOLD()), 0, 1.86, 0.19),
    mesh(G.sphere(0.08), plastic(t.main), 0, 2.27, 0, { s: [0.7, 1.7, 0.7] }));
  const drumSkin = mesh(G.cyl(0.35, 0.35, 0.02, 64), matte('#efe2c4'), 0, 0.81, 0.4);
  return toy((p) => {
    // two beats per loop, sticks alternate
    const hitL = Math.pow(pos01(Math.cos(4 * Math.PI * p)), 2), hitR = Math.pow(pos01(Math.cos(4 * Math.PI * p + Math.PI)), 2);
    L.rotation.x = -0.75 * hitL;
    Rr.rotation.x = -0.75 * hitR;
    head.rotation.x = 0.1 * Math.sin(4 * Math.PI * p);
    head.rotation.z = 0.06 * Math.sin(2 * Math.PI * p);
    drumSkin.scale.y = 1 + 2 * Math.max(spike(p, 0.0, 0.06), spike(p, 0.25, 0.06), spike(p, 0.5, 0.06), spike(p, 0.75, 0.06));
  },
  ...[-1, 1].map((s) => limb([s * 0.13, 0.2, 0], [s * 0.13, 0.7, 0], 0.09, plastic('#f4f1ea'))),
  ...[-1, 1].map((s) => mesh(G.box(0.2, 0.2, 0.3, 0.07), gloss('#151515'), s * 0.13, 0.1, 0.04)),
  mesh(G.cyl(0.3, 0.32, 0.66), plastic(t.main), 0, 1.02, 0),
  mesh(G.box(0.07, 0.78, 0.02, 0.01), plastic('#f6f3ec'), -0.1, 1.04, 0.3, { rz: 0.55 }),
  mesh(G.box(0.07, 0.78, 0.02, 0.01), plastic('#f6f3ec'), 0.1, 1.04, 0.3, { rz: -0.55 }),
  ...[0.9, 1.05, 1.2].map((y) => mesh(G.sphere(0.03), GOLD(), 0, y, 0.32)),
  mesh(G.cyl(0.33, 0.33, 0.06), GOLD(), 0, 0.72, 0),
  ...[-1, 1].map((s) => mesh(G.sphere(0.12), GOLD(), s * 0.33, 1.32, 0, { s: [1, 0.45, 1] })),
  L, Rr, head,
  mesh(G.cyl(0.36, 0.36, 0.34, 64), plastic('#f6f2e8'), 0, 0.63, 0.4),
  drumSkin,
  mesh(G.torus(0.365, 0.03), plastic(t.main), 0, 0.81, 0.4, { rx: Math.PI / 2 }),
  mesh(G.torus(0.365, 0.03), plastic(t.main), 0, 0.46, 0.4, { rx: Math.PI / 2 }),
  mesh(G.tube(zig, 0.01, true, 200), GOLD()),
  ...[...Array(10)].map((_, i) => { const a = i / 10 * Math.PI * 2; return mesh(G.cyl(0.012, 0.012, 0.34, 8), metal('#c9d1d9', 0.3), Math.sin(a) * 0.372, 0.63, Math.cos(a) * 0.372 + 0.4); }),
  ...[-1, 1].flatMap((s) => [...Array(7)].map((_, i) => mesh(G.cyl(0.012, 0.012, 0.09, 6), GOLD(), s * (0.25 + i * 0.026), 1.27, -0.06 + (i % 2) * 0.05))));
}

// ------------------------------------------------------------------ 3 Cosmo: zero-g float, ray gun charging
function cosmo(t) {
  const SUIT = fabric('#f1f2f4');
  const muzzle = own(mesh(G.sphere(0.055), glow('#8dff6a', 2.5), 0.5, 1.02, 0.76));
  const gunArm = pv(0.38, 1.32, 0,
    limb([0.38, 1.32, 0], [0.48, 1.02, 0.28], 0.1, SUIT), mesh(G.sphere(0.1), plastic(t.main), 0.5, 0.98, 0.36),
    mesh(G.cyl(0.06, 0.07, 0.36), metal('#6b737c', 0.3), 0.5, 1.02, 0.56, { rx: Math.PI / 2 }),
    mesh(G.box(0.06, 0.16, 0.08, 0.02), metal('#3d434a', 0.4), 0.5, 0.92, 0.44), muzzle);
  const freeArm = pv(-0.38, 1.32, 0, limb([-0.38, 1.32, 0], [-0.46, 0.92, 0.05], 0.1, SUIT), mesh(G.sphere(0.1), plastic(t.main), -0.47, 0.84, 0.06));
  const antenna = pv(0.17, 2.07, -0.05, mesh(G.cyl(0.012, 0.012, 0.3), STEEL(), 0.22, 2.2, -0.05, { rz: -0.3 }), mesh(G.sphere(0.035), plastic(t.light), 0.27, 2.34, -0.05));
  const lights = [['#ff5c7a', -0.1], ['#ffd34d', 0], ['#4ade80', 0.1]].map(([c, x]) => own(mesh(G.sphere(0.03), glow(c), x, 1.14, 0.32)));
  const body = pv(0, 0, 0,
    ...[-1, 1].map((s) => limb([s * 0.15, 0.25, 0], [s * 0.15, 0.68, 0], 0.11, SUIT)),
    ...[-1, 1].map((s) => mesh(G.torus(0.11, 0.025), plastic(t.main), s * 0.15, 0.45, 0, { rx: Math.PI / 2 })),
    ...[-1, 1].map((s) => mesh(G.box(0.24, 0.22, 0.34, 0.08), plastic(t.main), s * 0.15, 0.11, 0.03)),
    mesh(G.box(0.8, 0.74, 0.34, 0.08), plastic('#9aa3ad', { rough: 0.5 }), 0, 1.14, -0.3),
    mesh(G.box(0.72, 0.78, 0.5, 0.18), SUIT, 0, 1.08, 0),
    mesh(G.box(0.74, 0.1, 0.52, 0.04), plastic(t.main), 0, 0.78, 0),
    mesh(G.box(0.38, 0.22, 0.08, 0.03), plastic('#5e6670', { rough: 0.45 }), 0, 1.14, 0.27),
    ...lights,
    mesh(G.box(0.16, 0.08, 0.02, 0.01), plastic(t.light), -0.18, 1.34, 0.26),
    gunArm, freeArm,
    mesh(G.sphere(0.38), plastic('#f5f6f8', { rough: 0.2 }), 0, 1.78, 0),
    mesh(G.sphere(0.31), metal('#d9a531', 0.06), 0, 1.79, 0.1),
    mesh(G.torus(0.3, 0.03), plastic(t.main), 0, 1.79, 0.22),
    mesh(G.torus(0.27, 0.05), plastic('#c3c9d1', { rough: 0.4 }), 0, 1.47, 0, { rx: Math.PI / 2 }),
    mesh(G.tube([[-0.3, 1.35, -0.3], [-0.42, 1.25, -0.05], [-0.22, 1.12, 0.27]], 0.025), plastic('#6b737c', { rough: 0.5 })),
    mesh(G.tube([[0.3, 1.35, -0.3], [0.42, 1.25, -0.05], [0.22, 1.12, 0.27]], 0.025), plastic('#6b737c', { rough: 0.5 })),
    ...[-1, 1].map((s) => mesh(G.cyl(0.1, 0.1, 0.06), plastic(t.main), s * 0.37, 1.78, 0, { rz: Math.PI / 2 })),
    antenna);
  return toy((p) => {
    const a = p * Math.PI * 2;
    body.position.y = 0.16 + 0.12 * Math.sin(a);
    body.rotation.z = 0.07 * Math.sin(a + 0.6);
    body.rotation.x = 0.05 * Math.cos(a);
    freeArm.rotation.z = -0.35 - 0.2 * Math.sin(a);
    const charge = p < 0.8 ? p / 0.8 : 0;
    gunArm.rotation.x = -0.35 * Math.sin(Math.PI * Math.min(1, p / 0.8));
    muzzle.material.emissiveIntensity = 0.6 + 5 * charge * charge + 8 * spike(p, 0.82, 0.05);
    muzzle.scale.setScalar(1 + 1.4 * spike(p, 0.82, 0.06));
    antenna.rotation.z = 0.35 * Math.sin(3 * a);
    lights.forEach((l, i) => { l.material.emissiveIntensity = pos01(Math.sin(4 * a + i * 2.1)) * 3 + 0.3; });
  }, body);
}

// ------------------------------------------------------------------ 4 Dusty: spinning lasso
function dusty(t) {
  const LEATHER = LEATHER_P('#9a6440');
  const FELT = fabric('#c9a26a');
  const ROPE = matte('#c49a5a');
  const loopPts = [];
  for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2; loopPts.push([Math.cos(a) * 0.45 + 0.28, 0, Math.sin(a) * 0.4]); }
  const loop = group(mesh(G.tube(loopPts, 0.022, true, 160), ROPE), mesh(G.sphere(0.05), ROPE, -0.17, 0, 0));
  loop.rotation.x = 0.25;
  const spin = new THREE.Group(); spin.position.set(0.45, 2.36, 0); spin.add(loop);
  const arm = pv(0.3, 1.32, 0,
    limb([0.3, 1.32, 0], [0.44, 1.78, 0.02], 0.08, fabric(t.main)), mesh(G.sphere(0.075), plastic(SKIN), 0.45, 1.86, 0.02),
    mesh(G.tube([[0.45, 1.9, 0.02], [0.46, 2.12, 0.01], [0.45, 2.34, 0]], 0.02), ROPE), spin);
  const head = pv(0, 1.38, 0,
    mesh(G.sphere(0.23), plastic(SKIN, { rough: 0.4 }), 0, 1.58, 0),
    eye(-0.08, 1.62, 0.2, 0.033), eye(0.08, 1.62, 0.2, 0.033),
    mesh(G.box(0.07, 0.015, 0.02, 0.006), matte('#5a3a1e'), -0.08, 1.68, 0.21, { rz: 0.15 }), mesh(G.box(0.07, 0.015, 0.02, 0.006), matte('#5a3a1e'), 0.08, 1.68, 0.21, { rz: -0.15 }),
    mesh(G.sphere(0.035), plastic('#e9a98a'), 0, 1.57, 0.23),
    smile(1.5, 0.21, 0.06),
    mesh(G.lathe([[0, 0], [0.3, 0], [0.42, 0.02], [0.5, 0.09], [0.52, 0.11], [0.44, 0.06], [0.3, 0.035], [0, 0.035]]), FELT, 0, 1.74, 0),
    mesh(G.lathe([[0, 0], [0.23, 0], [0.24, 0.2], [0.19, 0.3], [0.05, 0.27], [0, 0.25]]), FELT, 0, 1.76, 0),
    mesh(G.cyl(0.24, 0.24, 0.05), matte('#4a2d16'), 0, 1.79, 0));
  return toy((p) => {
    const a = p * Math.PI * 2;
    spin.rotation.y = -2 * a;
    arm.rotation.z = 0.12 * Math.sin(2 * a);
    arm.rotation.x = 0.12 * Math.cos(2 * a);
    head.rotation.y = 0.25 * Math.sin(a);
    head.rotation.z = -0.05 * Math.sin(2 * a);
  },
  ...[-1, 1].map((s) => mesh(G.cyl(0.1, 0.11, 0.32), LEATHER, s * 0.14, 0.2, 0)),
  ...[-1, 1].map((s) => mesh(G.box(0.18, 0.1, 0.32, 0.04), LEATHER, s * 0.14, 0.05, 0.06)),
  ...[-1, 1].map((s) => limb([s * 0.14, 0.36, 0], [s * 0.13, 0.78, 0], 0.095, DENIM())),
  mesh(G.cyl(0.27, 0.27, 0.08), LEATHER, 0, 0.83, 0),
  mesh(G.box(0.12, 0.09, 0.03, 0.015), GOLD(), 0, 0.83, 0.27),
  mesh(G.cyl(0.25, 0.27, 0.56), fabric(t.main), 0, 1.13, 0),
  ...[0.98, 1.1, 1.22].map((y) => mesh(G.sphere(0.022), plastic('#f4f1ea', { rough: 0.3 }), 0, y, 0.262)),
  (() => { const v = LEATHER_P('#8a5634'); v.side = THREE.DoubleSide; return mesh(new THREE.CylinderGeometry(0.275, 0.29, 0.5, 48, 1, true, 0.42, Math.PI * 2 - 0.84), v, 0, 1.1, 0); })(),
  mesh(G.cone(0.14, 0.16, 3), fabric(t.light), 0, 1.33, 0.2, { rx: Math.PI, s: [1, 1, 0.5] }),
  limb([-0.3, 1.32, 0], [-0.36, 0.92, 0.04], 0.08, fabric(t.main)), mesh(G.sphere(0.075), plastic(SKIN), -0.37, 0.86, 0.05),
  arm, head);
}

// ------------------------------------------------------------------ 5 Volt: scanning visor, blaster shot
function volt(t) {
  const WH = plastic('#eef1f5', { rough: 0.22 });
  const core = own(mesh(G.cyl(0.08, 0.08, 0.05), glow('#7df9ff', 2.6), 0, 1.3, 0.25, { rx: Math.PI / 2 }));
  const muzzle = own(mesh(G.cyl(0.085, 0.085, 0.02), glow('#7df9ff', 3), -0.52, 1.02, 0.62, { rx: Math.PI / 2 }));
  const blast = own(mesh(G.sphere(0.12), glow('#9ffcff', 4), -0.52, 1.02, 0.72));
  const barrel = pv(0, 0, 0,
    mesh(G.cyl(0.1, 0.11, 0.5), DARKMETAL(), -0.52, 1.02, 0.36, { rx: Math.PI / 2 }), muzzle,
    mesh(G.torus(0.105, 0.02), plastic(t.main), -0.52, 1.02, 0.5));
  const gunArm = pv(-0.48, 1.36, 0, limb([-0.48, 1.36, 0], [-0.52, 1.08, 0.12], 0.08, WH), barrel, blast);
  const scan = own(mesh(G.box(0.12, 0.03, 0.02, 0.01), glow('#7df9ff', 3), 0, 1.81, 0.225));
  const head = pv(0, 1.56, 0,
    mesh(G.box(0.44, 0.36, 0.4, 0.15), WH, 0, 1.78, 0),
    mesh(G.box(0.38, 0.13, 0.06, 0.05), gloss('#0b131c'), 0, 1.8, 0.19), scan,
    ...[-1, 1].map((s) => mesh(G.cyl(0.07, 0.07, 0.06), plastic(t.main), s * 0.23, 1.78, 0, { rz: Math.PI / 2 })),
    mesh(G.cyl(0.012, 0.012, 0.26), STEEL(), 0.18, 2.06, -0.05, { rz: -0.35 }),
    mesh(G.sphere(0.03), glow('#ff5c7a'), 0.23, 2.18, -0.05));
  return toy((p) => {
    const a = p * Math.PI * 2, shot = spike(p, 0.62, 0.07);
    scan.position.x = 0.11 * Math.sin(2 * a);
    head.rotation.y = 0.2 * Math.sin(a);
    gunArm.rotation.x = -0.25 * Math.sin(Math.PI * Math.min(1, p / 0.62)) - 0.25 * shot;
    barrel.position.z = -0.1 * shot;
    muzzle.material.emissiveIntensity = 1 + 7 * shot;
    blast.scale.setScalar(Math.max(0.001, 1.6 * shot));
    core.material.emissiveIntensity = 1.2 + 1.8 * pos01(Math.sin(2 * a));
  },
  ...[-1, 1].map((s) => mesh(G.box(0.2, 0.36, 0.24, 0.08), WH, s * 0.16, 0.27, 0)),
  ...[-1, 1].map((s) => mesh(G.sphere(0.08), DARKMETAL(), s * 0.16, 0.5, 0.02)),
  ...[-1, 1].map((s) => mesh(G.box(0.2, 0.3, 0.24, 0.08), WH, s * 0.16, 0.68, 0)),
  ...[-1, 1].map((s) => mesh(G.box(0.24, 0.1, 0.36, 0.04), plastic(t.main), s * 0.16, 0.05, 0.05)),
  mesh(G.box(0.46, 0.14, 0.3, 0.05), DARKMETAL(), 0, 0.86, 0),
  mesh(G.cyl(0.18, 0.2, 0.22), DARKMETAL(), 0, 0.98, 0),
  mesh(G.box(0.72, 0.52, 0.44, 0.14), WH, 0, 1.28, 0),
  ...[-0.26, 0.26].map((x) => mesh(G.box(0.012, 0.42, 0.012, 0.004), plastic('#3a4048', { rough: 0.5 }), x, 1.28, 0.222)),
  ...[[-0.3, 1.48], [0.3, 1.48], [-0.3, 1.08], [0.3, 1.08]].map(([x, y]) => mesh(G.sphere(0.018), metal('#8b939c', 0.3), x, y, 0.22)),
  mesh(G.box(0.36, 0.3, 0.06, 0.05), plastic(t.main), 0, 1.3, 0.21),
  core,
  ...[-1, 1].map((s) => mesh(G.sphere(0.16), plastic(t.main), s * 0.45, 1.44, 0)),
  gunArm,
  limb([0.48, 1.36, 0], [0.52, 0.98, 0.06], 0.08, WH), mesh(G.sphere(0.11), DARKMETAL(), 0.53, 0.9, 0.08),
  mesh(G.cyl(0.08, 0.1, 0.1), DARKMETAL(), 0, 1.58, 0),
  head);
}

// ------------------------------------------------------------------ 6 Cuddles: waving, hug-squeeze
function cuddles(t) {
  const F = FUR_P('#b07a45'), L = FUR_P('#e8cda4');
  const wave = pv(0.4, 0.98, 0, limb([0.4, 0.98, 0], [0.56, 0.62, 0.12], 0.13, F));
  const head = pv(0, 1.12, 0,
    mesh(G.sphere(0.42), F, 0, 1.5, 0),
    ...[-1, 1].map((s) => mesh(G.sphere(0.15), F, s * 0.32, 1.83, -0.02)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.09), L, s * 0.32, 1.83, 0.06, { s: [1, 1, 0.4] })),
    mesh(G.sphere(0.17), L, 0, 1.4, 0.34, { s: [1, 0.8, 0.75] }),
    mesh(G.sphere(0.055), gloss('#141414'), 0, 1.46, 0.47, { s: [1.3, 0.9, 0.8] }),
    eye(-0.15, 1.58, 0.36, 0.058), eye(0.15, 1.58, 0.36, 0.058),
    smile(1.35, 0.46, 0.05, '#3b2414'),
    mesh(G.box(0.12, 0.04, 0.02, 0.01), plastic('#f2ece0'), 0.27, 1.66, 0.3, { rz: 0.5 }));
  const body = pv(0, 0, 0,
    mesh(G.sphere(0.48), F, 0, 0.72, 0, { s: [1, 1.05, 0.88] }),
    mesh(G.sphere(0.32), L, 0, 0.68, 0.24, { s: [1, 1.05, 0.5] }),
    mesh(G.cyl(0.11, 0.11, 0.02), plastic('#fbf8f2'), 0, 0.72, 0.4, { rx: Math.PI / 2 }),
    mesh(G.box(0.05, 0.15, 0.02, 0.01), plastic(t.main), 0, 0.72, 0.415), mesh(G.box(0.15, 0.05, 0.02, 0.01), plastic(t.main), 0, 0.72, 0.415),
    limb([-0.4, 0.95, 0], [-0.56, 0.62, 0.12], 0.13, F), wave,
    mesh(G.torus(0.27, 0.07), fabric(t.main), 0, 1.12, 0.02, { rx: Math.PI / 2 }),
    head);
  return toy((p) => {
    const a = p * Math.PI * 2;
    wave.rotation.z = 2.3 + 0.38 * Math.sin(3 * a);
    wave.rotation.x = -0.2;
    head.rotation.z = 0.14 * Math.sin(a);
    head.rotation.x = 0.05 * Math.sin(2 * a);
    const sq = Math.sin(2 * a);
    body.scale.set(1 + 0.03 * sq, 1 - 0.025 * sq, 1 + 0.03 * sq);
  },
  ...[-1, 1].map((s) => mesh(G.sphere(0.22), F, s * 0.25, 0.2, 0.08, { s: [1, 0.85, 1.2] })),
  ...[-1, 1].map((s) => mesh(G.sphere(0.12), L, s * 0.25, 0.2, 0.32, { s: [1, 1, 0.3] })),
  body);
}

// ------------------------------------------------------------------ 7 Treads: turret sweep and fire
function treads(t) {
  const RUB = plastic('#2a2d31', { rough: 0.8, clearcoat: 0, bump: fabricBump, bumpScale: 2 });
  const wheels = [];
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) wheels.push(mesh(G.cyl(0.12, 0.12, 0.05), STEEL(), s * 0.74, 0.18, -0.56 + i * 0.28, { rz: Math.PI / 2 }));
  const treadBars = [];
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) treadBars.push(mesh(G.box(0.36, 0.03, 0.05, 0.01), RUB, s * 0.55, 0.345, -0.68 + i * 0.124));
  const flash = own(mesh(G.sphere(0.16), glow('#ffb347', 4), 0, 0.92, 1.18));
  const barrel = pv(0, 0, 0,
    mesh(G.cyl(0.06, 0.065, 0.95), metal('#5d656e', 0.35), 0, 0.92, 0.55, { rx: Math.PI / 2 }),
    mesh(G.cyl(0.09, 0.09, 0.14), metal('#3d434a', 0.4), 0, 0.92, 1.02, { rx: Math.PI / 2 }));
  const flag = pv(-0.25, 1.62, -0.25, mesh(new THREE.PlaneGeometry(0.28, 0.17), plastic(t.light, { side: THREE.DoubleSide }), -0.11, 1.62, -0.25));
  const turret = pv(0, 0.78, -0.05,
    mesh(G.cyl(0.42, 0.48, 0.28), plastic(t.dark), 0, 0.78, -0.05),
    mesh(G.hemi(0.4), plastic(t.main), 0, 0.9, -0.05, { s: [1, 0.55, 1] }),
    barrel, flash,
    mesh(G.cyl(0.13, 0.13, 0.05), metal('#5d656e', 0.35), 0.12, 1.12, -0.15),
    mesh(G.cyl(0.01, 0.01, 0.7), STEEL(), -0.25, 1.35, -0.25), flag);
  const hull = pv(0, 0.3, 0,
    mesh(G.box(1.1, 0.34, 1.36, 0.08), plastic(t.main), 0, 0.48, 0),
    ...[-0.5, 0.5].flatMap((x) => [...Array(7)].map((_, i) => mesh(G.sphere(0.018), metal('#c9d1d9', 0.35), x, 0.66, -0.58 + i * 0.19))),
    ...[-0.3, 0.3].map((x) => mesh(G.cyl(0.045, 0.05, 0.18), metal('#4b525a', 0.4), x, 0.5, -0.72, { rx: Math.PI / 2 })),
    mesh(G.box(1.0, 0.2, 0.3, 0.08), plastic(t.main), 0, 0.42, 0.66, { rx: 0.5 }),
    at(mesh(G.star(0.17, 0.07, 0.03), plastic('#f6f2e8')), 0, 0.52, 0.69),
    ...[-1, 1].map((s) => mesh(G.sphere(0.06), glow('#ffe08a', 1.6), s * 0.4, 0.52, 0.69)),
    turret);
  return toy((p) => {
    const a = p * Math.PI * 2, shot = spike(p, 0.55, 0.08);
    turret.rotation.y = p < 0.5 ? 0.55 * Math.sin(2 * Math.PI * p / 0.5) : 0;
    barrel.position.z = -0.16 * shot;
    flash.scale.setScalar(Math.max(0.001, 1.8 * spike(p, 0.56, 0.05)));
    hull.rotation.x = -0.06 * shot;
    flag.rotation.y = 0.4 * Math.sin(3 * a);
  },
  ...[-1, 1].map((s) => mesh(G.box(0.36, 0.33, 1.52, 0.15), RUB, s * 0.55, 0.17, 0)),
  wheels, treadBars, hull);
}

export const TOYS = { 0: bop, 1: rattles, 2: rumble, 3: cosmo, 4: dusty, 5: volt, 6: cuddles, 7: treads };

export function medalCoin() {
  return group(
    mesh(G.cyl(0.9, 0.9, 0.22, 64), GOLD(), 0, 0.11, 0),
    mesh(G.torus(0.86, 0.06), metal('#b8861f', 0.3), 0, 0.22, 0, { rx: Math.PI / 2 }),
    at(mesh(G.star(0.5, 0.22, 0.06), metal('#f7d36a', 0.2)), 0, 0.22, 0, { rx: -Math.PI / 2 }),
  );
}

export { TEAM };
