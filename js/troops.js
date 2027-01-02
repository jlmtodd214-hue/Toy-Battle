import { LOOKS, slot, usual, fileFor } from './looks.js';
import { typeOf, ownerOf } from './engine.js';
import { dressed, inColour } from './army.js';

// Original toy characters. All art is inline SVG (viewBox 0 0 100 100), tinted by team.
export const TEAM = {
  red: { main: '#e5484d', dark: '#9b1c22', light: '#ffb3b5', name: 'Red' },
  blue: { main: '#3b7dd8', dark: '#173f7a', light: '#b6d4ff', name: 'Blue' },
};

// Strength and effect are fixed per slot; the toy, name, title and quote come from the player's chosen look.
// {n} in an effect is replaced by the slot's current name.
const EFFECTS = {
  0: 'No effect. As a joker, {n} may be placed on top of any enemy Troop, and any enemy Troop may cover it.',
  1: 'You may draw 2 Troops from your reserve and place them on your rack. (Only 1 if you already have 7.)',
  2: 'You may place 1 extra Troop on the Terrain and apply its effect.',
  3: 'You may choose 1 visible enemy Troop adjacent to {n} (one path away) and discard it face up.',
  4: 'You may ignore the connection rule and place {n} on any base. (To land on the enemy H.Q., which is not a base, {n} must be connected.)',
  5: "You may take, at random, 1 Troop from your opponent's rack and discard it face up.",
  6: 'You may draw 1 Troop from your reserve and place it on your rack.',
  7: 'No effect.',
};
// The same in a few words, for the in-game message panels (they must not cover the board).
const EFFECTS_SHORT = {
  0: 'Goes on top of any enemy Troop, but any enemy Troop can cover it.',
  1: 'Draw up to 2 Troops from your reserve.',
  2: 'Lets you place 1 extra Troop right away.',
  3: 'Smash 1 enemy Troop one path away.',
  4: 'Goes on any base. Only the enemy H.Q. still needs a path.',
  5: "Blast 1 random Troop off your opponent's rack.",
  6: 'Draw 1 Troop from your reserve.',
  7: 'No effect, just the strongest Troop.',
};
export const effectText = (t, name) => EFFECTS[t].replaceAll('{n}', name);
const troop = (t) => ({
  get name() { return slot(t).name; },
  get title() { return LOOKS[slot(t).look].title; },
  get quote() { return LOOKS[slot(t).look].quote; },
  get effect() { return EFFECTS[t].replaceAll('{n}', slot(t).name); },
  brief: EFFECTS_SHORT[t],
});
export const TROOPS = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((t) => [t, troop(t)]));

const pic = (type, file, color, end = '') => dressed(`assets/troops/${file}${LOOKS[slot(type).look].plain ? '' : `-${color}`}${end}.webp`); // (plain: the same in both colours)
export const src = (type, color) => pic(type, fileFor(type), color);
export const sheetSrc = (type, color) => pic(type, fileFor(type), color, '-anim');
// Same toy seen from behind: used for the viewer's own pieces on the board (they face the opponent).
export const backSheetSrc = (type, color) => pic(type, fileFor(type), color, '-back-anim');
// The other things a toy may be seen doing (looks.js: acts), number 1 on; 0 is what it usually does. Drawn by tools/render/acts.py.
export const actsOf = (type) => LOOKS[slot(type).look].acts || [];
export const actSrc = (type, color, act, back) => (act ? pic(type, actsOf(type)[act - 1].file, color, `${back ? '-back' : ''}-anim`) : (back ? backSheetSrc : sheetSrc)(type, color));
export const lookSrc = (look, color, anim = false) => `assets/troops/${LOOKS[look].file}-${color}${anim ? '-anim.webp' : '.webp'}`;
export const FRAMES = 20, LOOP_S = 1.6, FRAME_PX = 384, TALL = 1.25;
// Phase offset tied to a shared clock, so a redraw continues the loop instead of restarting it.
const phase = (seed = 0) => -(((typeof performance !== 'undefined' ? performance.now() / 1000 : 0) + seed * 0.37) % LOOP_S).toFixed(2);

