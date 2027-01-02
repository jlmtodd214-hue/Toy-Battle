// SVG board renderer. Two layers:
//  - static: terrain art (textures, paths, bases, H.Q.) — rendered once per map/orientation
//  - dynamic: medals, troops, highlights and tap targets — re-rendered every update
import { LOOKS, slot } from './looks.js';
import { dressed, nearBase, tone } from './army.js';
import { TEAM, TROOPS, troopSpriteSVG, actsOf, actNow, settle, src, wildPath, cardArtInfo, effectIconInner, piece } from './troops.js';
import { topOf, ownerOf, typeOf } from './engine.js';
import { C, P } from './paint.js';
import { LAYOUT } from './layout.js';
import { FLOW } from './flow.js';
import { GLOW } from './glow.js';
import { PITCH } from './pitch.js';
import { POOL } from './pool.js';
import { PLANTS } from './wind.js';
import { PALMS, PLANKS } from './lava.js';
import { FLAT_LAYOUT } from './layout-flat.js';

// Image space of the rendered boards (square; see tools/render).
export const W = 1600, H = 1600;
// discs and badges of the standing toys, in the same rich paint as the cards
const PAINT = { red: { main: '#dc2a30', dark: '#8a1319', light: '#ff8a80' }, blue: { main: '#1f68dc', dark: '#123a80', light: '#7db4ff' } };
const EXT = { bot: 1000, top: 500, lap: 40 }; // ground strips beyond the image (tools/render/boards.js renderBoardExt)
const WIDE = { pool: 1.5, pool2d: 1.25 }; // keep in step with tools/render (boards.js, pool2d.py)
const BASE = 128, HQ = 176;

export const SPECIAL_ICON = {
  retreat: '<path d="M12 3l6 6h-4v6h-4V9H6z" fill="#fff" stroke="#1d1d1d" stroke-width="1.5" stroke-linejoin="round"/><rect x="4" y="17" width="16" height="4" rx="1.5" fill="#c8873a" stroke="#1d1d1d" stroke-width="1.5"/>',
  draw: '<rect x="5" y="5" width="11" height="15" rx="2" fill="#fff" stroke="#1d1d1d" stroke-width="1.5"/><text x="19" y="22" font-size="9" font-weight="900" text-anchor="middle" fill="#1d1d1d">+1</text>',
  push: '<path d="M12 4v16M4 12h16" stroke="#1d1d1d" stroke-width="2"/><path d="M12 2l3 4H9zM12 22l3-4H9zM2 12l4 3V9zM22 12l-4 3V9z" fill="#ff7a1a" stroke="#1d1d1d" stroke-width="1"/>',
  revive: '<rect x="5" y="9" width="12" height="12" rx="2" fill="#fff" stroke="#1d1d1d" stroke-width="1.5"/><path d="M12 8c-2-4-8-1-4 3l4 3 4-3c4-4-2-7-4-3z" fill="#ff5c7a" stroke="#1d1d1d" stroke-width="1.2"/>',
  pick: '<g transform="rotate(-22 12 12)"><ellipse cx="12" cy="13.6" rx="8.6" ry="5.6" fill="none" stroke="#4d2900" stroke-width="5.6"/><ellipse cx="12" cy="11.4" rx="8.6" ry="5.6" fill="none" stroke="#4d2900" stroke-width="5.6"/><ellipse cx="12" cy="13.6" rx="8.6" ry="5.6" fill="none" stroke="#d98a10" stroke-width="3.2"/><ellipse cx="12" cy="11.4" rx="8.6" ry="5.6" fill="none" stroke="#ffc22e" stroke-width="2.8"/><path d="M4 9.6A8.6 5.6 0 0 1 12.5 5.8" fill="none" stroke="#fff6c8" stroke-width="1.4" stroke-linecap="round"/></g>',
  snipe: '<circle cx="12" cy="12" r="7" fill="none" stroke="#1d1d1d" stroke-width="2"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6" stroke="#1d1d1d" stroke-width="2"/><circle cx="12" cy="12" r="2" fill="#e5484d"/>',
  ice: '<g fill="none" stroke-linecap="round"><g stroke="#0b4f9e" stroke-width="4.4"><path d="M12 2.4v19.2M3.7 7.2l16.6 9.6M20.3 7.2L3.7 16.8M9.4 3.8L12 6.4l2.6-2.6M9.4 20.2l2.6-2.6 2.6 2.6M3.6 10.6l3.5-1-1-3.4M20.4 13.4l-3.5 1 1 3.4M20.4 10.6l-3.5-1 1-3.4M3.6 13.4l3.5 1-1 3.4"/></g><path d="M12 2.4v19.2M3.7 7.2l16.6 9.6M20.3 7.2L3.7 16.8M9.4 3.8L12 6.4l2.6-2.6M9.4 20.2l2.6-2.6 2.6 2.6M3.6 10.6l3.5-1-1-3.4M20.4 13.4l-3.5 1 1 3.4M20.4 10.6l-3.5-1 1-3.4M3.6 13.4l3.5 1-1 3.4" stroke="#7fe6ff" stroke-width="1.9"/></g>',
  rose: '<path d="M12 21.500V13M12 18.500C9.500 18.500 8 17.300 7.500 15.300 10 15.200 11.500 16.300 12 18.500ZM12 17C14.300 17 15.800 15.800 16.300 13.800 14 13.700 12.500 14.800 12 17ZM12 13.500C8.600 13.500 6.600 11.200 6.800 7.400 7 6 7.600 5 8.400 4.300L10.200 5.600 12 2.800 13.800 5.600 15.600 4.300C16.400 5 17 6 17.200 7.400 17.400 11.200 15.400 13.500 12 13.500Z" fill="#3a1d00" stroke="#3a1d00" stroke-width="3.400" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 21.500V13M12 18.500C9.500 18.500 8 17.300 7.500 15.300 10 15.200 11.500 16.300 12 18.500ZM12 17C14.300 17 15.800 15.800 16.300 13.800 14 13.700 12.500 14.800 12 17Z" fill="#3fae3a" stroke="#3fae3a" stroke-width="1.500" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 13.500C8.600 13.500 6.600 11.200 6.800 7.400 7 6 7.600 5 8.400 4.300L10.200 5.600 12 2.800 13.800 5.600 15.600 4.300C16.400 5 17 6 17.200 7.400 17.400 11.200 15.400 13.500 12 13.500Z" fill="#f5203c" stroke="#ff8a96" stroke-width=".9" stroke-linejoin="round"/><path d="M8.300 7.300C10 9.500 13 9.800 15.700 7.300M12 9.300V11.500" fill="none" stroke="#a80a24" stroke-width="1.200" stroke-linecap="round"/>',
  carpet: '<path d="M4 9.500C8 6.500 11 11 14.500 8.500 17 6.800 18.500 7.200 20.500 8.500L19 17C15.500 14.500 13 18.500 9.500 16.500 7 15.200 5 16 3.500 17.500Z" fill="#5a3bd6" stroke="#3a1d00" stroke-width="3.600" stroke-linejoin="round"/><path d="M4 9.500C8 6.500 11 11 14.500 8.500 17 6.800 18.500 7.200 20.500 8.500L19 17C15.500 14.500 13 18.500 9.500 16.500 7 15.200 5 16 3.500 17.500Z" fill="#5a3bd6" stroke="#ffc638" stroke-width="1.700" stroke-linejoin="round"/><path d="M12 10.200l2 2.400-2.300 2.400-2-2.300z" fill="#e2343f" stroke="#ffc638" stroke-width="1"/>',
  hair: '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12.6 14.4c-5 .6-9-1.4-9-5 0-3.500 4-6.200 8.700-6.200s8.300 2.600 8.300 5.800c0 3-3.400 5.200-8 5.400-1.500 2.800 1.700 3.500 1 6.400" stroke="#6b3600" stroke-width="5"/><path d="M12.6 14.4c-5 .6-9-1.4-9-5 0-3.500 4-6.200 8.700-6.200s8.300 2.600 8.300 5.800c0 3-3.400 5.200-8 5.400-1.500 2.800 1.700 3.500 1 6.400" stroke="#ffc638" stroke-width="2.700"/></g>',
  mystery: '<rect x="4" y="4" width="16" height="16" rx="4" fill="#ffd23f" stroke="#1d1d1d" stroke-width="1.5"/><text x="12" y="17.5" font-size="14" font-weight="900" text-anchor="middle" fill="#1d1d1d" font-family="Nunito, sans-serif">?</text>',
  shield: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="#7df9ff" stroke="#1d1d1d" stroke-width="1.5"/><path d="M9 9l6 6M15 9l-6 6" stroke="#e5484d" stroke-width="2.2" stroke-linecap="round"/>',
};

// Round enamel badge with the effect icon.
const badge = (x, y, kind, r = 25) => `<g transform="translate(${x} ${y})" filter="url(#b-drop-s)">
  ${C(0, 0, r + 4, '#c98a2c')}${C(0, 0, r, '#fbf6ea', 's')}
  <g transform="translate(${-r * 0.7} ${-r * 0.7}) scale(${(r * 1.4) / 24})">${SPECIAL_ICON[kind]}</g></g>`;

const allowTag = (x, y, allow) => `<g transform="translate(${x} ${y})" filter="url(#b-drop-s)">
  ${P('M-46 -20 h92 l-10 40 h-72 z', '#f39a1d', 'v')}
  <path d="${wildPath()}" transform="translate(${allow.length > 2 ? -45 : -38} -12) scale(0.95)" fill="#fff" stroke="#8a4a00" stroke-width="1.4" stroke-linejoin="round"/>
  <text x="${allow.length > 2 ? 12 : 8}" y="10" text-anchor="middle" font-size="27" font-weight="900" fill="#fff" stroke="#8a4a00" stroke-width="1.2" font-family="Nunito, sans-serif">${allow.join('/')}</text></g>`;

