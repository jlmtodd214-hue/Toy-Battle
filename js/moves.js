// How a change on the table is seen: toys knocked away, lifted off or pushed over, coins hopping into the chest and cards
// dealt from the pile. The screen is always drawn as it now is; what has left is on its way out in a layer above.
import { ownerOf, topOf, typeOf } from './engine.js';
import { lay } from './board.js';
import { cardBackHTML, sheetSrc, backSheetSrc } from './troops.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NS = 'http://www.w3.org/2000/svg', soft = 'ease-in-out';
const GO = {
  smash: [{ transform: 'none', opacity: 1, easing: 'ease-out' }, { offset: .2, transform: 'scale(1.3, .55)', opacity: 1, easing: 'cubic-bezier(.1, .6, .5, 1)' }, { offset: .68, transform: 'translateY(-95px) rotate(26deg) scale(.88)', opacity: 1 }, { transform: 'translateY(-120px) rotate(44deg) scale(.5)', opacity: 0 }],
  retreat: [{ transform: 'none', opacity: 1, easing: 'ease-out' }, { offset: .2, transform: 'scale(1.1, .86)', opacity: 1, easing: 'cubic-bezier(.4, 0, .6, 1)' }, { offset: .7, transform: 'translateY(-105px) scale(1.06)', opacity: 1 }, { transform: 'translateY(-150px) scale(1.02)', opacity: 0 }],
};
const FLY = 640, FIRST = 80, APART = 120, TOLD = 450; // coins, in ms: one's flight, the first's start, between two, and the last count's stay before a message
const topRing = (st) => [...(st?.querySelectorAll('.team-ring') || [])].pop();
const gone = (a, el) => { a.onfinish = a.oncancel = () => el.remove(); };

// What was done between two states, or null when the one does not follow from the other.
export function between(a, b) {
  const n = a.log.length, last = a.log[n - 1];
  return b.log.length >= n && JSON.stringify(b.log[n - 1]) === JSON.stringify(last) ? b.log.slice(n) : null;
}