// Rendered 3D toy (see tools/render). With 'idle' it plays the character's own animation loop.
// Card-only artwork for some looks (hand and discard cards); the board keeps the 3D figure.
const CARD_ART = {
  unicorn: { red: 'assets/cards/unicorn.webp', blue: 'assets/cards/unicorn-blue.webp' },
  unicorn2: { red: 'assets/cards/unicorn.webp', blue: 'assets/cards/unicorn-blue.webp' }, // Twinkle uses Star's card picture
  trex: { red: 'assets/cards/trex.webp', blue: 'assets/cards/trex.webp' },
  trex2: { red: 'assets/cards/trex.webp', blue: 'assets/cards/trex.webp' }, // Stomper uses Roxy's card picture
  rattles: { red: 'assets/cards/skull-red.webp', blue: 'assets/cards/skull-blue.webp' }, // Skully's card
  knight: { red: 'assets/cards/knight-red.webp', blue: 'assets/cards/knight-blue.webp' }, // Jumbo's card
  monkey: { red: 'assets/cards/monkey-red.webp', blue: 'assets/cards/monkey-blue.webp', plume: true }, // Hook's card
  duck: { red: 'assets/cards/duck-red.webp', blue: 'assets/cards/duck-blue.webp', sides: true }, // Kwak's card
  commando: { red: 'assets/cards/capn-red.webp', blue: 'assets/cards/capn-blue.webp', sides: true }, // Cap'n's card
  volt: { red: 'assets/cards/robot4-red.webp', blue: 'assets/cards/robot4-blue.webp', zoom: 1.25, sides: true }, // XB-42's card
};
for (const k in LOOKS) if (LOOKS[k].plain) { const f = `assets/cards/${k}.webp`; CARD_ART[k] = { red: f, blue: f, asis: true, ...(/belle|aurora/.test(k) ? { sides: true } : {}) }; } // (shown as it was drawn)
// Path of a look's still card picture for this team, or null when it has none.
const artSrc = (type, color, of = slot) => CARD_ART[of(type).look]?.[color] || null;
export const cardArtSrc = (type, color = 'red') => dressed(artSrc(type, color));
// a toy that stands for someone is itself on every map
export const faceArtSrc = (type, color = 'red') => (typeof type === 'string' ? type : dressed(artSrc(type, color, usual))); // (or a picture of its own: the Coach)
export const avatarSrc = (type, c) => inColour(artSrc(type, 'red', usual), artSrc(type, 'blue', usual), c);

// The same picture painted on the card's board (tools/render/painted.py, then toon.py 1): hand cards and discards
export const paintedSrc = (type, color = 'red') => (CARD_ART[slot(type).look]?.asis ? artSrc(type, color) : dressed(artSrc(type, color)?.replace('.webp', '-toon2.webp') || null));

// Still card picture and its overlap options (sides / zoom / dx) for the 2D boards.
export function cardArtInfo(type, color = 'red') {
  const a = CARD_ART[slot(type).look], f = a?.[color];
  return f ? { src: paintedSrc(type, color), sides: !!a.sides, plume: !!a.plume, zoom: a.zoom || 0, dx: a.dx || 0 } : null;
}

export function cardArtImg(type, color = 'red') {
  const a = CARD_ART[slot(type).look], f = a?.[color];
  // dx: nudge the picture sideways (percent of its width)
  // zoom: show the picture larger (anchored near its upper middle so the head stays in view)
  const st = [a?.dx ? `translate:${a.dx}% 0` : '', a?.zoom ? `scale:${a.zoom};transform-origin:50% 22%` : ''].filter(Boolean).join(';');
  // sides: the picture may overlap the frame on the right as well as the left (still trimmed at the bottom)
  // plume: the top of the picture may (Hook's feather)
  return f ? `<img class="troop-art card-img${a.sides ? ' sides' : ''}${a.plume ? ' plume' : ''}" src="${paintedSrc(type, color)}" alt="" draggable="false"${st ? ` style="${st}"` : ''}>` : '';
}

export function troopArt(type, color, cls = '') {
  if (cls.includes('idle') && !LOOKS[slot(type).look].frames) { // the loops drawn in 2D have another length (they only play on the board)
    const delay = phase(type);
    return `<span class="troop-art sprite t${type}"><i style="background-image:url(${sheetSrc(type, color)});animation-delay:${delay}s"></i></span>`;
  }
  return `<img class="troop-art t${type} ${cls}" src="${src(type, color)}" alt="" draggable="false">`;
}