// ------------------------------------------------------------------ shared defs (board only)
const BOARD_DEFS = `
  <filter id="b-drop" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="7" dy="12" stdDeviation="7" flood-color="#000" flood-opacity=".45"/></filter>
  <filter id="b-drop-s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="4" stdDeviation="2.5" flood-color="#000" flood-opacity=".4"/></filter>
  <filter id="b-blur3" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
  <filter id="b-blur8" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
  <filter id="b-blur20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter>
  <filter id="b-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="b-grain" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="7" result="n"/>
    <feColorMatrix in="n" type="saturate" values="0" result="g"/>
    <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0" k2="1" k3=".28" k4="-.14" result="c"/>
    <feComposite in="c" in2="SourceGraphic" operator="in"/></filter>
  <filter id="b-mottle" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".006" numOctaves="3" seed="11" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.6 1.05"/></filter>
  <filter id="b-water" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="turbulence" baseFrequency=".012 .02" numOctaves="2" seed="3" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -7 2.2"/></filter>
  <filter id="b-brushed" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency=".002 .5" numOctaves="2" seed="9" result="n"/>
    <feColorMatrix in="n" type="saturate" values="0" result="g"/>
    <feComposite in="SourceGraphic" in2="g" operator="arithmetic" k1="0" k2="1" k3=".25" k4="-.12" result="c"/>
    <feComposite in="c" in2="SourceGraphic" operator="in"/></filter>
  <radialGradient id="b-vignette" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
  <radialGradient id="b-lava" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#fff3b0"/><stop offset=".35" stop-color="#ffb21a"/><stop offset=".75" stop-color="#f05a0a"/><stop offset="1" stop-color="#8a1e00"/></radialGradient>
  <radialGradient id="b-tube" cx=".5" cy=".5" r=".5"><stop offset=".42" stop-color="#000" stop-opacity=".6"/><stop offset=".5" stop-color="#000" stop-opacity=".1"/>
    <stop offset=".64" stop-color="#fff" stop-opacity=".4"/><stop offset=".8" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient>`;

// ------------------------------------------------------------------ rendering
// Node positions on the angled renders: [x, y, scaleX, scaleY] in the 1000 x 1600 image space.
export const lay = (m, flip) => (FLAT_LAYOUT[m.id] || LAYOUT[m.id])[flip ? 'b' : 'r'];

// Terrain is a pre-rendered 3D image (tools/render); effect badges are drawn on top.
// What hangs on the home bases, wreath and string lights: pictures laid over the ground, [name, x, y, w, h] for each view (tools/render/wreath2d.py).
const DECO = { winter2d: { r: [['bf', 950, -120, 370, 330], ['rn', 76, 1190, 420, 404]], b: [['rf', 950, -120, 370, 330], ['bn', 76, 1190, 420, 404]] } };
const deco = (m, flip) => (DECO[m.id]?.[flip ? 'b' : 'r'] || []).map(([n, ...at]) => [`assets/boards/${m.id}-deco-${n}`, ...at]);
// The painted ground of a map, fetched ahead of everything else: settles once it can be drawn in one go.
const grounds = {};
export function groundReady(m, flip) {
  const base = `assets/boards/${m.id}-${flip ? 'b' : 'r'}`;
  const near = [m.art || '', '-over', '-land', '-bot'].map((x) => nearBase(`${base}${x}.webp`)?.[0]).filter(Boolean), key = [dressed(`${base}${m.art || ''}.webp`), ...near].join();
  return grounds[key] ||= Promise.all([`${base}${m.art || ''}`, `${base}-bot`, `${base}-top`, ...deco(m, flip).map((d) => d[0])].map((n) => dressed(`${n}.webp`)).concat(near).map((src) => {
    const im = new Image(); im.fetchPriority = 'high'; im.src = src; return im.decode().then(() => im, () => { delete grounds[key]; }); }));
}

// The base at your own end in another colour, laid over a cut-out of the board; `box` puts its parts of the picture into words.
const ofAll = (x, y, w, h) => `left:${pc100(x * W)};top:${pc100(y * W)};width:${pc100(w * W)};height:${pc100(h * W)}`;
const ownBase = (pic, box) => { const q = nearBase(pic); return q ? `<div class="own-base" style="${box(...q.slice(1))};background-image:url(${q[0]})"></div>` : ''; };

// A round piece of the painted ground, soft at its edge, to lay over the same spot and shake.
export function groundPatch(m, flip, x, y, r) {
  const wf = WIDE[m.id] || 1, pc = (v) => `${(v * 100).toFixed(3)}%`, d = 2 * r, w = W * wf, left = x - r + W * (wf - 1) / 2, src = `assets/boards/${m.id}-${flip ? 'b' : 'r'}${m.art || ''}.webp`;
  // (a base at your own end in another colour lies over the ground)
  const near = nearBase(src), [n, X, Y, NW, NH] = near || [], over = near ? `url(${n}) ${pc((left - X * w) / (NW * w - d))} ${pc((y - r - Y * H) / (NH * H - d))} / ${pc(NW * w / d)} ${pc(NH * H / d)} no-repeat, ` : '';
  return `<i style="left:${pc((x - r) / W)};top:${pc((y - r) / H)};width:${pc(d / W)};height:${pc(d / H)};background:${over}url(${dressed(src)}) ${pc(left / (w - d))} ${pc((y - r) / (H - d))} / ${pc(w / d)} ${pc(H / d)} no-repeat"></i>`;
}

