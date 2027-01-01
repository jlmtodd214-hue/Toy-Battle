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
