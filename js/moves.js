// How a change on the table is seen: toys knocked away, lifted off or pushed over, coins hopping into the chest and cards
// dealt from the pile. The screen is always drawn as it now is; what has left is on its way out in a layer above.
import { ownerOf, topOf, typeOf } from './engine.js';
import { MAPS } from './maps.js';
import { lay, flatCardImg, groundPatch, standing } from './board.js';
import { sfx, buzz } from './sfx.js';
import { bolt, STRIKE, RED, CYAN } from './bolt.js';
import { iceBurst, FROZEN, ICE } from './ice.js';
import { flyCarpet, LANDED, CARPET } from './carpet.js';
import { bloomRose, carryCard, BLOOM, CARRY } from './rose.js';
import { throwHair, windowOf, CARD, CAUGHT, TAKEN, INSIDE, LASSO } from './hair.js';
import { cardBackHTML, wear, sheetFor, fireToy, handOf } from './troops.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg', soft = 'ease-in-out';
const GO = {
  smash: [{ transform: 'none', opacity: 1, easing: 'ease-out' }, { offset: .2, transform: 'scale(1.3, .55)', opacity: 1, easing: 'cubic-bezier(.1, .6, .5, 1)' }, { offset: .68, transform: 'translateY(-95px) rotate(26deg) scale(.88)', opacity: 1 }, { transform: 'translateY(-120px) rotate(44deg) scale(.5)', opacity: 0 }],
  retreat: [{ transform: 'none', opacity: 1, easing: 'ease-out' }, { offset: .2, transform: 'scale(1.1, .86)', opacity: 1, easing: 'cubic-bezier(.4, 0, .6, 1)' }, { offset: .7, transform: 'translateY(-105px) scale(1.06)', opacity: 1 }, { transform: 'translateY(-150px) scale(1.02)', opacity: 0 }],
};
const FLY = 640, BOUNCE = 250, FIRST = 80, APART = 120, TOLD = 650; // coins, in ms: one's flight, the first's start, between two, and the last count's stay before a message
const topRing = (st) => [...(st?.querySelectorAll('.team-ring') || [])].pop();
const gone = (a, el) => { a.onfinish = a.oncancel = () => el.remove(); };

// What was done between two states, or null when the one does not follow from the other.
export function between(a, b) {
  const n = a.log.length, last = a.log[n - 1];
  return b.log.length >= n && JSON.stringify(b.log[n - 1]) === JSON.stringify(last) ? b.log.slice(n) : null;
}

// With no movement there is still something to hear.
function heard(events, me) {
  for (const e of events) {
    if (e.kind === 'draw') sfx('deal'); else if (e.kind === 'steal' || e.kind === 'pick') sfx('hit'); else if (e.kind === 'snipe') sfx('freeze'); else if (e.kind === 'retreat') sfx('lift'); else if (e.kind === 'smash' || e.kind === 'push') sfx(e.kind);
    if (e.kind === 'region') sfx('coin', { wait: 160, soft: e.color === me ? 1 : .6 });
  }
}
const CLINK = [0, 2, 4, 7, 9, 12, 14, 16]; // each coin a step higher than the one before

