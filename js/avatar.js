// A player's avatar: one of the characters, in any of the colours, on a background of their choice. It is one number (`pic`)
// everywhere: on this phone, in message links and on the leaderboard. 0 to 15 are from before there was a choice of
// colours: a character in red on red, or in blue on blue.
import { avatarSrc } from './troops.js';
import { usual } from './looks.js';
import { COLOURS, inColour } from './army.js';

export const TONES = Object.keys(COLOURS);
export const GROUNDS = [['Red', '#c9323a', '#7d141b'], ['Blue', '#3f86e0', '#17438c'], ['Green', '#43b04c', '#15602a'], ['Purple', '#9a55e6', '#4b1f8f'], ['Gold', '#ffcf4a', '#c4780c'], ['Teal', '#35c4c0', '#0c6470'], ['Pink', '#ff86b8', '#b5316e'], ['Night', '#5a6796', '#1b2145']];
export const LAST = 16 + 8 * TONES.length * GROUNDS.length - 1, FIRST = 7; // (FIRST: Roxy, until one is made)

export const COACH = 'coach', FACE = 'assets/cards/coach.webp'; // (a wizard of its own, not one of the toys: tools/render/coach.py) the Coach's own face, for nobody else: never in a link or on the leaderboard
export const pack = ({ toy, tone, ground }) => 16 + toy + 8 * (tone + TONES.length * ground);
export function unpack(pic) {
  if (!Number.isInteger(pic) || pic < 0 || pic > LAST) pic = FIRST;
  if (pic < 16) return { toy: pic % 8, tone: pic >> 3, ground: pic >> 3 };
  const n = pic - 16;
  return { toy: n % 8, tone: (n >> 3) % TONES.length, ground: Math.floor((n >> 3) / TONES.length) };
}
export const art = (pic) => { if (pic === COACH) return FACE; const a = unpack(pic); return avatarSrc(a.toy, TONES[a.tone]); };
// the same from head to foot, for where it stands by itself (Cap'n's card picture has no boots)
export const full = (pic) => { const a = pic === COACH ? {} : unpack(pic); return a.toy === 2 && /capn/.test(art(pic)) ? `<img class="whole" src="${inColour('assets/troops/capn2-red.webp', 'assets/troops/capn2-blue.webp', TONES[a.tone])}" alt="" draggable="false">` : `<img src="${art(pic)}" alt="" draggable="false">`; };
export const paint = (ground) => `radial-gradient(circle at 50% 28%, ${GROUNDS[ground][1]}, ${GROUNDS[ground][2]} 85%)`;
export const face = (pic, cls = '') => { const a = pic === COACH ? { toy: COACH, ground: 4 } : unpack(pic); return `<span class="face t${a.toy} ${cls}" style="background:${paint(a.ground)}"><img src="${art(pic)}" alt="" draggable="false"></span>`; };
export const called = (pic) => { const a = unpack(pic); return `${usual(a.toy).name}, ${COLOURS[TONES[a.tone]].name}, on ${GROUNDS[a.ground][0]}`; };
