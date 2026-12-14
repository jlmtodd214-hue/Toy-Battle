// Bring T-posed arms down: find each arm's first long horizontal bone and point it down and slightly out.
function lowerArms(model) {
  model.updateMatrixWorld(true);
  const wp = (b) => b.getWorldPosition(new THREE.Vector3());
  const kid = (b) => b.children.find((c) => c.isBone);
  const dir = (b) => { const c = kid(b); return c ? wp(c).sub(wp(b)) : null; };
  const horiz = (b) => { const v = b && b.isBone && dir(b); return v && Math.abs(v.x) > 2 * Math.abs(v.y) && Math.abs(v.x) > 2 * Math.abs(v.z); };
  const picks = [];
  model.traverse((b) => {
    if (!horiz(b) || horiz(b.parent)) return;
    let cur = b;
    while (kid(cur) && horiz(kid(cur)) && dir(cur).length() < 0.6 * dir(kid(cur)).length()) cur = kid(cur);
    picks.push(cur);
  });
  for (const b of picks) {
    const v = dir(b).normalize(), side = Math.sign(v.x);
    const target = new THREE.Vector3(side * 0.28, -1, 0.06).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(v, target);
    const bw = b.getWorldQuaternion(new THREE.Quaternion()), pw = b.parent.getWorldQuaternion(new THREE.Quaternion());
    b.quaternion.copy(pw.invert().multiply(q).multiply(bw));
    b.updateMatrixWorld(true);
  }
}

// Unicorn horn: on the top front of the head (highest point near the front of the model).
function addHorn(pivot, model) {
  pivot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pivot, true), len = box.max.x - box.min.x; // head is toward -x after turning
  let best = null;
  const v = new THREE.Vector3();
  model.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 3) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (v.x < box.min.x + 0.2 * len && (!best || v.y > best.y)) best = v.clone();
    }
  });
  if (!best) return;
  const local = pivot.worldToLocal(best.clone());
  const s = len * 0.16;
  const horn = new THREE.Mesh(new THREE.ConeGeometry(s * 0.22, s, 24), GOLDM());
  horn.position.copy(local).add(new THREE.Vector3(-s * 0.3, s * 0.12, 0)); horn.rotation.z = 0.55; // leaning toward the nose
  horn.scale.setScalar(1 / pivot.scale.x || 1);
  pivot.add(horn);
}

// Real 3D models (CC0, see models/LICENSE.txt) turned into toy figurines: plastic shading,
// a team-coloured base, and the model's own animation clip for the idle loop.
import { THREE, plastic } from './lib.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// file, colours per material name, clip to loop, turn (radians to face +z), size (longest side)
const DEFS = {
  cat: { file: 'Cat', colors: { Grey: '#3c3d44', White: '#f4f1ea', Pink: '#f2a3b8' }, clip: 'Walking', turn: -Math.PI / 2, size: 2.1 },
  dog: { file: 'Dog', colors: { Dog: '#b07a45' }, clip: 'Walking', turn: -Math.PI / 2, size: 2.2 },
  wolf: { file: 'Wolf', colors: { Wolf: '#d9d6cc' }, clip: 'Walking', turn: -Math.PI / 2, size: 2.4 },
};
// Converted with Blender to .glb (own colours/textures kept). turn/size tuned per model.
const GLB = {
  m_robot: { clip: 'Idle', turn: 0 },
  m_trex: { turn: -Math.PI / 2, size: 2.4 },
  m_pinkdino: { turn: -Math.PI / 2, tint: '#f39ad2' },
  m_unicorn: { file: 'horse.glb', turn: -Math.PI / 2, tint: '#f7f3fb', horn: true, size: 2.3 },
  m_knight: { armsDown: true },
  m_astronaut: { armsDown: true },
  m_bear: { turn: Math.PI },
  m_ghost: { turn: Math.PI, float: true },
  m_snowman: { turn: -Math.PI / 2 },
  m_skeleton: { clip: 'Idle', lift: 0.32 },
  m_rocket: { rot: [-Math.PI / 2, 0, 0], size: 2.3 },
};
for (const [k, d] of Object.entries(GLB)) DEFS[k] = { file: k.slice(2) + '.glb', turn: 0, size: 2.2, ...d };
const GOLDM = () => new THREE.MeshPhysicalMaterial({ color: '#e2b04a', metalness: 0.9, roughness: 0.25 });
const cache = {};

