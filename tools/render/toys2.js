// Extra 3D toy looks players can swap onto any character slot (see js/looks.js).
// Same conventions as toys.js: ground at y=0, ~2.3 tall, facing +z, team-tinted, anim(p) loops over p∈[0,1).
import { THREE, plastic, matte, metal, glow, mesh, G, group, at, noiseTex } from './lib.js';

const SKIN = '#f1c6a0';
const GOLD = () => metal('#e2b04a', 0.25);
const STEEL = () => metal('#c9d1d9', 0.3);
const DARKMETAL = () => metal('#4b525a', 0.35);
const gloss = (c) => plastic(c, { rough: 0.12, clearcoat: 1 });
const eye = (x, y, z, r = 0.05) => mesh(G.sphere(r, 24, 16), gloss('#0d0d0d'), x, y, z);
const fabricBump = noiseTex(256, { blobs: 6000, contrast: 0.6, repeat: [4, 4], seed: 5 });
const stoneBump = noiseTex(256, { blobs: 9000, contrast: 1.6, repeat: [2, 2], seed: 11, scale: 2 });
const furBump = noiseTex(256, { blobs: 12000, contrast: 1.4, repeat: [3, 3], seed: 3 });
const fur = (c) => plastic(c, { rough: 0.95, clearcoat: 0, bump: furBump, bumpScale: 4 });
const fabric = (c) => plastic(c, { rough: 0.8, clearcoat: 0, bump: fabricBump, bumpScale: 1.5 });
const stone = (c) => plastic(c, { rough: 0.9, clearcoat: 0, bump: stoneBump, bumpScale: 5 });

function limb(a, b, r, mat, caps = true) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const m = mesh(caps ? G.cap(r, va.distanceTo(vb)) : G.cyl(r, r, va.distanceTo(vb), 32), mat);
  m.position.copy(va.clone().add(vb).multiplyScalar(0.5));
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
  return m;
}
const smile = (y, z, R = 0.1, col = '#7a2323', x = 0) => mesh(G.torus(R, 0.016, Math.PI, 24), matte(col), x, y, z, { rz: Math.PI });
function pv(jx, jy, jz, ...kids) {
  const g = new THREE.Group();
  g.position.set(jx, jy, jz);
  for (const k of kids.flat()) { if (!k) continue; k.position.x -= jx; k.position.y -= jy; k.position.z -= jz; g.add(k); }
  return g;
}
const own = (m) => { m.material = m.material.clone(); return m; };
const pos01 = (x) => 0.5 + 0.5 * x;
const spike = (t, at, w = 0.12) => Math.max(0, 1 - Math.abs(((t - at + 1.5) % 1) - 0.5) / w);
function toy(anim, ...kids) { const root = group(...kids); root.userData.anim = anim; return root; }
// Wind-up key (for clockwork toys); returns a group that spins about z.
function windKey(x, y, z) {
  const k = pv(x, y, z,
    mesh(G.cyl(0.035, 0.035, 0.22), STEEL(), x, y, z - 0.1, { rx: Math.PI / 2 }),
    mesh(G.torus(0.09, 0.03), STEEL(), x - 0.11, y, z - 0.22, { ry: Math.PI / 2 }),
    mesh(G.torus(0.09, 0.03), STEEL(), x + 0.11, y, z - 0.22, { ry: Math.PI / 2 }));
  return k;
}

// ------------------------------------------------------------------ Brawler knight: big gauntlet fists, boxer's guard and one-two punch
function knightFists(t) {
  const ARM = metal('#c3cad2', 0.22);
  // a chunky armored fist: knuckle block, finger ridges, thumb, team-coloured cuff, gold studs
  const fist = (x, y, z) => group(
    mesh(G.box(0.44, 0.38, 0.4, 0.15), ARM, x, y, z),
    ...[-0.135, -0.045, 0.045, 0.135].map((dx) => mesh(G.box(0.085, 0.11, 0.08, 0.035), ARM, x + dx, y + 0.08, z + 0.2)),
    mesh(G.box(0.1, 0.16, 0.2, 0.05), ARM, x + (x > 0 ? -0.24 : 0.24), y - 0.06, z + 0.05),
    mesh(G.cyl(0.2, 0.17, 0.2, 24), plastic(t.main, { rough: 0.5 }), x, y - 0.02, z - 0.27, { rx: Math.PI / 2 }),
    mesh(G.torus(0.19, 0.025, Math.PI * 2, 24), GOLD(), x, y - 0.02, z - 0.18));
  const arm = (s) => pv(s * 0.36, 1.42, 0,
    limb([s * 0.36, 1.42, 0], [s * 0.44, 1.1, 0.18], 0.09, ARM),
    mesh(G.sphere(0.1), ARM, s * 0.44, 1.1, 0.18),
    limb([s * 0.44, 1.1, 0.18], [s * 0.36, 1.3, 0.38], 0.085, ARM),
    fist(s * 0.34, 1.36, 0.66));
  const L = arm(-1), R = arm(1);
  const plume = pv(0, 2.1, 0, ...[0, 1, 2, 3].map((i) => mesh(G.sphere(0.11), fabric(t.main), 0, 2.15 + i * 0.03, -0.05 - i * 0.12, { s: [0.6, 1, 1.2] })));
  const head = pv(0, 1.5, 0,
    mesh(G.cyl(0.25, 0.27, 0.46), ARM, 0, 1.78, 0),
    mesh(G.hemi(0.25), ARM, 0, 2.0, 0),
    mesh(G.box(0.32, 0.04, 0.05, 0.01), gloss('#101418'), 0, 1.84, 0.25),
    mesh(G.box(0.04, 0.2, 0.05, 0.01), gloss('#101418'), 0, 1.72, 0.25),
    mesh(G.torus(0.26, 0.025), GOLD(), 0, 1.58, 0, { rx: Math.PI / 2 }),
    plume);
  const body = group(
    mesh(G.box(0.66, 0.7, 0.44, 0.16), ARM, 0, 1.12, 0),
    mesh(G.box(0.52, 0.58, 0.06, 0.04), fabric(t.main), 0, 1.06, 0.21),
    at(mesh(G.star(0.12, 0.05, 0.02), GOLD()), 0, 1.12, 0.24),
    mesh(G.cyl(0.34, 0.34, 0.1), plastic('#5b3a1f', { rough: 0.6 }), 0, 0.8, 0),
    ...[-1, 1].map((s) => mesh(G.sphere(0.18), ARM, s * 0.38, 1.42, 0, { s: [1, 0.75, 1] })),
    L, R, head);
  return toy((p) => {
    // boxer's bounce in guard, then a left jab and a right cross
    const a = p * Math.PI * 2;
    const jab = spike(p, 0.35, 0.1), cross = spike(p, 0.62, 0.12);
    body.position.y = 0.03 * Math.abs(Math.sin(2 * a));
    body.rotation.y = 0.25 * cross - 0.15 * jab;
    L.rotation.x = -0.9 * jab; L.position.z = 0.25 * jab;
    R.rotation.x = -0.9 * cross; R.position.z = 0.3 * cross;
    head.rotation.y = 0.08 * Math.sin(a) - 0.1 * cross;
    plume.rotation.x = 0.1 * Math.sin(2 * a) + 0.3 * (jab + cross);
  },
  ...[-1, 1].map((s) => limb([s * 0.15, 0.15, 0], [s * 0.16, 0.72, 0], 0.11, ARM)),
  ...[-1, 1].map((s) => mesh(G.box(0.24, 0.12, 0.36, 0.04), DARKMETAL(), s * 0.15, 0.06, 0.05)),
  body);
}

// ------------------------------------------------------------------ Knight: shield guard, then sword thrust
function knight(t) {
  const ARM = metal('#c3cad2', 0.22);
  const sword = group(
    mesh(G.box(0.09, 1.0, 0.03, 0.012), STEEL(), 0, 0.62, 0),
    mesh(G.cone(0.045, 0.14, 4), STEEL(), 0, 1.18, 0, { ry: Math.PI / 4, s: [1, 1, 0.3] }),
    mesh(G.box(0.34, 0.06, 0.07, 0.02), GOLD(), 0, 0.12, 0),
    mesh(G.cyl(0.03, 0.03, 0.2), matte('#4a2d16'), 0, 0.01, 0), mesh(G.sphere(0.05), GOLD(), 0, -0.1, 0));
  sword.position.set(0.55, 0.95, 0.3);
  const swordArm = pv(0.34, 1.42, 0, limb([0.34, 1.42, 0], [0.55, 0.98, 0.25], 0.085, ARM), mesh(G.sphere(0.09), ARM, 0.55, 0.95, 0.3), sword);
  const shield = pv(-0.34, 1.42, 0,
    limb([-0.34, 1.42, 0], [-0.48, 1.05, 0.2], 0.085, ARM),
    at(mesh(G.shape([[-0.3, 0.3], [0.3, 0.3], [0.3, -0.05], [0, -0.42], [-0.3, -0.05]], 0.06, 0.03), plastic(t.main)), -0.52, 1.02, 0.3),
    at(mesh(G.shape([[-0.06, 0.24], [0.06, 0.24], [0.06, -0.3], [-0.06, -0.3]], 0.02, 0.01), GOLD()), -0.52, 1.02, 0.39),
    at(mesh(G.shape([[-0.24, 0.1], [0.24, 0.1], [0.24, 0.0], [-0.24, 0.0]], 0.02, 0.01), GOLD()), -0.52, 1.02, 0.39));
  const plume = pv(0, 2.1, 0, ...[0, 1, 2, 3].map((i) => mesh(G.sphere(0.11), fabric(t.main), 0, 2.15 + i * 0.03, -0.05 - i * 0.12, { s: [0.6, 1, 1.2] })));
  const head = pv(0, 1.5, 0,
    mesh(G.cyl(0.25, 0.27, 0.46), ARM, 0, 1.78, 0),
    mesh(G.hemi(0.25), ARM, 0, 2.0, 0),
    mesh(G.box(0.32, 0.04, 0.05, 0.01), gloss('#101418'), 0, 1.84, 0.25),
    mesh(G.box(0.04, 0.2, 0.05, 0.01), gloss('#101418'), 0, 1.72, 0.25),
    mesh(G.torus(0.26, 0.025), GOLD(), 0, 1.58, 0, { rx: Math.PI / 2 }),
    plume);
  return toy((p) => {
    // guard (shield up, sword drawn back) → quick forward thrust → settle
    const a = p * Math.PI * 2, ease = (x) => x * x * (3 - 2 * x), clamp = (x) => Math.min(1, Math.max(0, x));
    const guard = p < 0.45 ? ease(clamp(p / 0.35)) : 1 - ease(clamp((p - 0.45) / 0.1));
    const thrust = p < 0.45 ? 0 : p < 0.55 ? ease((p - 0.45) / 0.1) : 1 - ease(clamp((p - 0.62) / 0.33));
    swordArm.rotation.x = -0.45 * guard + 1.35 * thrust;
    swordArm.rotation.z = 0.15 * guard;
    shield.rotation.x = -0.55 * guard;
    shield.rotation.z = -0.2 * guard;
    shield.rotation.y = 0.35 * guard;
    head.rotation.y = 0.12 * Math.sin(a) - 0.1 * thrust;
    head.rotation.x = 0.08 * guard;
    plume.rotation.x = 0.1 * Math.sin(2 * a) + 0.35 * thrust;
  },
  ...[-1, 1].map((s) => limb([s * 0.14, 0.15, 0], [s * 0.15, 0.72, 0], 0.1, ARM)),
  ...[-1, 1].map((s) => mesh(G.box(0.22, 0.12, 0.34, 0.04), DARKMETAL(), s * 0.14, 0.06, 0.05)),
  mesh(G.box(0.62, 0.7, 0.42, 0.16), ARM, 0, 1.12, 0),
  mesh(G.box(0.5, 0.58, 0.06, 0.04), fabric(t.main), 0, 1.06, 0.2),
  at(mesh(G.star(0.12, 0.05, 0.02), GOLD()), 0, 1.12, 0.23),
  mesh(G.cyl(0.33, 0.33, 0.1), plastic('#5b3a1f', { rough: 0.6 }), 0, 0.8, 0),
  ...[-1, 1].map((s) => mesh(G.sphere(0.16), ARM, s * 0.36, 1.42, 0, { s: [1, 0.7, 1] })),
  shield, swordArm, head);
}