// Draws the new state (draw) and shows how it came about.
export function change(view, events, a, b, draw) {
  const placed = new Set(events.filter((e) => e.kind === 'place' && topOf(b, e.node) === e.id).map((e) => e.node));
  if (calm()) return draw(placed);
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
  const hand = view.shownHand;
  // have the toys underneath ready for when the ones above them go
  if (['smash', 'retreat', 'push'].includes(b.pending?.kind)) view.under = b.pending.targets.map((n) => b.stacks[n].at(-2)).filter(Boolean).map((id) => { const im = new Image(); im.src = (ownerOf(id) === me ? backSheetSrc : sheetSrc)(typeOf(id), ownerOf(id)); im.decode().catch(() => {}); return im; });
  draw(placed);
  if (view.viewer !== me) return; // one phone for two: the board turned round, behind the "pass the phone" screen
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
  if (view.shownHand && hand && view.shownHand.color === hand.color) dealt(view, hand, events);
  const foe = me === 'red' ? 'blue' : 'red', more = b.players[foe].rack.length - a.players[foe].rack.length;
  if (more > 0) [...view.root.querySelectorAll('.op-rack .card-back')].slice(-more).forEach((el, i) => el.animate([{ transform: 'translate(14px, -30px) rotate(12deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: i * 110, easing: 'cubic-bezier(.2, .8, .3, 1)', fill: 'backwards' }));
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
    if (got === spots.length) gone(tag.animate([{ opacity: 1 }, { offset: .72, opacity: 1 }, { opacity: 0 }], { duration: view.counting ? TOLD : 1300, fill: 'forwards' }), tag);
  };
  const holesFor = spots.map((_, i) => holes[n + i]); for (const h of holesFor) h?.classList.add('coming');
  spots.forEach(([x, y, k], i) => {
    const hole = holesFor[i], to = (hole?.offsetWidth ? hole : box.querySelector('.coin-count')).getBoundingClientRect(), size = hole?.offsetWidth ? to.width * 1.12 : 18;
    const from = new DOMPoint(x, y - 4 * k).matrixTransform(at), big = 52 * k * at.a / size, tx = to.x + to.width / 2 - o.x, ty = to.y + to.height / 2 - o.y, dx = from.x - o.x - tx, dy = from.y - o.y - ty;
    const el = document.createElement('div'); el.className = 'coin-fly'; el.style.cssText = `width:${size}px;height:${size}px;left:${tx - size / 2}px;top:${ty - size / 2}px`; el.innerHTML = '<img src="assets/coin.webp" alt="">'; layer.append(el);
    const t = { duration: FLY, delay: FIRST + i * APART, fill: 'both' };
    el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { ...t, easing: 'cubic-bezier(.45, .05, .6, 1)' });
    // a hop, then down into the chest; or up and over into the opponent's sockets
    gone(el.firstChild.animate(dy < 0 ? [{ transform: `translateY(${dy}px) scale(${big})`, easing: 'ease-out' }, { offset: .34, transform: `translateY(${dy - 34}px) scale(${big * 1.2})`, easing: 'cubic-bezier(.5, 0, .85, .75)' }, { transform: 'none' }]
      : [{ transform: `translateY(${dy}px) scale(${big})`, easing: 'cubic-bezier(.3, 0, .4, 1)' }, { offset: .78, transform: `translateY(-7px) scale(${Math.max(1.25, big * .7)})`, easing: 'ease-in' }, { transform: 'none' }], t), el);
    setTimeout(() => { n++; show(); count(); if (!hole) return; hole.classList.remove('coming'); hole.animate([{ transform: 'scale(1.45)' }, { offset: .5, transform: 'scale(.9)' }, { transform: 'none' }], { duration: 260, easing: soft }); }, t.delay + t.duration);
  });
}

// New cards in the hand on the screen: drawn ones come off the pile face down and turn over, others drop in.
function dealt(view, before, events) {
  const cards = [...view.root.querySelectorAll('.hand .card')], had = [...before.ids];
  const fresh = cards.filter((c) => { const i = had.indexOf(c.dataset.id); if (i >= 0) had.splice(i, 1); return i < 0; }); if (!fresh.length) return;
  const back = new Set(events.filter((e) => e.kind === 'retreat' || e.kind === 'revive').map((e) => e.id)), at = fresh.map((c) => cards.indexOf(c));
  view.reveal(Math.min(...at), Math.max(...at)); // slide the row so that they are in view
  const step = view.handStep, box = view.$('.chest-box').getBoundingClientRect(), win = view.$('.hand-win').getBoundingClientRect(), pile = view.$('.draw-btn .card-back').getBoundingClientRect(), color = ownerOf(fresh[0].dataset.id); let k = 0;
  fresh.forEach((card, i) => {
    const x = card.style.getPropertyValue('--x') || '0px', put = `translateX(${x})`;
    if (back.has(card.dataset.id)) { card.animate([{ transform: `${put} translateY(-60px) scale(1.08)`, opacity: 0 }, { transform: put, opacity: 1 }], { duration: 340, delay: 260, easing: 'cubic-bezier(.3, .7, .4, 1.15)', fill: 'backwards' }); return; }
    const delay = 60 + 150 * k++, w = card.offsetWidth, left = win.x + 10 + (at[i] - view.handPos) * step - box.x, h = w * 267 / 200, top = pile.bottom - box.y - h;
    const el = document.createElement('div'); el.className = 'deal'; el.style.cssText = `left:${left}px;top:${top}px;width:${w}px;height:${h}px`; el.innerHTML = cardBackHTML(color); view.$('.hand-win').after(el);
    const sx = pile.x + pile.width / 2 - box.x - left - w / 2, sy = pile.y + pile.height / 2 - box.y - top - h / 2, r = pile.width / w;
    gone(el.animate([{ transform: `translate(${sx}px, ${sy}px) scale(${r})`, opacity: 0, easing: 'linear' }, { offset: .04, transform: `translate(${sx}px, ${sy}px) scale(${r})`, opacity: 1, easing: 'cubic-bezier(.4, 0, .4, 1)' }, { offset: .76, transform: 'translateY(-14px) scale(1.04)', opacity: 1, easing: 'ease-in' }, { transform: 'translateY(-14px) scale(0, 1.04)', opacity: 1 }], { duration: 460, delay, fill: 'backwards' }), el);
    card.animate([{ opacity: 0 }, { opacity: 0 }], delay + 460);
    card.animate([{ transform: `${put} translateY(-14px) scale(0, 1.04)`, easing: 'ease-out' }, { offset: .5, transform: `${put} translateY(-14px) scale(1.04)`, easing: soft }, { transform: put }], { duration: 300, delay: delay + 460, fill: 'backwards' });
  });
}
