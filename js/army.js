// A bot's army in the colour of its card. The game itself only knows Red and Blue; here the side a bot plays gets another
// colour to be shown in, and its own pictures (tools/render/armies.py). No army: Red and Blue as they are.
import { PICTURES } from './armies.js';

// what is drawn in code: main, dark and light, as rgb for light and glows, a pale one, and pale enough to write with
export const COLOURS = {
  green: { name: 'Green', main: '#2fa53a', dark: '#12551b', light: '#9be69b', rgb: '62, 200, 74', pale: '205, 255, 205' },
  purple: { name: 'Purple', main: '#8a3fe0', dark: '#43157c', light: '#cfa8ff', rgb: '164, 84, 255', pale: '232, 208, 255' },
  gold: { name: 'Gold', pics: 'gold3', main: '#dca022', dark: '#6e4303', light: '#ffdc7a', rgb: '255, 190, 40', pale: '255, 240, 190' },
  brown: { name: 'Brown', main: '#a2602b', dark: '#4f2a0f', light: '#e6b88d', rgb: '205, 125, 62', pale: '248, 222, 196' },
};
// the bots' colours; one that is red or blue simply plays that side
export const ARMY = { coach: 'brown', easy: 'green', medium: 'blue', hard: 'red', expert: 'purple', master: 'gold' };

let side = null, colour = null;
export function setArmy(s = null, c = null) { [side, colour] = COLOURS[c] ? [s, c] : [null, null]; }
export const tone = (s, own) => (s === side ? { ...own, ...COLOURS[colour] } : own);
// (its cards and its pictures may be in different folders: gold cards are lighter than gold toys)
const at = (c, name) => `assets/armies/${/^(cards|wear)$/.test(name) ? c : c === 'gold' && /fort2d-(r|b|banners)/.test(name) ? 'gold4' : COLOURS[c].pics || c}/${name}.webp`, file = (name) => at(colour, name);
// The picture to show in place of this one (assets/….webp).
export function dressed(path) {
  const name = side && path && PICTURES[side[0]][path.slice(7, -5)];
  return name ? file(name) : path;
}
// the same for every picture named in a piece of html
export const dressAll = (html) => (side ? html.replace(/assets\/[\w/-]+\.webp/g, dressed) : html);
// the game's own element says which side it is and holds what the style sheet needs
export function wearArmy(el) {
  if (!side) return;
  const url = (p) => `url(${new URL(p, document.baseURI).href})`, C = COLOURS[colour], S = el.style;
  el.dataset.army = side;
  for (const [k, v] of Object.entries({ sheet: url(file('cards')), wear: url(file('wear')), ride: url(dressed(`assets/boards/stadium2d-ride-${side}.webp`)), ride2: url(dressed(`assets/boards/stadium2d-ride-${side}2.webp`)), banners: url(dressed('assets/boards/fort2d-banners.webp')), main: C.main, dark: C.dark, light: C.light, rgb: C.rgb, pale: C.pale })) S.setProperty(`--army-${k}`, v);
}
// What every map needs of a new army, its cards and toys, fetched one by one as soon as its card is tapped; another card tapped, and the rest is left.
const TOYS = Object.entries(PICTURES.b).filter(([k]) => /^troops\/.*-anim$/.test(k)).map(([, v]) => v);
let calling = null;
export async function callArmy(c) {
  calling = c; if (!COLOURS[c]) return;
  for (const n of ['cards', 'wear', 'ring-b', 'badge-b', ...TOYS]) {
    if (calling !== c) return;
    try { await (await fetch(at(c, n))).blob(); } catch { return; }
  }
}