// ------------------------------------------------------------------ Ninja: spins a throwing star
function ninja(t) {
  const SUIT = fabric('#24262b');
  const star = pv(0.55, 1.05, 0.35, at(mesh(G.star(0.16, 0.05, 0.02, 0.01), STEEL()), 0.55, 1.05, 0.34));
  const arm = pv(0.3, 1.32, 0, limb([0.3, 1.32, 0], [0.52, 1.08, 0.28], 0.08, SUIT), mesh(G.sphere(0.07), SUIT, 0.54, 1.06, 0.31), star);
  const tails = pv(0, 1.9, -0.2, limb([0, 1.9, -0.22], [0.12, 1.65, -0.55], 0.035, fabric(t.main)), limb([0, 1.9, -0.22], [-0.08, 1.6, -0.52], 0.035, fabric(t.main)));
  const head = pv(0, 1.4, 0,
    mesh(G.sphere(0.27), SUIT, 0, 1.72, 0),
    mesh(G.box(0.36, 0.12, 0.1, 0.05), plastic(SKIN), 0, 1.74, 0.21),
    eye(-0.07, 1.74, 0.265, 0.03), eye(0.07, 1.74, 0.265, 0.03),
    mesh(G.box(0.06, 0.014, 0.02, 0.006), matte('#111'), -0.07, 1.79, 0.268, { rz: -0.3 }), mesh(G.box(0.06, 0.014, 0.02, 0.006), matte('#111'), 0.07, 1.79, 0.268, { rz: 0.3 }),
    mesh(G.torus(0.27, 0.035), fabric(t.main), 0, 1.86, 0, { rx: Math.PI / 2 + 0.1 }),
    tails);
  const body = pv(0, 0, 0,
    ...[-1, 1].map((s) => limb([s * 0.18, 0.12, 0.05], [s * 0.15, 0.7, 0], 0.09, SUIT)),
    ...[-1, 1].map((s) => mesh(G.box(0.18, 0.1, 0.3, 0.04), matte('#141518'), s * 0.18, 0.05, 0.08)),
    mesh(G.cyl(0.24, 0.28, 0.62), SUIT, 0, 1.06, 0),
    mesh(G.cyl(0.29, 0.29, 0.1), fabric(t.main), 0, 0.86, 0),
    mesh(G.box(0.12, 0.2, 0.03, 0.01), fabric(t.main), 0.12, 0.74, 0.27, { rz: 0.3 }),
    mesh(G.box(0.62, 0.06, 0.06, 0.02), metal('#3a3d44', 0.4), 0, 1.15, -0.28, { rz: 0.8 }),
    limb([-0.3, 1.32, 0], [-0.32, 0.95, 0.12], 0.08, SUIT), mesh(G.sphere(0.07), SUIT, -0.32, 0.92, 0.14),
    arm, head);
  return toy((p) => {
    const a = p * Math.PI * 2;
    body.position.y = -0.05 * pos01(Math.cos(2 * a));
    star.rotation.z = -4 * a;
    arm.rotation.x = -0.2 * Math.sin(a);
    head.rotation.y = 0.3 * Math.sin(a);
    tails.rotation.y = 0.4 * Math.sin(2 * a);
  }, body);
}

// ------------------------------------------------------------------ Wizard: staff orb pulses
function wizard(t) {
  const ROBE = fabric(t.main);
  const orb = own(mesh(G.sphere(0.13), glow(t.light, 2), 0.5, 2.0, 0.12));
  const staff = pv(0.46, 1.1, 0.12, mesh(G.cyl(0.035, 0.04, 1.9), matte('#6b4423'), 0.46, 1.0, 0.12), mesh(G.torus(0.14, 0.025), GOLD(), 0.5, 2.0, 0.12), orb);
  const hat = pv(0, 1.9, 0,
    mesh(G.cyl(0.42, 0.42, 0.04), ROBE, 0, 1.9, 0),
    mesh(G.cone(0.26, 0.7), ROBE, 0, 2.27, -0.04, { rx: -0.15 }),
    ...[[0.1, 2.12, 0.2], [-0.12, 2.25, 0.14], [0.03, 2.42, 0.08]].map(([x, y, z]) => at(mesh(G.star(0.05, 0.02, 0.01, 0.005), GOLD()), x, y, z)));
  const head = pv(0, 1.4, 0,
    mesh(G.sphere(0.25), plastic(SKIN, { rough: 0.4 }), 0, 1.68, 0),
    eye(-0.08, 1.73, 0.22, 0.032), eye(0.08, 1.73, 0.22, 0.032),
    mesh(G.sphere(0.05), plastic('#e9a98a'), 0, 1.66, 0.25),
    mesh(G.cone(0.2, 0.55), plastic('#f4f1ea', { rough: 0.9, clearcoat: 0 }), 0, 1.32, 0.14, { rx: Math.PI + 0.25 }),
    ...[-1, 1].map((s) => mesh(G.box(0.09, 0.03, 0.03, 0.01), plastic('#f4f1ea'), s * 0.08, 1.79, 0.22, { rz: s * -0.2 })),
    hat);
  return toy((p) => {
    const a = p * Math.PI * 2;
    orb.material.emissiveIntensity = 1.2 + 3 * pos01(Math.sin(2 * a));
    orb.scale.setScalar(1 + 0.15 * Math.sin(2 * a));
    staff.rotation.z = 0.08 * Math.sin(a);
    hat.rotation.z = 0.08 * Math.sin(a + 0.8);
    head.rotation.y = 0.18 * Math.sin(a);
  },
  mesh(G.lathe([[0, 0], [0.46, 0], [0.44, 0.08], [0.32, 0.8], [0.25, 1.45], [0, 1.5]]), ROBE, 0, 0, 0),
  mesh(G.torus(0.45, 0.03), GOLD(), 0, 0.04, 0, { rx: Math.PI / 2 }),
  mesh(G.cyl(0.3, 0.3, 0.07), fabric(t.dark), 0, 0.95, 0),
  limb([-0.25, 1.35, 0], [-0.4, 0.95, 0.16], 0.09, ROBE), mesh(G.sphere(0.07), plastic(SKIN), -0.42, 0.9, 0.18),
  limb([0.25, 1.35, 0], [0.42, 1.12, 0.15], 0.09, ROBE), mesh(G.sphere(0.07), plastic(SKIN), 0.45, 1.1, 0.14),
  staff, head);
}

// ------------------------------------------------------------------ Stone Golem: heavy stomp, glowing runes
function golem(t) {
  const S = stone('#8d8a83'), S2 = stone('#77746d');
  const runes = [[0, 1.2, 0.36], [-0.14, 1.05, 0.36], [0.14, 1.05, 0.36]].map(([x, y, z]) => own(mesh(G.box(0.08, 0.08, 0.02, 0.01), glow(t.light, 2), x, y, z, { rz: Math.PI / 4 })));
  const eyes = [-1, 1].map((s) => own(mesh(G.sphere(0.045), glow(t.light, 3), s * 0.1, 1.82, 0.22)));
  const armL = pv(-0.52, 1.4, 0, mesh(G.box(0.28, 0.5, 0.3, 0.1), S2, -0.58, 1.15, 0), mesh(G.box(0.34, 0.34, 0.36, 0.12), S, -0.6, 0.75, 0.05));
  const armR = pv(0.52, 1.4, 0, mesh(G.box(0.28, 0.5, 0.3, 0.1), S2, 0.58, 1.15, 0), mesh(G.box(0.34, 0.34, 0.36, 0.12), S, 0.6, 0.75, 0.05));
  const head = pv(0, 1.62, 0, mesh(G.box(0.4, 0.34, 0.36, 0.12), S, 0, 1.8, 0.02), ...eyes,
    mesh(G.box(0.42, 0.06, 0.1, 0.03), S2, 0, 1.9, 0.18), mesh(G.cone(0.07, 0.15, 5), plastic(t.main), 0, 2.03, 0));
  const body = pv(0, 0, 0,
    mesh(G.box(0.82, 0.78, 0.62, 0.2), S, 0, 1.2, 0), ...runes,
    mesh(G.box(0.5, 0.24, 0.5, 0.1), S2, 0, 0.75, 0),
    mesh(G.box(0.9, 0.1, 0.1, 0.04), plastic(t.main), 0, 1.5, 0.28, { rz: 0.12 }),
    ...[[-0.25, 1.5, 0.3], [0.3, 1.0, 0.3], [-0.3, 0.95, 0.3]].map(([x, y, z]) => mesh(G.sphere(0.06), plastic('#5f8a3c', { rough: 0.95, clearcoat: 0 }), x, y, z, { s: [1.4, 0.6, 0.5] })),
    armL, armR, head);
  return toy((p) => {
    const a = p * Math.PI * 2, st = spike(p, 0.5, 0.15);
    body.position.y = 0.06 * Math.sin(Math.PI * p) - 0.03 * st;
    body.rotation.z = 0.06 * Math.sin(a);
    armL.rotation.x = 0.3 * Math.sin(a); armR.rotation.x = -0.3 * Math.sin(a);
    head.rotation.y = 0.15 * Math.sin(a);
    const g = 1 + 3 * pos01(Math.sin(2 * a));
    runes.forEach((r) => { r.material.emissiveIntensity = g; });
    eyes.forEach((e) => { e.material.emissiveIntensity = g + 1; });
  },
  ...[-1, 1].map((s) => mesh(G.box(0.3, 0.6, 0.34, 0.1), S2, s * 0.2, 0.3, 0.02)), body);
}

// ------------------------------------------------------------------ Wind-up Kraken: tentacles wave, key turns
function kraken(t) {
  const SK = plastic(t.main, { rough: 0.3 }), LT = plastic(t.light, { rough: 0.35 });
  const tentacles = [];
  for (let i = 0; i < 8; i++) {
    const a0 = i / 8 * Math.PI * 2 + Math.PI / 8;
    const pts = [];
    for (let k = 0; k <= 8; k++) { const r = 0.3 + k * 0.08, y = 0.55 - k * 0.06 + (k > 6 ? (k - 6) * 0.08 : 0); pts.push([Math.cos(a0) * r, Math.max(0.08, y), Math.sin(a0) * r]); }
    const g = pv(Math.cos(a0) * 0.3, 0.55, Math.sin(a0) * 0.3, mesh(G.tube(pts, 0.07, false, 60), SK),
      ...[2, 4, 6].map((k) => mesh(G.sphere(0.03), LT, pts[k][0], pts[k][1] - 0.06, pts[k][2])));
    g.userData.a0 = a0; tentacles.push(g);
  }
  const key = windKey(0, 1.25, -0.5);
  const head = pv(0, 0.6, 0,
    mesh(G.sphere(0.55), SK, 0, 1.22, -0.05, { s: [1, 1.15, 1] }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.15), plastic('#fbf8f2'), s * 0.2, 1.1, 0.43)),
    ...[-1, 1].map((s) => eye(s * 0.2, 1.1, 0.56, 0.07)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.025), plastic('#fff'), s * 0.2 + 0.03, 1.14, 0.62)),
    smile(0.88, 0.47, 0.08, '#4a1420'),
    ...[[0.2, 1.55, 0.35], [-0.25, 1.45, 0.4], [0.05, 1.7, 0.28]].map(([x, y, z]) => mesh(G.sphere(0.05), LT, x, y, z, { s: [1, 1, 0.4] })),
    key);
  return toy((p) => {
    const a = p * Math.PI * 2;
    tentacles.forEach((g, i) => { g.rotation.y = 0.18 * Math.sin(a + i * 0.8); g.rotation.z = 0.12 * Math.sin(2 * a + i); });
    head.position.y = 0.6 + 0.05 * Math.sin(2 * a);
    head.rotation.z = 0.06 * Math.sin(a);
    key.rotation.z = -a;
  }, tentacles, head);
}

