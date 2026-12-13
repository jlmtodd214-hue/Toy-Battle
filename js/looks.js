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

const KEY = 'tt.cast';
function read() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
let cast = read();

// { look, name } for a slot, with defaults filled in.
export function slot(t) {
  const c = cast[t] || {};
  const look = LOOKS[c.look] ? c.look : DEFAULT_LOOK[t];
  return { look, name: (c.name || '').trim() || LOOKS[look].name };
}
export const fileFor = (t) => LOOKS[slot(t).look].file;
export function setSlot(t, look, name) {
  const def = LOOKS[look].name;
  name = (name || '').trim().slice(0, MAX_NAME);
  cast[t] = { look, name: name === def ? '' : name };
  if (look === DEFAULT_LOOK[t] && !cast[t].name) delete cast[t];
  try { localStorage.setItem(KEY, JSON.stringify(cast)); } catch {}
}
export function resetAll() { cast = {}; try { localStorage.removeItem(KEY); } catch {} }