// Animated toy for the board SVG: a one-frame window sliding over the sprite sheet. Every toy turns its page on
// the same beat (playSprites), so the board is redrawn 12 times a second however many toys stand on it.
const BEAT = LOOP_S * 1000 / FRAMES;
// A look with a rest (looks.js) stands a while longer before its loop starts again: these of its frames, one breath, follow the last one.
const rests = {}, restOf = (look) => (rests[look] ??= (LOOKS[look].rest || []).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i)));
const frameNow = (offset, n = FRAMES) => (Math.floor(performance.now() / BEAT) + offset) % n;
// Have a toy that carries a blaster charge it up now, whatever it was doing (looks.js: gun.frames = the first frame of
// that, the one in which its own shot leaves, and where it goes on). Returns where the barrel's end is, as parts of the
// picture, and in how many ms it fires; null for toys without one.
export function fireToy(token, type, back) {
  const gun = LOOKS[slot(type).look].gun, im = token.querySelector('.flip'); if (!gun || !im) return null;
  const now = performance.now(), at = Math.floor(now / BEAT), [from, shot, on] = gun.frames;
  im.frameNow = (n) => { const f = Math.floor(performance.now() / BEAT) - at; return (from + f < shot ? from + f : on + f - (shot - from)) % n; };
  // one that is doing something else stops doing it, and goes on with that afterwards
  const id = token.dataset.card;
  if (doing.get(id)) {
    shooting.add(id); wearAct(token, id, 0, back);
    setTimeout(() => { shooting.delete(id); if (token.isConnected && token.dataset.card === id && im.isConnected) { const b = Math.floor(performance.now() / BEAT); im.frameNow = (n) => (Math.floor(performance.now() / BEAT) - b) % n; wearAct(token, id, doing.get(id) || 0, back); drawSprites(token); } }, (at + gun.frames[1] - from + LOOKS[slot(type).look].frames - on) * BEAT - now);
  }
  drawSprites(token);
  return { at: gun[back ? 'back' : 'front'], ms: (at + shot - from) * BEAT - now };
}
// Where the hand is that one without a blaster throws from (as parts of its picture).
export const handOf = (type, back) => LOOKS[slot(type).look].hand?.[back ? 'back' : 'front'];
// Which of its acts each toy on the board is doing: toys of a kind that can be seen together do different things as far as
// there are any left, and a toy goes on with its own for as long as it can be seen.
const guns = {}, doing = new Map(), shooting = new Set(), have = new Set(); let seen = new Set();
export const actNow = (id) => (shooting.has(id) ? 0 : doing.get(id) || 0);
export const got = (url) => have.add(url); // this sheet is on the phone already
function choose(id, others, back, any) {
  const t = typeOf(id), used = [0, ...actsOf(t).map(() => 0)]; for (const o of others) if (o !== id && typeOf(o) === t) used[doing.get(o) || 0]++;
  const may = used.map((_, k) => !k || any || have.has(actSrc(t, ownerOf(id), k, back))), least = Math.min(...used.filter((_, k) => may[k])), was = doing.get(id);
  if (!(was < used.length && used[was] <= least)) doing.set(id, used.findIndex((q, k) => may[k] && q === least));
}
// tops: the toys that can be seen now. One that has just come does nothing that would still have to be fetched, or it would
// not be seen at first; but a board that is shown for the first time waits for its toys.
export function settle(tops, flip) {
  const old = tops.filter((id) => seen.has(id)), any = !old.length, there = [...old];
  for (const id of tops) if (!seen.has(id)) { choose(id, there, ownerOf(id) === (flip ? 'blue' : 'red'), any); there.push(id); }
  seen = new Set(tops);
  for (const id of tops) if (actNow(id) && LOOKS[slot(typeOf(id)).look].gun) { const url = actSrc(typeOf(id), ownerOf(id), 0, ownerOf(id) === (flip ? 'blue' : 'red')); if (!guns[url]) { (guns[url] = new Image()).src = url; guns[url].decode().catch(() => {}); } } // it may have to shoot any moment
}
// The sheet a toy will be seen in once it comes to the top, to fetch it before that.
export function sheetFor(id, back) {
  if (!seen.has(id)) choose(id, seen, back, true);
  return actSrc(typeOf(id), ownerOf(id), actNow(id), back);
}
function wearAct(token, id, act, back) {
  const svg = token.querySelector('svg'), box = document.createElement('div'), size = +svg.getAttribute('width'), top = +svg.getAttribute('y') + +svg.getAttribute('height') - size;
  box.innerHTML = troopSpriteSVG(typeOf(id), ownerOf(id), svg.getAttribute('x'), top, size, 0, back, act);
  for (const [to, from] of [[svg, box.firstChild], [svg.querySelector('.flip'), box.querySelector('.flip')]]) {
    for (const { name } of [...to.attributes]) if (!from.hasAttribute(name)) to.removeAttribute(name);
    for (const { name, value } of from.attributes) to.setAttribute(name, value);
  }
}
// act: which of the things it can do; those are drawn in taller pictures, with room above it to jump.
export function troopSpriteSVG(type, color, x, y, size, seed = 0, back = false, act = 0) {
  if (act) {
    const { frames: n } = actsOf(type)[act - 1], h = FRAME_PX * TALL;
    return `<svg x="${x}" y="${y - size * (TALL - 1)}" width="${size}" height="${size * TALL}" viewBox="0 0 ${FRAME_PX} ${h}" overflow="hidden">
    <image class="flip" data-o="${Math.round(seed * 0.37 / LOOP_S * FRAMES) % n}" data-n="${n}" data-row="${n}" href="${actSrc(type, color, act, back)}" width="${FRAME_PX * n}" height="${h}"/></svg>`;
  }
  const { look } = slot(type), { frames: n = FRAMES, rows = 1 } = LOOKS[look], rest = restOf(look).length; // toys drawn in 2D (tools/render/toy2d.py) have a longer loop, a very long one lies in two rows
  return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 ${FRAME_PX} ${FRAME_PX}" overflow="hidden">
    <image class="flip" data-o="${Math.round(seed * 0.37 / LOOP_S * FRAMES) % (n + rest)}" data-n="${n}"${rest ? ` data-rest="${look}"` : ''} data-row="${n / rows}" href="${back ? backSheetSrc(type, color) : sheetSrc(type, color)}" width="${FRAME_PX * n / rows}" height="${FRAME_PX * rows}"/></svg>`;
}
export function drawSprites(root) {
  for (const im of root.getElementsByClassName('flip')) {
    const n = +im.dataset.n, row = +im.dataset.row || n, rest = im.dataset.rest ? restOf(im.dataset.rest) : [], at = im.frameNow ? im.frameNow(n) : frameNow(+im.dataset.o, n + rest.length), f = at < n ? at : rest[at - n];
    const x = String(-FRAME_PX * (f % row)), y = String(-FRAME_PX * Math.floor(f / row));
    if (im.getAttribute('x') !== x) im.setAttribute('x', x);
    if (row < n && im.getAttribute('y') !== y) im.setAttribute('y', y);
  }
}
// Returns a function that stops the loop. Nothing runs while the app is in the background.
export function playSprites(root) {
  let timer;
  const beat = () => { if (!document.hidden) drawSprites(root); timer = setTimeout(beat, BEAT - (performance.now() % BEAT) + 1); };
  beat();
  return () => clearTimeout(timer);
}

// Small effect icons (viewBox 0 0 24 24).
const ICON = {
  0: '<path d="M3 9.5C4.6 10.6 6 11 7.6 10.9C8.6 9.6 10.4 8.9 12.6 9.2C12 8.1 11.8 6.9 12.2 5.7C12.9 3.7 15 2.6 17 3.1C18.6 3.5 19.6 4.7 19.9 6.1L23 6.9L20 8.4C19.6 9.6 18.7 10.6 17.6 11.1C19.6 12.1 20.9 13.8 20.8 15.8C20.6 19 17.4 21 13 21H9C5.3 21 2.6 18.7 2.4 15.4C2.3 13.2 2.6 11.3 3 9.5Z" fill="#fff" stroke="#1d1d1d" stroke-width="1.5" stroke-linejoin="round"/>',
  1: '<rect x="3" y="6" width="9" height="13" rx="2" fill="#fff" stroke="#1d1d1d" stroke-width="1.5"/><rect x="7" y="4" width="9" height="13" rx="2" fill="#fff" stroke="#1d1d1d" stroke-width="1.5"/><text x="18.5" y="22" font-size="9" font-weight="900" text-anchor="middle" fill="#1d1d1d">+2</text>',
  2: '<rect x="4" y="9" width="9" height="12" rx="2" fill="#fff" stroke="#1d1d1d" stroke-width="1.5"/><path d="M17 3v10M12 8h10" stroke="#1d1d1d" stroke-width="2.5" stroke-linecap="round"/>',
  3: '<rect x="4" y="5" width="13" height="15" rx="2" fill="#fff" stroke="#1d1d1d" stroke-width="1.5"/><path d="M7 9l7 7M14 9l-7 7" stroke="#e5484d" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="12.5" r="2" fill="#1d1d1d"/>',
  4: '<ellipse cx="13" cy="7" rx="8" ry="3.5" fill="none" stroke="#a9803f" stroke-width="2.2"/><path d="M6 21 Q4 13 9 9" fill="none" stroke="#a9803f" stroke-width="2"/><path d="M14 13l6 5-6 3z" fill="#1d1d1d"/>',
  5: '<rect x="3" y="5" width="11" height="15" rx="2" fill="#fff" stroke="#1d1d1d" stroke-width="1.5"/><path d="M5.5 9l6 7M11.5 9l-6 7" stroke="#e5484d" stroke-width="2.2" stroke-linecap="round"/><path d="M19 2l-4 8h4l-3 8" fill="none" stroke="#f2b705" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>',
  6: '<rect x="5" y="5" width="11" height="15" rx="2" fill="#fff" stroke="#1d1d1d" stroke-width="1.5"/><text x="19" y="22" font-size="9" font-weight="900" text-anchor="middle" fill="#1d1d1d">+1</text>',
  7: '<path d="M6 20V9l6-5 6 5v11z" fill="#9aa3ad" stroke="#1d1d1d" stroke-width="1.5"/>',
};
export const effectIconInner = (t) => (t ? ICON[t] : ICON[0].replace(/d="[^"]*"/, `d="${wildPath()}"`));
export const effectIcon = (t) => `<svg viewBox="0 0 24 24" class="fx-icon">${effectIconInner(t)}</svg>`;

// The piece of worn board a card is printed on (assets/ui/cards-*.webp): six of them, each worn in its own way.
// A toy's three copies get three different ones, and each card keeps its own.
export const piece = (cls = '') => `<i class="cboard ${cls}"><i></i></i>`;
export const wear = (id) => (+id[1] + 'abc'.indexOf(id[2])) % 6;

// Small white duck silhouette used instead of a number for the wild card (strength 0).
export const DUCK_PATH = 'M3 9.5C4.6 10.6 6 11 7.6 10.9C8.6 9.6 10.4 8.9 12.6 9.2C12 8.1 11.8 6.9 12.2 5.7C12.9 3.7 15 2.6 17 3.1C18.6 3.5 19.6 4.7 19.9 6.1L23 6.9L20 8.4C19.6 9.6 18.7 10.6 17.6 11.1C19.6 12.1 20.9 13.8 20.8 15.8C20.6 19 17.4 21 13 21H9C5.3 21 2.6 18.7 2.4 15.4C2.3 13.2 2.6 11.3 3 9.5Z';
// On a map with a cast of its own, a fairy's star and its sparkles.
const STAR_PATH = 'M10.8 3.2C12.6 9.1 14.9 11.4 20.8 13.2C14.9 15.0 12.6 17.3 10.8 23.2C9.0 17.3 6.7 15.0 0.8 13.2C6.7 11.4 9.0 9.1 10.8 3.2ZM20 0.4C20.7 3.0 21.6 3.9 24.2 4.6C21.6 5.3 20.7 6.2 20 8.8C19.3 6.2 18.4 5.3 15.8 4.6C18.4 3.9 19.3 3.0 20 0.4Z';
export const wildPath = () => (LOOKS[slot(0).look].plain ? STAR_PATH : DUCK_PATH);
export function duckIcon(cls = 'duck-ico') {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-label="wild"><path d="${wildPath()}" fill="#fff" stroke="#0b1024" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
}
export const badgeHTML = (t) => (t === 0 ? duckIcon() : t);

export function cardHTML(id, { count = 1, locked = false, extraClass = '', still = false } = {}) {
  const t = +id[1];
  const color = id[0] === 'r' ? 'red' : 'blue';
  const tr = TROOPS[t];
  return `
  <div class="card ${color} ${locked ? 'locked' : ''} ${cardArtImg(t, color) ? 'has-img' : ''} ${extraClass}" data-id="${id}" data-type="${t}" style="--v:${wear(id)}">
    ${piece()}${piece('front')}${piece('wear')}
    <div class="card-badge">${badgeHTML(t)}</div>
    <div class="card-art">${cardArtImg(t, color) || troopArt(t, color, still ? '' : 'idle')}</div>
    <div class="card-name">${tr.name}</div>
    ${t === 7 ? '' : `<div class="card-fx">${effectIcon(t)}</div>`}
    ${count > 1 ? `<div class="card-count">×${count}</div>` : ''}
    ${locked ? '<div class="card-lock">📌</div><i class="cboard ice"><i></i></i>' : ''}
  </div>`;
}

// v: which of the six pieces
export function cardBackHTML(color, locked = false, idx = -1, v = Math.max(0, idx)) {
  return `<div class="card-back ${color} ${locked ? 'locked' : ''} ${locked === 'away' ? 'away' : ''}" data-index="${idx}" style="--v:${v % 6}">${piece()}${locked === 'away' || !locked ? '' : piece('ice')}</div>`;
}