// ------------------------------------------------------------------ Penguin: waddle and flap
function penguin(t) {
  const BLK = plastic('#1d2230', { rough: 0.35 }), WH = plastic('#f6f4ef', { rough: 0.4 }), OR = plastic('#f39a1e');
  const wings = [-1, 1].map((s) => pv(s * 0.42, 1.25, 0, mesh(G.sphere(0.2), BLK, s * 0.5, 0.95, 0, { s: [0.35, 1.3, 0.7], rz: s * 0.2 })));
  const scarfEnd = pv(0.2, 1.42, 0.3, mesh(G.box(0.14, 0.34, 0.05, 0.03), fabric(t.main), 0.22, 1.25, 0.34, { rz: 0.15 }));
  const body = pv(0, 0, 0,
    mesh(G.sphere(0.5), BLK, 0, 0.95, 0, { s: [1, 1.35, 0.92] }),
    mesh(G.sphere(0.42), WH, 0, 0.9, 0.12, { s: [0.95, 1.3, 0.8] }),
    mesh(G.sphere(0.36), BLK, 0, 1.72, 0),
    mesh(G.sphere(0.24), WH, 0, 1.66, 0.18, { s: [1.1, 0.9, 0.6] }),
    ...[-1, 1].map((s) => eye(s * 0.11, 1.78, 0.31, 0.05)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.02), plastic('#fff'), s * 0.11 + 0.02, 1.8, 0.355)),
    mesh(G.cone(0.08, 0.2), OR, 0, 1.66, 0.4, { rx: Math.PI / 2 }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.05), matte('#ff9aa8'), s * 0.2, 1.62, 0.28, { s: [1, 0.6, 0.4] })),
    mesh(G.torus(0.3, 0.08), fabric(t.main), 0, 1.44, 0.02, { rx: Math.PI / 2 }),
    scarfEnd,
    mesh(G.hemi(0.3), fabric(t.light), 0, 1.88, 0, { s: [1, 0.8, 1] }), mesh(G.sphere(0.1), fabric('#fbf8f2'), 0, 2.15, 0),
    ...wings);
  return toy((p) => {
    const a = p * Math.PI * 2;
    body.rotation.z = 0.14 * Math.sin(2 * a);
    body.position.y = 0.04 * Math.abs(Math.sin(2 * a));
    wings[0].rotation.z = -0.3 - 0.4 * pos01(Math.sin(4 * a));
    wings[1].rotation.z = 0.3 + 0.4 * pos01(Math.sin(4 * a + 1));
    scarfEnd.rotation.z = 0.2 * Math.sin(2 * a + 1);
  },
  ...[-1, 1].map((s) => mesh(G.sphere(0.14), OR, s * 0.18, 0.06, 0.18, { s: [1, 0.35, 1.4] })), body);
}

// ------------------------------------------------------------------ Snowman: twig-arm wave, hat tip
function snowman(t) {
  const SN = plastic('#fbfcff', { rough: 0.7, clearcoat: 0.1, bump: stoneBump, bumpScale: 0.6 });
  const TW = matte('#5b3a1f');
  const wave = pv(0.35, 1.25, 0, limb([0.35, 1.25, 0], [0.72, 1.6, 0.05], 0.025, TW), limb([0.62, 1.5, 0.04], [0.66, 1.68, 0.05], 0.018, TW));
  const hat = pv(0, 1.98, 0, mesh(G.cyl(0.3, 0.3, 0.04), gloss('#16181c'), 0, 1.98, 0), mesh(G.cyl(0.2, 0.2, 0.36), gloss('#16181c'), 0, 2.17, 0), mesh(G.cyl(0.205, 0.205, 0.08), plastic(t.main), 0, 2.05, 0));
  const head = pv(0, 1.5, 0,
    mesh(G.sphere(0.3), SN, 0, 1.75, 0),
    ...[-1, 1].map((s) => mesh(G.sphere(0.035), gloss('#16181c'), s * 0.1, 1.82, 0.27)),
    mesh(G.cone(0.05, 0.3), plastic('#f08a24'), 0, 1.74, 0.42, { rx: Math.PI / 2 }),
    ...[-2, -1, 0, 1, 2].map((i) => mesh(G.sphere(0.022), gloss('#16181c'), i * 0.06, 1.63 + Math.abs(i) * 0.02, 0.27)),
    hat);
  return toy((p) => {
    const a = p * Math.PI * 2;
    wave.rotation.z = 0.35 * Math.sin(3 * a);
    head.rotation.z = 0.08 * Math.sin(a);
    hat.rotation.z = 0.12 * Math.max(0, Math.sin(a));
  },
  mesh(G.sphere(0.5), SN, 0, 0.45, 0),
  mesh(G.sphere(0.38), SN, 0, 1.12, 0),
  ...[0.95, 1.12, 1.29].map((y) => mesh(G.sphere(0.04), gloss('#16181c'), 0, y, 0.37)),
  mesh(G.torus(0.27, 0.07), fabric(t.main), 0, 1.44, 0.02, { rx: Math.PI / 2 }),
  mesh(G.box(0.14, 0.36, 0.05, 0.03), fabric(t.main), -0.18, 1.26, 0.28, { rz: -0.2 }),
  limb([-0.35, 1.25, 0], [-0.7, 1.05, 0.05], 0.025, TW),
  wave, head);
}

// ------------------------------------------------------------------ Wind-up Mouse: scurries, key turns
function mouse(t) {
  const GR = fabric('#a9a7a3'), PK = plastic('#f4a7b5', { rough: 0.5 });
  const key = windKey(0, 0.75, -0.42);
  const tailPts = [[0, 0.35, -0.55], [0.15, 0.3, -0.8], [0.05, 0.45, -1.0], [-0.12, 0.6, -0.95]];
  const tail = pv(0, 0.35, -0.55, mesh(G.tube(tailPts, 0.025), PK));
  const wheels = [-1, 1].flatMap((s) => [-0.25, 0.25].map((z) => mesh(G.cyl(0.1, 0.1, 0.05), plastic(t.dark), s * 0.33, 0.1, z, { rz: Math.PI / 2 })));
  const head = pv(0, 0.75, 0.35,
    mesh(G.sphere(0.32), GR, 0, 0.82, 0.48, { s: [1, 0.95, 1.1] }),
    mesh(G.cone(0.2, 0.36), GR, 0, 0.76, 0.78, { rx: Math.PI / 2 }),
    mesh(G.sphere(0.06), gloss('#2b1a1d'), 0, 0.76, 0.97),
    ...[-1, 1].map((s) => eye(s * 0.13, 0.92, 0.74, 0.05)),
    ...[-1, 1].map((s) => mesh(G.cyl(0.2, 0.2, 0.04), GR, s * 0.26, 1.15, 0.38, { rx: Math.PI / 2 - 0.2 })),
    ...[-1, 1].map((s) => mesh(G.cyl(0.13, 0.13, 0.02), PK, s * 0.26, 1.15, 0.405, { rx: Math.PI / 2 - 0.2 })),
    ...[-1, 1].flatMap((s) => [-0.04, 0.04].map((dy) => limb([s * 0.08, 0.76 + dy, 0.92], [s * 0.32, 0.8 + dy * 2, 0.95], 0.006, matte('#333')))));
  const body = pv(0, 0, 0,
    mesh(G.sphere(0.48), GR, 0, 0.6, -0.05, { s: [0.85, 0.8, 1.2] }),
    mesh(G.box(0.62, 0.12, 0.9, 0.05), plastic(t.main), 0, 0.2, -0.02),
    mesh(G.torus(0.38, 0.05), fabric(t.main), 0, 0.62, 0.0, { rx: Math.PI / 2, s: [1, 1.3, 1] }),
    key, tail, head);
  const root = toy((p) => {
    const a = p * Math.PI * 2;
    body.position.y = 0.03 * Math.abs(Math.sin(4 * a));
    body.rotation.y = 0.2 * Math.sin(a);
    head.rotation.x = 0.1 * Math.sin(4 * a);
    tail.rotation.y = 0.4 * Math.sin(2 * a);
    key.rotation.z = -a;
    wheels.forEach((w) => { w.rotation.x = 4 * a; });
  }, group(wheels, body));
  root.children[0].scale.setScalar(1.3);
  return root;
}

// ------------------------------------------------------------------ Frog: hop with a crown
function frog(t) {
  const GN = plastic('#4fb043', { rough: 0.3 }), BL = plastic('#c9ef9a', { rough: 0.35 });
  const tongue = pv(0, 0.95, 0.5, mesh(G.cap(0.04, 0.4), plastic('#ef6f8a'), 0, 0.95, 0.75, { rx: Math.PI / 2 }));
  const body = pv(0, 0, 0,
    mesh(G.sphere(0.6), GN, 0, 0.75, 0, { s: [1, 0.85, 0.95] }),
    mesh(G.sphere(0.45), BL, 0, 0.66, 0.24, { s: [1, 0.8, 0.6] }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.2), GN, s * 0.28, 1.28, 0.12)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.15), plastic('#fbf8f2'), s * 0.28, 1.31, 0.2)),
    ...[-1, 1].map((s) => eye(s * 0.28, 1.33, 0.33, 0.07)),
    mesh(G.torus(0.25, 0.02, Math.PI, 24), matte('#2d5a26'), 0, 0.98, 0.5, { rz: Math.PI, s: [1, 0.6, 1] }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.06), matte('#ff9aa8'), s * 0.36, 0.95, 0.44, { s: [1, 0.6, 0.4] })),
    tongue,
    mesh(G.cyl(0.2, 0.18, 0.16, 5), GOLD(), 0, 1.52, -0.05),
    ...[0, 1, 2, 3, 4].map((i) => { const a = i / 5 * Math.PI * 2; return mesh(G.sphere(0.035), glow(t.main, 1), Math.sin(a) * 0.2, 1.62, Math.cos(a) * 0.2 - 0.05); }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.12), GN, s * 0.3, 0.3, 0.45, { s: [1.2, 0.5, 1.3] })));
  const legs = [-1, 1].map((s) => pv(s * 0.45, 0.4, -0.1, mesh(G.sphere(0.25), GN, s * 0.48, 0.32, -0.1, { s: [0.8, 0.7, 1.4] }), mesh(G.sphere(0.16), GN, s * 0.55, 0.06, 0.2, { s: [1.3, 0.35, 1.5] })));
  return toy((p) => {
    const h = Math.max(0, Math.sin(Math.PI * Math.min(1, p / 0.5)));
    body.position.y = 0.4 * h;
    body.rotation.x = -0.15 * h;
    legs.forEach((l) => { l.position.y = 0.4 + 0.25 * h; l.rotation.x = 0.5 * h; });
    tongue.scale.set(1, 1, Math.max(0.001, spike(p, 0.75, 0.1)));
  }, legs, body);
}

// ------------------------------------------------------------------ Ghost: floats with a lantern
function ghost(t) {
  const SH = plastic('#f7f7fb', { rough: 0.5, clearcoat: 0.2 });
  const hem = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; hem.push(mesh(G.sphere(0.13), SH, Math.sin(a) * 0.42, 0.55, Math.cos(a) * 0.42)); }
  const flame = own(mesh(G.sphere(0.07), glow('#ffd27a', 3), 0.56, 0.98, 0.3));
  const lantern = pv(0.5, 1.3, 0.25,
    mesh(G.cyl(0.11, 0.11, 0.22, 6), plastic(t.light, { opacity: 0.55, rough: 0.1 }), 0.56, 0.98, 0.3), flame,
    mesh(G.cyl(0.13, 0.13, 0.04, 6), plastic(t.dark), 0.56, 1.1, 0.3), mesh(G.cyl(0.13, 0.13, 0.04, 6), plastic(t.dark), 0.56, 0.86, 0.3),
    mesh(G.torus(0.06, 0.012), DARKMETAL(), 0.56, 1.17, 0.3));
  const body = pv(0, 0, 0,
    mesh(G.lathe([[0, 2.0], [0.2, 1.98], [0.36, 1.85], [0.45, 1.55], [0.48, 1.1], [0.52, 0.68], [0.45, 0.6], [0, 0.6]].reverse()), SH, 0, 0, 0),
    ...hem,
    ...[-1, 1].map((s) => mesh(G.sphere(0.07), gloss('#16181c'), s * 0.13, 1.6, 0.4, { s: [0.8, 1.2, 0.5] })),
    mesh(G.sphere(0.07), gloss('#16181c'), 0, 1.38, 0.44, { s: [1, 1.2, 0.4] }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.06), matte('#ffb3c0'), s * 0.25, 1.46, 0.38, { s: [1, 0.6, 0.4] })),
    mesh(G.box(0.12, 0.1, 0.06, 0.03), plastic(t.main), 0, 1.2, 0.46),
    ...[-1, 1].map((s) => mesh(G.cone(0.08, 0.16), plastic(t.main), s * 0.1, 1.2, 0.46, { rz: s * Math.PI / 2 })),
    limb([0.42, 1.3, 0], [0.55, 1.2, 0.25], 0.08, SH), limb([-0.42, 1.3, 0], [-0.6, 1.4, 0.15], 0.08, SH),
    lantern);
  return toy((p) => {
    const a = p * Math.PI * 2;
    body.position.y = 0.15 + 0.12 * Math.sin(a);
    body.rotation.z = 0.06 * Math.sin(a + 1);
    hem.forEach((h, i) => { h.position.y = 0.55 + 0.05 * Math.sin(2 * a + i); });
    lantern.rotation.z = 0.2 * Math.sin(2 * a);
    flame.material.emissiveIntensity = 2.5 + 1.5 * Math.sin(6 * a);
  }, body);
}

