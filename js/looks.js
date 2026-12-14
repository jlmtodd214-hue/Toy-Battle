// Character looks. Each of the 8 character slots (★, 1–7) keeps its strength and effect,
// but players can swap which toy plays it and rename it. Saved per device.
export const LOOKS = {
  bop: { file: 0, name: 'Bop', title: 'Jack-in-the-Box', quote: 'Surprise!' },
  rattles: { file: 1, name: 'Rattles', title: 'Skeleton Warrior', quote: 'I have a bone to pick!' },
  rumble: { file: 2, name: 'Rumble', title: 'Tin Drummer', quote: 'Fall in, troops!' },
  cosmo: { file: 3, name: 'Cosmo', title: 'Toy Astronaut', quote: 'One small step for toys!' },
  dusty: { file: 4, name: 'Dusty', title: 'Toy Cowboy', quote: 'Yee-haw, over the fence!' },
  volt: { file: 5, name: 'Volt', title: 'Combat Robot', quote: 'Target locked.' },
  cuddles: { file: 6, name: 'Cuddles', title: 'Teddy Medic', quote: 'Group hug!' },
  treads: { file: 7, name: 'Treads', title: 'Wind-up Tank', quote: 'Rolling out!' },
  pegasus: { file: 'pegasus', name: 'Skydancer', title: 'Toy Pegasus', quote: 'Up, up and away!' },
  unicorn: { file: 'unicorn', name: 'Sparkle', title: 'Toy Unicorn', quote: 'Magic on the move!' },
  dragon: { file: 'dragon', name: 'Ember', title: 'Toy Dragon', quote: 'Feeling fired up!' },
  trex: { file: 'trex', name: 'Chomper', title: 'Toy T. rex', quote: 'Tiny arms, big roar!' },
  dino: { file: 'dino', name: 'Trike', title: 'Toy Triceratops', quote: 'Horns first!' },
  monkey: { file: 'monkey', name: 'Cap\'n Banana', title: 'Monkey Pirate', quote: 'Arr, hand over the bananas!' },
  cat: { file: 'cat', name: 'Whiskers', title: 'Toy Cat', quote: 'Nine lives, zero fear.' },
  dog: { file: 'dog', name: 'Biscuit', title: 'Toy Pup', quote: 'Fetch this!' },
  wolf: { file: 'wolf', name: 'Frost', title: 'Toy Wolf', quote: 'The pack is back.' },
  m_robot: { file: 'm_robot', name: 'Sprocket', title: 'Wind-up Robot', quote: 'Beep boop, coming through!' },
  m_trex: { file: 'm_trex', name: 'Fang', title: 'Raptor Figure', quote: 'Fast feet, sharp teeth!' },
  m_pinkdino: { file: 'm_pinkdino', name: 'Bubblegum', title: 'Toy Dino', quote: 'Big neck, bigger heart.' },
  m_unicorn: { file: 'm_unicorn', name: 'Moonbeam', title: 'Unicorn Figure', quote: 'Horn of glory!' },
  m_knight: { file: 'm_knight', name: 'Sir Gallant', title: 'Knight Figure', quote: 'Steel and courage!' },
  m_astronaut: { file: 'm_astronaut', name: 'Orbit', title: 'Space Cadet', quote: 'Houston, we have a winner.' },
  m_bear: { file: 'm_bear', name: 'Honey', title: 'Teddy Bear', quote: 'Bear hugs for everyone!' },
  m_ghost: { file: 'm_ghost', name: 'Wisp', title: 'Spooky Ghost', quote: 'Wooo-hoo!' },
  m_snowman: { file: 'm_snowman', name: 'Sleet', title: 'Snowman Figure', quote: 'Let it snow!' },
  m_skeleton: { file: 'm_skeleton', name: 'Bones', title: 'Skeleton Figure', quote: 'Rattle and roll!' },
  m_rocket: { file: 'm_rocket', name: 'Blastoff', title: 'Tin Rocket', quote: 'Next stop: their H.Q.!' },
  duck: { file: 'duck', name: 'Mallory', title: 'Toy Mallard', quote: 'Quack attack!' },
  lion: { file: 'lion', name: 'Sunny', title: 'Toy Lion', quote: 'Hear me roar!' },
  commando: { file: 'commando', name: 'Scout', title: 'Toy Commando', quote: 'Eyes on the prize!' },
  guard: { file: 'guard', name: 'Sarge', title: 'Toy Guard', quote: 'Left, right, left!' },
  knight: { file: 'knight', name: 'Sir Clank', title: 'Toy Knight', quote: 'For the toybox!' },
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
    const look = LOOKS[e.look] ? e.look : DEFAULT_LOOK[t];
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

// { look, name } for a slot (from the shared cast, or from a draft being edited).
export function slot(t, c = cast) {
  const e = c[t] || {};
  const look = LOOKS[e.look] ? e.look : DEFAULT_LOOK[t];
  return { look, name: (e.name || '').trim() || LOOKS[look].name };
}
export const fileFor = (t) => LOOKS[slot(t).look].file;
export function setSlot(c, t, look, name) { c[t] = { look, name: (name || '').trim().slice(0, MAX_NAME) }; }

// Picks made before characters were shared were kept on the phone; offer them as the starting draft once.
const LEGACY = 'tt.cast';
export function legacyDraft() { try { return JSON.parse(localStorage.getItem(LEGACY)) || null; } catch { return null; } }
export function clearLegacy() { try { localStorage.removeItem(LEGACY); } catch {} }
