// What a game review says: how good a turn was, and why. Every reason is read off the board before and after the move
// (js/bot-sim.js), so nothing is claimed that did not happen there.
import * as E from './engine.js';
import { toSim, pop } from './bot-sim.js';
import { features } from './bot-mind.js';

export const CLASSES = {
  great: ['Great move', '!'], best: ['Best move', '★'], good: ['Good move', '✓'], inaccuracy: ['Inaccuracy', '?!'], mistake: ['Mistake', '?'], blunder: ['Blunder', '??'],
};
// loss: how much of the chance to win the turn gave away
export function classOf(t) {
  if (t.loss >= .18) return 'blunder'; if (t.loss >= .1) return 'mistake'; if (t.loss >= .05) return 'inaccuracy'; if (t.loss >= .02) return 'good';
  return t.steps.some((w) => w.second !== undefined && w.qBest - w.qSecond >= .12) ? 'great' : 'best'; // the one move that kept it
}
export const accuracy = (turns) => (turns.length ? Math.round(turns.reduce((a, t) => a + Math.min(100, 103.17 * Math.exp(-8 * t.loss) - 3.17), 0) / turns.length) : null);

const coins = (n) => `${n} coin${n > 1 ? 's' : ''}`;
// What changed on the board from a to b, for the player who moved: [weight, words], the most telling first. me: 'You' speaks.
const BOT = { who: 'The bot', foe: 'the bot', foes: "the bot's", its: 'its' };
export const COACH = { who: 'I', foe: 'me', foes: 'my', its: 'my' }; // the coach speaks for itself
export function reasons(a, b, color, me, V = BOT) {
  const x = toSim(a), y = toSim(b), c = color === 'red' ? 0 : 1, o = 1 - c, M = x.M, out = [];
  const foe = me ? V.foe : 'you', foes = me ? V.foes : 'your', my = me ? 'your' : V.its;
  if (b.phase === 'over' && b.winner === color) return [[99, b.reason === 'hq' ? `takes ${foes} H.Q. and wins the game` : b.reason === 'medals' ? 'brings in the last coins and wins the game' : `leaves ${foe} without a move and wins the game`]];
  const got = y.medals(c) - x.medals(c); if (got) out.push([10 + got, `wins ${coins(got)}`]);
  const open = (s, k) => (s.conn(k) & M.hq[1 - k]) !== 0;
  if (open(x, o) && !open(y, o)) out.push([14, `closes the path to ${my} H.Q.`]);
  if (!open(x, c) && open(y, c)) out.push([9, `opens a path right up to ${foes} H.Q.`]);
  let stop = 0, near = 0;
  M.regions.forEach((r, i) => {
    if (x.taken >> i & 1 || y.taken >> i & 1) return;
    if (pop(x.own(o) & r.mask) === r.size - 1 && (pop(y.own(o) & r.mask) < r.size - 1 || y.own(c) & r.mask & ~x.own(c))) stop += r.medals;
    if (pop(y.own(c) & r.mask) === r.size - 1 && pop(x.own(c) & r.mask) < r.size - 1) near += r.medals;
  });
  if (stop) out.push([7 + stop, `stops ${foe} from getting ${coins(stop)}`]);
  if (near) out.push([4 + near, `sets up ${coins(near)} with one base to go`]);
  const lost = x.rn(o) - y.rn(o); if (lost > 0) out.push([4, `knocks a card out of ${foes} hand`]);
  const taken = pop(x.own(o) & ~y.own(o)); if (taken) out.push([3 + taken, `takes ${taken > 1 ? `${taken} bases` : 'a base'} away from ${foe}`]);
  const more = y.rn(c) - x.rn(c); if (more > 0) out.push([x.rn(c) <= 2 ? 6 : 2.5, x.rn(c) <= 2 ? `refills a hand that was down to ${x.rn(c)} card${x.rn(c) === 1 ? '' : 's'}` : `adds ${more} card${more > 1 ? 's' : ''} to ${my} hand`]);
  const fa = features(x, c), fb = features(y, c); if (!open(y, c) && fb[11] > fa[11] + .3) out.push([2, `moves closer to ${foes} H.Q.`]);
  const held = pop(y.own(c)) - pop(x.own(c)); if (held > 0 && !got && !near && !taken) out.push([1.5, `holds ${held > 1 ? `${held} more bases` : 'one more base'}`]);
  return out.sort((p, q) => q[0] - p[0]);
}
// What b leaves the other player able to do at once.
export function leaves(b, color, me, V = BOT) {
  if (b.phase === 'over') return [];
  const y = toSim(b), c = color === 'red' ? 0 : 1, o = 1 - c, M = y.M, out = [], foe = me ? V.foe : 'you';
  if (y.conn(o) & M.hq[c]) out.push(['hq', `leaves the path to ${me ? 'your' : V.its} H.Q. open`]);
  let n = 0; M.regions.forEach((r, i) => { const miss = r.mask & ~y.own(o); if (!(y.taken >> i & 1) && pop(miss) === 1 && y.conn(o) & miss) n += r.medals; });
  if (n) out.push([`c${n}`, `leaves ${foe} one base away from ${coins(n)}`]);
  return out;
}