// ------------------------------------------------------------------ Nesting Doll: wobble
function nestingDoll(t) {
  const PT = plastic(t.main, { rough: 0.2, clearcoat: 1 });
  const doll = pv(0, 0, 0,
    mesh(G.lathe([[0, 0], [0.48, 0], [0.55, 0.3], [0.52, 0.75], [0.36, 1.1], [0.38, 1.3], [0.45, 1.6], [0.38, 1.95], [0.2, 2.12], [0, 2.15]]), PT, 0, 0, 0),
    mesh(G.sphere(0.3), plastic('#fbe9d6', { rough: 0.3 }), 0, 1.58, 0.34, { s: [1, 1, 0.45] }),
    mesh(G.hemi(0.31), plastic('#6b3e1f'), 0, 1.66, 0.33, { s: [1, 0.6, 0.45] }),
    ...[-1, 1].map((s) => eye(s * 0.1, 1.6, 0.47, 0.035)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.06), matte('#ff7a8a'), s * 0.17, 1.48, 0.45, { s: [1, 1, 0.3] })),
    smile(1.45, 0.475, 0.05, '#b3202a'),
    mesh(G.sphere(0.36), plastic('#fbf3e4', { rough: 0.3 }), 0, 0.62, 0.36, { s: [1, 1.1, 0.5] }),
    ...[[0, 0.75], [-0.13, 0.55], [0.13, 0.55]].map(([x, y]) => mesh(G.sphere(0.08), plastic(t.dark), x, y, 0.52, { s: [1, 1, 0.4] })),
    ...[[0, 0.75], [-0.13, 0.55], [0.13, 0.55]].map(([x, y]) => mesh(G.sphere(0.035), GOLD(), x, y, 0.55)),
    mesh(G.torus(0.5, 0.025), GOLD(), 0, 1.0, 0, { rx: Math.PI / 2, s: [0.82, 0.82, 1] }),
    mesh(G.torus(0.54, 0.025), GOLD(), 0, 0.15, 0, { rx: Math.PI / 2 }));
  return toy((p) => {
    const a = p * Math.PI * 2;
    doll.rotation.z = 0.14 * Math.sin(a) * pos01(Math.cos(a));
    doll.rotation.x = 0.08 * Math.sin(2 * a);
  }, doll);
}

// ------------------------------------------------------------------ Mech Walker: marches in place
function mech(t) {
  const H = plastic(t.main, { rough: 0.3 }), D = DARKMETAL();
  const leg = (s) => pv(s * 0.3, 0.95, 0,
    mesh(G.box(0.16, 0.45, 0.2, 0.05), D, s * 0.3, 0.7, 0.05, { rx: -0.3 }),
    mesh(G.box(0.14, 0.42, 0.18, 0.05), H, s * 0.3, 0.3, 0.0, { rx: 0.2 }),
    mesh(G.box(0.3, 0.08, 0.42, 0.03), D, s * 0.3, 0.05, 0.05),
    mesh(G.sphere(0.1), STEEL(), s * 0.3, 0.5, 0.1));
  const L = leg(-1), R = leg(1);
  const glass = own(mesh(G.sphere(0.22), plastic(t.light, { opacity: 0.6, rough: 0.05 }), 0, 1.38, 0.3, { s: [1.2, 0.8, 0.6] }));
  const cannon = pv(0.5, 1.2, 0, mesh(G.cyl(0.07, 0.08, 0.5), D, 0.55, 1.15, 0.25, { rx: Math.PI / 2 }), mesh(G.box(0.18, 0.2, 0.3, 0.05), H, 0.52, 1.18, 0));
  const pod = pv(-0.5, 1.2, 0, mesh(G.box(0.24, 0.26, 0.34, 0.06), H, -0.55, 1.25, 0), ...[[-0.06, 0.06], [0.06, 0.06], [-0.06, -0.06], [0.06, -0.06]].map(([dx, dy]) => mesh(G.cyl(0.035, 0.035, 0.04), glow('#ffcf5a', 1.5), -0.55 + dx, 1.25 + dy, 0.18, { rx: Math.PI / 2 })));
  const top = pv(0, 1.0, 0,
    mesh(G.box(0.86, 0.5, 0.66, 0.16), H, 0, 1.3, 0),
    mesh(G.box(0.7, 0.12, 0.5, 0.05), D, 0, 1.03, 0),
    glass, mesh(G.sphere(0.09), plastic(SKIN), 0, 1.36, 0.28), eye(-0.03, 1.38, 0.36, 0.015), eye(0.03, 1.38, 0.36, 0.015),
    mesh(G.cyl(0.012, 0.012, 0.35), STEEL(), -0.28, 1.7, -0.2), mesh(G.sphere(0.035), glow('#ff5c7a'), -0.28, 1.88, -0.2),
    ...[-1, 1].map((s) => at(mesh(G.star(0.07, 0.03, 0.01, 0.005), GOLD()), s * 0.3, 1.38, 0.33)),
    cannon, pod);
  return toy((p) => {
    const a = p * Math.PI * 2;
    L.rotation.x = 0.35 * Math.sin(a); R.rotation.x = -0.35 * Math.sin(a);
    L.position.y = 0.95 + 0.06 * Math.max(0, Math.sin(a)); R.position.y = 0.95 + 0.06 * Math.max(0, -Math.sin(a));
    top.position.y = 1.0 + 0.05 * Math.abs(Math.cos(a));
    top.rotation.z = 0.05 * Math.sin(a);
    cannon.rotation.x = -0.15 * Math.sin(2 * a);
  }, L, R, top);
}

// ------------------------------------------------------------------ Toy Rocket: hovers on a flame
function rocket(t) {
  const W = plastic('#f4f5f7', { rough: 0.2 });
  const flame = own(mesh(G.cone(0.16, 0.5), glow('#ffb347', 3), 0, 0.15, 0, { rx: Math.PI }));
  const core = own(mesh(G.cone(0.08, 0.3), glow('#fff2b0', 4), 0, 0.2, 0, { rx: Math.PI }));
  const ship = pv(0, 0.4, 0,
    mesh(G.lathe([[0, 0.45], [0.24, 0.45], [0.33, 0.7], [0.36, 1.2], [0.3, 1.65], [0.16, 1.95], [0, 2.1]]), W, 0, 0, 0),
    mesh(G.cone(0.21, 0.4), plastic(t.main), 0, 1.92, 0),
    mesh(G.cyl(0.16, 0.26, 0.15), DARKMETAL(), 0, 0.4, 0),
    mesh(G.torus(0.36, 0.035), plastic(t.main), 0, 1.15, 0, { rx: Math.PI / 2 }),
    mesh(G.cyl(0.14, 0.14, 0.05), GOLD(), 0, 1.38, 0.31, { rx: Math.PI / 2 }),
    mesh(G.cyl(0.11, 0.11, 0.06), plastic(t.light, { rough: 0.05, clearcoat: 1 }), 0, 1.38, 0.33, { rx: Math.PI / 2 }),
    ...[0, 1, 2].map((i) => { const a = i / 3 * Math.PI * 2; return at(mesh(G.shape([[0, 0], [0.32, -0.2], [0.32, -0.42], [0, -0.05]], 0.05, 0.02), plastic(t.main)), Math.sin(a) * 0.3, 0.9, Math.cos(a) * 0.3, { ry: a - Math.PI / 2 }); }),
    at(mesh(G.star(0.08, 0.035, 0.02), GOLD()), 0, 0.85, 0.34),
    flame, core);
  return toy((p) => {
    const a = p * Math.PI * 2;
    ship.position.y = 0.4 + 0.12 * Math.sin(a);
    ship.rotation.z = 0.06 * Math.sin(a + 1);
    ship.rotation.y = 0.3 * Math.sin(a);
    flame.scale.set(1, 1 + 0.35 * Math.sin(8 * a), 1);
    core.scale.set(1, 1 + 0.3 * Math.sin(8 * a + 1), 1);
  }, ship);
}

// ------------------------------------------------------------------ Spinning Top: spins and precesses
function top(t) {
  const stripes = [t.main, '#f6f2e8', t.dark, '#f6f2e8', t.main];
  const body = new THREE.Group();
  const prof = [[0, 0.05], [0.1, 0.15], [0.55, 0.75], [0.62, 0.95], [0.5, 1.15], [0.18, 1.3], [0.12, 1.35]];
  for (let i = 0; i < 5; i++) {
    const seg = mesh(G.lathe(prof, 64), plastic(stripes[i], { rough: 0.15, clearcoat: 1 }));
    seg.geometry = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 12, i / 5 * Math.PI * 2, Math.PI * 2 / 5);
    body.add(seg);
  }
  body.add(mesh(G.cyl(0.07, 0.07, 0.6), matte('#6b4423'), 0, 1.6, 0), mesh(G.sphere(0.11), plastic(t.main), 0, 1.92, 0),
    mesh(G.torus(0.6, 0.035), GOLD(), 0, 0.95, 0, { rx: Math.PI / 2 }), mesh(G.cone(0.05, 0.12), STEEL(), 0, 0.04, 0, { rx: Math.PI }));
  const tilt = new THREE.Group(); tilt.add(body);
  return toy((p) => {
    const a = p * Math.PI * 2;
    body.rotation.y = -5 * a;
    tilt.rotation.z = 0.12 * Math.cos(a); tilt.rotation.x = 0.12 * Math.sin(a);
    tilt.position.x = 0.04 * Math.cos(a);
  }, tilt);
}