// Draws the new state (draw) and shows how it came about.
export function change(view, events, a, b, draw) {
  const placed = new Set(events.filter((e) => e.kind === 'place' && topOf(b, e.node) === e.id).map((e) => e.node));
  if (calm()) { heard(events, view.viewer); return draw(placed); }
  const stack = (n) => view.$(`.bl-dyn .stack[data-node="${n}"]`), me = view.viewer, leaving = [];
  for (const e of events) {
    const st = GO[e.kind] && topOf(a, e.node) === e.id && stack(e.node), toy = st?.querySelector?.('.token'); if (!toy) continue;
    const g = document.createElementNS(NS, 'g'), ring = topRing(st); // the toy itself goes, not a copy (whose picture would blink)
    g.setAttribute('transform', st.getAttribute('transform')); if (ring) g.append(ring); g.append(toy); leaving.push({ g, ring, toy, how: e.kind });
  }
  const slid = events.filter((e) => e.kind === 'push' && topOf(b, e.dest) === e.id && topOf(a, e.node) === e.id).map((e) => ({ e, toy: stack(e.node)?.querySelector('.token') }));
  for (const { toy } of slid) toy?.remove();
  // your coins land and are counted before a message asks about an ability (see myTurn in game.js)
  const won = events.filter((e) => e.kind === 'region' && e.color === me).reduce((n, e) => n + e.medals, 0), ms = won ? FIRST + (won - 1) * APART + FLY + TOLD : 0;
  view.coinsDone = performance.now() + ms; clearTimeout(view.countTimer); view.counting = !!(ms && b.pending);
  if (view.counting) view.countTimer = setTimeout(() => { view.counting = false; if (view.root.isConnected) view.render(); }, ms);
  const lost = events.filter((e) => e.kind === 'steal' || e.kind === 'pick').map((e) => ({ e, from: cardAt(view, e.id, a) }));
  const hand = view.shownHand, spells = view.cast ? [] : events.filter((e) => ['pick', 'revive', 'jam'].includes(e.kind)).map((e) => ({ e, node: towerOf(view, b, e) })).filter((x) => x.node);
  // have the toys underneath ready for when the ones above them go
  if (['smash', 'retreat', 'push'].includes(b.pending?.kind)) view.under = b.pending.targets.map((n) => b.stacks[n].at(-2)).filter(Boolean).map((id) => { const im = new Image(); im.src = sheetFor(id, ownerOf(id) === me); im.decode().catch(() => {}); return im; });
  const roped = view.m.freeze && events.find((e) => e.kind === 'snipe' && view.m.nodes[e.node].look === 'hair'); if (roped) view.pulling = roped.id; // it lies in the hand until it is pulled out
  const rug = view.m.freeze && events.find((e) => e.kind === 'revive'), lay0 = rug && inPile(view, rug.id), back = rug && comeBack(b, rug, !!view.cast);
  draw(placed);
  if (view.viewer !== me) { view.pulling = null; return; } // one phone for two: the board turned round, behind the "pass the phone" screen
  for (const { how } of leaving) sfx(how === 'smash' ? 'smash' : 'lift', { wait: 60 });
  for (const e of events) if (e.kind === 'smash' && leaving.length) jolt(view, e.node, stack(e.node));
  if (slid.length) sfx('push');
  if (leaving.length) {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'board'); svg.setAttribute('viewBox', view.$('.bl-dyn svg.board').getAttribute('viewBox'));
    for (const { g, ring, toy, how } of leaving) { svg.append(g); const o = { duration: 580, fill: 'forwards' }; ring?.animate([{ opacity: 1 }, { offset: .2, opacity: 1 }, { offset: .45, opacity: 0 }, { opacity: 0 }], o); gone(toy.animate(GO[how], o), g); }
    view.$('.bl-fx').append(svg); setTimeout(() => svg.remove(), 800);
  }
  const L = lay(view.m, me === 'blue');
  for (const { e, toy } of slid) { // it slides over, and its number follows
    const [ax, ay] = L.nodes[e.node], [bx, by] = L.nodes[e.dest], st = stack(e.dest), now = st?.querySelector('.token'); if (!now) continue;
    if (toy) { // the same toy, not a new one whose picture still has to be made ready
      for (const q of ['svg', 'image']) for (const { name, value } of now.querySelector(q).attributes) if (name !== 'href') toy.querySelector(q).setAttribute(name, value);
      now.replaceWith(toy);
    }
    for (const el of [toy || now, topRing(st)]) el?.animate([{ transform: `translate(${ax - bx}px, ${ay - by}px)`, easing: 'cubic-bezier(.45, 0, .3, 1)' }, { offset: .82, transform: `translate(${(bx - ax) * .04}px, ${(by - ay) * .04}px)`, easing: soft }, { transform: 'none' }], 620);
    for (const el of st.children) if (el.tagName === 'g' && !el.classList.contains('token')) el.animate([{ opacity: 0 }, { offset: .75, opacity: 0 }, { opacity: 1 }], 620);
  }
  for (const c of ['red', 'blue']) coins(view, events.filter((e) => e.kind === 'region' && e.color === c), L, c, b);
  for (const { e, from } of lost) if (from) blasted(view, e, from, b, stack, spells.some((x) => x.e === e) ? STRIKE - HIT : 0);
  if (view.m.freeze) for (const e of events) if (e.kind === 'snipe') (e === roped ? lassoed : frozen)(view, e);
  let late = 0;
  for (const { e, node } of spells) { spell(view, node, e.kind, e.color, e.kind === 'pick' ? lost.find((x) => x.e === e)?.from : null); if (e.kind === 'revive' && e.color !== me) { risen(view, e); late = STRIKE + 420; } }
  if (view.shownHand && hand && view.shownHand.color === hand.color) dealt(view, hand, events, rug && { id: rug.id, land: back.land });
  if (rug) { carpet(view, rug, lay0, back); if (rug.color !== me) late = back.land - 40; }
  const foe = me === 'red' ? 'blue' : 'red', more = b.players[foe].rack.length - a.players[foe].rack.length;
  for (let i = 0; i < Math.min(more, 4); i++) sfx('deal', { wait: late + 40 + i * 110, soft: .6 });
  if (more > 0) [...view.root.querySelectorAll('.op-rack .card-back')].slice(-more).forEach((el, i) => el.animate([{ transform: 'translate(14px, -30px) rotate(12deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: late + i * 110, easing: 'cubic-bezier(.2, .8, .3, 1)', fill: 'backwards' }));
}

// A smashed base: the piece of ground it stands on is knocked down and springs back, dust rolls out from under it and chips fly.
const HIT_AT = 100; // ms: when the toy on it is flattened
function jolt(view, node, st) {
  const [x, y, k] = lay(view.m, view.viewer === 'blue').nodes[node], ground = groundPatch(view.m, view.viewer === 'blue', x, y + 8 * k, 128 * k), low = document.createElement('div'), high = document.createElement('div');
  const at = view.$('.bl-dyn svg.board')?.getScreenCTM(), home = view.$('.bl-static').getBoundingClientRect(); if (!at) return;
  for (const el of [low, high]) { el.className = 'jolt'; el.style.cssText = `left:${at.e - home.x}px;top:${at.f - home.y}px;width:${1600 * at.a}px;height:${1600 * at.d}px`; } // exactly over the board
  low.innerHTML = ground; view.$('.bl-static').append(low); view.$('.bl-fx').append(high);
  const shake = [[0, 0, 1], [0, 7, .955], [-3, -4, 1.02], [2.4, 2.4, .99], [-1.2, -1, 1.004], [0, 0, 1]], o = { duration: 430, delay: HIT_AT, easing: 'ease-out' };
  low.firstElementChild.animate(shake.map(([a, b, c]) => ({ transform: `translate(${a}%, ${b * .55}%) scale(${c})` })), o);
  for (const el of [st?.querySelector('.token'), topRing(st)]) el?.animate(shake.map(([a, b]) => ({ transform: `translate(${a * 1.6}px, ${b * 1.4}px)` })), o); // whoever stood underneath is shaken too
  const pc = (v) => `${(v / 16).toFixed(2)}%`, R = Math.random, puff = (at, size, far, up, wait, life, dark) => {
    const el = document.createElement('u'), px = x + Math.cos(at) * 58 * k, py = y + 34 * k + Math.sin(at) * 30 * k, w = size * k; el.style.cssText = `left:${pc(px - w / 2)};top:${pc(py - w / 2)};width:${pc(w)};height:${pc(w)};background-position:${Math.floor(R() * 3) * 50}% 0`;
    high.append(el); const dx = Math.cos(at) * far, dy = Math.sin(at) * far * .5, turn = (R() - .5) * 70;
    el.animate([{ transform: 'scale(.35)', opacity: 0, easing: 'cubic-bezier(.1, .7, .4, 1)' }, { offset: .12, opacity: dark }, { offset: .5, transform: `translate(${dx * .85}%, ${dy * .85 - up * .5}%) rotate(${turn * .6}deg) scale(1.05)`, opacity: dark * .75, easing: 'ease-in-out' }, { transform: `translate(${dx}%, ${dy - up}%) rotate(${turn}deg) scale(1.4)`, opacity: 0 }], { duration: life, delay: HIT_AT + wait, fill: 'both' });
  };
  for (let i = 0; i < 11; i++) puff((i + R() * .8) / 11 * 2 * Math.PI, 82 + R() * 46, 62 + R() * 40, 8 + R() * 22, R() * 40, 620 + R() * 380, .8);
  for (let i = 0; i < 9; i++) { // chips of stone
    const at = -Math.PI * (.06 + .88 * R()), v = 190 + R() * 240, life = .42 + R() * .2, s = (7 + R() * 9) * k, el = document.createElement('b'), spin = (R() - .5) * 900, frames = [];
    el.style.cssText = `left:${pc(x - s / 2)};top:${pc(y + 14 * k - s / 2)};width:${pc(s)};height:${pc(s * .8)}`; high.append(el);
    for (let j = 0; j <= 6; j++) { const t = life * j / 6; frames.push({ transform: `translate(${(Math.cos(at) * v * t * k / s * 100 * .8).toFixed(0)}%, ${((Math.sin(at) * v * t + 520 * t * t) * k / s * 100).toFixed(0)}%) rotate(${(spin * t).toFixed(0)}deg)`, opacity: j === 6 ? 0 : 1 }); }
    el.animate(frames, { duration: life * 1000, delay: HIT_AT + 10, fill: 'both' });
  }
  setTimeout(() => { low.remove(); high.remove(); }, 1300);
}

// The card you play leaves the hand, flies to its base and turns over in the air; edge-on it is gone, and the toy comes out of
// the turn (land in js/game.js). Returns how long that takes in ms and where the toy
// comes out (so far above its base, so much bigger), or null when there is nothing to show.
export function throwCard(view, id) {
  const card = view.$(`.hand .card[data-id="${id}"]`), ghost = view.$('.bl-dyn .ghost-token'), m = ghost?.getScreenCTM(); if (calm() || !card || !m) return null;
  const layer = view.$('.fx-layer'), o = layer.getBoundingClientRect(), hand = card.parentNode, hr = hand.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, k = +ghost.querySelector('svg').getAttribute('width') / 220;
  const pose = new DOMMatrix(getComputedStyle(card).transform), lean = Math.atan2(pose.b, pose.a) * 180 / Math.PI, size = Math.hypot(pose.a, pose.b);
  // on the far row it comes out lower, clear of the rim
  const room = (m.f - view.$('.hud-top .rim').getBoundingClientRect().bottom) / m.d / k, big = Math.min(1.2, Math.max(1.04, room / 165)), up = Math.min(48, Math.max(8, (room - 150 * big) * k));
  const to = new DOMPoint(0, -78 * k * big - up).matrixTransform(m), end = 172 * k * big * m.a / h; // the middle of the toy as it comes out, and the card as tall as it is
  const dx = to.x - (hr.x + card.offsetLeft + w / 2), dy = to.y + .38 * h * end - (hr.y + card.offsetTop + .88 * h); // (a card turns about a point near its foot)
  const ms = Math.round(400 + Math.min(110, Math.max(0, Math.hypot(dx - pose.e, dy - pose.f) - 160) * .4)), TURN = 95 / ms, t = { duration: ms, fill: 'forwards' };
  // the same card in the layer above everything, in boxes that carry it across and up
  const x = document.createElement('div'), y = document.createElement('div'), copy = card.cloneNode(true), chest = getComputedStyle(view.$('.chest'));
  x.className = 'chest thrown'; y.className = 'hand'; x.style.cssText = `left:${hr.x - o.x}px;top:${hr.y - o.y}px;width:${hr.width}px;height:${hr.height}px;--u:${view.$('.chest-box').offsetWidth / 1229}px;--tuck:${chest.getPropertyValue('--tuck')}`;
  copy.classList.remove('under'); copy.classList.add('selected'); const light = document.createElement('i'); light.className = 'thrown-light'; copy.append(light); Object.assign(copy.style, { transform: 'none', animation: 'none', transition: 'none' }); y.append(copy); x.append(y); layer.append(x);
  x.animate([{ transform: `translateX(${pose.e}px)` }, { transform: `translateX(${dx}px)` }], { ...t, easing: 'cubic-bezier(.45, .05, .45, 1)' });
  y.animate([{ transform: `translateY(${pose.f}px)`, easing: 'cubic-bezier(.35, 0, .3, 1)' }, { offset: 1 - TURN * .9, transform: `translateY(${dy - 10}px)`, easing: soft }, { transform: `translateY(${dy}px)` }], t);
  const way = Math.sign(dx - pose.e) || 1;
  copy.animate([{ transform: `rotate(${lean}deg) scale(${size})`, easing: 'ease-out' }, { offset: .3, transform: `rotate(${way * 7}deg) scale(${size * 1.06})`, easing: soft }, { offset: 1 - TURN, transform: `rotate(${way * 2}deg) scale(${end * 1.03})`, easing: 'cubic-bezier(.5, 0, .9, .7)' }, { transform: `rotate(0deg) scale(0, ${end * 1.03})` }], t);
  light.animate([{ opacity: 0 }, { offset: 1 - TURN * 1.5, opacity: 0, easing: 'ease-in' }, { opacity: .9 }], t);
  card.animate([{ opacity: 0 }, { opacity: 0 }], ms + 400);
  // the toy that showed where it would stand makes room
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'board'); svg.setAttribute('viewBox', view.$('.bl-dyn svg.board').getAttribute('viewBox')); svg.append(ghost); view.$('.bl-fx').append(svg);
  gone(svg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, fill: 'forwards' }), svg);
  // a glow where the one becomes the other
  const glow = document.createElement('div'), g = h * end * 1.7; glow.className = 'thrown-glow'; glow.style.cssText = `left:${to.x - o.x - g / 2}px;top:${to.y - o.y - g / 2}px;width:${g}px;height:${g}px`; layer.append(glow);
  gone(glow.animate([{ transform: 'scale(.35)', opacity: 0, easing: 'ease-out' }, { offset: .3, transform: 'scale(.85)', opacity: .95, easing: 'ease-out' }, { transform: 'scale(1.15)', opacity: 0 }], { duration: 330, delay: ms - 100, fill: 'both' }), glow);
  sfx('deal', { soft: .8 });
  setTimeout(() => x.remove(), ms);
  return { ms, up, big };
}