export function renderStatic(m, { flip = false } = {}) {
  const L = lay(m, flip);
  const base = `assets/boards/${m.id}-${flip ? 'b' : 'r'}`, src = `${base}${m.art || ''}.webp`;
  let out = `<svg class="board board-static theme-${m.theme}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><defs>${BOARD_DEFS}</defs>`;
  // some maps are rendered wider than square (same camera) so their scenery fills wide screens
  const wf = WIDE[m.id] || 1;
  out += `<image href="${src}" x="${(-W * (wf - 1)) / 2}" y="0" width="${W * wf}" height="${H}" preserveAspectRatio="none"/>`;
  const wide = W * wf, own = (pic, y, h) => { const q = nearBase(pic); return q ? `<image href="${q[0]}" x="${q[1] * wide - W * (wf - 1) / 2}" y="${y + q[2] * h}" width="${q[3] * wide}" height="${q[4] * h}" preserveAspectRatio="none"/>` : ''; };
  // the ground carries on past the image: behind the chest below, behind the HUD above (overflow is visible)
  const strip = (side, y) => `<image href="${base}-${side}.webp" x="${(-W * (wf - 1)) / 2}" y="${y}" width="${W * wf}" height="${EXT[side] + EXT.lap}" preserveAspectRatio="none"/>`;
  // each strip is followed by a flipped copy of itself, for screens that show even more ground
  const bot = strip('bot', H - EXT.lap), top = strip('top', -EXT.top);
  out += `<g transform="translate(0 ${2 * (H + EXT.bot)}) scale(1 -1)">${bot}</g>${bot}${own(`${base}-bot.webp`, H - EXT.lap, EXT.bot + EXT.lap)}${own(src, 0, H)}<g transform="translate(0 ${-2 * EXT.top}) scale(1 -1)">${top}</g>${top}`;
  for (const [src2, x, y, w, h] of deco(m, flip)) out += `<image href="${src2}.webp" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  if (!m.painted) for (const id in m.nodes) out += signs(m.nodes[id], L.nodes[id]);
  return out + '</svg>';
}

// Electricity on a 2D board (js/flow.js): ready-made glows that fade in and out, and sparks sliding along the paths. Only
// opacity and transform ever change, so nothing is redrawn. fitBoard keeps this layer over the board.
// On the Death Star a few lamps at the edges swell slowly, each with a halo (x, y of its picture in FLOW, halo's size,
// colour, seconds), and a little smoke curls out from beneath both rockets (x, y of the nozzle, size, puffs).
const SWELL = [[121, 1090, 120, 250, '255,70,90', 5.6], [1288, 726, 120, 200, '70,190,255', 6.4], [97, 433, 170, 110, '255,170,70', 5.2], [1274, 235, 120, 210, '70,190,255', 7.2],
  [1099, 1434, 130, 160, '255,70,90', 6], [70, 986, 150, 110, '255,170,70', 6.8], [309, 78, 140, 150, '255,70,90', 7.6]];
const PADS = [[254, 1440, 1, 6], [1211, 193, .62, 4]];
const launchSmoke = () => PADS.map(([x, y, k, N], j) => `<div class="launch" style="animation-delay:${-j * 5}s">${Array.from({ length: N }, (_, i) => {
  const w = 150 * k, T = 7.5; return `<q class="${i % 2 ? 'r' : 'l'}" style="left:${pc100(x - w / 2)};top:${pc100(y - w / 2)};width:${pc100(w)};height:${pc100(w)};background-image:url(assets/boards/winter2d-smoke.webp);background-position:${(i % 3) * 50}% 0;--d:${70 + (i * 37) % 50}%;--u:${-6 - (i * 23) % 26}%;animation-duration:${T}s;animation-delay:${(-T * i / N - j * 2).toFixed(2)}s"></q>`; }).join('')}</div>`).join('');
// Blue light on the two parked ships (tools/render/ships2d.py), in one's cockpit and along the other's front edge: it
// breathes, and a brighter light inside it swells in a rhythm of its own.
const shipLights = () => [[60, 620], [1380, 700]].map(([x, y], j) => [0, 1].map((i) =>
  `<u class="ship${i ? ' core' : ''}" style="left:${pc100(x)};top:${pc100(y)};width:${pc100(230)};height:${pc100(190)};background-image:url(assets/boards/rocket2d-ships2.webp);background-position:${i * 100}% ${j * 100}%;animation-delay:${-j * 2.3 - i}s"></u>`).join('')).join('')
  + `<b style="left:${pc100(1393)};top:${pc100(857)};width:${pc100(99)};height:${pc100(17)};transform:translateY(-50%) rotate(8deg)"><i style="--w:34%;--t:66%;animation-duration:2.6s"></i></b>`; // a spark along the front edge, as on the paths
export function renderFlow(m) {
  const F = FLOW[m.id]; if (!F) return '';
  const pc = (v) => `${+(v / (W / 100)).toFixed(3)}%`, img = (n) => `assets/boards/${m.id}-${n}.webp`;
  const runs = F.runs.map((r, i) => {
    const [x, y, x2, y2] = i % 2 ? r : [r[2], r[3], r[0], r[1]], len = Math.hypot(x2 - x, y2 - y), spark = Math.min(90, len * .45), time = 1.1 + len / 210;
    return `<b style="left:${pc(x)};top:${pc(y)};width:${pc(len)};transform:translateY(-50%) rotate(${(Math.atan2(y2 - y, x2 - x) * 180 / Math.PI).toFixed(2)}deg)"><i style="--w:${(spark / len * 100).toFixed(1)}%;--t:${(100 - spark / len * 100).toFixed(1)}%;animation-duration:${time.toFixed(2)}s;animation-delay:${(-time * ((i * .618) % 1)).toFixed(2)}s"></i></b>`;
  }).join('');
  const [sw, sh] = F.sheet, swell = m.id === 'rocket2d' ? SWELL : [];
  const lights = F.lights.map(([x, y, w, h, u, v, kind, sec, delay]) => { const i = swell.findIndex((q) => q[0] === x && q[1] === y); return i < 0 ? [x, y, w, h, u, v, kind, sec, delay] : [x, y, w, h, u, v, 'deep', swell[i][5], -i * 1.9]; }).map(([x, y, w, h, u, v, kind, sec, delay]) => `<u class="${kind}" style="left:${pc(x)};top:${pc(y)};width:${pc(w)};height:${pc(h)};background-position:${(u / (sw - w) * 100).toFixed(3)}% ${(v / (sh - h) * 100).toFixed(3)}%;background-size:${(sw / w * 100).toFixed(2)}% ${(sh / h * 100).toFixed(2)}%;animation-duration:${sec}s;animation-delay:${(-sec * 2 + delay).toFixed(2)}s"></u>`).join('');
  const halos = swell.map(([x, y, w, h, rgb, sec], i) => { const l = F.lights.find((q) => q[0] === x && q[1] === y); return `<s class="swell" style="left:${pc(x + l[2] / 2 - w / 2)};top:${pc(y + l[3] / 2 - h / 2)};width:${pc(w)};height:${pc(h)};--c:${rgb};animation-duration:${sec}s;animation-delay:${(-sec * 2 - i * 1.9).toFixed(2)}s"></s>`; }).join('');
  return `<div class="flow" aria-hidden="true" style="--sheet:url(${new URL(img('lights'), document.baseURI).href})"><img src="${img('flow')}" alt="">${lights}${halos}${runs}${m.id === 'rocket2d' ? launchSmoke() + shipLights() : ''}</div>`;
}

// Cosy light on a 2D board (js/glow.js): every lamp breathes at its own slow pace, the Christmas bulbs twinkle in three
// groups, and smoke drifts from the player's own chimney. It lies under the toys; again only opacity and transform move.
const pc100 = (v) => `${+(v / (W / 100)).toFixed(3)}%`;
export function renderGlow(m, flip) {
  const G = GLOW[m.id]?.[flip ? 'b' : 'r']; if (!G) return '';
  const img = (n) => `assets/boards/${m.id}-${n}.webp`;
  const bulbs = [1, 2, 3].map((k) => `<img class="bulbs b${k}" src="${img(`${flip ? 'b' : 'r'}-lights${k}`)}" alt="">`).join('');
  return `<div class="flow cosy" aria-hidden="true">${bulbs}${lampLight(G.lamps)}${chimney(...G.smoke)}</div>`;
}
function lampLight(list) {
  const pc = pc100, many = list.filter((l) => l[5]).length; let n = 0; // candles flutter one after another, evenly spread
  return list.map(([x, y, w, h, s, candle], i) => { const t = candle ? 45 : 7 + (i * 1.37) % 3, turn = candle ? ((n++ * 7) % many) / many : (i * .618) % 1, when = `animation-duration:${t.toFixed(2)}s;animation-delay:${(-t * turn).toFixed(2)}s`;
    const at = (k) => `left:${pc(x - w * k / 2)};top:${pc(y - h * k / 2)};width:${pc(w * k)};height:${pc(h * k)}`;
    return (candle ? `<s class="pane p${i % 3}" style="${at(.5)};${when}"></s>` : '') + `<s${candle ? ` class="candle c${i % 3}"` : ''} style="${at(1)};--s:${s};${when}"></s>`; }).join('');
}
// smoke from a chimney's mouth at x, y: N puffs one after another, k times the size
function chimney(x, y, k = 1, N = 9) {
  const pc = pc100, T = 10.8;
  return Array.from({ length: N }, (_, i) => `<q style="left:${pc(x - 65 * k)};top:${pc(y - 72 * k)};width:${pc(130 * k)};height:${pc(130 * k)};background-image:url(assets/boards/winter2d-smoke.webp);background-position:${(i % 3) * 50}% 0;animation-duration:${T}s;animation-delay:${(-T * i / N).toFixed(2)}s"></q>`).join('');
}

// The Shire in 2D (tools/render/shire2d.py): a waterfall and its wheel, smoking chimneys, lamplight, the two painted flags
// in a breeze and three butterflies going from flower to flower. Places in board units.
const LAMPS = [[704, 1483, 150, 160, .9, 1], [914, 1483, 150, 160, .9, 1], [733, 126, 110, 120, .8, 1], [878, 126, 110, 120, .8, 1], [343, 464, 110, 120, .8, 1], [470, 462, 110, 120, .8, 1], [1147, 790, 115, 125, .8, 1], [1288, 787, 115, 125, .8, 1], [101, 301, 115, 125, .8, 1], [259, 299, 115, 125, .8, 1]];
const FLIGHT = [[555, 822, 41], [1016, 306, 37], [957, 1014, 34]]; // where each butterfly starts, seconds for its round
export function renderShire(m, flip) {
  if (m.id !== 'hills2d') return '';
  const img = (n) => `url(assets/boards/hills2d-${n}.webp)`, p = (a, b) => `${+(a / b * 100).toFixed(3)}%`, box = (x, y, w, h, X = 0, Y = 0, PW = W, PH = PW) => `left:${p(x - X, PW)};top:${p(y - Y, PH)};width:${p(w, PW)};height:${p(h, PH)}`;
  const bit = (x, y, w, h) => `background:${img('bits')} ${p(x, 440 - w)} ${p(y, 160 - h)} / ${p(440, w)} ${p(160, h)}`; // a piece of the sheet
  const inF = (x, y, w, h) => box(x, y, w, h, 60, 0, 250, 205);
  const falls = `<div class="falls" style="${box(60, 0, 250, 205)}"><div style="${inF(108, 10, 84, 132)}"><em style="height:${p(400, 132)};background-image:${img('fall')};background-size:100% 50%"></em><em class="fast" style="height:${p(480, 132)};background-image:${img('glint')};background-size:100% 50%"></em></div>
    <div style="${inF(84, 144, 192, 54)}"><em class="pool" style="width:${p(520, 192)};background-image:${img('ripple')};background-size:50% 100%"></em></div><img ${SHOWN} src="assets/boards/hills2d-falls.webp" alt="">
    <s style="${inF(98, 124, 52, 34)}"></s><s style="${inF(132, 128, 56, 36)};animation-delay:-1.1s"></s><s style="${inF(158, 122, 46, 32)};animation-delay:-2s"></s>
    <div class="slant" style="${inF(208.5, 54, 100, 100)}"><u class="wheel" style="${bit(0, 0, 100, 100)}"></u></div><u style="${inF(200, 15, 110, 145)};${bit(104, 0, 110, 145)}"></u></div>`;
  const flag = (x, y, far) => `<div class="banner" style="${box(x - 3, y - 23, 66, 50)}"><u style="top:${!!far !== !!flip ? -100 : 0}%;background-image:url(${dressed('assets/boards/hills2d-flags.webp', !!far !== !!flip ? 'blue' : 'red')})"></u></div>`;
  const flags = `<u style="${box(890, 1296, 80, 56)};${bit(218, 0, 80, 56)}"></u><u style="${box(840, -36, 80, 60)};${bit(302, 0, 80, 60)}"></u>${flag(902, 1323, 0)}${flag(850, -7, 1)}`;
  const flies = FLIGHT.map(([x, y, sec], i) => `<div class="fly f${i}" style="${box(x - 22, y - 22, 44, 44)};animation-duration:${sec}s;animation-delay:${-i * 9}s">${['', 'l'].map((c) => `<u class="${c}" style="${bit(218 + 30 * i, 64, 26, 44)}"></u>`).join('')}</div>`).join('');
  return `<div class="flow cosy shire" aria-hidden="true">${falls}${flags}${lampLight(LAMPS)}<div class="haze">${chimney(753, 14, .55, 6)}${chimney(752, 1309, .85, 8)}</div>${flies}</div>`;
}

// Firelight on the 2D Cemetery (tools/render/yard2d.py): candles in the jack-o'-lanterns, a small flame and a rare ember in
// each fire pit, and warm light in the crypts' doorways and windows. pumpkins and fires: their middles; homes: as lamps above.
const YARD = {
  r: { pumpkins: [[265, 359], [1350, 361], [268, 1238], [1359, 1238]], fires: [[801, 201], [299, 997], [771, 1376]], homes: [[262, 1508, 170, 130, .95, 1], [1275, 148, 95, 80, .55, 1]] },
  b: { pumpkins: [[274, 386], [1326, 389], [271, 1264], [1333, 1268]], fires: [[795, 219], [299, 1030], [758, 1394]], homes: [[1271, 170, 125, 95, .95, 1], [272, 1527, 120, 95, .5, 1]], lit: [239, 1504] },
};
export function renderYard(m, flip) {
  if (m.id !== 'attic2d') return '';
  const v = flip ? 'b' : 'r', Y = YARD[v], url = (n) => `background-image:url(assets/boards/attic2d-${n}.webp)`, box = (x, y, w, h) => `left:${pc100(x)};top:${pc100(y)};width:${pc100(w)};height:${pc100(h)}`;
  const bit = (x, y, w, h) => `${url(`${v}-glow`)};background-position:${x / (1000 - w) * 100}% ${y / (500 - h) * 100}%;background-size:${1e5 / w}% ${5e4 / h}%`;
  // like a candle behind glass: the light never quite rests, and the flame wanders a little inside the opening
  const pumpkins = Y.pumpkins.map(([x, y], i) => { const at = box(x - 105, y - 105, 210, 210), t = [12.6, 14.1, 13.3, 14.9][i], when = `animation-duration:${t}s;animation-delay:${(-t * i * .31).toFixed(2)}s`, near = i > 1;
    return `<u class="lit" style="${at};${bit(i * 210, 0, 210, 210)};${when}"></u><u class="low" style="${at};${bit(i * 210, 210, 210, 210)};${when}"></u><s class="wick" style="${box(x - 33, y - (near ? 60 : 48), 66, 48)};${when}"></s>`; }).join('');
  const fires = Y.fires.map(([x, y], i) => `<s style="${box(x - 80, y - 78, 160, 145)};--s:.38;animation-duration:${4.6 + i * .7}s;animation-delay:${-i * 1.9}s"></s><div class="fire" style="${box(x - 32, y - 54, 64, 67)}"><u style="${url('flame')};animation-delay:${(-i * .73).toFixed(2)}s"></u></div>${[0, 1].map((k) => `<i style="${box(x - 5 + k * 9, y - 46, 5, 5)};animation-delay:${-(i * 3.7 + k * 6.1).toFixed(1)}s"></i>`).join('')}`).join('');
  const lit = Y.lit ? `<u class="window" style="${box(...Y.lit, 66, 46)};${bit(840, 0, 66, 46)}"></u>` : '';
  return `<div class="flow cosy yard" aria-hidden="true">${lit}${lampLight(Y.homes)}${pumpkins}${fires}</div>`;
}

// Match day on the 2D Quidditch pitch (tools/render/pitch2d.py, js/pitch.js): rippling flags, fans who hop in small groups
// and now and then send a wave round the stands, statues that flutter, a shine on the hoops and a snitch that darts by.
export function renderPitch(m, flip) {
  if (m.id !== 'stadium2d') return '';
  const v = flip ? 'b' : 'r', p = (a, b) => `${+(a / (b || 1) * 100).toFixed(3)}%`, box = (x, y, w, h) => `left:${p(x, W)};top:${p(y, W)};width:${p(w, W)};height:${p(h, W)}`;
  const whose = (y) => (y < 668) !== !!flip ? 'blue' : 'red'; // the stands' far half and the near one
  const bit = (name, [SW, SH], x, y, w, h, at) => `background-image:url(${dressed(`assets/boards/stadium2d-${name}.webp`, at === undefined ? null : whose(at))});background-position:${p(x, SW - w)} ${p(y, SH - h)};background-size:${p(SW, w)} ${p(SH, h)}`, BITS = [600, 200];
  const F = PITCH.flags, C = PITCH.crowd;
  const flags = F.at.map(([x, y, w, h, u, t, hang], i) => `<div class="cloth" style="${box(x, y, w, h)}"><u class="${hang ? 'hang' : ''}" style="${bit(`${v}-flags2`, F.sheet, u, t, w * 16, h, y + h / 2)};animation-delay:${-(i * .37).toFixed(2)}s"></u></div>`).join('');
  const wave = 2 + Math.random() * 18, shine = Math.random() * 12; // at another moment each time the board opens
  // the wave starts on the left and goes round; nearer fans hop higher
  const crowd = C.at.map((chunk, i) => { const [x, y, w, h] = chunk[0], cx = x + w / 2, cy = y + h / 2, turn = (Math.atan2(cy - 800, cx - 800) / Math.PI + 1) / 2, k = cy > 900 ? 1 : cy > 400 ? .8 : .55;
    return `<div class="fans" style="animation-delay:${(turn * 5 - 46 + wave).toFixed(2)}s;--h:${(-4.4 * k / 16).toFixed(3)}%">${chunk.map(([x, y, w, h, u, t], j) => `<u style="${box(x, y, w, h)};${bit(`${v}-crowd`, C.sheet, u, t, w, h, y + h / 2)};--h:${(-3.4 * k / h * 100).toFixed(1)}%;animation-delay:${-((i * 5.3 + j * 8.7 + wave) % 17).toFixed(2)}s"></u>`).join('')}</div>`; }).join('');
  const wings = PITCH.wings.map(([x, y, w, h, u, ox, oy], i) => `<u style="${box(x, y, w, h)};${bit('bits', BITS, u, 0, w, h)}"></u><u class="wing" style="${box(x, y, w, h)};${bit('bits', BITS, u, 100, w, h)};transform-origin:${ox}% ${oy}%;--a:${i % 2 ? 1 : -1};animation-delay:${i > 1 ? -9 : 0}s"></u>`).join('');
  const hoops = PITCH.hoops.map(([x, y, w, h], i) => `<div class="hoop" style="${box(x - w / 2 / .82, y - h / 2 / .82, w / .82, h / .82)}"><u style="${bit('bits', BITS, 450, 100, 100, 100)};animation-delay:${(i * 1.5 + (i > 2 ? 9 : 2) + shine).toFixed(1)}s"></u></div>`).join('');
  const snitch = `<div class="snitch" style="${box(0, 0, 112, 80)}"><s></s><div class="buzz">${['l', 'r'].map((c) => `<u class="${c}" style="${bit('bits', BITS, 300, 100, 53, 80)}"></u>`).join('')}<u class="ball" style="${bit('bits', BITS, 400, 0, 44, 44)}"></u></div></div>`;
  const shades = ['red', 'blue'].map((c) => `<s class="shade ${c}" style="${box(0, 0, 190, 56)}"></s>`).join('');
  return `<div class="flow pitch" aria-hidden="true">${crowd}${flags}${wings}${hoops}${shades}${snitch}</div>`;
}
// The riders fly over the toys, in a layer of their own (js/show.js moves them, the snitch and the shadows).
export const renderRiders = (m) => m.id !== 'stadium2d' ? '' : `<div class="flow pitch air" aria-hidden="true">${['red', 'blue'].map((c) => `<div class="rider ${c}" style="width:${300 / W * 100}%;height:${300 / H * 100}%"><div class="bob"><div class="film"><u><b></b></u></div><s class="iron"></s><s class="pow"></s></div></div>`).join('')}</div>`;

// The City of Clouds in 2D (tools/render/city2d.py): light runs down the rainbow and clouds drift by, both beneath a cut-out
// of the city and its islands; water falls from the islands and the near castle's flags wave. Places measured on the
// supplied picture (x, y), as in tools/render/clouds2d.py. From Blue's end the wind comes from the other side.
const CITY = {
  clouds: [[0, -200, 1, 86, .3], [1, 30, .8, 72, .62], [2, 385, .8, 80, .12], [3, 700, .85, 68, .86], [1, 980, .85, 84, .44], [0, 1240, .95, 76, .02], [2, 1490, 1.05, 90, .7]], // picture, y on the board, size, seconds, how far along
  falls: [[106, 99, 25, 150], [65, 308, 29, 140], [45, 708, 25, 105], [1113, 116, 27, 125], [1223, 262, 28, 135], [1181, 551, 30, 112], [1171, 1184, 46, 105], [161, 1404, 27, 100, 1]], // middle, lip, width, height; 1: below the picture, the same from both ends
  stars: [[560, 214], [668, 226], [574, 372], [672, 384], [545, 566], [690, 560], [560, 758], [684, 750], [540, 968], [702, 962], [586, 8], [650, -30]],
  poles: [[503, 994], [738, 994]],
};
export function renderCity(m, flip) {
  if (m.id !== 'clouds2d') return '';
  const X = (x) => (flip ? 1229 - x : x) * W / 1230, Y = (y) => y * 1.26 - 42, T = -560, H = 2280, url = (n) => `url(${new URL(dressed(`assets/boards/clouds2d-${n}.webp`), document.baseURI).href})`, p = (a, b) => `${+(a / b * 100).toFixed(3)}%`;
  const box = (x, y, w, h) => `left:${p(x, W)};top:${p(y - T, H)};width:${p(w, W)};height:${p(h, H)}`, when = (sec, at) => `animation-duration:${sec}s;animation-delay:${(-sec * at).toFixed(2)}s`;
  const light = [0, 1, 2, 3, 4, 5].map((i) => `<u class="ray" style="${box(X(617.5) - 185, -560, 370, 640)};${when(15, i / 6)}"></u>`).join('');
  const stars = CITY.stars.map(([x, y], i) => `<u class="star" style="${box(X(x) - 32, Y(y) - 32, 64, 64)};${when(5.2 + i % 5 * .9, (i * .618) % 1)}"></u>`).join('');
  const clouds = CITY.clouds.map(([n, y, k, sec, at]) => `<u class="cloud" style="${box(0, y - 120 * k, 500 * k, 240 * k)};background-position:${n % 2 * 100}% ${(n >> 1) * 100}%;--x:${p(W, 500 * k)};${when(sec, at)}"></u>`).join('');
  const falls = CITY.falls.map(([x, y, w, h, own], i) => { const bw = w * 1.3, bh = h * 1.26, cx = own ? x * W / 1230 : X(x), t = (1.5 + h / 130).toFixed(2);
    return `<div class="fall" style="${box(cx - bw / 2, Y(y), bw, bh * 1.12)}">${[0, 1, 2].map((k) => `<u style="background-position:${(i + k) % 2 * 20}% 0;${when(t, k / 3)}"></u>`).join('')}</div>${[0, 1].map((k) => `<u class="mist" style="${box(cx - bw * 1.1 + (k - .5) * bw * .7, Y(y) + bh * .84, bw * 2.2, bw * 1.7)};${when(6.4, k / 2 + i * .23)}"></u>`).join('')}`; }).join('');
  const flags = CITY.poles.map(([x, y], i) => `<div class="cloth" style="${box(X(x) - (flip ? 70.2 : 0), Y(y) - 29, 70.2, 58)}"><u style="top:${flip ? -100 : 0}%;animation-delay:${-i * .62}s"></u></div>`).join('');
  const badges = `<svg viewBox="0 0 ${W} ${W}" style="${box(0, 0, W, W)}">${Object.keys(m.nodes).map((id) => signs(m.nodes[id], lay(m, flip).nodes[id])).join('')}</svg>`;
  return `<div class="flow city${flip ? ' back' : ''}" aria-hidden="true"><div class="sky" style="top:${p(T, W)};height:${p(H, W)};--light:${url('light')};--bits:${url('bits')};--puffs:${url('puffs')};--flags:url(${new URL(dressed('assets/boards/clouds2d-flags.webp', flip ? 'blue' : 'red'), document.baseURI).href})">${light}${stars}${clouds}<img ${SHOWN} src="assets/boards/clouds2d-${flip ? 'b' : 'r'}-over.webp" alt="" style="${box(0, 0, W, W)}">${ownBase(`assets/boards/clouds2d-${flip ? 'b' : 'r'}-over.webp`, (x, y, w, h) => box(x * W, y * W, w * W, h * W))}${falls}${flags}${badges}</div><div class="beams"></div></div>`;
}
// A temple that gives its extra Troop: the doorway flares and a beam of light rises from it, behind the toy.
export function templeBeam(m, flip, node) {
  const q = m.id === 'clouds2d' && m.nodes[node]?.special && lay(m, flip).nodes[node]; if (!q) return null;
  const el = document.createElement('div'), [x, y, k] = q, w = 250 * k, h = 540 * k, p = (a) => `${+(a / W * 100).toFixed(3)}%`;
  el.className = 'beam'; el.style.cssText = `left:${p(x - w / 2)};top:${p(y - h + 8 * k)};width:${p(w)};height:${p(h)}`;
  el.innerHTML = `<b></b><i></i>${[[24, 74, 0], [68, 82, .18], [38, 60, .42], [78, 58, .6], [52, 70, .85], [18, 52, 1.05], [62, 44, 1.2]].map(([a, b, t]) => `<u style="left:${a}%;top:${b}%;animation-delay:${.3 + t}s"></u>`).join('')}`;
  return el;
}

// A river that flows on a 2D board: two strips of water (tools/render/river2d.py) slide along beneath a cut-out of the
// painted banks, rocks and bridges. y, height: the strip on the board; each picture of water repeats every `tile` units.
// Moving water stays hidden until the picture that goes over it is ready; until then the painted board shows.
const SHOWN = `onload="this.decode().catch(() => {}).then(() => this.parentNode.classList.add('on'))"`;
const RIVER = { fort2d: { y: 680, h: 170, tile: 800 } };
export function renderRiver(m, flip) {
  const R = RIVER[m.id]; if (!R) return '';
  const img = (n) => `assets/boards/${m.id}-${n}.webp`, pc = (v) => `${v / W * 100}%`;
  const water = (n, sec) => `<em style="width:${100 + R.tile / W * 100}%;--by:${-R.tile / (W + R.tile) * 100}%;background-image:url(${img(n)});background-size:${R.tile / (W + R.tile) * 100}% 100%;animation-duration:${sec}s"></em>`;
  return `<div class="flow" aria-hidden="true"><div class="river${flip ? ' back' : ''}" style="left:0;top:${pc(R.y)};width:100%;height:${pc(R.h)}">${water('water', 20)}${water('ripples', 12)}<img ${SHOWN} src="${img(`${flip ? 'b' : 'r'}-shore`)}" alt=""></div></div>`;
}

// Open sea on a 2D board: two nets of sunlight (tools/render/sea2d.py) drift across each other over the plain water, and
// little waves run out from the shores, all beneath a cut-out of the islands, bridges and boats.
const SEA = { bay2d: { y: -480, h: 2440, tile: 800, r: '#039ee2,#04a0e3,#0fbcf0,#12c0f2,#12bff2,#10bbf0,#0eb9f0', b: '#039ee3,#04a0e3,#11bff2,#14c2f2,#17c4f3,#0fbbf0,#0eb9ef',
  // the sheet's size; each boat and buoy: over the land?, a boat?, x, y, width, height, place on the sheet, waterline %
  rAfloat: { sheet: [760, 725], at: [[1,1,732,1105,379,420,0,0,99],[0,1,1017,1,275,302,383,0,95],[0,1,299,1,258,301,0,424,95],[0,0,285,1395,103,143,262,424,95],[0,0,1417,228,98,138,369,424,95],[0,0,406,1706,56,101,471,424,96],[0,0,1370,544,46,82,531,424,95],[0,0,966,-153,46,81,581,424,95]] },
  bAfloat: { sheet: [760, 716], at: [[1,1,1218,1087,379,420,0,0,99],[1,1,8,1088,355,387,383,0,99],[0,1,645,-32,268,292,0,424,97],[0,0,1417,228,98,138,272,424,95],[0,0,406,1706,56,101,374,424,96],[0,0,1344,562,46,93,434,424,84],[0,0,966,-153,46,81,484,424,95]] } } };
export function renderSea(m, flip) {
  const Q = SEA[m.id]; if (!Q) return '';
  const v = flip ? 'b' : 'r', img = (n) => `assets/boards/${m.id}-${n}.webp`, w = W + Q.tile, h = Q.h + Q.tile, by = (a, b) => `${+(a / b * 100).toFixed(4)}%`;
  const net = (k) => `<em class="net${k}" style="width:${by(w, W)};height:${by(h, Q.h)};--x:${by(-Q.tile, w)};--y:${by(-Q.tile, h)};background-image:url(${img('web')});background-size:${by(Q.tile, w)} ${by(Q.tile, h)}"></em>`;
  const pic = (n, c = '') => `<img class="${c}" src="${img(`${v}-${n}`)}" alt="">`;
  // boats and buoys bob on their own, cut from one sheet; those with foam or a bridge in front of them lie beneath the land
  const { sheet: [sw, sh], at } = Q[`${v}Afloat`], sprite = img(`${v}-afloat`), whose = (y) => dressed(sprite, (y < 700) !== !!flip ? 'blue' : 'red');
  const bob = (top) => at.map(([over, boat, x, y, bw, bh, sx, sy, foot], i) => over !== top ? '' : `<u class="${boat ? 'boat' : 'buoy'}" style="left:${by(x, W)};top:${by(y - Q.y, Q.h)};width:${by(bw, W)};height:${by(bh, Q.h)};background:url(${whose(boat ? y : 1000)}) ${by(sx, sw - bw)} ${by(sy, sh - bh)} / ${by(sw, bw)} ${by(sh, bh)};transform-origin:50% ${foot - (boat ? 12 : 6)}%;animation-duration:${(boat ? 7 : 4.6) + i * .37}s;animation-delay:${-i * 1.9}s"></u>`).join('');
  const ready = `onload="Promise.all([this.decode().catch(()=>{}),...[${[...new Set([whose(0), whose(1000)])].map((x) => `'${x}'`)}].map((n)=>{const s=new Image;s.src=n;return s.decode()})]).then(()=>this.parentNode.classList.add('on'),()=>{})"`;
  return `<div class="flow" aria-hidden="true"><div class="river sea" style="left:0;top:${by(Q.y, W)};width:100%;height:${by(Q.h, W)};background:linear-gradient(${Q[v]})">${net(1)}${net(2)}${pic('lap1', 'lap')}${pic('lap2', 'lap l2')}${bob(0)}<img ${ready} src="${img(`${v}-land`)}" alt="">${bob(1)}</div></div>`;
}

// The Kiddie Pool (tools/render/poolsea2d.py): two nets of sunlight drift over plain water, foam runs along the splash
// paths, now and then a toy submarine passes below, and the duck, the beach balls and the palms move on top. The rafts and
// rings keep still: they are part of the cut-out (land) that lies over the water and the ends of the paths.
export function renderPool(m, flip) {
  if (m.id !== 'pool2d') return '';
  const x0 = -200, y0 = -280, w = 2000, h = 2240, T = 800, img = (n) => `assets/boards/pool2d-${n}.webp`, by = (a, b) => `${+(a / b * 100).toFixed(3)}%`;
  const box = (x, y, a, b) => `left:${by(x - x0, w)};top:${by(y - y0, h)};width:${by(a, w)};height:${by(b, h)}`;
  const net = (k) => `<em class="net${k}" style="width:${by(w + T, w)};height:${by(h + T, h)};--x:${by(-T, w + T)};--y:${by(-T, h + T)};background-image:url(${img('web')});background-size:${by(T, w + T)} ${by(T, h + T)}"></em>`;
  const [sw, sh] = POOL.sheet, [jw, jh] = POOL.jet, cut = ([, , , a, b, u, v]) => `background:url(${img('float')}) ${by(u, sw - a)} ${by(v, sh - b)} / ${by(sw, a)} ${by(sh, b)}`;
  const jets = POOL.runs.map(([x, y, len, deg], i) => `<div class="jet" style="${box(x, y, len, jh)};transform:translateY(-50%) rotate(${deg}deg)"><em style="width:${by(len + jw, len)};--by:${by(-jw, len + jw)};background-image:url(${img('jet')});background-size:${by(jw, len + jw)} 100%;animation-delay:${-(i * 3.7) % 16}s"></em></div>`).join('');
  const parts = (kind) => POOL.parts.filter((p) => p[0].startsWith(kind));
  const float = (p, i) => { const [k, x, y, a, b] = p; return `<div class="${k} n${i}" style="${box(x, y, a, b)}"><div class="ripple"><s></s><s></s></div><u style="${cut(p)}"></u></div>`; };
  const palm = (p, i) => `<u class="${p[0]}" style="${box(...p.slice(1, 5))};${cut(p)};transform-origin:${p[7]}% ${p[8]}%;animation-duration:${(5.4 + i * .43).toFixed(2)}s;animation-delay:${(-i * 1.9).toFixed(1)}s"></u>`;
  const puffs = [[2, 40, 15, 0], [5, 52, 9, -1.1], [1, 47, 11, -2.1], [6, 36, 8, -3], [3, 56, 12, -3.7]].map(([x, y, s, d]) => `<i style="left:${x}%;top:${y}%;width:${s * .9}%;height:${s}%;animation-delay:${d}s"></i>`).join('');
  const dive = [[800, 'go'], [428, 'back']].map(([y, c]) => `<div class="dive ${c}" style="${box(-60, y, 380, 340)}">${puffs}<u><q style="background-image:url(${img('deep')})"></q></u></div>`).join('');
  const ready = `onload="const l=(n)=>{const s=new Image;s.src='assets/boards/pool2d-'+n+'.webp';return s.decode()};Promise.all([this.decode().catch(()=>{}),l('float'),l('deep'),l('jet'),l('water')]).then(()=>this.parentNode.classList.add('on'),()=>{})"`;
  return `<div class="flow" aria-hidden="true"><div class="river sea wet" style="left:${by(x0, W)};top:${by(y0, W)};width:${by(w, W)};height:${by(h, W)};background:url(${img('water')}) 0 0 / 100% 100%">${dive}${net(1)}${net(2)}${jets}<img ${ready} src="${img(`${flip ? 'b' : 'r'}-land`)}" alt="">${ownBase(img(`${flip ? 'b' : 'r'}-land`), ofAll)}${parts('ball').map(float).join('')}${parts('duck').map(float).join('')}${parts('palm0').map(palm).join('')}${parts('palm1').map(palm).join('')}</div></div>`;
}

// The Volcanic Jungle (tools/render/lavaflow2d.py): two nets of bright veins creep across each other over the lava, bubbles swell
// and burst in it, and the rocks and bridges lie over it as a cut-out that glows and dims. Smoke rises from the clefts, embers
// from the lava, and the palms sway, each over the undergrowth behind it.
const MOLTEN = {
  pools: [[196, 160, 600, 620], [836, 806, 640, 690]], // x, y, width, height; the second lies below the first in every picture
  bubbles: [[[521, 281, 75], [264, 262, 50], [620, 283, 50], [639, 545, 60], [594, 607, 55], [520, 707, 58], [725, 710, 50], [419, 400, 42]],
    [[964, 962, 72], [1052, 1437, 80], [944, 1019, 52], [1002, 1253, 58], [932, 1354, 50], [1387, 955, 38], [1118, 1307, 42], [1161, 947, 40]]], // x, y, size
  embers: [[480, 300], [655, 300], [610, 580], [500, 715], [730, 690], [300, 285], [960, 980], [1060, 930], [1000, 1260], [1060, 1440], [1390, 975], [1130, 1290]],
  smoke: [[1150, 925, 1.35, 7, 1], [425, 300, .95, 6]], // x, y, size, puffs, drifts to the left?
};
export function renderLava(m, flip) {
  if (m.id !== 'lava2d') return '';
  const T = -240, H = 2000, img = (n) => `assets/boards/lava2d-${n}.webp`, by = (a, b) => `${+(a / b * 100).toFixed(3)}%`, box = (x, y, w, h, X = 0, Y = T, A = W, B = H) => `left:${by(x - X, A)};top:${by(y - Y, B)};width:${by(w, A)};height:${by(h, B)}`;
  const bit = (n) => `background:url(${img('bits')}) ${n * 25}% 0 / 500% 100%`, N = 800;
  const pools = MOLTEN.pools.map(([x, y, w, h], k) => {
    const pic = (n) => `background:url(${img(n)}) 0 ${k * 100}% / ${by(640, w)} ${by(1310, h)}`;
    const net = (n) => `<div class="vein${n}" style="width:${by(w + N, w)};height:${by(h + N, h)};--x:${by(-N, w + N)};--y:${by(-N, h + N)};background:url(${img('veins')}) ${n === 2 ? 37 : 0}% 0 / ${by(N, w + N)} ${by(N, h + N)};animation-delay:${-k * 23}s"></div>`;
    const bubbles = MOLTEN.bubbles[k].map(([a, b, d], i) => { const t = `animation-duration:${(6.2 + (i * 5 % 7) * .55).toFixed(2)}s;animation-delay:${(-(i * 2.3 + k * 1.1)).toFixed(1)}s`, at = box(a - d / 2, b - d / 2, d, d, x, y, w, h); return `<div class="blub" style="${at};${bit(0)};${t}"></div><div class="burst" style="${at};${bit(1)};${t}"></div>`; }).join('');
    return `<div class="molten" style="${box(x, y, w, h)};${pic('lava')}">${net(1)}${net(2)}${bubbles}<div class="crust" style="${pic('rocks-2')}"></div><div class="heat" style="${pic('heat')};animation-delay:${-k * 2.6}s"></div></div>`;
  }).join('');
  const [sw, sh] = PALMS.sheet, cut = (w, h, u, v) => `background:url(${img('palms')}) ${by(u, sw - w)} ${by(v, sh - h)} / ${by(sw, w)} ${by(sh, h)}`;
  const palms = PALMS.at.map(([x, y, w, h, , , , , u, v]) => `<div style="${box(x, y, w, h)};${cut(w, h, u, v)}"></div>`).join('')
    + PALMS.at.map(([x, y, w, h, cx, cy, u, v], i) => `<div class="frond" style="${box(x, y, w, h)};${cut(w, h, u, v)};transform-origin:${by(cx - x, w)} ${by(cy - y, h)};animation-duration:${(5.2 + i * 5 % 7 * .37).toFixed(2)}s;animation-delay:${(-i * 1.7).toFixed(1)}s"></div>`).join('');
  // the planks of a bridge hang on the same ropes: they swing together along one curve, widest in the middle, each turned as the curve runs
  const [pw, ph] = PLANKS.sheet, span = [212, 200, 121, 140, 118, 121], planks = PLANKS.at.map(([x, y, w, h, u, v, k, away, t]) => {
    const far = span[k] * (away ? .045 : .036), d = far * Math.sin(t * Math.PI), turn = far * Math.PI / span[k] * Math.cos(t * Math.PI) * 57.3 * .6;
    return `<div class="plank" style="${box(x, y, w, h)};background:url(${img('planks')}) ${by(u, pw - w)} ${by(v, ph - h)} / ${by(pw, w)} ${by(ph, h)};--x:${(away ? d / w * 100 : 0).toFixed(2)}%;--y:${(away ? 0 : d / h * 100).toFixed(2)}%;--r:${(away ? -turn : turn).toFixed(2)}deg;animation-delay:${(-k * 3.7 + t * .3).toFixed(2)}s"></div>`; }).join('');
  const smoke = MOLTEN.smoke.map(([x, y, k, n, left]) => `<div class="fumes${left ? ' left' : ''}">${Array.from({ length: n }, (_, i) => `<div class="fume" style="${box((left ? W - x : x) - 65 * k, y - 72 * k, 130 * k, 130 * k)};${bit(2 + i % 3)};animation-delay:${(-11 * i / n).toFixed(2)}s"></div>`).join('')}</div>`).join('');
  const embers = MOLTEN.embers.map(([x, y], i) => `<div class="cinder c${i % 3}" style="${box(x - 8, y - 8, 16, 16)};animation-duration:${(4.6 + i * 3 % 5 * .5).toFixed(1)}s;animation-delay:${(-i * 1.3).toFixed(1)}s"></div>`).join('');
  const ready = `onload="const l=(n)=>{const s=new Image;s.src='assets/boards/lava2d-'+n+'.webp';return s.decode()};Promise.all(['lava','veins','rocks-2','heat','palms','planks'].map(l)).then(()=>this.parentNode.classList.add('on'),()=>{})"`;
  return `<div class="flow" aria-hidden="true"><div class="river volcano" style="${box(0, T, W, H, 0, 0, W, W)}">${pools}${planks}${palms}${smoke}${embers}<img ${ready} src="${img('bits')}" alt="" style="width:0;height:0"></div></div>`;
}

// Wind over a 2D board (tools/render/wind2d.py): now and then a veil of sand blows past behind the towers, the plants lean,
// pennants ripple on the castles and a tumbleweed rolls by. From Blue's end the wind comes from the other side.
const VEILS = [[1, -70, 1, 31, 4], [2, 250, .9, 37, 21], [1, 560, 1.1, 34, 13], [2, 930, 1.15, 29, 25], [1, 1270, 1.2, 41, 33]]; // picture, y, size, seconds, head start
const FLAGS = { trenches2d: [[675, 1249, 1, 0], [926, 1248, 1, 0], [709, -3, .74, 1], [889, -3, .74, 1]] }; // the foot of the pole (behind the roof), size, the far castle?
export function renderWind(m, flip) {
  const tips = FLAGS[m.id]; if (!tips) return '';
  const T = -240, H = 2000, img = (n) => `assets/boards/${m.id}-${n}.webp`, pc = (a, b) => `${+(a / b * 100).toFixed(3)}%`, box = (x, y, w, h) => `left:${pc(x, W)};top:${pc(y - T, H)};width:${pc(w, W)};height:${pc(h, H)}`;
  const [sw, sh] = PLANTS.sheet, cut = (x, y, w, h, X, Y) => `${box(x, y, w, h)};background:url(${img('plants')}) ${pc(X, sw - w)} ${pc(Y, sh - h)} / ${pc(sw, w)} ${pc(sh, h)}`;
  const veils = VEILS.map(([n, y, k, sec, at]) => `<u class="veil" style="${box(0, y, 1000 * k, 300 * k)};background-image:url(${img(`dust${n}`)});animation-duration:${sec}s;animation-delay:${-at}s"></u>`).join('');
  const plants = PLANTS.at.map(([x, y, w, h, X, Y]) => `<u class="bare" style="${cut(x, y, w, h, X, Y)}"></u>`).join('') + PLANTS.at.map(([x, y, w, h, , , X, Y], i) => `<u class="plant" style="${cut(x, y, w, h, X, Y)};animation-duration:${5.2 + i % 4 * .7}s;animation-delay:${-i * 1.7}s"></u>`).join('');
  const flags = tips.map(([x, y, k, far], i) => `<div class="pennant" style="${box(x - 11 * k, y - 94 * k, 110 * k, 100 * k)}"><u style="top:${!!far !== !!flip ? -100 : 0}%;background-image:url(${dressed(img('flags'), !!far !== !!flip ? 'blue' : 'red')});animation-delay:${-i * .41}s"></u></div>`).join('');
  const weed = `<div class="weed" style="${box(0, 700, 92, 92)}"><u class="puff" style="background-image:url(${img('puff')})"></u><b><u style="background-image:url(${img('weed')})"></u></b></div>`;
  return `<div class="flow" aria-hidden="true"><div class="wind${flip ? ' back' : ''}" style="left:0;top:${pc(T, W)};width:100%;height:${pc(H, W)}">${plants}<div class="gust">${veils}</div>${flags}<img src="${img(`${flip ? 'b' : 'r'}-over`)}" alt="" style="top:${pc(-40 - T, H)};height:${pc(1640, H)}">${ownBase(img(`${flip ? 'b' : 'r'}-over`), (x, y, w, h) => box(x * W, y * 1640 - 40, w * W, h * 1640))}<div class="gust">${weed}</div></div></div>`;
}

// ---- discarded cards: the hand card on its piece of worn board (.cboard), redrawn in plain SVG (same geometry as the hand card's CSS, laid out in a
// 90 x 120 box). Plain SVG draws identically in every browser.
const CARD_W = 112, CARD_H = 149;
// the number, the name and the ability, which lie in front of the picture (see flatCardImg)
function flatCardSVG(id) {
  const t = +id[1];
  const badge = t === 0 ? `<path d="${wildPath()}" transform="translate(36 -16) scale(.75)" fill="#fff3d6"/>`
    : `<text x="45" y="-2" text-anchor="middle" font-size="17" fill="#fff3d6" font-family="'Lilita One', Nunito, sans-serif">${t}</text>`;
  const fx = t === 7 ? '' : `<g><rect x="63.5" y="72.5" width="19" height="19" rx="5" fill="#f5e6c2" stroke="#4a3326" stroke-width="1.5"/><g transform="translate(64 73) scale(${(18 / 24).toFixed(4)})">${effectIconInner(t)}</g></g>`;
  const over = `${badge}
    <text x="45" y="110" text-anchor="middle" font-size="14" fill="#fff3d6" font-family="'Lilita One', Nunito, sans-serif">${TROOPS[t].name}</text>
    ${fx}`;
  return `<g transform="scale(${(CARD_W / 90).toFixed(4)}) translate(-45 -60)">${over}</g>`;
}
// The same flat card on its own, for the discard columns. Its picture is an ordinary
// <img> under the drawing: Safari could leave a picture inside a drawing blank when it was added during a game.
export function flatCardImg(id) {
  const t = +id[1], color = id[0] === 'r' ? 'red' : 'blue', art = cardArtInfo(t, color), z = art?.zoom || 1, k = 1.14 * z;
  const svg = `<svg viewBox="${-CARD_W / 2} ${-CARD_H / 2} ${CARD_W} ${CARD_H}" aria-hidden="true">${flatCardSVG(id)}</svg>`;
  // the picture's place in the 90 x 120 card (scaled 1.14 about (45,76), a zoomed one also about its 22% line), and the
  // box that trims it on the frame's side
  const x = 45 - 40 * k + (z === 1 ? 1.14 * .8 * (art?.dx || 0) : 0), y = 76 + 1.14 * (27.24 - 20.24 * z - 76), box = art?.sides ? [5.8, -65, 145, 181] : [-55, -65, art && !art.plume ? 139.2 : 200, 181];
  const pct = (v, of) => `${(100 * v / of).toFixed(2)}%`;
  return `${piece()}<i class="board-in"></i><div class="dart${art?.plume ? ' plume' : ''}" style="left:${pct(box[0], 90)};top:${pct(box[1], 120)};width:${pct(box[2], 90)};height:${pct(box[3], 120)}"><img src="${art ? art.src : src(t, color)}" alt="" style="left:${pct(x - box[0], box[2])};top:${pct(y - box[1], box[3])};width:${pct(80 * k, box[2])};height:${pct(92 * k, box[3])}"></div>${art ? piece(`front${art.sides ? ' sides' : ''}${art.plume ? ' plume' : ''}`) : ''}${svg}${piece('wear')}`;
}

// On a map seen straight down the toys are still seen at an angle: lay their disc back to match, a little lower
// so the toy is centred on its base.
const stand = (y, sy) => [y + 18, sy * .74];

// A troop stands on its base as a 3D figure, in a ring of its team's colour; covered troops show as disc edges below it.
const beatOf = (nodeId) => [...nodeId].reduce((h, c) => h + c.charCodeAt(0), 0); // so the toys do not all move in step
const BADGE = 28.5; // how big the number badge is; the places in looks.js are for one of 22.75
const STEP = 14.5; // how far each ring of a stack shows below the one above it: they tell how many there are, up to 5
const EDGE = 8; // how near a badge may come to the board's side
function tokenSVG(s, nodeId, [x, y, sx, sy], opts) {
  const st = s.stacks[nodeId];
  if (!st || !st.length) return '';
  const top = topOf(s, nodeId);
  if (opts.above) [y, sy] = stand(y, sy);
  const color = ownerOf(top), t = typeOf(top), c = tone(color, PAINT[color]);
  const depth = st.length, k = sx;
  // The base shows through the ring, so nothing is drawn inside it: covered discs are only the edges that show below
  // it, and the shadow has a hole where it lies.
  const n = Math.min(depth, 5), rx = 56 * sx, ry = 56 * sy, X = 62 * sx + 6, Y = 60 * sy + 6, sh = (10 + (n - 1) * STEP) * sy;
  const oval = (cx, cy, a, b) => `M${cx - a} ${cy}a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0Z`;
  // The ring is a picture (tools/render/rings.py); covered toys keep theirs, stacked underneath, the lowest drawn first.
  const RX = 63 * sx, RY = 63 * sy;
  let discs = '';
  for (let i = n - 1; i >= 0; i--) discs += `<image class="team-ring" href="${dressed(`assets/ring-${ownerOf(st[depth - 1 - i])[0]}.webp`)}" x="${-RX}" y="${i * STEP * sy - RY}" width="${2 * RX}" height="${2 * RY}" preserveAspectRatio="none"/>`;
  // The badges stand further out round a drawn toy, just clear of it (looks.js), but never past the board's edge.
  const mine = color === (opts.flip ? 'blue' : 'red'), drawn = LOOKS[slot(t).look].frames;
  const act = actNow(top), [ox, by] = drawn ? (act ? actsOf(t)[act - 1] : LOOKS[slot(t).look]).badges[mine ? 'back' : 'front'] : [-66, -140];
  const far = (BADGE - 22.75) / Math.hypot(ox, by + 80), ax = ox + ox * far; // a bigger one stands as much further out
  const bx = drawn ? Math.max(ax, (EDGE - x) / k + BADGE) : ax, ay = by + (by + 80) * far - (bx - ax) * .8; // kept in at the side, it goes up instead
  const toy = `<g class="token" data-card="${top}">${troopSpriteSVG(t, color, -110 * k, -186 * k, 220 * k, beatOf(nodeId), mine, act)}</g>`;
  const badge = `<g transform="translate(${bx * k} ${ay * k}) scale(${k})">
      <image href="${dressed(`assets/badge-${color[0]}.webp`)}" x="${-BADGE}" y="${-BADGE}" width="${2 * BADGE}" height="${2 * BADGE}"/>
      ${t === 0 ? `<path d="${wildPath()}" transform="scale(${BADGE / 19}) translate(-12.5 -13.5)" fill="#fff" stroke="${c.dark}" stroke-width="1.8" stroke-linejoin="round"/>`
        : `<text y="${BADGE * .43}" text-anchor="middle" font-size="${BADGE * 1.24}" font-weight="900" fill="#fff" stroke="${c.dark}" stroke-width="${BADGE * .13}" stroke-linejoin="round" paint-order="stroke" font-family="'Lilita One', Nunito, sans-serif">${t}</text>`}
    </g>`;
  return `<g class="stack" data-node="${nodeId}" data-side="${color[0]}" transform="translate(${x} ${y})">
    <path d="${oval(6 * sx, sh, X, Y)}${oval(0, 0, rx, ry)}" fill-rule="evenodd" fill="url(#tok-shade)"/>
    ${discs}
    ${!drawn || mine ? toy + badge : badge + toy}
  </g>`;
}

// What a base does (its symbol) and who may land on it (its tag).
const signs = (n, [x, y, sx, sy]) => (n.special && n.special !== 'restrict' ? `<g transform="translate(${x + 60 * sx} ${y + 50 * sy}) scale(${sx})">${badge(0, 0, n.look || n.special)}</g>` : '')
  + (n.allow ? `<g transform="translate(${x} ${y + (n.hq ? 92 : 80) * sy}) scale(${sx})">${allowTag(0, 0, n.allow)}</g>` : '');

// Marked bases: a pad of light lying on the ground, drawn as circles in the ground's own perspective.
// place = you may deploy here, on = the base you picked, target = enemy, own = your troop, dest = push it here
const HL = { place: '#ffc935', on: '#35d45c', target: '#ff3d3d', own: '#35d6ff', dest: '#ffc935' };
const HL_DEFS = Object.entries(HL).map(([k, c]) => `<radialGradient id="hl-${k}"><stop offset=".35" stop-color="${c}" stop-opacity=".06"/><stop offset="1" stop-color="${c}" stop-opacity=".5"/></radialGradient>`).join('');
const arc = (r, mid, half) => { const at = (d) => `${(r * Math.cos(d * Math.PI / 180)).toFixed(1)} ${(r * Math.sin(d * Math.PI / 180)).toFixed(1)}`; return `M${at(mid - half)}A${r} ${r} 0 0 1 ${at(mid + half)}`; };
function padSVG([x, y0, sx, sy, ry], r, kind, id) {
  const a = r - 16, b = r + 22;
  const marks = `<path d="${kind === 'target' ? `M${a} 0H${b}M${-a} 0H${-b}M0 ${a}V${b}M0 ${-a}V${-b}` : [45, 135, 225, 315].map((d) => arc(r + 17, d, 17)).join('')}"/>`;
  return `<g class="pad pad-${kind}" data-node="${id}" style="--h:${HL[kind]}" transform="translate(${x} ${ry ?? y0}) scale(${sx} ${sy})">
    <circle class="pad-fill" r="${r}" fill="url(#hl-${kind})"/><circle class="pad-wave" r="${r}"/>
    <circle class="pad-edge" r="${r}"/><circle class="pad-line" r="${r}"/><circle class="pad-shine" r="${r - 5}"/>
    <g class="pad-marks edge">${marks}</g><g class="pad-marks">${marks}</g></g>`;
}

// Soft shadow under a troop's disc: a gradient that matches a 2px blur, without filtering on every redraw.
const SHADE = `<radialGradient id="tok-shade">${[[.8, .35], [.85, .33], [.88, .28], [.91, .175], [.94, .07], [.97, .02], [1, 0]].map(([o, a]) => `<stop offset="${o}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;

// Two stacked drawings: what lies on the ground (coins, rings) and what stands on it (toys, tap areas). They
// animate at different moments, so keeping them apart means neither redraws the other.
// Where a toy stands on a base, and how big: [x, y, scale].
export function standing(m, flip, node) {
  let [x, y, sx, sy] = lay(m, flip).nodes[node]; if (m.flat && !m.tilted) [y] = stand(y, sy);
  return [x, y, sx];
}

export function renderDynamic(s, m, opts = {}) {
  const L = lay(m, !!opts.flip);
  opts = { ...opts, above: !!m.flat && !m.tilted };
  let out = `<svg class="board board-dyn" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${opts.highlight?.length ? `<defs>${HL_DEFS}</defs>` : ''}`;
  out += '<g class="medals">';
  m.regions.forEach((r, i) => {
    const taken = s.taken[i];
    for (const [x, y, k] of L.medals[i]) {
      if (taken) out += `<ellipse cx="${x}" cy="${y}" rx="${17 * k}" ry="${12 * k}" fill="none" stroke="${tone(taken, TEAM[taken]).main}" stroke-width="${4 * k}" stroke-dasharray="${6 * k} ${5 * k}"/>`;
      else out += `<image class="medal" href="assets/coin.webp" x="${x - 26 * k}" y="${y - 30 * k}" width="${52 * k}" height="${52 * k}"/>`;
    }
  });
  out += '</g>';
  const ring = (id, rpx, cls, extra = '') => { const [x, y0, sx, sy, ry] = L.nodes[id], y = ry ?? y0; return `<ellipse class="${cls}" cx="${x}" cy="${y}" rx="${rpx * sx}" ry="${rpx * sy}" fill="none" ${extra}/>`; };
  if (opts.recent) for (const id of opts.recent) out += `<g class="recent">${ring(id, 82, '', 'stroke="#0b1024" stroke-opacity=".4" stroke-width="9"')}${ring(id, 82, '', 'stroke="#fff" stroke-width="4.5"')}</g>`;
  let marked = '';
  if (opts.highlight) {
    const picked = opts.ghost?.node;
    out += `<g class="hl ${picked ? 'picked' : ''}">`;
    for (const [id, kind] of opts.highlight) out += padSVG(L.nodes[id], m.nodes[id].hq ? 104 : 80, id === picked ? 'on' : kind, id);
    if (!m.painted) for (const [id] of opts.highlight) marked += signs(m.nodes[id], L.nodes[id]); // keep them readable on top of the pads
    out += '</g>';
  }
  out += `</svg><svg class="board board-dyn" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><defs>${SHADE}</defs>${marked}`;
  // troops, far to near so nearer figures overlap farther ones
  const ids = Object.keys(s.stacks).filter((id) => s.stacks[id].length).sort((a, b) => L.nodes[a][1] - L.nodes[b][1]);
  settle([...ids.map((id) => topOf(s, id)), ...(opts.ghost && !ids.some((id) => topOf(s, id) === opts.ghost.id) ? [opts.ghost.id] : [])], opts.flip);
  out += '<g class="tokens">';
  for (const id of ids) out += tokenSVG(s, id, L.nodes[id], opts);
  out += '</g>';
  if (opts.ghost) {
    let [x, y, sx, sy] = L.nodes[opts.ghost.node]; if (opts.above) [y, sy] = stand(y, sy);
    const t = typeOf(opts.ghost.id), color = ownerOf(opts.ghost.id), c = tone(color, PAINT[color]);
    out += `<g class="ghost-token" transform="translate(${x} ${y})"><ellipse rx="${56 * sx}" ry="${56 * sy}" fill="${c.main}" stroke="#fff" stroke-width="5"/>
      ${troopSpriteSVG(t, color, -110 * sx, -186 * sx, 220 * sx, beatOf(opts.ghost.node), color === (opts.flip ? 'blue' : 'red'), actNow(opts.ghost.id))}</g>`; // just as it will stand there
  }
  // tap targets: base footprint plus the space a standing figure occupies, nearest on top. A tower (foot = how far it
  // reaches down) is tappable all over; its toy may stand in front of an H.Q., so marked bases go above the others there
  // and the tower stays below an H.Q. that can be taken.
  out += '<g class="hits">';
  const lit = new Set((opts.highlight || []).map(([id]) => id)), prizes = [...lit].filter((id) => m.nodes[id].hq).map((id) => L.nodes[id]), late = (id) => (m.painted && lit.has(id) ? 1e4 : 0);
  for (const id of Object.keys(m.nodes).sort((a, b) => late(a) - late(b) || L.nodes[a][1] - L.nodes[b][1])) {
    const [x, y, sx, sy, , foot] = L.nodes[id], w = (m.nodes[id].hq ? 190 : 150) * sx, inFront = foot && prizes.some(([hx, hy]) => Math.abs(x - hx) < 150 && y > hy && y - hy < 200), up = (inFront ? 60 : 150) * sx, down = foot || 75 * sy;
    out += `<rect class="hit" data-node="${id}" x="${x - w / 2}" y="${y - up}" width="${w}" height="${up + down}" fill="transparent"/>`;
  }
  return out + '</g></svg>';
}

// Bounding box (image space) of everything that matters: bases, H.Q. and standing troops.
export function contentBox(m, flip) {
  const L = lay(m, flip);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const id in L.nodes) {
    const [x, y, sx, sy] = L.nodes[id], hq = m.nodes[id].hq, r = (hq ? 110 : 88) * sx;
    x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r);
    y0 = Math.min(y0, y - (hq ? 150 : 200) * sx); y1 = Math.max(y1, y + (hq ? 105 : 85) * sy);
  }
  if (m.room) { x0 = Math.min(x0, m.room[0]); x1 = Math.max(x1, m.room[1]); }
  if (m.tall) [y0, y1] = m.tall;
  return { x0, x1, y0, y1 };
}

// the map selector's picture, made from the board by tools/render/shrink.py
export const renderPreview = (m) => `<img src="assets/boards/${m.id}-card${m.art || ''}.webp" alt="" loading="lazy">`;