// ------------------------------------------------------------------ Toy Guard: marches and shoulders a pike
function guard(t) {
  const COAT = plastic(t.main, { rough: 0.3 }), WH = plastic('#f6f3ec', { rough: 0.35 }), BK = gloss('#15171b');
  const leg = (s) => pv(s * 0.13, 0.78, 0, limb([s * 0.13, 0.78, 0], [s * 0.13, 0.2, 0], 0.09, gloss('#20232a')), mesh(G.box(0.18, 0.12, 0.3, 0.05), BK, s * 0.13, 0.07, 0.05));
  const L = leg(-1), R = leg(1);
  const pike = group(
    mesh(G.cyl(0.025, 0.025, 1.7), matte('#7a4a26'), 0, 0.5, 0),
    mesh(G.cone(0.06, 0.2, 4), STEEL(), 0, 1.43, 0),
    mesh(G.box(0.16, 0.03, 0.03, 0.01), GOLD(), 0, 1.3, 0));
  pike.position.set(0.38, 0.95, 0.12);
  const pikeArm = pv(0.3, 1.36, 0, limb([0.3, 1.36, 0], [0.38, 1.0, 0.1], 0.075, COAT), mesh(G.sphere(0.07), WH, 0.38, 0.95, 0.12), pike);
  const swing = pv(-0.3, 1.36, 0, limb([-0.3, 1.36, 0], [-0.36, 0.98, 0.04], 0.075, COAT), mesh(G.sphere(0.07), WH, -0.37, 0.92, 0.05));
  const head = pv(0, 1.42, 0,
    mesh(G.sphere(0.22), plastic(SKIN, { rough: 0.4 }), 0, 1.6, 0),
    eye(-0.075, 1.63, 0.2, 0.03), eye(0.075, 1.63, 0.2, 0.03),
    ...[-1, 1].map((s) => mesh(G.sphere(0.045), matte('#ff8f8f'), s * 0.13, 1.54, 0.17, { s: [1, 0.6, 0.4] })),
    mesh(G.box(0.16, 0.035, 0.03, 0.015), matte('#5a3a1e'), 0, 1.535, 0.21),
    mesh(G.cyl(0.21, 0.23, 0.62, 48), fur('#17181c'), 0, 1.98, -0.01),
    mesh(G.hemi(0.21), fur('#17181c'), 0, 2.29, -0.01),
    mesh(G.torus(0.2, 0.012, Math.PI, 24), GOLD(), 0, 1.66, 0.0, { rz: Math.PI, rx: 0.2 }),
    at(mesh(G.star(0.07, 0.03, 0.02, 0.008), GOLD()), 0, 1.9, 0.22));
  return toy((p) => {
    const a = p * Math.PI * 2, st = Math.sin(a);
    L.rotation.x = 0.45 * st; R.rotation.x = -0.45 * st;
    swing.rotation.x = -0.4 * st;
    pikeArm.rotation.x = 0.08 * st;
    head.rotation.z = 0.04 * Math.sin(2 * a);
  },
  L, R,
  mesh(G.cyl(0.26, 0.28, 0.62), COAT, 0, 1.07, 0),
  mesh(G.cyl(0.29, 0.29, 0.08), WH, 0, 0.84, 0),
  mesh(G.box(0.1, 0.07, 0.03, 0.015), GOLD(), 0, 0.84, 0.29),
  mesh(G.box(0.05, 0.62, 0.02, 0.01), WH, -0.1, 1.07, 0.26, { rz: 0.5 }),
  mesh(G.box(0.05, 0.62, 0.02, 0.01), WH, 0.1, 1.07, 0.26, { rz: -0.5 }),
  ...[0.95, 1.08, 1.21].map((y) => mesh(G.sphere(0.025), GOLD(), 0, y, 0.275)),
  ...[-1, 1].map((s) => mesh(G.box(0.18, 0.05, 0.2, 0.02), GOLD(), s * 0.28, 1.37, 0)),
  ...[-1, 1].flatMap((s) => [...Array(5)].map((_, i) => mesh(G.cyl(0.01, 0.01, 0.08, 6), GOLD(), s * (0.2 + i * 0.03), 1.32, 0.08))),
  pikeArm, swing, head);
}

// ------------------------------------------------------------------ Commando: scouts with binoculars
function commando(t) {
  const FAT = fabric('#6f7a4a'), DK = fabric('#4d5634'), BOOT = gloss('#2a2218');
  // chunky orange toy flare pistol: fat barrel with a wide bore, short body, grip and trigger guard
  const ORANGE = plastic('#26282d', { rough: 0.35, clearcoat: 0.4 }); // black pistol
  const flare = group(
    mesh(G.cyl(0.055, 0.055, 0.3, 24), ORANGE, 0, 0.02, 0.13, { rx: Math.PI / 2 }),
    mesh(G.torus(0.052, 0.012, Math.PI * 2, 24), plastic('#ffd24a', { rough: 0.3 }), 0, 0.02, 0.28),
    mesh(G.cyl(0.035, 0.035, 0.02, 20), matte('#3a1a08'), 0, 0.02, 0.285, { rx: Math.PI / 2 }),
    mesh(G.box(0.1, 0.1, 0.12, 0.03), ORANGE, 0, 0.01, -0.04),
    mesh(G.box(0.08, 0.19, 0.09, 0.03), plastic('#3a2a1e', { rough: 0.6 }), 0, -0.1, -0.07, { rx: -0.25 }),
    mesh(G.torus(0.04, 0.01, Math.PI, 16), plastic('#1a1b1e'), 0, -0.05, 0.02, { ry: Math.PI / 2, rz: Math.PI }),
    mesh(G.box(0.03, 0.04, 0.05, 0.01), plastic('#1a1b1e'), 0, 0.08, -0.08));
  // muzzle flash (scaled up only while firing)
  const flash = mesh(G.sphere(0.07, 16, 12), glow('#ffb03a', 3), 0, 0.02, 0.33, { cast: false });
  flare.add(flash);
  // at rest the barrel points down and forward; lifting the arm swings it up and forward
  flare.position.set(0.36, 0.9, 0.12); flare.rotation.set(1.07, 0, 0); flare.scale.setScalar(1.1);
  const gunArm = pv(0.3, 1.36, 0,
    limb([0.3, 1.36, 0], [0.35, 1.12, 0.03], 0.075, FAT), limb([0.35, 1.12, 0.03], [0.36, 0.93, 0.08], 0.065, FAT),
    mesh(G.sphere(0.065), plastic(SKIN), 0.36, 0.9, 0.09), flare);
  const arms = pv(0, 1.36, 0,
    limb([-0.3, 1.36, 0], [-0.36, 1.12, 0.03], 0.075, FAT), limb([-0.36, 1.12, 0.03], [-0.36, 0.93, 0.08], 0.065, FAT),
    mesh(G.sphere(0.065), plastic(SKIN), -0.36, 0.9, 0.09), gunArm);
  const head = pv(0, 1.42, 0,
    mesh(G.sphere(0.22), plastic(SKIN, { rough: 0.4 }), 0, 1.6, 0),
    ...[-1, 1].map((s) => mesh(G.sphere(0.045), matte('#ff8f8f'), s * 0.14, 1.54, 0.16, { s: [1, 0.6, 0.4] })),
    smile(1.51, 0.2, 0.05),
    ...[-1, 1].map((s) => eye(s * 0.08, 1.62, 0.2, 0.035)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.011), plastic('#fff'), s * 0.08 + 0.012, 1.635, 0.232)),
    mesh(G.hemi(0.27), plastic(t.main, { rough: 0.5, clearcoat: 0.2, bump: fabricBump, bumpScale: 1 }), 0, 1.68, 0, { s: [1, 0.85, 1.05] }),
    mesh(G.torus(0.265, 0.03), plastic(t.dark), 0, 1.68, 0, { rx: Math.PI / 2, s: [1, 1.05, 1] }),
    mesh(G.box(0.2, 0.06, 0.02, 0.01), plastic(t.light), 0, 1.78, 0.25));
  const body = pv(0, 0, 0,
    ...[-1, 1].map((s) => limb([s * 0.13, 0.22, 0], [s * 0.13, 0.75, 0], 0.095, FAT)),
    ...[-1, 1].map((s) => mesh(G.box(0.2, 0.18, 0.32, 0.06), BOOT, s * 0.13, 0.09, 0.04)),
    mesh(G.cyl(0.26, 0.28, 0.6), FAT, 0, 1.08, 0),
    mesh(G.box(0.5, 0.42, 0.1, 0.04), plastic(t.main, { rough: 0.6, clearcoat: 0 }), 0, 1.1, 0.22),
    ...[-0.12, 0.12].map((x) => mesh(G.box(0.14, 0.12, 0.05, 0.02), plastic(t.dark), x, 1.02, 0.28)),
    mesh(G.cyl(0.29, 0.29, 0.07), DK, 0, 0.82, 0),
    mesh(G.box(0.42, 0.5, 0.24, 0.08), DK, 0, 1.12, -0.32),
    mesh(G.cyl(0.08, 0.08, 0.42), plastic(t.main), 0, 1.42, -0.32, { rz: Math.PI / 2 }),
    mesh(G.box(0.08, 0.16, 0.06, 0.02), gloss('#1d1f24'), 0.24, 1.2, 0.2), mesh(G.cyl(0.008, 0.008, 0.16), STEEL(), 0.26, 1.34, 0.2),
    arms, head);
  return toy((p) => {
    const a = p * Math.PI * 2;
    // gun at his side, lift it up and forward, fire (kick + flash), then lower it again
    const ease = (x) => x * x * (3 - 2 * x), c = (x) => Math.min(1, Math.max(0, x));
    const lift = p < 0.3 ? 0 : p < 0.5 ? ease(c((p - 0.3) / 0.2)) : p < 0.8 ? 1 : 1 - ease(c((p - 0.8) / 0.2));
    const shot = spike(p, 0.6, 0.06);
    gunArm.rotation.x = -2.0 * lift + 0.25 * shot;
    flash.scale.setScalar(0.01 + 2.2 * shot);
    body.rotation.y = 0.15 * Math.sin(a) - 0.15 * lift;
    head.rotation.x = -0.05 + 0.05 * Math.sin(2 * a) - 0.12 * lift;
    body.position.y = 0.02 * Math.abs(Math.sin(2 * a));
  }, body);
}

// ------------------------------------------------------------------ Toy Lion: stands on all fours and roars
function lion(t) {
  const Y = fur('#e9b53a'), MANE = fur('#c9641a'), MZ = fur('#fbe3a0'), PAW = fur('#f6d58a');
  // shaggy mane: two rings of tufts behind the face
  const mane = [];
  for (const [R, n, z, sc, off] of [[0.37, 20, -0.04, 0.11, 0], [0.3, 16, 0.0, 0.11, 0.2], [0.22, 12, -0.12, 0.13, 0.1]]) for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 + off, w = 1 + 0.25 * Math.sin(i * 2.3);
    mane.push(mesh(G.cone(sc, 0.32 * w, 12), MANE, Math.cos(a) * R, Math.sin(a) * R, z, { rz: a - Math.PI / 2, s: [1, 1, 1.3] }));
  }
  const maneG = group(...mane, mesh(G.sphere(0.3), MANE, 0, 0, -0.2, { s: [1.1, 1.1, 1] }));
  const jaw = pv(0, -0.1, 0.25, mesh(G.sphere(0.11), MZ, 0, -0.16, 0.25, { s: [1.1, 0.55, 0.9] }), mesh(G.sphere(0.06), plastic('#c2414f'), 0, -0.12, 0.3, { s: [1, 0.45, 0.6] }),
    ...[-1, 1].map((s) => mesh(G.cone(0.018, 0.05), plastic('#fffaf0'), s * 0.06, -0.09, 0.32)));
  const head = new THREE.Group();
  head.add(maneG,
    mesh(G.sphere(0.25), Y, 0, 0, 0.05),
    ...[-1, 1].map((s) => mesh(G.sphere(0.08), Y, s * 0.2, 0.24, 0.0)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.045), plastic('#e79a7a', { rough: 0.6 }), s * 0.2, 0.24, 0.05, { s: [1, 1, 0.4] })),
    mesh(G.sphere(0.15), MZ, 0, -0.07, 0.24, { s: [1.25, 0.8, 0.9] }),
    mesh(G.sphere(0.055), gloss('#4a2212'), 0, -0.0, 0.37, { s: [1.3, 0.8, 0.7] }),
    ...[-1, 1].map((s) => eye(s * 0.1, 0.09, 0.26, 0.042)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.015), plastic('#fff'), s * 0.1 + 0.015, 0.105, 0.3)),
    ...[-1, 1].map((s) => mesh(G.box(0.08, 0.022, 0.02, 0.01), matte('#7a3e12'), s * 0.1, 0.16, 0.27, { rz: s * -0.3 })),
    jaw);
  head.position.set(0, 1.08, 0.55);
  // legs: shoulder/hip pivots so they can step
  const leg = (x, z, front) => pv(x, 0.72, z,
    limb([x, 0.72, z], [x, 0.16, z + (front ? 0.04 : -0.02)], 0.125, Y),
    mesh(G.sphere(0.12), PAW, x, 0.08, z + 0.06, { s: [1, 0.6, 1.25] }),
    ...[-1, 0, 1].map((k) => mesh(G.sphere(0.03), matte('#b88a3a'), x + k * 0.05, 0.08, z + 0.2)));
  const legs = [leg(-0.2, 0.36, true), leg(0.2, 0.36, true), leg(-0.2, -0.38, false), leg(0.2, -0.38, false)];
  const tail = pv(0, 0.82, -0.6, mesh(G.tube([[0, 0.82, -0.6], [0.05, 0.75, -0.85], [0.15, 0.95, -1.0], [0.18, 1.2, -0.98]], 0.035), Y), mesh(G.sphere(0.09), MANE, 0.18, 1.23, -0.97, { s: [1, 1.3, 1] }));
  const body = pv(0, 0.8, 0,
    mesh(G.sphere(0.36), Y, 0, 0.82, 0.02, { s: [0.95, 0.85, 1.65] }),
    mesh(G.sphere(0.25), MZ, 0, 0.7, 0.12, { s: [1.05, 0.55, 1.6] }),
    mesh(G.torus(0.2, 0.045), fabric(t.main), 0, 0.98, 0.45, { rx: 0.9 }),
    at(mesh(G.star(0.06, 0.025, 0.02, 0.008), GOLD()), 0, 0.88, 0.6, { rx: -0.4 }),
    head, tail);
  return toy((p) => {
    const a = p * Math.PI * 2, roar = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (p - 0.5) / 0.35))));
    const walk = 1 - roar;
    legs[0].rotation.x = 0.3 * Math.sin(2 * a) * walk; legs[3].rotation.x = 0.3 * Math.sin(2 * a) * walk;
    legs[1].rotation.x = -0.3 * Math.sin(2 * a) * walk; legs[2].rotation.x = -0.3 * Math.sin(2 * a) * walk;
    body.position.y = 0.8 + 0.025 * Math.abs(Math.cos(2 * a)) * walk;
    jaw.rotation.x = 0.55 * roar;
    head.rotation.x = -0.25 * roar;
    head.rotation.y = 0.2 * Math.sin(a) * walk;
    maneG.scale.setScalar(1 + 0.15 * roar);
    tail.rotation.y = 0.4 * Math.sin(2 * a);
    tail.rotation.x = 0.2 * roar;
  }, legs, body);
}

