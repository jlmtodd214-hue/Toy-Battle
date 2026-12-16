// Roxy: the user's Meshy dinosaur model, painted with the colours of Roxy's card picture
// (projected from the card art onto the mesh, see _preview/paint.html). No rig, so a gentle toy idle.
import { THREE } from './lib.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let geo = null;
export async function loadDino() {
  const g = await new GLTFLoader().loadAsync(new URL('./models/roxy-dino.glb', import.meta.url).href);
  g.scene.traverse((o) => { if (o.isMesh && !geo) geo = o.geometry; });
}

export function roxyDino() {
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35 }));
  m.castShadow = m.receiveShadow = true;
  const pivot = new THREE.Group(); pivot.add(m);
  geo.computeBoundingBox();
  const sz = geo.boundingBox.getSize(new THREE.Vector3()), s = 2.25 / Math.max(sz.x, sz.y, sz.z);
  m.scale.setScalar(s);
  m.position.y = -geo.boundingBox.min.y * s;
  const root = new THREE.Group(); root.add(pivot);
  root.userData.anim = (p) => {
    // little stomp-and-roar: bob on the beat, lean back and rear up once per loop
    const a = p * Math.PI * 2, roar = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (p - 0.55) / 0.35))));
    pivot.position.y = 0.04 * Math.abs(Math.sin(2 * a));
    pivot.rotation.z = 0.05 * Math.sin(2 * a);
    pivot.rotation.x = -0.14 * roar;
    pivot.rotation.y = 0.08 * Math.sin(a);
  };
  return root;
}
