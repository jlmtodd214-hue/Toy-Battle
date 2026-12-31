// The colours of the two armies. The game itself only knows Red and Blue; here each side may be worn in another colour (a
// bot's is that of its card, a player's the one they chose), with its own pictures (tools/render/armies.py). A side without
// one looks as it always did.
import { PICTURES, NEAR } from './armies.js';

// what is drawn in code: main, dark and light, as rgb for light and glows, a pale one, and pale enough to write with
export const COLOURS = {
  red: { name: 'Red', main: '#e5484d', dark: '#9b1c22', light: '#ffb3b5', rgb: '255, 59, 66', pale: '255, 196, 190' },
  blue: { name: 'Blue', main: '#3b7dd8', dark: '#173f7a', light: '#b6d4ff', rgb: '41, 150, 255', pale: '190, 232, 255' },
  green: { name: 'Green', main: '#2fa53a', dark: '#12551b', light: '#9be69b', rgb: '62, 200, 74', pale: '205, 255, 205' },
  purple: { name: 'Purple', main: '#8a3fe0', dark: '#43157c', light: '#cfa8ff', rgb: '164, 84, 255', pale: '232, 208, 255' },
  gold: { name: 'Gold', pics: 'gold3', main: '#dca022', dark: '#6e4303', light: '#ffdc7a', rgb: '255, 190, 40', pale: '255, 240, 190' },
  brown: { name: 'Brown', main: '#a2602b', dark: '#4f2a0f', light: '#e6b88d', rgb: '205, 125, 62', pale: '248, 222, 196' },
};
// the bots' colours; one that is red or blue simply plays that side
export const ARMY = { coach: 'brown', easy: 'green', medium: 'blue', hard: 'red', expert: 'purple', master: 'gold' };
const SIDES = ['red', 'blue'], other = (s) => (s === 'red' ? 'blue' : 'red');

const worn = { red: null, blue: null };
export function setArmies(c) { for (const s of SIDES) worn[s] = COLOURS[c?.[s]] && c[s] !== s ? c[s] : null; }
export const tone = (s, own) => (worn[s] ? { ...own, ...COLOURS[worn[s]] } : own);

// Red's and Blue's pictures of the same thing have one painted picture between them: worn by the other side, the original will do
const pair = {}; for (const s of SIDES) for (const [n, f] of Object.entries(PICTURES[s[0]])) (pair[f] ||= {})[s] = n;
// pictures made again since, in a folder of their own: gold banners with a dark crown, Star with a horn and harness that go with the colour (tools/render/star.py)
const BETTER = { gold: [[/fort2d-(r|b|banners)/, 'gold4'], [/\/(star|unicorn)-/, 'gold3-star3']], green: [[/\/(star|unicorn)-/, 'green-star']], brown: [[/\/(star|unicorn)-/, 'brown-star']], purple: [[/\/(star|unicorn)-/, 'purple-star']] };
const better = (c, name) => BETTER[c]?.find(([re]) => re.test(name))?.[1];
// (its cards and its pictures may be in different folders: gold cards are lighter than gold toys)
const at = (c, name) => (/^(cards|wear)$/.test(name) && (c === 'red' || c === 'blue') ? `assets/ui/${name === 'cards' ? 'cards2' : name}-${c}.webp`
  : pair[name]?.[c] ? `assets/${pair[name][c]}.webp`
    : `assets/armies/${/^(cards|wear)$/.test(name) ? c : better(c, name) || COLOURS[c].pics || c}/${name}.webp`);
// The picture to show in place of this one (assets/….webp). One with something of both sides in it needs to be told whose is wanted.
export function dressed(path, side = null) {
  if (!path || !(worn.red || worn.blue)) return path;
  const name = path.slice(7, -5); if (side && !PICTURES[side[0]][name]) side = null;
  const s = side || SIDES.find((x) => PICTURES[x[0]][name]), f = s && worn[s] && PICTURES[s[0]][name];
  return f && (side || !PICTURES[other(s)[0]][name]) ? at(worn[s], f) : path;
}
// a picture in any colour, whatever the two sides are wearing (`red` and `blue`: the same picture for each of them)
export function inColour(red, blue, c) {
  if (c === 'red' || !COLOURS[c]) return red;
  const f = c !== 'blue' && PICTURES.b[blue.slice(7, -5)];
  return f ? at(c, f) : blue;
}
// the same for every picture named in a piece of html
export const dressAll = (html) => (worn.red || worn.blue ? html.replace(/assets\/[\w/-]+\.webp/g, (p) => dressed(p)) : html);
// The near base on a board (its picture has the name of the side whose end it is seen from) in its colour, to lay over it:
// [picture, x, y, width, height], as parts of the board; null when it looks as it is.
export function nearBase(path) {
  const name = path.slice(7, -5), box = NEAR[name], s = /2d-r/.test(name) ? 'red' : 'blue';
  return box && worn[s] ? [at(worn[s], `${name}-near`), ...box] : null;
}
// the game's own element holds what the style sheet needs of each side
export function wearArmies(el) {
  const url = (p) => `url(${new URL(p, document.baseURI).href})`;
  for (const s of SIDES) {
    if (!worn[s]) continue;
    const c = worn[s], C = COLOURS[c]; el.dataset[s] = c;
    for (const [k, v] of Object.entries({ sheet: url(at(c, 'cards')), wear: url(at(c, 'wear')), ride: url(dressed(`assets/boards/stadium2d-ride-${s}.webp`)), ride2: url(dressed(`assets/boards/stadium2d-ride-${s}2.webp`)), main: C.main, dark: C.dark, light: C.light, rgb: C.rgb, pale: C.pale })) el.style.setProperty(`--${s}-${k}`, v);
  }
}
// What every map needs of an army, its cards and toys, fetched one by one as soon as its card is tapped; another card tapped,
// and the rest is left. Your own are seen from behind.
const TOYS = Object.keys(PICTURES.b).filter((k) => /^troops\/.*-anim$/.test(k) && !/-[bcd]-/.test(k)) /* (what else a toy may do is fetched when a game is on) */, calling = {};
export async function callArmy(c, mine = false) {
  calling[mine] = c; if (!COLOURS[c]) return;
  for (const n of ['cards', 'wear', 'ring-b', 'badge-b', ...TOYS.filter((k) => k.includes('-back-') === mine)]) {
    if (calling[mine] !== c) return;
    try { await (await fetch(at(c, n))).blob(); } catch { return; }
  }
}