// ------------------------------------------------------------------ Mallard: sits and rocks, flaps and quacks
function mallard(t) {
  const HEAD = plastic('#1f7a4a', { rough: 0.2, clearcoat: 1 }), BILL = plastic('#e9b52c', { rough: 0.35 }), FOOT = plastic('#f08a2a', { rough: 0.4 });
  const GREY = plastic('#5d6066', { rough: 0.6, clearcoat: 0.1 }), CHEST = plastic('#7a4a2a', { rough: 0.4 }), WH = plastic('#f6f4ef', { rough: 0.4 });
  const DARK = plastic('#2a2a2e', { rough: 0.4 }), SPEC = plastic('#3b5bc9', { rough: 0.2, clearcoat: 1 });
  const wing = (s) => pv(s * 0.33, 0.95, 0.05,
    mesh(G.sphere(0.26), plastic('#8a7f74', { rough: 0.5 }), s * 0.3, 0.84, -0.1, { s: [0.2, 0.55, 1.2], rx: 0.2 }),
    mesh(G.box(0.03, 0.08, 0.22, 0.015), SPEC, s * 0.35, 0.76, -0.2, { rx: 0.2 }),
    mesh(G.box(0.032, 0.02, 0.22, 0.008), WH, s * 0.355, 0.71, -0.2, { rx: 0.2 }));
  const wings = [wing(-1), wing(1)];
  const bill = pv(0, 1.55, 0.3, mesh(G.sphere(0.15), BILL, 0, 1.55, 0.42, { s: [1.0, 0.33, 1.6] }));
  const lower = pv(0, 1.52, 0.3, mesh(G.sphere(0.11), BILL, 0, 1.5, 0.36, { s: [0.95, 0.22, 1.3] }));
  // a little king's crown, tipped back on his head: gold band with five points, team jewels
  const crown = group(
    mesh(G.cyl(0.165, 0.15, 0.11, 32, true), GOLD(), 0, 0, 0),
    mesh(G.torus(0.165, 0.018, Math.PI * 2, 32), GOLD(), 0, 0.055, 0, { rx: Math.PI / 2 }),
    mesh(G.torus(0.152, 0.02, Math.PI * 2, 32), GOLD(), 0, -0.055, 0, { rx: Math.PI / 2 }),
    ...[...Array(5)].map((_, i) => { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; return group(
      mesh(G.cone(0.045, 0.11, 4), GOLD(), Math.cos(a) * 0.16, 0.11, Math.sin(a) * 0.16),
      mesh(G.sphere(0.022), GOLD(), Math.cos(a) * 0.16, 0.175, Math.sin(a) * 0.16)); }),
    ...[...Array(5)].map((_, i) => { const a = (i / 5) * Math.PI * 2 + Math.PI / 2 + Math.PI / 5;
      return mesh(G.sphere(0.024), gloss(i % 2 ? t.main : '#2fae5e'), Math.cos(a) * 0.168, 0, Math.sin(a) * 0.168, { s: [1, 1.2, 0.6] }); }));
  crown.position.set(0, 1.87, 0.08); crown.rotation.x = -0.18; crown.rotation.z = 0.12;
  const head = pv(0, 1.25, 0.15,
    mesh(G.sphere(0.27), HEAD, 0, 1.6, 0.12, { s: [0.95, 1, 1.1] }),
    mesh(G.cyl(0.15, 0.19, 0.32), HEAD, 0, 1.33, 0.12),
    mesh(G.torus(0.17, 0.03), WH, 0, 1.2, 0.12, { rx: Math.PI / 2 }),
    ...[-1, 1].map((s) => eye(s * 0.19, 1.66, 0.25, 0.04)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.014), plastic('#fff'), s * 0.2, 1.68, 0.29)),
    crown, bill, lower);
  const tail = pv(0, 0.85, -0.5,
    mesh(G.cone(0.14, 0.3), DARK, 0, 0.9, -0.62, { rx: -1.9, s: [1, 1, 0.5] }),
    mesh(G.torus(0.05, 0.016, Math.PI * 1.5), DARK, 0, 1.03, -0.56, { ry: Math.PI / 2 }),
    mesh(G.cone(0.1, 0.18), WH, 0, 0.83, -0.68, { rx: -1.8, s: [1.3, 1, 0.4] }));
  const body = pv(0, -0.47, 0,
    mesh(G.sphere(0.44), GREY, 0, 0.8, -0.08, { s: [0.82, 0.72, 1.4] }),
    mesh(G.sphere(0.3), CHEST, 0, 0.98, 0.22, { s: [1.05, 0.95, 0.85] }),
    mesh(G.sphere(0.32), plastic('#4f5257', { rough: 0.6 }), 0, 0.66, 0.0, { s: [0.85, 0.55, 1.15] }),
    mesh(G.box(0.28, 0.06, 0.03, 0.02), plastic(t.main), 0, 1.12, 0.38, { rx: -0.4 }),
    ...wings, tail, head);
  return toy((p) => {
    const a = p * Math.PI * 2, quack = spike(p, 0.7, 0.08), flap = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (p - 0.55) / 0.3))));
    body.rotation.z = 0.04 * Math.sin(a);
    body.position.y = -0.47 + 0.01 * Math.abs(Math.sin(a));
    body.rotation.x = 0.02 * Math.sin(a);
    wings[0].rotation.z = -0.9 * flap; wings[1].rotation.z = 0.9 * flap;
    head.rotation.x = -0.25 * quack + 0.06 * Math.sin(2 * a);
    head.rotation.y = 0.12 * Math.sin(a);
    lower.rotation.x = 0.45 * quack;
    tail.rotation.y = 0.2 * Math.sin(2 * a);
  }, body);
}

// ------------------------------------------------------------------ Pegasus: prances and flaps its wings
function pegasus(t, o = {}) {
  const W = plastic(o.coat || '#f7f5f0', { rough: 0.3 }), W2 = plastic(o.coat || '#fbfaf6', { rough: 0.3 }), HOOF = gloss('#c9a45a');
  const MANE = plastic(t.main, { rough: 0.35 }), MANE2 = plastic(t.light, { rough: 0.35 });
  const leg = (x, z) => pv(x, 0.8, z, limb([x, 0.8, z], [x, 0.2, z], 0.08, W), mesh(G.cyl(0.085, 0.095, 0.12), HOOF, x, 0.07, z));
  const legs = [leg(-0.16, 0.36), leg(0.16, 0.36), leg(-0.16, -0.38), leg(0.16, -0.38)];
  // wings: a soft shoulder pad plus long flight feathers fanned up and back, tipped in team colour
  const TIP = plastic(t.light, { rough: 0.3 });
  const wings = o.horn ? [] : [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.2, 1.2, 0.12);
    const arm = new THREE.Group(); arm.rotation.z = s * 0.75; arm.rotation.y = s * 0.35; g.add(arm); // wing raised and swept back
    arm.add(mesh(G.sphere(0.2), W2, s * 0.16, 0.02, -0.04, { s: [1.3, 0.38, 0.75] }));
    for (let i = 0; i < 3; i++) arm.add(mesh(G.sphere(0.12), W, s * (0.1 + i * 0.1), -0.04, 0.06 - i * 0.04, { s: [1, 0.35, 0.6] }));
    for (let i = 0; i < 6; i++) {
      const f = i / 5, len = 0.62 - f * 0.22;
      const piv = new THREE.Group(); piv.position.set(s * (0.22 + f * 0.1), 0, -0.02 - f * 0.06);
      piv.rotation.z = s * (0.15 - f * 0.55); piv.rotation.y = s * (0.15 + f * 0.45);
      piv.add(mesh(G.cap(0.055, len), W, s * len * 0.55, 0, 0, { rz: s * Math.PI / 2, s: [1, 1, 0.35] }));
      piv.add(mesh(G.sphere(0.06), TIP, s * (len + 0.08), 0, 0, { s: [1.5, 1, 0.35] }));
      arm.add(piv);
    }
    return g;
  });
  // mane along the back of the neck, tufts alternating team colours
  const mane = [...Array(7)].map((_, i) => { const f = i / 6; return mesh(G.sphere(0.1), i % 2 ? MANE2 : MANE, 0, 1.72 - f * 0.48, 0.5 - f * 0.3 - 0.1, { s: [0.75, 1.1, 1.0] }); });
  const head = pv(0, 1.5, 0.5,
    mesh(G.sphere(0.2), W, 0, 1.65, 0.6, { s: [0.9, 1, 1.05] }),
    mesh(G.sphere(0.15), W, 0, 1.53, 0.82, { s: [0.85, 0.8, 1.2] }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.022), matte('#9a8f86'), s * 0.05, 1.53, 0.98)),
    ...[-1, 1].map((s) => eye(s * 0.13, 1.69, 0.74, 0.04)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.014), plastic('#fff'), s * 0.14, 1.71, 0.775)),
    ...[-1, 1].map((s) => mesh(G.cone(0.05, 0.14), W, s * 0.09, 1.86, 0.54, { rz: -s * 0.2 })),
    mesh(G.sphere(0.1), MANE, 0, 1.84, 0.68, { s: [0.8, 0.8, 1.2], rx: 0.5 }),
    smile(1.47, 0.93, 0.04, '#9a6a6a'),
    ...(o.horn ? [mesh(G.cone(0.055, 0.34), GOLD(), 0, 1.97, 0.68, { rx: 0.45 }),
      ...[0, 1, 2].map((i) => mesh(G.torus(0.045 - i * 0.011, 0.012), GOLD(), 0, 1.87 + i * 0.075, 0.64 + i * 0.035, { rx: Math.PI / 2 + 0.45 }))] : []));
  const tail = pv(0, 1.0, -0.55, mesh(G.tube([[0, 1.0, -0.55], [0.05, 0.88, -0.78], [0.0, 0.62, -0.86], [0.06, 0.42, -0.8]], 0.08), MANE), mesh(G.tube([[0, 0.97, -0.56], [-0.05, 0.82, -0.76], [-0.02, 0.56, -0.84]], 0.055), MANE2));
  const body = pv(0, 0.9, 0,
    mesh(G.sphere(0.36), W, 0, 1.0, 0, { s: [0.92, 0.88, 1.55] }),
    limb([0, 1.15, 0.33], [0, 1.55, 0.55], 0.16, W),
    ...mane,
    mesh(G.torus(0.14, 0.03), plastic(t.main), 0, 1.26, 0.43, { rx: 1.0 }),
    at(mesh(G.star(0.05, 0.02, 0.015, 0.006), GOLD()), 0, 1.13, 0.53),
    ...wings, tail, head);
  return toy((p) => {
    const a = p * Math.PI * 2, step = Math.sin(2 * a);
    legs[0].rotation.x = -0.45 * Math.max(0, step); legs[3].rotation.x = 0.3 * Math.max(0, step);
    legs[1].rotation.x = -0.45 * Math.max(0, -step); legs[2].rotation.x = 0.3 * Math.max(0, -step);
    body.position.y = 0.9 + 0.03 * Math.abs(step);
    body.rotation.x = -0.04 * Math.sin(a);
    const flap = 0.35 * Math.sin(2 * a);
    if (wings.length) { wings[0].rotation.z = flap; wings[1].rotation.z = -flap; }
    head.rotation.x = 0.1 * Math.sin(2 * a + 1);
    tail.rotation.y = 0.3 * Math.sin(2 * a);
  }, legs, body);
}