// The opponent's card comes out of their cards at the top, turns its face up on the way to the base, and there it turns into
// the toy, as yours does. s: the state it is played from. Returns what throwCard does, and a way to take it off at once.
export function throwFoe(view, id, node, s) {
  const color = ownerOf(id), at = view.$('.bl-dyn svg.board')?.getScreenCTM(), i = s.players[color].rack.indexOf(id), rack = [...view.root.querySelectorAll('.op-rack .card-back')], back = rack[i] || rack.at(-1);
  if (calm() || color === view.viewer || !back || !at) return null;
  const [x, y, k] = standing(view.m, view.viewer === 'blue', node), m = new DOMMatrix([at.a, at.b, at.c, at.d, at.e, at.f]).translate(x, y), layer = view.$('.fx-layer'), o = layer.getBoundingClientRect(), W = 84, H = 112;
  const room = (m.f - view.$('.hud-top .rim').getBoundingClientRect().bottom) / m.d / k, big = Math.min(1.2, Math.max(1.04, room / 165)), up = Math.min(48, Math.max(8, (room - 150 * big) * k));
  const to = new DOMPoint(0, -78 * k * big - up).matrixTransform(m), end = 172 * k * big * m.a / H, b = back.getBoundingClientRect(), k0 = back.offsetWidth / W;
  const X = to.x - o.x, Y = to.y - o.y, dx = b.x + b.width / 2 - o.x - X, dy = b.y + b.height / 2 - o.y - Y, ms = Math.round(640 + Math.min(160, Math.hypot(dx, dy) * .35)), show = Math.max(1, end * 1.25), t = { duration: ms, fill: 'both' };
  // across, down, and the card itself, each in its own box: so its way is a curve
  const across = document.createElement('div'), down = document.createElement('div'), card = document.createElement('div');
  across.className = 'blast-card foe-card'; across.style.cssText = `left:${X - W / 2}px;top:${Y - H / 2}px;width:${W}px;height:${H}px`;
  card.innerHTML = `<div class="back">${cardBackHTML(color)}</div><div class="card-up"><div class="dcard ${color}" style="--v:${wear(id)}">${flatCardImg(id)}</div><i class="thrown-light"></i></div>`;
  down.append(card); across.append(down); layer.append(across);
  across.animate([{ transform: `translateX(${dx}px)`, easing: 'cubic-bezier(.5, 0, .3, 1)' }, { offset: .7, transform: 'none' }, { transform: 'none' }], t);
  down.animate([{ transform: `translateY(${dy}px)`, easing: 'cubic-bezier(.35, .1, .25, 1)' }, { offset: .7, transform: 'translateY(-6px)', easing: soft }, { transform: 'none' }], t);
  const way = Math.sign(-dx) || 1, size = (a) => `scale(${a})`, F = .34, G = .43, Z = .87; // it turns over between F - .09 and G, and becomes the toy from Z on
  card.animate([{ transform: `${size(k0)} rotate(0deg)`, easing: 'ease-out' }, { offset: F, transform: `${size(k0 + (show - k0) * .7)} rotate(${way * 9}deg)`, easing: 'ease-out' }, { offset: .62, transform: `${size(show)} rotate(${way * -2}deg)`, easing: soft }, { offset: Z, transform: `${size(end * 1.03)} rotate(0deg)` }, { transform: `${size(end * 1.03)} rotate(0deg)` }], t);
  const [bk, fc] = card.children;
  bk.animate([{ transform: 'none' }, { offset: F - .09, transform: 'none', easing: 'ease-in' }, { offset: F, transform: 'scaleX(0)' }, { transform: 'scaleX(0)' }], t);
  fc.animate([{ transform: 'scaleX(0)' }, { offset: F, transform: 'scaleX(0)', easing: 'ease-out' }, { offset: G, transform: 'none' }, { offset: Z, transform: 'none', easing: 'cubic-bezier(.5, 0, .9, .7)' }, { transform: 'scaleX(0)' }], t);
  fc.lastChild.animate([{ opacity: 0 }, { offset: Z - .06, opacity: 0, easing: 'ease-in' }, { opacity: .9 }], t);
  const gap = back.animate([{ opacity: 0 }, { opacity: 0 }], ms + 60);
  const glow = document.createElement('div'), g = H * end * 1.7; glow.className = 'thrown-glow'; glow.style.cssText = `left:${X - g / 2}px;top:${Y - g / 2}px;width:${g}px;height:${g}px`; layer.append(glow);
  gone(glow.animate([{ transform: 'scale(.35)', opacity: 0, easing: 'ease-out' }, { offset: .3, transform: 'scale(.85)', opacity: .95, easing: 'ease-out' }, { transform: 'scale(1.15)', opacity: 0 }], { duration: 330, delay: ms - 100, fill: 'both' }), glow);
  sfx('deal', { soft: .7 });
  const off = () => across.remove(); setTimeout(off, ms);
  return { ms, up, big, off: () => { off(); glow.remove(); gap.cancel(); } };
}

