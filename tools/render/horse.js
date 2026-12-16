// Star: "Cartoon Horse with animations" by Jungle Jim (CC BY 4.0, see models/LICENSE.txt),
// recoloured to a white coat with a team-coloured unicorn horn, playing the model's own idle loop.
import { THREE, plastic } from './lib.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CFG = { turn: Math.PI, size: 2.3 };
let src = null, whiteMap = null;

// Brown baked texture -> white coat: light areas become near-white, darker areas (mane, tail, hooves) soft grey.
function whiten(tex) {
  const img = tex.image, c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const L = (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255;
    const v = Math.min(1, Math.max(0, (L - 0.06) / 0.42)) ** 0.6;
    p[i] = 92 + (251 - 92) * v; p[i + 1] = 94 + (249 - 94) * v; p[i + 2] = 104 + (246 - 104) * v;
  }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = tex.flipY; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT;
  return t;
}

export async function loadHorse() {
  const g = await new GLTFLoader().loadAsync(new URL('./models/star-horse.glb', import.meta.url).href);
  src = g.scene; src.animations = g.animations;
  src.traverse((o) => { if (o.isMesh && !whiteMap && o.material.map) whiteMap = whiten(o.material.map); });
}

export function starHorse(t) {
  const model = src.clone(true);
  const bones = {}; model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  model.traverse((o) => {
    if (o.isSkinnedMesh) { o.skeleton = new THREE.Skeleton(o.skeleton.bones.map((b) => bones[b.name]), o.skeleton.boneInverses); o.bind(o.skeleton, o.bindMatrix); }
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      o.material = new THREE.MeshPhysicalMaterial({ map: whiteMap, normalMap: o.material.normalMap, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, side: THREE.DoubleSide });
    }
  });
  const mixer = new THREE.AnimationMixer(model);
  const clip = [...src.animations].sort((a, b) => b.duration - a.duration)[0];
  if (clip) { mixer.clipAction(clip).play(); mixer.setTime(0); }
  const pivot = new THREE.Group(); pivot.add(model); pivot.rotation.y = CFG.turn;
  if (clip) mixer.setTime(clip.duration * 0.3);
  pivot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pivot, true), sz = box.getSize(new THREE.Vector3());
  const s = CFG.size / Math.max(sz.x, sz.y, sz.z); pivot.scale.setScalar(s);
  pivot.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(pivot, true), c = b2.getCenter(new THREE.Vector3());
  pivot.position.set(-c.x, -b2.min.y, -c.z);
  pivot.updateMatrixWorld(true);
  addHorn(model, t);
  const root = new THREE.Group(); root.add(pivot);
  root.userData.anim = clip ? (p) => mixer.setTime(p * clip.duration) : () => {};
  return root;
}

// Spiralled horn in the team colour on the forehead, parented to the nearest head bone so it moves with the head.
function addHorn(model, t) {
  model.updateMatrixWorld(true);
  let mesh = null; model.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) return;
  const pos = mesh.geometry.attributes.position, v = new THREE.Vector3(), pts = [];
  for (let i = 0; i < pos.count; i += 2) { mesh.getVertexPosition(i, v); pts.push(v.clone().applyMatrix4(mesh.matrixWorld)); }
  const box = new THREE.Box3().setFromPoints(pts), len = box.max.z - box.min.z;
  // the head is the front end (+z after turning): take the highest point there that is not the ear tips
  const head = pts.filter((p) => p.z > box.max.z - 0.22 * len);
  const top = head.reduce((a, b) => (b.y > a.y ? b : a));
  const brow = head.filter((p) => p.y > top.y - 0.12 * len).reduce((a, b) => (b.z > a.z ? b : a));
  const at = new THREE.Vector3((box.min.x + box.max.x) / 2, brow.y - 0.02 * len, brow.z - 0.075 * len);
  let bone = null, best = Infinity;
  mesh.skeleton.bones.forEach((b) => { const d = b.getWorldPosition(new THREE.Vector3()).distanceTo(at); if (d < best) { best = d; bone = b; } });
  const H = 0.28 * len, R = 0.055 * len;
  const mat = new THREE.MeshPhysicalMaterial({ color: t.main, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const horn = new THREE.Group();
  horn.add(new THREE.Mesh(new THREE.ConeGeometry(R, H, 32), mat));
  const ridge = new THREE.MeshPhysicalMaterial({ color: t.light, roughness: 0.3, clearcoat: 0.8 });
  for (let i = 0; i < 4; i++) { const k = (i + 0.6) / 5; const ring = new THREE.Mesh(new THREE.TorusGeometry(R * (1 - k) * 1.02, R * 0.12, 8, 24), ridge); ring.position.y = -H / 2 + k * H; ring.rotation.x = Math.PI / 2 + 0.25; horn.add(ring); }
  horn.children[0].castShadow = true;
  // stand it on the brow, leaning forward a little
  horn.position.copy(at).add(new THREE.Vector3(0, H * 0.46, H * 0.06));
  horn.rotation.x = 0.35;
  horn.updateMatrixWorld(true);
  const m = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(horn.matrixWorld);
  horn.matrix.copy(m); horn.matrix.decompose(horn.position, horn.quaternion, horn.scale);
  bone.add(horn);
}