// ------------------------------------------------------------------ Unicorn: pastel horse with a golden spiral horn
const unicorn = (t) => pegasus(t, { horn: true, coat: '#f4eefb' });

// chain of shrinking spheres along a path (tails)
function chain(pts, r0, r1, mat) {
  return pts.map((q, i) => mesh(G.sphere(r0 + (r1 - r0) * i / (pts.length - 1)), mat, ...q));
}

// ------------------------------------------------------------------ Dragon: stands tall, flaps bat wings, breathes fire
function dragon(t) {
  const M = plastic(t.main, { rough: 0.35 }), D = plastic(t.dark, { rough: 0.4 }), BELLY = plastic('#f2d27e', { rough: 0.45 });
  const HORN = plastic('#fff3d6', { rough: 0.3 }), CLAW = plastic('#fffaf0', { rough: 0.3 });
  const leg = (s) => pv(s * 0.22, 0.78, 0,
    mesh(G.sphere(0.2), M, s * 0.24, 0.7, 0, { s: [1, 1.2, 1.1] }),
    limb([s * 0.25, 0.6, 0], [s * 0.27, 0.16, 0.06], 0.1, M),
    mesh(G.sphere(0.13), M, s * 0.27, 0.08, 0.12, { s: [1, 0.55, 1.4] }),
    ...[-1, 0, 1].map((k) => mesh(G.cone(0.025, 0.07), CLAW, s * 0.27 + k * 0.06, 0.06, 0.3, { rx: Math.PI / 2 })));
  const legs = [leg(-1), leg(1)];
  const arm = (s) => pv(s * 0.33, 1.32, 0.08, limb([s * 0.33, 1.32, 0.08], [s * 0.4, 1.05, 0.3], 0.065, M), mesh(G.sphere(0.07), M, s * 0.4, 1.02, 0.32));
  const wings = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.14, 1.45, -0.25); g.rotation.y = s * 0.55;
    const f = new THREE.Group(); g.add(f);
    const pts = [[0, 0.06], [0.35, 0.36], [0.82, 0.5], [0.78, 0.12], [0.62, 0.2], [0.52, -0.06], [0.36, 0.06], [0.24, -0.16], [0.1, -0.06]].map(([x, y]) => [s * x, y]);
    f.add(mesh(G.shape(pts, 0.03, 0.012), D, 0, 0, -0.015));
    f.add(mesh(G.tube([[0, 0.06, 0], [s * 0.35, 0.36, 0.01], [s * 0.82, 0.5, 0]], 0.03), M));
    f.add(mesh(G.cone(0.03, 0.09), HORN, s * 0.86, 0.53, 0, { rz: -s * 0.9 }));
    return g;
  });
  const fire = new THREE.Group();
  fire.position.set(0, 1.68, 0.62);
  fire.add(mesh(G.cone(0.14, 0.55), glow('#ffb02e', 2.2), 0, 0, 0.28, { rx: -Math.PI / 2 }), mesh(G.cone(0.08, 0.38), glow('#fff2a8', 2.5), 0, 0, 0.2, { rx: -Math.PI / 2 }));
  const jaw = pv(0, 1.66, 0.18, mesh(G.sphere(0.13), BELLY, 0, 1.63, 0.38, { s: [0.85, 0.35, 1.05] }));
  const head = pv(0, 1.55, 0.05,
    mesh(G.sphere(0.26), M, 0, 1.8, 0.12, { s: [1, 0.95, 1] }),
    mesh(G.sphere(0.16), M, 0, 1.72, 0.38, { s: [0.95, 0.68, 1.1] }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.022), gloss('#2a1010'), s * 0.06, 1.76, 0.55)),
    ...[-1, 1].map((s) => eye(s * 0.13, 1.9, 0.3, 0.045)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.015), plastic('#fff'), s * 0.14, 1.92, 0.34)),
    ...[-1, 1].map((s) => mesh(G.cone(0.05, 0.24), HORN, s * 0.13, 2.02, -0.04, { rx: -0.7, rz: -s * 0.25 })),
    ...[-1, 1].map((s) => mesh(G.cone(0.04, 0.12), M, s * 0.25, 1.84, 0.05, { rz: -s * 1.2 })),
    jaw, fire);
  const spikes = [...Array(7)].map((_, i) => { const f = i / 6; return mesh(G.cone(0.06 - f * 0.02, 0.16 - f * 0.05), HORN, 0, 1.62 - f * 0.95, -0.28 - f * 0.25, { rx: -0.6 - f * 0.5 }); });
  const tail = pv(0, 0.75, -0.35, ...chain([[0, 0.75, -0.35], [0.03, 0.55, -0.55], [0.1, 0.36, -0.75], [0.2, 0.22, -0.92], [0.32, 0.15, -1.05], [0.42, 0.12, -1.13]], 0.16, 0.06, M),
    mesh(G.cone(0.1, 0.18), D, 0.5, 0.12, -1.2, { rx: -Math.PI / 2, rz: 0.6, s: [1, 1, 0.35] }));
  const body = pv(0, 0.8, 0,
    mesh(G.sphere(0.4), M, 0, 1.08, 0, { s: [1, 1.15, 0.9] }),
    mesh(G.sphere(0.32), BELLY, 0, 1.02, 0.14, { s: [0.85, 1.12, 0.7] }),
    ...[0, 1, 2, 3].map((i) => mesh(G.box(0.36 - Math.abs(i - 1.5) * 0.06, 0.018, 0.03, 0.008), plastic('#d9b461', { rough: 0.5 }), 0, 0.8 + i * 0.13, 0.36 - Math.abs(i - 1.5) * 0.03)),
    arm(-1), arm(1), ...spikes, ...wings, head, tail);
  return toy((p) => {
    const a = p * Math.PI * 2, clamp = (x) => Math.min(1, Math.max(0, x));
    const breath = Math.sin(Math.PI * clamp((p - 0.55) / 0.35));
    const flap = 0.45 * Math.sin(2 * a) * (1 - 0.6 * breath);
    wings[0].children[0].rotation.z = -flap; wings[1].children[0].rotation.z = flap;
    body.position.y = 0.8 + 0.03 * Math.abs(Math.sin(2 * a));
    head.rotation.x = -0.15 * breath + 0.05 * Math.sin(a);
    jaw.rotation.x = 0.5 * breath;
    fire.scale.setScalar(Math.max(0.001, breath));
    fire.visible = breath > 0.02;
    legs[0].rotation.x = 0.12 * Math.sin(2 * a); legs[1].rotation.x = -0.12 * Math.sin(2 * a);
    tail.rotation.y = 0.25 * Math.sin(a);
  }, legs, body);
}

// ------------------------------------------------------------------ T. rex: stomps, then roars with tiny flailing arms
function trex(t) {
  const GR = plastic('#5c9a3f', { rough: 0.45 }), BEL = plastic('#d9e59a', { rough: 0.5 }), TOOTH = plastic('#fffaf0', { rough: 0.3 });
  const STRIPE = plastic(t.main, { rough: 0.4 });
  const leg = (s) => pv(s * 0.22, 0.85, -0.05,
    mesh(G.sphere(0.24), GR, s * 0.25, 0.78, -0.05, { s: [0.9, 1.25, 1.15] }),
    limb([s * 0.27, 0.6, -0.05], [s * 0.28, 0.15, 0.05], 0.1, GR),
    mesh(G.sphere(0.14), GR, s * 0.28, 0.08, 0.14, { s: [1, 0.55, 1.5] }),
    ...[-1, 0, 1].map((k) => mesh(G.cone(0.025, 0.08), TOOTH, s * 0.28 + k * 0.06, 0.06, 0.34, { rx: Math.PI / 2 })));
  const legs = [leg(-1), leg(1)];
  const arm = (s) => pv(s * 0.26, 1.28, 0.25, limb([s * 0.26, 1.28, 0.25], [s * 0.32, 1.15, 0.42], 0.045, GR),
    ...[-1, 1].map((k) => mesh(G.cone(0.015, 0.05), TOOTH, s * 0.32 + k * 0.02, 1.12, 0.47, { rx: 2.2 })));
  const arms = [arm(-1), arm(1)];
  const teeth = (y, down) => [-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => mesh(G.cone(0.022, 0.07), TOOTH, s * (0.16 - i * 0.012), y, 0.22 + i * 0.1, { rx: down ? Math.PI : 0 })));
  const jaw = pv(0, 1.62, 0.05,
    mesh(G.box(0.36, 0.12, 0.6, 0.05), GR, 0, 1.56, 0.36), mesh(G.box(0.3, 0.04, 0.5, 0.02), plastic('#c2414f', { rough: 0.5 }), 0, 1.63, 0.36), ...teeth(1.64, false));
  const head = pv(0, 1.55, 0.0,
    mesh(G.box(0.44, 0.34, 0.72, 0.14), GR, 0, 1.8, 0.32),
    mesh(G.sphere(0.2), GR, 0, 1.75, 0.02),
    ...[-1, 1].map((s) => mesh(G.sphere(0.02), gloss('#1d2b12'), s * 0.07, 1.86, 0.68)),
    ...[-1, 1].map((s) => eye(s * 0.21, 1.9, 0.28, 0.045)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.016), plastic('#fff'), s * 0.225, 1.92, 0.31)),
    ...[-1, 1].map((s) => mesh(G.box(0.1, 0.03, 0.05, 0.01), plastic('#3f6e2a'), s * 0.2, 1.98, 0.27, { rz: s * -0.3 })),
    ...teeth(1.6, true), jaw);
  const tail = pv(0, 0.95, -0.4, ...chain([[0, 0.95, -0.4], [0, 0.82, -0.62], [0.03, 0.66, -0.84], [0.08, 0.5, -1.04], [0.14, 0.36, -1.2], [0.2, 0.26, -1.32]], 0.25, 0.07, GR));
  const body = pv(0, 0.85, 0,
    mesh(G.sphere(0.42), GR, 0, 1.12, -0.05, { s: [0.9, 1.15, 1.1], rx: 0.3 }),
    mesh(G.sphere(0.3), BEL, 0, 1.08, 0.16, { s: [0.85, 1.05, 0.7], rx: 0.3 }),
    limb([0, 1.35, 0.02], [0, 1.62, 0.05], 0.2, GR),
    mesh(G.torus(0.2, 0.045), fabric(t.main), 0, 1.45, 0.06, { rx: Math.PI / 2 + 0.2 }),
    ...[0, 1, 2, 3].map((i) => mesh(G.sphere(0.09), STRIPE, 0, 1.4 - i * 0.2, -0.36 - i * 0.12, { s: [1.6, 0.4, 0.9], rx: -0.4 - i * 0.15 })),
    ...arms, head, tail);
  return toy((p) => {
    const a = p * Math.PI * 2, clamp = (x) => Math.min(1, Math.max(0, x));
    const roar = Math.sin(Math.PI * clamp((p - 0.5) / 0.4)), walk = 1 - roar;
    legs[0].rotation.x = 0.35 * Math.sin(2 * a) * walk; legs[1].rotation.x = -0.35 * Math.sin(2 * a) * walk;
    body.position.y = 0.85 + 0.035 * Math.abs(Math.cos(2 * a)) * walk;
    body.rotation.z = 0.05 * Math.sin(2 * a) * walk;
    head.rotation.x = -0.35 * roar + 0.05 * Math.sin(2 * a);
    jaw.rotation.x = 0.6 * roar;
    arms[0].rotation.x = -0.5 * roar * (0.6 + 0.4 * Math.sin(12 * a)); arms[1].rotation.x = -0.5 * roar * (0.6 - 0.4 * Math.sin(12 * a));
    tail.rotation.y = 0.25 * Math.sin(2 * a);
  }, legs, body);
}