// Coins won leave the board one after another and drop into the sockets of the player who won them, which fill as they land.
function coins(view, wins, L, color, s) {
  const spots = wins.flatMap((e) => L.medals[e.region].slice(0, e.medals)), svg = view.$('.bl-dyn svg.board'), at = svg?.getScreenCTM(); if (!spots.length || !at) return;
  const layer = view.$('.fx-layer'), o = layer.getBoundingClientRect(), box = view.$(color === view.viewer ? '.lid-coins' : '.rim-coins');
  const holes = [...box.querySelectorAll('i')], text = box.querySelector('.coin-count')?.firstChild, total = s.players[color].medals; let n = total - spots.length;
  const show = () => { if (text?.isConnected) text.nodeValue = n; }; show();
  // how many, counted beside the total as they land: on the chest's edge, clear of the board
  const tag = document.createElement('div'), mine = color === view.viewer, by = box.querySelector('.coin-count').getBoundingClientRect(); let got = 0;
  tag.className = 'coin-gain'; tag.style.cssText = mine ? `right:${o.right - by.right}px;bottom:${o.bottom - by.top + 3}px;transform-origin:100% 100%` : `left:${by.right - o.x + 7}px;top:${by.top + by.height / 2 - o.y - 11}px;transform-origin:0 50%`;
  const count = () => {
    if (!got++) { layer.append(tag); tag.animate([{ opacity: 0 }, { opacity: 1 }], 120); }
    tag.textContent = `+${got}`; tag.animate([{ transform: 'scale(1.45)' }, { offset: .5, transform: 'scale(.94)' }, { transform: 'none' }], { duration: 260, easing: soft });
    if (got === spots.length) gone(tag.animate([{ opacity: 1 }, { offset: .72, opacity: 1 }, { opacity: 0 }], { duration: TOLD, fill: 'forwards' }), tag);
  };
  const holesFor = spots.map((_, i) => holes[n + i]); for (const h of holesFor) h?.classList.add('coming');
  spots.forEach(([x, y, k], i) => {
    const hole = holesFor[i], to = (hole?.offsetWidth ? hole : box.querySelector('.coin-count')).getBoundingClientRect(), size = hole?.offsetWidth ? to.width * 1.12 : 18;
    const from = new DOMPoint(x, y - 4 * k).matrixTransform(at), big = 52 * k * at.a / size, tx = to.x + to.width / 2 - o.x, ty = to.y + to.height / 2 - o.y, dx = from.x - o.x - tx, dy = from.y - o.y - ty;
    const el = document.createElement('div'); el.className = 'coin-fly'; el.style.cssText = `width:${size}px;height:${size}px;left:${tx - size / 2}px;top:${ty - size / 2}px`; el.innerHTML = '<b><img src="assets/coin.webp" alt=""></b>'; layer.append(el);
    const t = { duration: FLY, delay: FIRST + i * APART, fill: 'both' }, img = el.querySelector('img');
    el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { ...t, easing: 'cubic-bezier(.45, .05, .6, 1)' });
    // a hop, then down into the chest; or up and over into the opponent's sockets
    el.firstChild.animate(dy < 0 ? [{ transform: `translateY(${dy}px) scale(${big})`, easing: 'ease-out' }, { offset: .34, transform: `translateY(${dy - 34}px) scale(${big * 1.2})`, easing: 'cubic-bezier(.5, 0, .85, .75)' }, { transform: 'none' }]
      : [{ transform: `translateY(${dy}px) scale(${big})`, easing: 'cubic-bezier(.3, 0, .4, 1)' }, { offset: .78, transform: `translateY(-7px) scale(${Math.max(1.25, big * .7)})`, easing: 'ease-in' }, { transform: 'none' }], t);
    // it turns over as it flies, and jumps once in its socket before it lies still
    img.animate([1, .15, -1, -.15, 1, .15, -1, -.15, 1].map((s, j) => ({ transform: `scaleX(${s})`, easing: j % 2 ? 'ease-out' : 'ease-in' })), { ...t, duration: FLY * .9 });
    gone(img.animate([{ transform: 'scale(1.22, .8)', easing: 'cubic-bezier(.2, .7, .5, 1)' }, { offset: .42, transform: 'translateY(-46%) scale(.97, 1.05)', easing: 'cubic-bezier(.5, 0, .8, .4)' }, { offset: .8, transform: 'scale(1.1, .92)', easing: 'ease-out' }, { transform: 'none' }], { duration: BOUNCE, delay: t.delay + FLY }), el);
    sfx('coin', { wait: t.delay + t.duration - 15, rate: 2 ** (CLINK[Math.min(i, CLINK.length - 1)] / 12), soft: mine ? 1 : .6 });
    setTimeout(() => { n++; show(); count(); if (hole) setTimeout(() => { hole.classList.remove('coming'); const g = document.createElement('u'); g.className = 'coin-glint'; g.innerHTML = '<s></s><s></s>'; hole.append(g); setTimeout(() => g.remove(), 700); }, BOUNCE - 16); }, t.delay + t.duration);
  });
}

// Where a card lies: in the hand on the screen, or face down among the opponent's.
function cardAt(view, id, s) {
  const color = ownerOf(id), mine = color === view.viewer, el = mine ? view.$(`.hand .card[data-id="${id}"]`) : view.root.querySelectorAll('.op-rack .card-back')[s.players[color].rack.indexOf(id)];
  if (!el) return null;
  const r = el.getBoundingClientRect(), win = view.$('.hand-win').getBoundingClientRect(), x = r.x + r.width / 2;
  const row = [...el.parentNode.children], mid = (q) => { const b = q.getBoundingClientRect(); return b.x + b.width / 2; };
  return { at: row.indexOf(el), row: mine ? null : row.map(mid), x: mine ? Math.min(win.right - 34, Math.max(win.x + 34, x)) : x, y: r.y + r.height / 2, w: el.offsetWidth }; // one swiped out of view goes from the edge
}

