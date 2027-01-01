// Keeps what a game review needs (js/review.js) for a game with a friend: its first deal, and every move of both players.
// Links carry only how the game stands, so each turn is worked out from the game before and after it. The dice of the game
// (rng) are part of it: only what really happened leads from the one to the other.
import * as E from './engine.js';

const DICE = 0x6d2b79f5, DEAL = 47; // one roll moves rng by DICE; dealing a game takes this many
const event = (e) => JSON.stringify(Object.entries(e).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));
const turnLog = (s, turn) => s.log.filter((e) => e.turn === turn && e.kind !== 'start' && e.reason !== 'resign').map(event);
// how the game stands, without its log or how it was given up
const core = (s) => JSON.stringify([s.turn, s.current, s.rng, s.players.red, s.players.blue].map((p) => (p?.rack ? [p.rack, p.reserve, p.medals, p.locked, !!p.jam] : p))
  .concat([s.discard, Object.entries(s.stacks).filter(([, l]) => l.length).sort(([a], [b]) => (a < b ? -1 : 1)), Object.entries(s.taken).sort()]));

// old: as a phone with a version before 477 plays, where the special base may go first (see js/engine.js)
function* choices(s, old) {
  const c = s.current, me = s.players[c], pd = s.pending, foe = s.players[E.other(c)];
  const place = function* (type) { for (const id of new Set(E.placeableRack(s, c))) for (const node of E.legalNodesForType(s, c, E.typeOf(id))) yield { type, id, node }; };
  if (!pd) { for (const a of place('place')) yield old ? { ...a, old } : a; yield { type: 'draw' }; return; }
  const to = (a) => ({ type: 'choose', ...a });
  switch (pd.kind) {
    case 'order': yield to({ first: 'troop' }); yield to({ first: 'base' }); return;
    case 'extra': yield* place('choose'); break;
    case 'smash': case 'retreat': for (const node of pd.targets) yield to({ node }); break;
    case 'push': for (const node of pd.targets) for (const dest of E.pushDestinations(s, node)) yield to({ node, dest }); break;
    case 'revive': for (const id of s.discard) if (E.ownerOf(id) === c) yield to({ id }); break;
    case 'snipe': if (E.mapOf(s).freeze) { yield to({ use: true }); break; } // (falls through)
    case 'pick': for (let index = 0; index < foe.rack.length; index++) yield to({ index }); break;
    default: yield to({ use: true });
  }
  if (!pd.mandatory && me) yield to({ skip: true });
}

// The moves of one turn that lead from game `a` to game `b`, or null when there are none
export const between = (a, b) => path(a, b) || path(a, b, true);
function path(a, b, old) {
  const goal = core(b), log = turnLog(b, a.turn), fled = b.reason === 'resign'; let left = 4000;
  const put = new Set(b.log.filter((e) => e.turn === a.turn && e.id && e.node).map((e) => e.id + e.node));
  const look = (s, done) => {
    if (core(s) === goal && (fled || s.phase === b.phase)) return done;
    if (s.turn !== a.turn || s.phase === 'over') return null;
    for (const act of choices(s, old)) {
      if (act.id && act.node && !put.has(act.id + act.node)) continue;
      if (left-- <= 0) return null;
      let n; try { n = E.apply(s, act); } catch { continue; }
      const so = turnLog(n, a.turn); if (so.length > log.length || so.some((e, i) => e !== log[i])) continue;
      const found = look(n, [...done, act]); if (found) return found;
    }
    return null;
  };
  return b.turn < a.turn || b.turn > a.turn + 1 ? null : look(a, []);
}

// A friend's game is first seen here after their first turn: the deal it began with follows from its dice.
function deal(s) {
  if (s.turn > 2) return null;
  for (let rolls = DEAL; rolls < DEAL + 6; rolls++) {
    const start = E.newGame({ mapId: s.mapId, seed: (s.rng - Math.imul(rolls, DICE)) | 0 }), acts = between(start, s);
    if (acts) return { start, acts };
  }
  return null;
}

// The game goes on from how it stood (`was`, if it has been seen before) to `now`. When a turn in between was missed, it is kept from here on.
export function record(g, was, now) {
  try {
    if (!g.start) { const d = was ? null : deal(now); g.start = d ? d.start : was || now; g.acts = d ? d.acts : []; }
    if (!was) return;
    const acts = between(was, now); if (acts) g.acts.push(...acts); else if (now.phase !== 'over') { g.start = now; g.acts = []; } else delete g.acts;
    if (acts?.length) delete g.review;
  } catch { /* no review, then */ }
}

// ---- the whole game in a link, so that a phone that missed a turn gets it back, and both friends review the same game.
// The deal is its dice; each move is which one it was of all those there were. Together one big number, in pieces of 16 bits.
const whole = (g) => g.start?.turn === 1 && g.acts?.length > 0, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const open = (s, old) => (s.pending || !old ? [...choices(s)] : [...choices(s), ...choices(s, true)]);
function play(start, acts) { let s = start; for (const a of acts) s = E.apply(s, a); return s; }
export function tale(g) {
  try {
    if (!whole(g)) return null;
    let seed = null; for (let r = DEAL; r < DEAL + 6 && seed === null; r++) { const x = (g.start.rng - Math.imul(r, DICE)) | 0; if (core(E.newGame({ mapId: g.start.mapId, seed: x })) === core(g.start)) seed = x; }
    if (seed === null) return null;
    const old = g.acts.some((a) => a.old), parts = [[seed >>> 0, 2 ** 32], [+old, 2], [g.acts.length, 1024]]; let s = E.newGame({ mapId: g.start.mapId, seed });
    for (const a of g.acts) { const all = open(s, old), i = all.findIndex((x) => same(x, a)); if (i < 0) return null; parts.push([i, all.length]); s = E.apply(s, a); }
    if (core(s) !== core(g.state)) return null;
    let n = 0n; while (parts.length) { const [v, size] = parts.pop(); n = n * BigInt(size) + BigInt(v); }
    const out = []; for (; n; n >>= 16n) out.push(Number(n & 65535n)); return out.length < 256 ? out : null;
  } catch { return null; }
}
// { start, acts } again, or null unless they lead to how the game stands
export function retell(words, state) {
  try {
    let n = words.reduceRight((a, w) => (a << 16n) + BigInt(w), 0n); const next = (size) => { const v = Number(n % BigInt(size)); n /= BigInt(size); return v; };
    const start = E.newGame({ mapId: state.mapId, seed: next(2 ** 32) | 0 }), old = !!next(2), acts = []; let s = start;
    for (let k = next(1024); k > 0; k--) { const all = open(s, old), a = all[next(all.length)]; acts.push(a); s = E.apply(s, a); }
    return core(s) === core(state) ? { start, acts } : null;
  } catch { return null; }
}
// what a link told of the game is taken when this phone has not seen all of it itself
export function fillIn(g, words) {
  if (!words) return; let known = false; try { known = whole(g) && core(play(g.start, g.acts)) === core(g.state); } catch { /* it is not */ }
  if (known) return; const t = retell(words, g.state); if (t) { Object.assign(g, t); delete g.review; }
}