export async function loadModels(only = null) {
  const fbx = new FBXLoader(), gltf = new GLTFLoader();
  for (const [k, d] of Object.entries(DEFS)) {
    if (only && !only.includes(k)) continue;
    if (d.file.endsWith('.glb')) { const g = await gltf.loadAsync(`models/${d.file}`); g.scene.animations = g.animations; cache[k] = g.scene; }
    else cache[k] = await fbx.loadAsync(`models/${d.file}.fbx`);
  }
}
export const MODEL_KEYS = () => Object.keys(cache);

function build(k, t) {
  const d = DEFS[k];
  const src = cache[k];
  const model = src.clone(true);
  // SkinnedMesh clones need their skeletons re-bound to the cloned bones
  const bones = {}; model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  model.traverse((o) => {
    if (o.isSkinnedMesh) {
      o.skeleton = new THREE.Skeleton(o.skeleton.bones.map((b) => bones[b.name]), o.skeleton.boneInverses);
      o.bind(o.skeleton, o.bindMatrix);
    }
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      const mats = [].concat(o.material).map((m) => d.colors ? plastic(d.colors[m.name] || '#cccccc', { rough: 0.38 })
        : new THREE.MeshPhysicalMaterial({ color: d.tint || m.color, map: d.tint ? null : m.map, vertexColors: !!o.geometry.attributes.color && !m.map, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, side: m.side }));
      o.material = mats.length === 1 ? mats[0] : mats;
    }
  });
  const mixer = new THREE.AnimationMixer(model);
  const clip = d.clip ? (src.animations.find((a) => a.name.endsWith('|' + d.clip) || a.name.endsWith('_' + d.clip) || a.name === d.clip || a.name.startsWith(d.clip)) || src.animations[0]) : null;
  if (clip) { mixer.clipAction(clip).play(); mixer.setTime(0); }
  if (d.armsDown) lowerArms(model);
  // fit: longest side = d.size, centred, standing on the base
  const spin = new THREE.Group(); spin.add(model); if (d.rot) spin.rotation.set(...d.rot);
  const pivot = new THREE.Group(); pivot.add(spin); pivot.rotation.y = d.turn;
  if (d.horn) addHorn(pivot, model);
  const box = new THREE.Box3().setFromObject(pivot, true), sz = box.getSize(new THREE.Vector3());
  const s = d.size / Math.max(sz.x, sz.y, sz.z);
  pivot.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(pivot, true), c = box2.getCenter(new THREE.Vector3());
  pivot.position.set(-c.x, 0.14 - box2.min.y + (d.float ? 0.25 : 0) + (d.lift || 0), -c.z);
  const fp = box2.getSize(new THREE.Vector3());
  const base = new THREE.Group();
  const rx = Math.max(0.55, fp.x / 2 + 0.15), rz = Math.max(0.55, fp.z / 2 + 0.12);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 0.14, 64), plastic(t.main, { rough: 0.3 }));
  disc.scale.set(rx, 1, rz); disc.position.y = 0.07; disc.castShadow = disc.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 12, 96), plastic(t.light, { rough: 0.3 }));
  rim.rotation.x = Math.PI / 2; rim.scale.set(rx, rz, 1); rim.position.y = 0.14;
  base.add(disc, rim);
  const root = new THREE.Group(); root.add(base, pivot);
  root.userData.anim = clip ? (p) => mixer.setTime(p * clip.duration)
    : (p) => { const a = p * Math.PI * 2; pivot.position.y = py + 0.05 * Math.abs(Math.sin(a)); pivot.rotation.z = 0.04 * Math.sin(a); };
  const py = pivot.position.y;
  return root;
}

export const MODEL_TOYS = Object.fromEntries(Object.keys(DEFS).map((k) => [k, (t) => build(k, t)]));
export { DEFS };