const join = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0]);
const cap = (s) => s[0].toUpperCase() + s.slice(1);
// The choice in a few words. a: what unpack in js/review-mind.js gives; s: the game as it was
export function told(s, a, name) {
  const kind = s.pending?.kind, look = E.mapOf(s).nodes[s.pending?.node]?.look, top = (n) => { const id = E.topOf(s, n); return id ? name(E.typeOf(id)) : ''; };
  if (a.draw) return 'draw cards'; if (a.skip) return 'leave the ability unused'; if (a.first) return a.first === 'base' ? "use the base's ability first" : "use the character's ability first";
  if (a.use) return kind === 'draw' ? 'draw with the ability' : kind === 'snipe' ? (look === 'ice' ? 'freeze a card' : look === 'hair' ? 'lasso a card' : 'pin a card') : kind === 'jam' ? 'cast it' : 'use the blast';
  if (a.dest) return `push ${top(a.node)}`; if (kind === 'smash') return `smash ${top(a.node)}`; if (kind === 'retreat') return `bring ${top(a.node)} back`; if (kind === 'revive') return `revive ${name(a.t)}`; if (kind === 'pick') return `discard ${name(a.t)}`;
  const hq = E.mapOf(s).nodes[a.node].hq; return `play ${name(a.t)}${hq ? ' on the H.Q.' : ''}`;
}

const PAST = { play: 'played', draw: 'drew', leave: 'left', use: 'used', pin: 'pinned', push: 'pushed', smash: 'smashed', bring: 'brought', revive: 'revived', discard: 'discarded' };
export const past = (t) => t.replace(/^\w+/, (w) => PAST[w] || w);

// { title, text } for a turn. t: { color, before, after, loss, worst: { s, did, best, alt } (alt: the board after the better choice), next }
export function explain(t, human, name, V = BOT) {
  const me = t.color === human, who = me ? 'You' : V.who, bad = ['inaccuracy', 'mistake', 'blunder'].includes(t.cls), first = t.steps[0], w = t.worst;
  const acts = t.steps.filter((x, i) => !i || x.did.node || x.did.t !== undefined).map((x) => past(told(x.s, x.did, name)));
  const verbs = acts.slice(0, 3).map((a, i, l) => (i && a.startsWith('played ') && l[i - 1].startsWith('played ') ? a.slice(7) : a)); // (played Cap'n and Star)
  const title = `${who} ${join(verbs)}`;
  const why = reasons(t.before, t.after, t.color, me, V).slice(0, 2).map((r) => r[1]), left = leaves(t.after, t.color, me, V);
  let text = ''; const same = w && w.best.node && w.best.t !== undefined && w.best.t === w.did.t ? ' on another base' : '', over = t.after.phase === 'over';
  if (bad) {
    const alt = reasons(w.s, w.alt, t.color, me, V).map((r) => r[1]), had = new Set(reasons(w.s, t.after, t.color, me, V).map((r) => r[1])), cured = new Set(leaves(w.alt, t.color, me, V).map((r) => r[0]));
    const better = alt.filter((r) => !had.has(r)).slice(0, 2), fault = left.find((l) => !cured.has(l[0]));
    const n = w.s.players[t.color].rack.length;
    const late = w.s !== first.s ? 'After that first part, better' : 'Better';
    text = `${late} was to ${told(w.s, w.best, name)}${same}`; text += w.best.draw ? `: with ${n} card${n === 1 ? '' : 's'} in hand, more choices won more often than this.` : better.length ? `. That ${join(better)}.` : '.';
    if (fault) text += ` This ${fault[1]}`; if (fault) text += t.next === 'hq' && fault[0] === 'hq' ? `, and ${me ? V.foe : 'you'} walked right in.` : t.next > 0 && fault[0][0] === 'c' ? `, and ${me ? V.foe : 'you'} took ${t.next > 1 ? 'them' : 'it'} next turn.` : '.';
    if (!better.length && !fault && !w.best.draw) text += ` In the practice games it simply won more often.`;
  } else {
    text = why.length ? `It ${join(why)}.` : first.did.draw ? 'More cards give more choices.' : 'It keeps things steady.';
    if (!over && first.did.draw && t.cls !== 'good' && !/refills/.test(why[0] || '')) text += ' Nothing on the board was worth more.';
    if (!over && t.cls === 'great') text += ` Every other move was clearly worse.`;
    if (left.length && t.cls === 'best') text += ` It also ${left[0][1]}, but nothing better was on offer.`;
    if (t.cls === 'good') text += ` To ${told(w.s, w.best, name)}${same} was a touch better.`;
  }
  return { title: cap(title), text: text.replaceAll('H.Q..', 'H.Q.') };
}
