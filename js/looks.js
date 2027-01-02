// Character looks. Each of the 8 character slots (★, 1–7) keeps its strength and effect,
// but players can swap which toy plays it and rename it. Saved per device.
export const LOOKS = {
  bop: { file: 0, name: 'Bop', title: 'Jack-in-the-Box', quote: 'Surprise!' },
  rattles: { file: 'skully2', frames: 76, rows: 2, rest: [[0, 4], [31, 45], [71, 75]], badges: { front: [-93, -166, 68, -146], back: [-70, -157, 78, -150] }, acts: [{ file: 'skully-b', frames: 48, badges: { front: [-94, -166], back: [-70, -158] } }], name: 'Rattles', title: 'Skeleton Warrior', quote: 'I have a bone to pick!' },
  rumble: { file: 2, name: 'Rumble', title: 'Tin Drummer', quote: 'Fall in, troops!' },
  cosmo: { file: 3, name: 'Cosmo', title: 'Toy Astronaut', quote: 'One small step for toys!' },
  dusty: { file: 4, name: 'Dusty', title: 'Toy Cowboy', quote: 'Yee-haw, over the fence!' },
  volt: { file: 'robot4', frames: 56, badges: { front: [-60, -145, 49, -141], back: [-62, -141, 59, -142] }, gun: { front: [.865, .425], back: [.225, .37], frames: [30, 35, 39] }, acts: [{ file: 'robot-b', frames: 52, badges: { front: [-74, -152], back: [-64, -156] } }], name: 'Volt', title: 'Combat Robot', quote: 'Target locked.' },
  cuddles: { file: 6, name: 'Cuddles', title: 'Teddy Medic', quote: 'Group hug!' },
  treads: { file: 7, name: 'Treads', title: 'Wind-up Tank', quote: 'Rolling out!' },
  pegasus: { file: 'pegasus', name: 'Skydancer', title: 'Toy Pegasus', quote: 'Up, up and away!' },
  unicorn: { file: 'unicorn', name: 'Sparkle', title: 'Toy Unicorn', quote: 'Magic on the move!' },
  unicorn2: { file: 'star', frames: 32, badges: { front: [-84, -157, 40, -149], back: [-42, -155, 57, -154] }, acts: [{ file: 'star-d', frames: 36, badges: { front: [-90, -158], back: [-50, -164] } }], name: 'Twinkle', title: 'Classic Toy Unicorn', quote: 'Sparkles never go out of style!' },
  dragon: { file: 'dragon', name: 'Ember', title: 'Toy Dragon', quote: 'Feeling fired up!' },
  trex: { file: 'trex', name: 'Chomper', title: 'Toy T. rex', quote: 'Tiny arms, big roar!' },
  trex2: { file: 'roxy', frames: 32, badges: { front: [-81, -157, 42, -146], back: [-52, -142, 76, -142] }, acts: [{ file: 'roxy-b', frames: 48, badges: { front: [-82, -158], back: [-52, -142] } }], name: 'Stomper', title: 'Classic Toy T. rex', quote: 'Old school roar!' },
  dino: { file: 'dino', name: 'Trike', title: 'Toy Triceratops', quote: 'Horns first!' },
  monkey: { file: 'hook', frames: 32, badges: { front: [-75, -163, 87, -168], back: [-89, -163, 74, -149] }, acts: [{ file: 'hook-b', frames: 40, badges: { front: [-70, -174], back: [-100, -184] } }], name: 'Cap\'n Banana', title: 'Monkey Pirate', quote: 'Arr, hand over the bananas!' },
  duck: { file: 'kwak', frames: 32, badges: { front: [-47, -139, 67, -148], back: [-60, -139, 38, -135] }, acts: [{ file: 'kwak-b', frames: 44, badges: { front: [-48, -140], back: [-64, -144] } }], name: 'Mallory', title: 'Toy Mallard', quote: 'Quack attack!' },
  lion: { file: 'lion', name: 'Sunny', title: 'Toy Lion', quote: 'Hear me roar!' },
  commando: { file: 'capn2', frames: 56, badges: { front: [-67, -142, 66, -141], back: [-75, -139, 54, -139] }, acts: [{ file: 'capn-b', frames: 32, badges: { front: [-68, -142], back: [-76, -140] } }], name: 'Scout', title: 'Toy Commando', quote: 'Eyes on the prize!' },
  guard: { file: 'guard', name: 'Sarge', title: 'Toy Guard', quote: 'Left, right, left!' },
  knight: { file: 'jumbo', frames: 32, badges: { front: [-56, -151, 52, -151], back: [-55, -146, 51, -141] }, acts: [{ file: 'jumbo-b', frames: 46, badges: { front: [-76, -160], back: [-72, -152] } }], name: 'Sir Clank', title: 'Toy Knight', quote: 'For the toybox!' },
  ninja: { file: 'ninja', name: 'Shade', title: 'Toy Ninja', quote: 'You never saw me.' },
  wizard: { file: 'wizard', name: 'Merlo', title: 'Toy Wizard', quote: 'Abraca-toy-bra!' },
  golem: { file: 'golem', name: 'Boulder', title: 'Stone Golem', quote: 'Me. Stack. Rocks.' },
  kraken: { file: 'kraken', name: 'Inky', title: 'Wind-up Kraken', quote: 'Eight arms, all hugs.' },
  penguin: { file: 'penguin', name: 'Waddles', title: 'Toy Penguin', quote: 'Cool under pressure.' },
  snowman: { file: 'snowman', name: 'Flurry', title: 'Toy Snowman', quote: 'Chill out!' },
  mouse: { file: 'mouse', name: 'Squeaks', title: 'Wind-up Mouse', quote: 'Wind me up!' },
  frog: { file: 'frog', name: 'Ribbit', title: 'Frog Prince', quote: 'Hop to it!' },
  ghost: { file: 'ghost', name: 'Boo', title: 'Toy Ghost', quote: 'Boo-yah!' },
  doll: { file: 'doll', name: 'Nesta', title: 'Nesting Doll', quote: "There's more of me inside." },
  mech: { file: 'mech', name: 'Stomper', title: 'Mech Walker', quote: 'Systems go.' },
  rocket: { file: 'rocket', name: 'Zoom', title: 'Toy Rocket', quote: '3, 2, 1… blast off!' },
  top: { file: 'top', name: 'Whirl', title: 'Spinning Top', quote: 'Round and round!' },
};
// A map may have a cast of its own (from the user's drawings: tools/render/princess/cast.py), in slots ★, 1–7. They look the same in either army.
const CASTS = { princess: ['tink', 'belle', 'tiana', 'jasmine', 'rapunzel', 'ariel', 'ella', 'aurora'] };
Object.assign(LOOKS, {
  tink: { file: 'princess2/tink', plain: true, frames: 40, badges: { front: [-62, -158], back: [-76, -150] }, acts: [{ file: 'princess2/tink-b', frames: 50, badges: { front: [-92, -124], back: [-86, -128] } }], name: 'Tink', title: 'Garden Fairy', quote: "A little dust goes a long way!" },
  belle: { file: 'princess2/belle', plain: true, frames: 40, badges: { front: [-52, -142], back: [-52, -142] }, acts: [{ file: 'princess2/belle-b', frames: 50, badges: { front: [-52, -142], back: [-52, -142] } }], name: 'Belle', title: 'Book Lover', quote: "Just one more chapter!" },
  tiana: { file: 'princess2/tiana', plain: true, frames: 40, badges: { front: [-52, -142], back: [-52, -142] }, acts: [{ file: 'princess2/tiana-b', frames: 50, badges: { front: [-54, -142], back: [-52, -142] } }], name: 'Tiana', title: 'Frog Friend', quote: "Hop to it!" },
  jasmine: { file: 'princess2/jasmine', plain: true, frames: 40, badges: { front: [-56, -144], back: [-54, -142] }, acts: [{ file: 'princess2/jasmine-b', frames: 50, badges: { front: [-60, -144], back: [-56, -142] } }], name: 'Jasmine', title: 'Keeper of the Lamp', quote: "Be careful what you wish for!" },
  rapunzel: { file: 'princess2/rapunzel', plain: true, frames: 40, badges: { front: [-54, -142], back: [-54, -142] }, acts: [{ file: 'princess2/rapunzel-b', frames: 50, badges: { front: [-54, -142], back: [-52, -144] } }], name: 'Rapunzel', title: 'Lantern Light', quote: "There is nowhere I can't reach!" },
  ariel: { file: 'princess2/ariel', plain: true, frames: 40, badges: { front: [-60, -144], back: [-52, -142] }, hand: { front: [.33, .33], back: [.64, .33] }, acts: [{ file: 'princess2/ariel-b', frames: 50, badges: { front: [-80, -142], back: [-60, -146] } }], name: 'Ariel', title: 'Little Mermaid', quote: "Finders, keepers!" },
  ella: { file: 'princess2/ella', plain: true, frames: 40, badges: { front: [-54, -144], back: [-52, -142] }, acts: [{ file: 'princess2/ella-b', frames: 50, badges: { front: [-58, -144], back: [-52, -142] } }], name: 'Cinderella', title: 'Glass Slipper', quote: "Home before midnight!" },
  aurora: { file: 'princess2/aurora', plain: true, frames: 40, badges: { front: [-52, -142], back: [-52, -142] }, acts: [{ file: 'princess2/aurora-b', frames: 50, badges: { front: [-52, -142], back: [-52, -142] } }], name: 'Aurora', title: 'Sleeping Beauty', quote: "Well rested and ready!" },
});
let stage = null; // the cast of the map that is on
export const setStage = (theme) => { stage = CASTS[theme] || null; };
export const DEFAULT_LOOK = ['bop', 'rattles', 'rumble', 'cosmo', 'dusty', 'volt', 'cuddles', 'treads'];
export const MAX_NAME = 16;
export const FILE = 'assets/cast.json';

