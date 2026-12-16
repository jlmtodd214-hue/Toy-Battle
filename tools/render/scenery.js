// CC0 scenery models (see scenery/LICENSE.txt), loaded once and cloned onto the boards.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// key: [file, { kenney: colours stored as sRGB, col: material-name -> colour }]
const DEFS = {
  tree: ['mg/CommonTree_1.gltf'], flowerbush: ['mg/Bush_Common_Flowers.gltf'],
  fence: ['nk/fence_simple.glb', { kenney: 1, col: { wood: '#a6774a', woodDark: '#7a5232' } }], plankfence: ['nk/fence_planks.glb', { kenney: 1, col: { wood: '#a6774a' } }],
  carrot: ['nk/crop_carrot.glb', { kenney: 1, col: { grass: '#4f9e3f' } }], pumpkin: ['nk/crop_pumpkin.glb', { kenney: 1, col: { grass: '#4f9e3f' } }],
  toadstools: ['x/mushrooms.glb'],
  lavaspire: ['nk/rock_tallA.glb', { kenney: 1, col: { dirt: '#4a3a30', grass: '#ff7a1a' } }], lavastone: ['nk/stone_tallB.glb', { kenney: 1, col: { stone: '#3d332e' } }],
  boulder: ['mg/Rock_Medium_1.gltf'], craterrock: ['sp/Rock_Large.glb'], deadtree: ['mg/DeadTree_1.gltf'], twisted: ['mg/TwistedTree_1.gltf'], lavaplant: ['sp/Tree_Lava.glb'],
  grave1: ['gy/gravestone-round.glb', { tint: '#b4b4bc' }], grave2: ['gy/gravestone-cross.glb', { tint: '#b4b4bc' }], grave3: ['gy/gravestone-bevel.glb', { tint: '#b4b4bc' }], grave4: ['gy/gravestone-broken.glb', { tint: '#b4b4bc' }], grave5: ['gy/gravestone-decorative.glb', { tint: '#b4b4bc' }],
  cross: ['gy/cross.glb', { tint: '#b4b4bc' }], pine: ['gy/pine.glb', { tint: '#5f7d5a' }], pinecrooked: ['gy/pine-crooked.glb', { tint: '#5f7d5a' }], ironfence: ['gy/iron-fence.glb'], lantern: ['gy/lantern-candle.glb'], gyrocks: ['gy/rocks.glb'],
  // winter village (Kenney Holiday Kit)
  reindeer2: ['hk/reindeer2.glb'], // "Reindeer 3D" by soufiane oujihi, CC BY 4.0 (see scenery/LICENSE.txt)
  sleigh: ['hk/sleigh.glb'], // "Santa Claus's Sleigh" by unleasharun, CC BY 4.0 (see scenery/LICENSE.txt)
  xmaslit: ['hk/xmas-lit.glb'], // "2.5k Followers Christmas Special" by Mateusz Woliński, CC BY 4.0 (see scenery/LICENSE.txt)
  xmaspine: ['hk/xmas-pine.glb'], // "Christmas Tree" by Marc Sawyer, CC BY 4.0 (see scenery/LICENSE.txt)
  snowpine1: ['hk/tree-snow-a.glb'], snowpine2: ['hk/tree-snow-b.glb'], snowpine3: ['hk/tree-snow-c.glb'], xmastree: ['hk/tree-decorated-snow.glb'],
  snowman: ['hk/snowman.glb'], snowmanhat: ['hk/snowman-hat.glb'], hklantern: ['hk/lantern.glb'], hkbench: ['hk/bench.glb'],
  gift1: ['hk/present-a-cube.glb'], gift2: ['hk/present-a-round.glb'], gift3: ['hk/present-b-cube.glb'], gift4: ['hk/present-b-rectangle.glb'],
  snowrocks: ['hk/rocks-medium.glb'], snowpile: ['hk/snow-pile.glb'], snowflat: ['hk/snow-flat.glb'], caneR: ['hk/candy-cane-red.glb'], caneG: ['hk/candy-cane-green.glb'],
  reindeer: ['hk/reindeer.glb'], sled: ['hk/sled.glb'], nutcracker: ['hk/nutcracker.glb'], wreath: ['hk/wreath-decorated.glb'], gingerbread: ['hk/gingerbread-man.glb'],
  candles: ['kk/candleBundle.glb'], jack: ['kk/jackolantern_big.glb', { tint: '#b8470a' }], cauldron: ['kk/cauldron.glb'],
  sail: ['wc/boat-sail-a.glb'], rowboat: ['wc/boat-row-small.glb'], fishing: ['wc/boat-fishing-small.glb'], canoe: ['nk/canoe.glb', { kenney: 1 }], flagbuoy: ['wc/buoy-flag.glb'],
  cupcake: ['fd/cupcake.glb'], donut: ['fd/donut-sprinkles.glb'], lolly: ['fd/lollypop.glb'], swirl: ['kk/lollipopA.glb'], icecream: ['fd/ice-cream.glb'], sundae: ['fd/sundae.glb'],
  cake: ['fd/cake-birthday.glb'], candybar: ['fd/candy-bar.glb'], cookie: ['fd/cookie-chocolate.glb'], popsicle: ['fd/popsicle.glb'], wrapped: ['kk/candyA.glb'], candybucket: ['kk/candyBucket.glb'],
  palm: ['nk/tree_palmTall.glb', { kenney: 1, col: { leafsGreen: '#3f9a3a' } }], palmbend: ['nk/tree_palmBend.glb', { kenney: 1, col: { leafsGreen: '#3f9a3a' } }], palmshort: ['nk/tree_palmShort.glb', { kenney: 1, col: { leafsGreen: '#3f9a3a' } }],
  buoy: ['wc/buoy.glb'], speedboat: ['wc/boat-speed-a.glb'],
  sandspire: ['nk/stone_tallB.glb', { kenney: 1, col: { stone: '#d9b98a' } }],
  dome: ['sp/Geodesic_Dome.glb'], pod: ['sp/House_Pod.glb'], solar: ['sp/Solar_Panel_Ground.glb'], radar: ['sp/Roof_Radar.glb'], rover: ['sp/Rover.glb'],
  ship: ['sp/Spaceship.glb'], crate: ['sp/Pickup_Crate.glb'], moonrock: ['sp/Rock_Large.glb'], planet: ['sp/Planet.glb'], alienplant: ['sp/Tree_Spiral.glb'],
};
const T = {};
export async function loadScenery() {
  const L = new GLTFLoader(), base = new URL('./scenery/', import.meta.url).href;
  await Promise.all(Object.entries(DEFS).map(async ([k, [file, o = {}]]) => {
    const o3 = (await L.loadAsync(base + file)).scene;
    o3.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = m.receiveShadow = true;
      m.material = [].concat(m.material).map((mt) => {
        mt = mt.clone();
        if (o.kenney) mt.color.convertSRGBToLinear();
        if (o.col?.[mt.name]) mt.color.set(o.col[mt.name]);
        if (o.tint) mt.color.set(o.tint);
        return mt;
      });
      if (m.material.length === 1) m.material = m.material[0];
    });
    const b = new THREE.Box3().setFromObject(o3, true), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const k1 = 1 / Math.max(sz.x, sz.y, sz.z);
    const g = new THREE.Group(); o3.scale.setScalar(k1); o3.position.set(-c.x * k1, -b.min.y * k1, -c.z * k1); g.add(o3);
    T[k] = g;
  }));
}
// A model scaled so its largest side is `size` board units, turned randomly (or by o.ry).
export function sc(key, size, r, o = {}) {
  const inner = T[key].clone(); inner.scale.setScalar(size);
  inner.rotation.y = o.ry ?? r() * Math.PI * 2;
  const g = new THREE.Group(); g.add(inner); return g;
}
export const pick = (r, keys) => keys[Math.floor(r() * keys.length)];