// ------------------------------------------------------------------ Triceratops: plods along, then lowers its horns and charges
function triceratops(t) {
  const SK = plastic('#c98d4a', { rough: 0.5 }), HORN = plastic('#fff3d6', { rough: 0.3 }), FR = plastic(t.main, { rough: 0.35 }), FRL = plastic(t.light, { rough: 0.35 });
  const leg = (x, z) => pv(x, 0.65, z, limb([x, 0.65, z], [x, 0.16, z], 0.12, SK), mesh(G.cyl(0.13, 0.15, 0.14), SK, x, 0.07, z),
    ...[-1, 0, 1].map((k) => mesh(G.sphere(0.035), HORN, x + k * 0.06, 0.05, z + 0.13)));
  const legs = [leg(-0.24, 0.35), leg(0.24, 0.35), leg(-0.24, -0.4), leg(0.24, -0.4)];
  const frillKnobs = [...Array(9)].map((_, i) => { const a = Math.PI * (0.05 + 0.9 * i / 8); return mesh(G.sphere(0.06), FRL, Math.cos(a) * 0.46, 1.08 + Math.sin(a) * 0.46 * 0.85, 0.48 - Math.sin(a) * 0.2); });
  const head = pv(0, 0.95, 0.5,
    mesh(G.cyl(0.47, 0.47, 0.06), FR, 0, 1.12, 0.47, { rx: Math.PI / 2 - 0.45, s: [1, 1, 0.85] }),
    ...frillKnobs,
    mesh(G.sphere(0.27), SK, 0, 0.98, 0.72, { s: [0.9, 0.85, 1.15] }),
    mesh(G.sphere(0.17), SK, 0, 0.88, 0.95, { s: [0.85, 0.8, 1] }),
    mesh(G.cone(0.09, 0.17), HORN, 0, 0.82, 1.1, { rx: Math.PI / 2 + 0.5 }),
    mesh(G.cone(0.05, 0.14), HORN, 0, 1.03, 1.0, { rx: 0.5 }),
    ...[-1, 1].map((s) => mesh(G.cone(0.07, 0.56), HORN, s * 0.15, 1.24, 1.02, { rx: 1.05, rz: -s * 0.12 })),
    ...[-1, 1].map((s) => eye(s * 0.19, 1.05, 0.88, 0.042)),
    ...[-1, 1].map((s) => mesh(G.sphere(0.015), plastic('#fff'), s * 0.2, 1.07, 0.92)),
    smile(0.86, 1.01, 0.06, '#6a3d1e'));
  const tail = pv(0, 0.85, -0.6, ...chain([[0, 0.85, -0.6], [0.02, 0.75, -0.82], [0.07, 0.62, -1.0], [0.14, 0.5, -1.15], [0.2, 0.42, -1.26]], 0.2, 0.06, SK));
  const body = pv(0, 0.8, 0,
    mesh(G.sphere(0.45), SK, 0, 0.88, -0.08, { s: [0.95, 0.85, 1.45] }),
    mesh(G.sphere(0.3), plastic('#e8c08a', { rough: 0.5 }), 0, 0.68, 0.0, { s: [1.1, 0.5, 1.6] }),
    ...[0, 1, 2].map((i) => mesh(G.sphere(0.12), FR, 0, 1.22 - Math.abs(i - 1) * 0.04, -0.3 + i * 0.25, { s: [1.5, 0.35, 0.9] })),
    head, tail);
  return toy((p) => {
    const a = p * Math.PI * 2, clamp = (x) => Math.min(1, Math.max(0, x));
    const charge = Math.sin(Math.PI * clamp((p - 0.55) / 0.35)), walk = 1 - 0.5 * charge;
    const st = Math.sin(2 * a) * walk;
    legs[0].rotation.x = 0.3 * st; legs[3].rotation.x = 0.3 * st; legs[1].rotation.x = -0.3 * st; legs[2].rotation.x = -0.3 * st;
    body.position.y = 0.8 + 0.025 * Math.abs(Math.cos(2 * a));
    body.rotation.x = 0.06 * charge;
    head.rotation.x = 0.3 * charge + 0.05 * Math.sin(2 * a);
    head.rotation.y = 0.1 * Math.sin(a) * (1 - charge);
    tail.rotation.y = 0.3 * Math.sin(2 * a);
  }, legs, body);
}

// ------------------------------------------------------------------ Monkey pirate: bounces on the deck and swings a cutlass
function monkeyPirate(t) {
  const FUR = fur('#7a4e2c'), FACE = plastic('#e9c59a', { rough: 0.5 }), HAT = plastic('#24201e', { rough: 0.5 }), WOOD = matte('#8a5a2b');
  const SHIRT = fabric('#f4efe6'), BAND = fabric(t.main);
  const legL = pv(-0.15, 0.6, 0, limb([-0.15, 0.6, 0], [-0.17, 0.16, 0.03], 0.09, FUR), mesh(G.sphere(0.11), FACE, -0.17, 0.07, 0.1, { s: [1, 0.55, 1.5] }));
  const legR = pv(0.15, 0.6, 0, limb([0.15, 0.6, 0], [0.16, 0.36, 0.02], 0.09, FUR), mesh(G.cyl(0.05, 0.035, 0.3), WOOD, 0.16, 0.18, 0.02), mesh(G.cyl(0.11, 0.1, 0.05), WOOD, 0.16, 0.36, 0.02));
  const legs = [legL, legR];
  const blade = group(
    mesh(G.shape([[-0.04, 0], [0.04, 0], [0.07, 0.55], [0.0, 0.78], [-0.03, 0.55]], 0.02, 0.008), STEEL(), 0, 0.08, -0.01),
    mesh(G.torus(0.07, 0.015, Math.PI), GOLD(), 0.0, 0.06, 0, { rz: Math.PI / 2 }),
    mesh(G.box(0.18, 0.04, 0.05, 0.015), GOLD(), 0, 0.06, 0),
    mesh(G.cyl(0.025, 0.025, 0.14), matte('#3a2414'), 0, -0.04, 0));
  blade.position.set(0.47, 0.8, 0.24); blade.rotation.x = 0.9;
  const swordArm = pv(0.3, 1.18, 0, limb([0.3, 1.18, 0], [0.46, 0.82, 0.18], 0.065, FUR), mesh(G.sphere(0.08), FACE, 0.47, 0.8, 0.22), blade);
  const leftArm = pv(-0.3, 1.18, 0, limb([-0.3, 1.18, 0], [-0.44, 0.8, 0.1], 0.065, FUR), mesh(G.sphere(0.08), FACE, -0.45, 0.77, 0.12));
  const head = pv(0, 1.4, 0,
    mesh(G.sphere(0.3), FUR, 0, 1.62, 0),
    ...[-1, 1].map((s) => mesh(G.sphere(0.12), FACE, s * 0.09, 1.66, 0.19, { s: [1, 1.1, 0.6] })),
    mesh(G.sphere(0.16), FACE, 0, 1.52, 0.22, { s: [1.2, 0.8, 0.75] }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.11), FUR, s * 0.31, 1.64, 0, { s: [0.5, 1, 1] })),
    ...[-1, 1].map((s) => mesh(G.sphere(0.07), FACE, s * 0.34, 1.64, 0.01, { s: [0.4, 1, 1] })),
    eye(-0.09, 1.68, 0.29, 0.045), mesh(G.sphere(0.016), plastic('#fff'), -0.08, 1.7, 0.33),
    mesh(G.cyl(0.07, 0.07, 0.03), gloss('#111'), 0.1, 1.68, 0.28, { rx: Math.PI / 2 }),
    mesh(G.torus(0.3, 0.012), matte('#111'), 0, 1.72, 0.0, { rx: Math.PI / 2 - 0.3, rz: -0.25 }),
    ...[-1, 1].map((s) => mesh(G.sphere(0.018), gloss('#3a2414'), s * 0.04, 1.55, 0.37)),
    smile(1.48, 0.34, 0.07, '#5a2a1a'),
    mesh(G.sphere(0.28), HAT, 0, 1.9, -0.02, { s: [1.55, 0.55, 0.75] }),
    mesh(G.torus(0.3, 0.02), GOLD(), 0, 1.84, -0.02, { rx: Math.PI / 2, s: [1.4, 0.7, 1] }),
    at(mesh(G.star(0.06, 0.025, 0.02, 0.008), GOLD()), 0, 1.93, 0.19),
    mesh(G.cone(0.05, 0.32), BAND, 0.3, 2.02, -0.1, { rz: -0.9, s: [1, 1, 0.4] }));
  const tail = pv(0, 0.72, -0.25, mesh(G.tube([[0, 0.72, -0.25], [0.08, 0.5, -0.48], [0.2, 0.6, -0.72], [0.18, 0.92, -0.8], [0.02, 1.0, -0.66], [0.03, 0.86, -0.58]], 0.04), FUR));
  const body = pv(0, 0.6, 0,
    mesh(G.cyl(0.26, 0.24, 0.24), fabric(t.dark), 0, 0.62, 0),
    mesh(G.sphere(0.32), SHIRT, 0, 0.98, 0, { s: [1, 1.1, 0.88] }),
    ...[0, 1, 2].map((i) => mesh(G.torus(0.3 - Math.abs(i - 1) * 0.04, 0.025), BAND, 0, 0.9 + i * 0.13, 0, { rx: Math.PI / 2, s: [1, 0.88, 1] })),
    mesh(G.torus(0.27, 0.035), matte('#2a1a10'), 0, 0.76, 0, { rx: Math.PI / 2, s: [1, 0.9, 1] }),
    mesh(G.box(0.1, 0.08, 0.04, 0.015), GOLD(), 0, 0.76, 0.26),
    swordArm, leftArm, head, tail);
  return toy((p) => {
    const a = p * Math.PI * 2, clamp = (x) => Math.min(1, Math.max(0, x)), ease = (x) => x * x * (3 - 2 * x);
    const raise = p < 0.5 ? 0 : p < 0.65 ? ease((p - 0.5) / 0.15) : 1 - ease(clamp((p - 0.65) / 0.1));
    const slash = p < 0.65 ? 0 : p < 0.75 ? ease((p - 0.65) / 0.1) : 1 - ease(clamp((p - 0.75) / 0.25));
    swordArm.rotation.x = -1.6 * raise + 0.6 * slash;
    swordArm.rotation.z = 0.3 * raise;
    const hop = Math.abs(Math.sin(2 * a)) * (1 - raise);
    body.position.y = 0.6 + 0.05 * hop;
    legs[0].position.y = 0.6 + 0.05 * hop; legs[1].position.y = 0.6 + 0.05 * hop;
    body.rotation.z = 0.06 * Math.sin(2 * a);
    leftArm.rotation.x = -0.3 * Math.sin(2 * a);
    head.rotation.z = 0.1 * Math.sin(a);
    head.rotation.y = -0.15 * raise;
    tail.rotation.y = 0.35 * Math.sin(a);
  }, legs, body);
}

export const LOOK_TOYS = { pegasus, unicorn, dragon, trex, dino: triceratops, monkey: monkeyPirate, duck: mallard, lion, commando, guard, knight: knightFists, ninja, wizard, golem, kraken, penguin, snowman, mouse, frog, ghost, doll: nestingDoll, mech, rocket, top };