// The cast everyone sees: { slot: { look, name } }, published in assets/cast.json.
let cast = {};

// Keep only valid entries that differ from the original.
export function clean(c = {}) {
  const out = {};
  for (let t = 0; t < 8; t++) {
    const e = c[t] || {};
    const look = LOOKS[e.look] && !LOOKS[e.look].plain ? e.look : DEFAULT_LOOK[t];
    let name = typeof e.name === 'string' ? e.name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) : '';
    if (name === LOOKS[look].name) name = '';
    if (look !== DEFAULT_LOOK[t] || name) out[t] = name ? { look, name } : { look };
  }
  return out;
}
export const applyCast = (c) => { cast = clean(c); };
export const current = () => JSON.parse(JSON.stringify(cast));

export async function loadCast() {
  try {
    const res = await fetch(FILE, { cache: 'no-cache' });
    if (res.ok) applyCast(await res.json());
  } catch { /* offline: keep the originals */ }
}

// { look, name } for a slot (from the map's cast or the shared one, or from a draft being edited).
export const slot = (t, c = null) => (stage && !c ? { look: stage[t], name: LOOKS[stage[t]].name } : usual(t, c || cast));
// the toy itself, whatever map is on: for the players' and bots' own pictures, reactions ...
export function usual(t, c = cast) {
  const e = c[t] || {};
  const look = LOOKS[e.look] && !LOOKS[e.look].plain ? e.look : DEFAULT_LOOK[t];
  return { look, name: (e.name || '').trim() || LOOKS[look].name };
}
export const fileFor = (t) => LOOKS[slot(t).look].file;
export function setSlot(c, t, look, name) { c[t] = { look, name: (name || '').trim().slice(0, MAX_NAME) }; }

// Picks made before characters were shared were kept on the phone; offer them as the starting draft once.
const LEGACY = 'tt.cast';
export function legacyDraft() { try { return JSON.parse(localStorage.getItem(LEGACY)) || null; } catch { return null; } }
export function clearLegacy() { try { localStorage.removeItem(LEGACY); } catch {} }
