// Real 3D models (CC0, see models/LICENSE.txt) turned into toy figurines: plastic shading,
// a team-coloured base, and the model's own animation clip for the idle loop.
import { THREE, plastic } from './lib.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// file, colours per material name, clip to loop, turn (radians to face +z), size (longest side)
const DEFS = {
  cat: { file: 'Cat', colors: { Grey: '#3c3d44', White: '#f4f1ea', Pink: '#f2a3b8' }, clip: 'Walking', turn: -Math.PI / 2, size: 2.1 },
  dog: { file: 'Dog', colors: { Dog: '#b07a45' }, clip: 'Walking', turn: -Math.PI / 2, size: 2.2 },
  wolf: { file: 'Wolf', colors: { Wolf: '#d9d6cc' }, clip: 'Walking', turn: -Math.PI / 2, size: 2.4 },
};
const cache = {};

export async function loadModels() {
  const loader = new FBXLoader();
  for (const [k, d] of Object.entries(DEFS)) cache[k] = await loader.loadAsync(`models/${d.file}.fbx`);
}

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
      const mats = [].concat(o.material).map((m) => plastic(d.colors[m.name] || '#cccccc', { rough: 0.38 }));
      o.material = mats.length === 1 ? mats[0] : mats;
    }
  });
  const mixer = new THREE.AnimationMixer(model);
  const clip = src.animations.find((a) => a.name.endsWith('|' + d.clip)) || src.animations[0];
  const action = mixer.clipAction(clip); action.play();
  mixer.setTime(0);
  // fit: longest side = d.size, centred, standing on the base
  const pivot = new THREE.Group(); pivot.add(model); pivot.rotation.y = d.turn;
  const box = new THREE.Box3().setFromObject(pivot), sz = box.getSize(new THREE.Vector3());
  const s = d.size / Math.max(sz.x, sz.y, sz.z);
  pivot.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(pivot), c = box2.getCenter(new THREE.Vector3());
  pivot.position.set(-c.x, 0.14 - box2.min.y, -c.z);
  const fp = box2.getSize(new THREE.Vector3());
  const base = new THREE.Group();
  const rx = Math.max(0.55, fp.x / 2 + 0.15), rz = Math.max(0.55, fp.z / 2 + 0.12);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.04, 0.14, 64), plastic(t.main, { rough: 0.3 }));
  disc.scale.set(rx, 1, rz); disc.position.y = 0.07; disc.castShadow = disc.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 12, 96), plastic(t.light, { rough: 0.3 }));
  rim.rotation.x = Math.PI / 2; rim.scale.set(rx, rz, 1); rim.position.y = 0.14;
  base.add(disc, rim);
  const root = new THREE.Group(); root.add(base, pivot);
  root.userData.anim = (p) => mixer.setTime(p * clip.duration);
  return root;
}

export const MODEL_TOYS = Object.fromEntries(Object.keys(DEFS).map((k) => [k, (t) => build(k, t)]));