// A card blasted out of a hand: the robot charges its blaster, the bolt knocks the card out, it shows who it is, and
// tumbles onto the discards.
const HIT = 260, OUT = 1650; // ms from the shot to the discards
export const BLAST = OUT + 400; // and all of it
function blasted(view, e, from, s, stack, lead = 0) { // lead: ms until something else shoots it (a tower's bolt)
  const mine = ownerOf(e.id) === view.viewer, layer = view.$('.fx-layer'), o = layer.getBoundingClientRect(), W = 84, H = 112, X = from.x - o.x, Y = from.y - o.y;
  const slot = view.$(`.dcol.${mine ? 'mine' : 'theirs'} .dcard[data-k="${e.id}"]`), end = (slot || view.$(`.dcol.${mine ? 'mine' : 'theirs'}`)).getBoundingClientRect(), tx = end.x + end.width / 2 - o.x, ty = end.y + end.height / 2 - o.y;
  // the toy that did it, if one did
  const i = s.log.findLastIndex((x) => x.kind === e.kind && x.id === e.id && x.turn === e.turn), did = s.log.slice(0, Math.max(0, i)).findLast((x) => x.kind === 'place' && x.color === e.color && x.turn === e.turn);
  const toy = e.kind === 'steal' && did && topOf(s, did.node) === did.id && stack(did.node)?.querySelector('.token'), gun = toy && fireToy(toy, typeOf(did.id), !mine), hand = toy && !gun && handOf(typeOf(did.id), !mine), wait = gun ? gun.ms : lead;
  const sx = Math.min(o.width - W / 2 - 14, Math.max(W / 2 + 14, mine ? X : o.width - W / 2 - 62)), sy = mine ? Y - 150 : Y + 150; // where the card is shown
  const add = (cls, x, y, w, h, html = '') => { const el = document.createElement('div'); el.className = `${cls} by-${e.color}`; el.style.cssText = `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px`; el.innerHTML = html; layer.append(el); return el; };
  const at = (x, y, k, r) => `translate(${x - sx}px, ${y - sy}px) rotate(${r}deg) scale(${k})`, k0 = from.w / W, t = { duration: OUT, delay: wait, fill: 'both' };
  const card = add('blast-card', sx, sy, W, H, `<div class="back">${mine ? '' : cardBackHTML(ownerOf(e.id))}</div><div class="card-up"><div class="dcard ${ownerOf(e.id)}" style="--v:${wear(e.id)}">${flatCardImg(e.id)}</div></div>`);
  gone(card.animate([
    { transform: at(X, Y, k0, 0) }, { offset: HIT / OUT, transform: at(X, Y, k0, 0), easing: 'ease-out' },
    { offset: .21, transform: at(X + 5, Y + (mine ? 7 : 9), k0 * 1.12, 11), easing: 'cubic-bezier(.3, .5, .3, 1)' }, { offset: .42, transform: at(sx, sy, 1.06, -5), easing: soft }, { offset: .5, transform: at(sx, sy, 1, 0), easing: soft },
    { offset: .74, transform: at(sx, sy + 3, 1, 1), opacity: 1, easing: 'cubic-bezier(.5, 0, .6, 1)' }, { transform: at(tx, ty, slot ? 36 / W : .16, mine ? -360 : 180), opacity: slot ? .8 : 0 }], t), card);
  if (!mine) { // it turns over on the way out
    const turn = (el, a, b) => el.animate([{ transform: `scaleX(${a})` }, { offset: .3, transform: `scaleX(${a})`, easing: 'ease-in' }, { offset: .35, transform: 'scaleX(0)', easing: 'ease-out' }, { offset: .4, transform: `scaleX(${b})` }, { transform: `scaleX(${b})` }], t);
    card.firstChild.animate([{ opacity: 1 }, { offset: .35, opacity: 1 }, { offset: .3501, opacity: 0 }, { opacity: 0 }], t); card.lastChild.animate([{ opacity: 0 }, { offset: .35, opacity: 0 }, { offset: .3501, opacity: 1 }, { opacity: 1 }], t); turn(card.firstChild, 1, 0); turn(card.lastChild, 0, 1);
  }
  shaken(view, from, mine, wait + HIT);
  if (!mine) { // until it is hit it lies in its place in the stack, under the cards that cover it
    const rack = view.$('.op-rack'), next = rack.querySelectorAll('.card-back')[0]?.getBoundingClientRect(), box = document.createElement('div');
    box.innerHTML = cardBackHTML(ownerOf(e.id), false, from.at); const still = box.firstElementChild;
    still.style.cssText += ';position:absolute;margin:0;left:0;top:0'; rack.insertBefore(still, rack.children[from.at] || null);
    const b = still.getBoundingClientRect(); still.style.left = `${from.x - b.x - b.width / 2}px`; still.style.top = `${next ? next.y - b.y : from.y - b.y - b.height / 2}px`;
    gone(still.animate([{ opacity: 1 }, { opacity: 1 }], wait + HIT + 20), still); card.animate([{ visibility: 'hidden' }, { visibility: 'hidden' }], wait + HIT);
  }
  if (mine) buzz(45, wait + HIT);
  if (mine) { // and your chest is jolted, down and to and fro (never up: its foot stays off the screen's edge)
    const way = X < o.width / 2 ? -1 : 1, at = (y, r) => `translateY(${y}px) rotate(${r * way}deg)`;
    view.$('.chest').animate([{ transform: 'none', easing: 'cubic-bezier(.1, .7, .3, 1)' }, { offset: .12, transform: at(9, .75), easing: soft }, { offset: .32, transform: at(3.5, -.4), easing: soft }, { offset: .54, transform: at(5, .28), easing: soft }, { offset: .77, transform: at(1.5, -.1), easing: soft }, { transform: 'none' }], { duration: 760, delay: wait + HIT });
  }
  slot?.animate([{ opacity: 0 }, { opacity: 0 }], wait + OUT - 20);
  // "Your turn!" comes up when all this is over, unless you have already gone on
  const sign = view.$('.turn-sign-big'), now = view.s;
  if (sign) { sign.remove(); setTimeout(() => { if (view.s === now && view.wasMine && sign.ownerDocument.contains(view.root)) view.$('.turn-banner').replaceChildren(sign); }, wait + OUT); }
  const boom = (cls, x, y, size, k, ms, delay) => { const el = add(cls, x, y, size, size); gone(el.animate([{ transform: 'scale(.15)', opacity: 0 }, { offset: .12, transform: `scale(${k * .6})`, opacity: 1, easing: 'ease-out' }, { transform: `scale(${k})`, opacity: 0 }], { duration: ms, delay, fill: 'both' }), el); };
  if (toy) { // the bolt, out of the end of the blaster
    const pic = toy.querySelector('svg'), [fx, fy] = gun?.at || hand || [.5, .5], of = (a) => +pic.getAttribute(a), m = toy.getScreenCTM();
    const p = new DOMPoint(of('x') + of('width') * fx, of('y') + of('height') * fy).matrixTransform(m), x = p.x - o.x, y = p.y - o.y, turn = Math.atan2(Y - y, X - x) * 180 / Math.PI, far = Math.hypot(X - x, Y - y) || 1, kick = [(x - X) / far * 9, (y - Y) / far * 9];
    toy.animate([{ transform: 'none', easing: 'ease-out' }, { offset: .25, transform: `translate(${kick[0]}px, ${kick[1]}px)`, easing: soft }, { transform: 'none' }], { duration: 380, delay: wait });
    const bolt = add(`blast-bolt${hand ? ' wave' : ''}`, x, y, 54, 16); bolt.style.left = `${x}px`; // its tail at the barrel
    gone(bolt.animate([{ transform: `rotate(${turn}deg) scale(.3, .7)`, opacity: 1 }, { offset: .22, transform: `translate(${(X - x) * .1}px, ${(Y - y) * .1}px) rotate(${turn}deg)`, opacity: 1 }, { transform: `translate(${X - x}px, ${Y - y}px) rotate(${turn}deg) translateX(-40px)`, opacity: 1 }], { duration: HIT, delay: wait, easing: 'cubic-bezier(.4, .1, .8, .8)' }), bolt);
    bolt.animate([{ visibility: 'hidden' }, { visibility: 'hidden' }], wait);
    boom('blast-flash', x, y, 46, 1.2, 260, wait - 30);
  }
  if (toy) sfx('zap', { wait }); sfx('hit', { wait: wait + HIT - 10 }); sfx('deal', { wait: wait + OUT - 90, soft: .7 });
  boom('blast-flash', X, Y, 110, 1.25, 380, wait + HIT);
  for (let n = 0; n < 9; n++) {
    const a = (n / 9) * 360 + 17 * (n % 3), d = 46 + 13 * (n % 3), p = add('blast-bit', X, Y, 13, 5);
    gone(p.animate([{ transform: `rotate(${a}deg) translateX(8px)`, opacity: 0 }, { offset: .08, opacity: 1, easing: 'cubic-bezier(.1, .6, .4, 1)' }, { transform: `rotate(${a}deg) translateX(${d}px) scale(.3)`, opacity: 0 }], { duration: 420 + 40 * (n % 3), delay: wait + HIT, fill: 'both' }), p);
  }
}

