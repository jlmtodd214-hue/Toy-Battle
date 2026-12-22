// Rendering stage: renderer, studio lighting, export helpers.
import { THREE } from './lib.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { TOYS as BASE, TEAM, medalCoin } from './toys.js';
import { LOOK_TOYS } from './toys2.js';
import { loadHorse, starHorse } from './horse.js';
import { loadDino, roxyDino } from './dino.js';
const TOYS = { ...BASE, ...LOOK_TOYS, unicorn: starHorse, unicorn2: LOOK_TOYS.unicorn, trex: roxyDino, trex2: LOOK_TOYS.trex, starhorse: starHorse }; // Star (unicorn look) uses the horse model
export { loadHorse, loadDino };

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping; // keeps paint colours pure (ACES washed reds out to pink)
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
export { renderer, envTex };

// The look of the character cards: warm light from the front, a violet-blue glow round the edges, deep shadows,
// rich paint. LOOK holds the numbers; grade() is the last step on every picture.
export const LOOK = {
  toy: { key: 2.7, env: 0.66, hemi: 0.5, rimL: 3.2, rimR: 2.4, fill: 0.4 },
  board: { key: 1.75, env: 0.3, hemi: 0.5, rim: 0.8 },
  grade: { toy: { contrast: 0.42, sat: 1.05, vib: 0.2 }, board: { contrast: 0.5, sat: 1.05, vib: 0.3, cap: 0.62 } },
};
export function grade(canvas, { contrast = 0, sat = 1, vib = 0, gamma = 1, cap = 1 } = {}) {
  const g = canvas.getContext('2d'), im = g.getImageData(0, 0, canvas.width, canvas.height), d = im.data;
  // S-curve: darks go deeper, lights stay bright
  const curve = new Float32Array(256).map((_, i) => { const x = (i / 255) ** gamma, s = x * x * (3 - 2 * x); return (x + (s - x) * contrast) * 255; });
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const r = curve[d[i]], gr = curve[d[i + 1]], b = curve[d[i + 2]];
    const l = 0.299 * r + 0.587 * gr + 0.114 * b, mx = Math.max(r, gr, b), s = mx ? (mx - Math.min(r, gr, b)) / mx : 0;
    let k = 1 + (sat - 1 + vib * (1 - s)) * Math.min(1, s * 6); // muted colours gain most, greys and whites stay clean
    if (s * k > cap) k = (cap + (s * k - cap) * 0.4) / s; // ease off before colours turn neon
    d[i] = l + (r - l) * k; d[i + 1] = l + (gr - l) * k; d[i + 2] = l + (b - l) * k;
  }
  g.putImageData(im, 0, 0);
  return canvas;
}

// High-quality still: render at ss× size with ambient occlusion, then downsample (anti-aliasing).
export function renderHQ(scene, cam, w, h, { ss = 2, ao = null, clearAlpha = 0, look = null } = {}) {
  ss = Math.min(ss, Math.sqrt(33e6 / (w * h))); // Chrome quietly shrinks bigger canvases, which shifted the wide pool board
  const W = Math.floor(w * ss), H = Math.floor(h * ss);
  renderer.setPixelRatio(1);
  renderer.setSize(W, H);
  renderer.setClearColor(0x000000, clearAlpha);
  if (ao) {
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
    const composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(1);
    composer.setSize(W, H);
    composer.addPass(new RenderPass(scene, cam));
    const gtao = new GTAOPass(scene, cam, W, H);
    gtao.updateGtaoMaterial({ radius: ao.radius, distanceExponent: 1, thickness: ao.thickness ?? 1, scale: 1, samples: 16 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    gtao.blendIntensity = ao.intensity ?? 1;
    composer.addPass(gtao);
    composer.addPass(new OutputPass());
    composer.render();
    gtao.dispose(); composer.dispose(); rt.dispose();
  } else {
    renderer.render(scene, cam);
  }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(renderer.domElement, 0, 0, W, H, 0, 0, w, h);
  return look ? grade(c, look) : c;
}

export function toyScene(obj) {
  const scene = new THREE.Scene();
  const L = LOOK.toy;
  scene.environment = envTex; scene.environmentIntensity = L.env;
  const key = new THREE.DirectionalLight('#ffedd2', L.key);
  key.position.set(3, 6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 20 });
  key.shadow.radius = 10;
  key.shadow.bias = -0.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#5b6bff', L.rimL);
  rim.position.set(-4, 2.2, -3);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight('#7a6bff', L.rimR);
  rim2.position.set(4.5, 2, -3.5);
  scene.add(rim2);
  scene.add(new THREE.HemisphereLight('#dfe6ff', '#6b4a3a', L.hemi));
  const fill = new THREE.DirectionalLight('#ffe2c4', L.fill);
  fill.position.set(-3, 1.5, 5);
  scene.add(fill);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.ShadowMaterial({ color: '#140a2e', opacity: 0.42 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  scene.add(obj);
  return scene;
}

const TOY_AO = { radius: 0.2, thickness: 1, intensity: 1 };

function toyCamera() {
  const cam = new THREE.PerspectiveCamera(25, 1, 0.1, 100);
  cam.position.set(1.3, 2.6, 6.2);
  cam.lookAt(0, 1.08, 0);
  return cam;
}

export function renderToy(type, color, size = 512) {
  renderer.setPixelRatio(1);
  renderer.setSize(size, size);
  renderer.setClearColor(0x000000, 0);
  const obj = TOYS[type](TEAM[color]);
  obj.rotation.y = -0.32;
  obj.userData.anim?.(0.3);
  const scene = toyScene(obj);
  return renderHQ(scene, toyCamera(), size, size, { ao: TOY_AO, look: LOOK.grade.toy }).toDataURL('image/png');
}

// Idle animation as a horizontal sprite sheet (frames left to right, one loop).
export function renderToySheet(type, color, size = 256, frames = 20, back = false) {
  renderer.setPixelRatio(1);
  renderer.setSize(size, size);
  renderer.setClearColor(0x000000, 0);
  const obj = TOYS[type](TEAM[color]);
  obj.rotation.y = back ? Math.PI - 0.32 : -0.32; // back: facing away from the viewer, toward the opponent
  const scene = toyScene(obj), cam = toyCamera();
  const sheet = document.createElement('canvas');
  sheet.width = size * frames; sheet.height = size;
  const g = sheet.getContext('2d');
  for (let i = 0; i < frames; i++) {
    obj.userData.anim(i / frames);
    g.drawImage(renderHQ(scene, cam, size, size, { ao: TOY_AO, look: LOOK.grade.toy }), i * size, 0);
  }
  return sheet.toDataURL('image/webp', 0.86);
}

export function renderCoin(size = 128) {
  renderer.setSize(size, size);
  renderer.setClearColor(0x000000, 0);
  const scene = toyScene(medalCoin());
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  cam.position.set(0, 4.2, 1.6);
  cam.lookAt(0, 0.1, 0);
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL('image/png');
}
export const LOOK_KEYS = Object.keys(LOOK_TOYS);