// The tower a random ability came from: the towers of a turn act in the order they were landed on.
function towerOf(view, s, e) {
  const i = s.log.findLastIndex((x) => x.kind === e.kind && x.color === e.color && x.turn === e.turn && x.id === e.id), past = s.log.slice(0, Math.max(0, i)).filter((x) => x.turn === e.turn), got = past.filter((x) => x.kind === 'mystery');
  return got.at(-1)?.ability === e.kind ? past.filter((x) => x.kind === 'place' && view.m.nodes[x.node]?.special === 'mystery')[got.length - 1]?.node : null;
}

// Its bolt: at a card or the whole hand of the other player, or at your own discards. Gives the ms until it strikes.
export function spell(view, node, ability, color, card = null, wait = 0) {
  if (calm()) return 0;
  const o = view.$('.fx-layer').getBoundingClientRect(), mid = (els) => { const r = [...els].map((e) => e.getBoundingClientRect()); if (!r.length) return null; const a = Math.min(...r.map((q) => q.left)), b = Math.max(...r.map((q) => q.right)), c = Math.min(...r.map((q) => q.top)), d = Math.max(...r.map((q) => q.bottom)); return [(a + b) / 2 - o.x, (c + d) / 2 - o.y]; };
  const st = view.$(`.bl-dyn .stack[data-node="${node}"]`), toy = st?.querySelector('.token'), ring = topRing(st), foot = ring?.getBoundingClientRect(); if (!toy || !foot) return 0;
  const from = [foot.x + foot.width / 2 - o.x, foot.y + foot.height / 2 - foot.width * .55 - o.y]; // from the middle of the toy that stands there
  const own = color === view.viewer, back = ability === 'revive', col = view.$(`.dcol.${own ? 'mine' : 'theirs'}`), rack = own ? '.op-rack .card-back' : '.hand .card:not(.under)';
  const to = card ? [card.x - o.x, card.y - o.y] : back ? (own && mid(col.children)) || pileSpot(view, own) : mid(view.root.querySelectorAll(rack)) || mid([view.$(own ? '.op-rack' : '.chest-box')]);
  bolt(view.$('.fx-layer'), from, to, back ? CYAN : RED, wait);
  toy.animate([{ transform: 'none', easing: 'ease-out' }, { offset: .3, transform: `translate(${Math.sign(from[0] - to[0]) * 3}px, ${Math.sign(from[1] - to[1]) * 6}px)`, easing: soft }, { transform: 'none' }], { duration: 380, delay: wait + STRIKE - 290 });
  const at = wait + STRIKE; if (card) return at; // (blasted tells the rest)
  sfx('hit', { wait: at - 10, soft: back ? .5 : .9 }); if (!own && !back) buzz(45, at);
  const push = Math.sign(to[1] - from[1]) || 1;
  if (back) for (const [i, c] of [...col.children].entries()) c.animate([{ filter: 'none', translate: '0 0' }, { offset: .2, filter: 'brightness(2) saturate(.7)', translate: `${own ? -3 : 3}px 4px` }, { offset: .55, translate: '1px -2px' }, { filter: 'none', translate: '0 0' }], { duration: 460, delay: at + i * 30 });
  else view.root.querySelectorAll(own ? '.op-rack .card-back' : '.hand .card').forEach((c, i, all) => { const off = i - (all.length - 1) / 2; c.animate([{ transform: 'none', easing: 'cubic-bezier(.1, .7, .3, 1)' }, { offset: .16, transform: `translate(${off * 2.5}px, ${push * (own ? 5 : 9)}px) rotate(${off * 4}deg)`, easing: soft }, { offset: .45, transform: `translate(${-off}px, ${-push * 2}px) rotate(${-off * 1.6}deg)`, easing: soft }, { transform: 'none' }], { duration: 620, delay: at + Math.abs(off) * 28, composite: 'add' }); });
  return at;
}
// The Ice Castle's burst, and the card it strikes: covered in ice from that moment.
function frozen(view, e) {
  const mine = e.color !== view.viewer, id = e.id;
  const card = mine ? view.$(`.hand .card[data-id="${id}"]`) : view.root.querySelectorAll('.op-rack .card-back')[e.index], at = view.$('.bl-dyn svg.board')?.getScreenCTM(); if (!card || !at) return;
  const o = view.$('.fx-layer').getBoundingClientRect(), r = card.getBoundingClientRect(), win = view.$('.hand-win').getBoundingClientRect(), [x, y, k] = lay(view.m, view.viewer === 'blue').nodes[e.node];
  const at0 = mine && view.$('.hand').getBoundingClientRect().x + 10 + view.handSpot([...view.root.querySelectorAll('.hand .card')].indexOf(card) - view.handPos).x + card.offsetWidth / 2, X = mine ? at0 : r.x + r.width / 2, from = [at.a * x + at.e - o.x, at.d * (y - (view.viewer === 'blue' ? 147 : 190) * k) + at.f - o.y], to = [(mine ? Math.min(win.right - 34, Math.max(win.x + 34, X)) : X) - o.x, r.y + r.height / 2 - o.y];
  iceBurst(view.$('.fx-layer'), from, to); if (mine) buzz(45, FROZEN);
  card.querySelector('.ice')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: FROZEN + 30, easing: 'ease-out', fill: 'backwards' });
  const push = Math.sign(to[1] - from[1]) || 1; card.animate([{ transform: 'none', easing: 'cubic-bezier(.1, .7, .3, 1)' }, { offset: .25, transform: `translateY(${push * (mine ? 9 : 4)}px) scale(.96)`, easing: soft }, { transform: 'none' }], { duration: 480, delay: FROZEN, composite: 'add' });
  signAfter(view, ICE);
}
function signAfter(view, ms) { // "Your turn!" comes after it
  const sign = view.$('.turn-sign-big'), now = view.s; if (!sign) return;
  sign.remove(); setTimeout(() => { if (view.s === now && view.wasMine && view.root.isConnected) view.$('.turn-banner').replaceChildren(sign); }, ms);
}
// Rapunzel's hair takes a card: it stays where it lies until the loop is round it, and goes with the hair.
const flying = (view, id, x, y, w) => { const mine = ownerOf(id) === view.viewer, el = document.createElement('div'); el.className = `blast-card by-${ownerOf(id)}`; el.style.cssText = `left:${x - w / 2}px;top:${y - w * .667}px;width:${w}px;height:${w * 1.335}px`; el.innerHTML = mine ? `<div class="card-up"><div class="dcard ${ownerOf(id)}" style="--v:${wear(id)}">${flatCardImg(id)}</div></div>` : `<div class="back">${cardBackHTML(ownerOf(id), false, 0, wear(id))}</div>`; view.$('.fx-layer').append(el); return el; };
const boardIn = (view) => { const o = view.$('.fx-layer').getBoundingClientRect(), m = view.$('.bl-dyn svg.board').getScreenCTM(); return { a: m.a, d: m.d, e: m.e - o.x, f: m.f - o.y }; };
const inHand = (view, card) => { // where a card of yours comes to lie, though it may still be sliding there
  const o = view.$('.fx-layer').getBoundingClientRect(), r = card.getBoundingClientRect(), win = view.$('.hand-win').getBoundingClientRect(), x = view.$('.hand').getBoundingClientRect().x + 10 + view.handSpot([...view.root.querySelectorAll('.hand .card')].indexOf(card) - view.handPos).x + card.offsetWidth / 2;
  return [Math.min(win.right - 34, Math.max(win.x + 34, x)) - o.x, r.y + r.height / 2 - o.y];
};
function lassoed(view, e) {
  const mine = ownerOf(e.id) === view.viewer, find = () => (mine ? view.$(`.hand .card[data-id="${e.id}"]`) : view.root.querySelectorAll('.op-rack .card-back')[e.index]), card = find(), flip = view.viewer === 'blue';
  const free = () => { if (view.pulling !== e.id) return; view.pulling = null; if (view.root.isConnected) view.render(); }; if (!card) return free();
  const o = view.$('.fx-layer').getBoundingClientRect(), r = card.getBoundingClientRect(), to = mine ? inHand(view, card) : [r.x + r.width / 2 - o.x, r.y + r.height / 2 - o.y], w = card.offsetWidth;
  const way = throwHair(view.$('.fx-layer'), view.$('.bl-static'), boardIn(view), flip, to, [w, w * 1.3]), rope = view.$('.fx-layer').lastElementChild; if (mine) buzz(45, CAUGHT);
  card.animate([{ transform: 'none', easing: 'cubic-bezier(.1, .7, .3, 1)' }, { offset: .5, transform: `translateY(${mine ? 5 : 2}px) scale(.95)`, easing: soft }, { transform: 'none' }], { duration: TAKEN - CAUGHT, delay: CAUGHT - 20, composite: 'add' });
  setTimeout(() => {
    if (!view.root.isConnected || view.viewer !== (flip ? 'blue' : 'red')) return free();
    const el = flying(view, e.id, to[0], to[1], w); rope.before(el); gone(el.animate(way, { duration: INSIDE - TAKEN, fill: 'forwards' }), el); free();
    view.$(`.kept[data-k="${e.id}"]`)?.animate([{ opacity: 0 }, { opacity: 0 }], INSIDE - TAKEN - 20);
  }, TAKEN);
  signAfter(view, LASSO - 150);
}
// And lets it go: out of the window and back into its owner's hand.
export function comesBack(view, id) {
  const mine = ownerOf(id) === view.viewer, card = mine ? view.$(`.hand .card[data-id="${id}"]`) : view.root.querySelectorAll('.op-rack .card-back')[view.s.players[ownerOf(id)].rack.indexOf(id)]; if (!card) return;
  if (mine) { const i = [...view.root.querySelectorAll('.hand .card')].indexOf(card); view.reveal(i, i); }
  const b = boardIn(view), [wx, wy, k] = windowOf(view.viewer === 'blue'), o = view.$('.fx-layer').getBoundingClientRect(), r = card.getBoundingClientRect(), to = mine ? inHand(view, card) : [r.x + r.width / 2 - o.x, r.y + r.height / 2 - o.y], x = b.a * wx + b.e, y = b.d * wy + b.f, w = card.offsetWidth, s = CARD * k * b.a / w, wait = 420, long = 640;
  const el = flying(view, id, to[0], to[1], w), dx = x - to[0], dy = y - to[1], lean = dx > 0 ? 8 : -8;
  gone(el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s})`, easing: 'cubic-bezier(.3, 0, .6, 1)' }, { offset: .28, transform: `translate(${dx * .96}px, ${dy - 34}px) rotate(${lean}deg) scale(${Math.max(s * 1.35, s + .1)})`, easing: 'cubic-bezier(.5, 0, .7, 1)' }, { transform: 'none' }], { duration: long, delay: wait, fill: 'both' }), el);
  card.animate([{ opacity: 0 }, { opacity: 0 }], wait + long - 10); sfx('lift', { wait }); sfx(mine ? 'land' : 'deal', { wait: wait + long - 30 });
}
// Where the first of the discards lies beside the board (or would: the Quidditch pitch shows none).
// The Golden Palace's carpet fetches a card from the discards: [x, y, width, turn] of it there, as long as it lies there.
function inPile(view, id) {
  const own = ownerOf(id) === view.viewer, o = view.$('.fx-layer').getBoundingClientRect(), r = view.$(`.dcol [data-k="${id}"]`)?.getBoundingClientRect();
  return [...(r ? [r.x + r.width / 2 - o.x, r.y + r.height / 2 - o.y] : pileSpot(view, own)), 36, own ? 0 : 180];
}
// Which castle brings a card back, and when: `land` ms later it lies with its owner, `all` ms later everything has been seen. seen: the rose
// has bloomed already, before the card was chosen. (A move from a version that did not write the castle down: the last one played on.)
export function comeBack(s, e, seen) {
  const nodes = MAPS[s.mapId].nodes, node = e.node || s.log.findLast((x) => x.kind === 'place' && x.turn === e.turn && nodes[x.node].special === 'revive')?.node, rose = nodes[node]?.look === 'rose', start = rose && !seen ? BLOOM - 120 : 0;
  return { node, rose, start, land: rose ? start + CARRY : LANDED, all: rose ? start + CARRY + 300 : CARPET };
}
// Where the rose comes from, and where it stands: in the middle of the board.
export function roseStand(view, node) {
  const b = boardIn(view), [x, y, k] = lay(view.m, view.viewer === 'blue').nodes[node], layer = view.$('.fx-layer'), high = Math.min(b.d * 1180, layer.clientWidth * .98);
  return { from: [b.a * x + b.e, b.d * (y - 120 * k) + b.f], at: [b.a * 800 + b.e, b.d * 800 + b.f], high };
}
function carpet(view, e, pile, { node, rose, start, all }) {
  const own = e.color === view.viewer, card = own ? view.$(`.hand .card[data-id="${e.id}"]`) : view.root.querySelectorAll('.op-rack .card-back')[view.s.players[e.color].rack.indexOf(e.id)]; if (!card || !node) return;
  const o = view.$('.fx-layer').getBoundingClientRect(), r = card.getBoundingClientRect(), b = boardIn(view), [x, y, k] = lay(view.m, view.viewer === 'blue').nodes[node], el = document.createElement('div');
  const to = own ? [...inHand(view, card), card.offsetWidth] : [r.x + r.width / 2 - o.x, r.y + r.height / 2 - o.y, 30], w = Math.max(36, to[2]);
  el.className = 'blast-card'; el.style.cssText = `left:${pile[0] - w / 2}px;top:${pile[1] - w * .667}px;width:${w}px;height:${w * 1.335}px`; el.innerHTML = `<div class="dcard ${ownerOf(e.id)}" style="--v:${wear(e.id)}">${flatCardImg(e.id)}</div>`;
  if (rose) { if (start) { view.$('.fx-layer').append(el); el.style.transform = `rotate(${pile[3]}deg) scale(${36 / w})`; bloomRose(view.$('.fx-layer'), { ...roseStand(view, node), then: null }); } carryCard(view.$('.fx-layer'), { from: pile, to, card: el, wait: start }); return signAfter(view, all); }
  flyCarpet(view.$('.fx-layer'), { from: [b.a * x + b.e, b.d * (y - 150 * k) + b.f], pile, to, card: el, size: own ? 132 : 104, below: own });
  signAfter(view, all);
}
function pileSpot(view, own) {
  const o = view.$('.fx-layer').getBoundingClientRect(), r = view.$(`.dcol.${own ? 'mine' : 'theirs'}`).getBoundingClientRect();
  return [r.x + r.width / 2 - o.x, (own ? r.bottom - 24 : r.top + 24) - o.y];
}
// A Troop your opponent brings back: it lies among their discards until the bolt strikes it, and goes up into their hand.
function risen(view, e) {
  const layer = view.$('.fx-layer'), o = layer.getBoundingClientRect(), [x, y] = pileSpot(view, false), rack = view.$('.op-rack').getBoundingClientRect(), tx = rack.x + rack.width / 2 - o.x - x, ty = rack.y + rack.height / 2 - o.y - y;
  const el = document.createElement('div'); el.className = 'blast-card'; el.style.cssText = `left:${x - 18}px;top:${y - 24}px;width:36px;height:48px`; el.innerHTML = `<div class="dcard ${ownerOf(e.id)}" style="--v:${wear(e.id)}">${flatCardImg(e.id)}</div>`; layer.prepend(el);
  const all = STRIKE + 470, at = (ms) => ms / all;
  gone(el.animate([{ opacity: 0, transform: 'none' }, { offset: at(140), opacity: 1, transform: 'none' }, { offset: at(STRIKE), transform: 'none', filter: 'none' }, { offset: at(STRIKE + 70), transform: 'translateY(4px) scale(1.12) rotate(6deg)', filter: 'brightness(2) saturate(.7)', easing: soft }, { offset: at(STRIKE + 190), transform: 'translateY(-2px) scale(1.25)', filter: 'none', opacity: 1, easing: 'cubic-bezier(.5, 0, .7, 1)' }, { transform: `translate(${tx}px, ${ty}px) scale(.55)`, filter: 'none', opacity: 0 }], { duration: all, fill: 'both' }), el);
}

// The hit goes through the rest of the hand as a wave: each card is knocked away from it with a flash, the nearest first and
// hardest, and they wobble back together, closing the gap. Until then they lie as they did.
function shaken(view, from, mine, delay) {
  const cards = [...view.root.querySelectorAll(mine ? '.hand .card' : '.op-rack .card-back')]; if (!mine && cards.length !== from.row.length - 1) return;
  const [X, Y, R] = mine ? [13, -15, 7] : [7, 2, 17];
  cards.forEach((c, i) => {
    const old = i < from.at ? i : i + 1, d = old - from.at, way = Math.sign(d), far = Math.abs(d) - 1, a = .82 ** far;
    let was, now;
    if (mine) { was = view.handSpot(old - view.handPos); now = view.handSpot(i - view.handPos); } else { const b = c.getBoundingClientRect(); was = { x: from.row[old] - b.x - b.width / 2, y: 0, r: 0 }; now = { x: 0, y: 0, r: 0 }; }
    // k: how much of the gap has closed; x, y, r: parts of the knock
    const at = (k, x, y, r, s = 0) => `translateX(${was.x + (now.x - was.x) * k + X * x * a * way}px) translateY(${was.y + (now.y - was.y) * k + Y * y * a}px) rotate(${was.r + (now.r - was.r) * k + R * r * a * way}deg) scale(${1 + s * a})`;
    const t = { duration: 980, delay: delay + far * 62, fill: 'backwards', composite: mine ? 'replace' : 'add' };
    c.animate([{ transform: at(0, 0, 0, 0), easing: 'cubic-bezier(.1, .7, .3, 1)' }, { offset: .13, transform: at(0, 1, 1, 1, .1), easing: soft }, { offset: .34, transform: at(.35, -.45, -.35, -.55, .02), easing: soft },
      { offset: .56, transform: at(.8, .2, .3, .3), easing: soft }, { offset: .78, transform: at(1.04, 0, -.1, -.12), easing: soft }, { transform: at(1, 0, 0, 0) }], t);
    const flash = c.querySelector('.cboard').cloneNode(true); flash.classList.add('shock'); c.append(flash); // the card's own shape, lit up
    gone(flash.animate([{ opacity: 0 }, { offset: .3, opacity: .95 * a }, { opacity: 0 }], { duration: 330, delay: t.delay - 15, fill: 'both' }), flash);
    if (far < 3 && (way > 0 || !from.at || from.at > cards.length - 1)) sfx('flick', { wait: t.delay + 20, soft: .7 * a });
  });
}

// New cards in the hand on the screen: drawn ones come off the pile face down and turn over, others drop in.
function dealt(view, before, events, rug) {
  const cards = [...view.root.querySelectorAll('.hand .card')], had = [...before.ids];
  const fresh = cards.filter((c) => { const i = had.indexOf(c.dataset.id); if (i >= 0) had.splice(i, 1); return i < 0; }); if (!fresh.length) return;
  const back = new Set(events.filter((e) => e.kind === 'retreat' || e.kind === 'revive').map((e) => e.id)), at = fresh.map((c) => cards.indexOf(c));
  view.reveal(Math.min(...at), Math.max(...at)); // slide the row so that they are in view
  const step = view.handStep, box = view.$('.chest-box').getBoundingClientRect(), win = view.$('.hand-win').getBoundingClientRect(), pile = view.$('.draw-btn .card-back:last-of-type').getBoundingClientRect(), color = ownerOf(fresh[0].dataset.id); let k = 0;
  fresh.forEach((card, i) => {
    const x = card.style.getPropertyValue('--x') || '0px', put = `translateX(${x})`;
    const lean = i % 2 ? -2.4 : 2.4;
    // how a card comes to rest in the chest from the moment it drops: it lands at a slight tilt, gives a little, hops, and rocks upright
    const land = (from, touch) => { const t = (u) => from + (1 - from) * u; return [
      { offset: t(touch), transform: `${put} translateY(4px) scale(1.03, .955) rotate(${lean}deg)`, easing: 'cubic-bezier(.2, .6, .4, 1)' },
      { offset: t(touch + (1 - touch) * .4), transform: `${put} translateY(-4px) scale(.995, 1.01) rotate(${-lean * .7}deg)`, easing: 'cubic-bezier(.6, 0, .8, .5)' },
      { offset: t(touch + (1 - touch) * .74), transform: `${put} translateY(1px) scale(1.006, .99) rotate(${lean * .25}deg)`, easing: 'ease-out' }, { transform: put }]; };
    if (rug?.id === card.dataset.id) { card.animate([{ opacity: 0 }, { opacity: 0 }], rug.land - 10); card.animate([{ transform: put }, ...land(0, .3)], { duration: 420, delay: rug.land - 20 }); sfx('land', { wait: rug.land }); return; } // (it is brought)
    if (back.has(card.dataset.id)) { card.animate([{ transform: `${put} translateY(-60px) scale(1.08)`, opacity: 0, easing: 'ease-in' }, ...land(0, .36)], { duration: 560, delay: 260, fill: 'backwards' }); sfx('land', { wait: 460 }); return; }
    const delay = 60 + 150 * k++; sfx('deal', { wait: delay + 40 }); sfx('land', { wait: delay + 725 }); // as it touches the bottom
    const w = card.offsetWidth, left = win.x + 10 + (at[i] - view.handPos) * step - box.x, h = w * 267 / 200, top = pile.bottom - box.y - h;
    const el = document.createElement('div'); el.className = 'deal'; el.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`; el.innerHTML = cardBackHTML(color, false, -1, i + 2); view.$('.hand-win').after(el);
    const sx = pile.x + pile.width / 2 - box.x - left - w / 2, sy = pile.y + pile.height / 2 - box.y - top - h / 2, r = pile.width / w;
    gone(el.animate([{ transform: `translate(${sx}px, ${sy}px) scale(${r})`, opacity: 0, easing: 'linear' }, { offset: .04, transform: `translate(${sx}px, ${sy}px) scale(${r})`, opacity: 1, easing: 'cubic-bezier(.4, 0, .4, 1)' }, { offset: .76, transform: 'translateY(-14px) scale(1.04)', opacity: 1, easing: 'ease-in' }, { transform: 'translateY(-14px) scale(0, 1.04)', opacity: 1 }], { duration: 460, delay, fill: 'backwards' }), el);
    card.animate([{ opacity: 0 }, { opacity: 0 }], delay + 460);
    card.animate([{ transform: `${put} translateY(-14px) scale(0, 1.04)`, easing: 'ease-out' }, { offset: .27, transform: `${put} translateY(-14px) scale(1.04)`, easing: 'cubic-bezier(.5, 0, .9, .6)' }, ...land(.27, .28)], { duration: 560, delay: delay + 460, fill: 'backwards' });
  });
}
