// The thinking behind a game review: the game played again from its first deal, and every choice weighed as the bot weighs its
// own - by practice games that know only what that player could know then. Luck in the draw is never held against a move.
import * as E from './engine.js';
import { search, glance } from './bot-mind.js';
import { toSim, mapInfo, pop, DRAW, SKIP, USE, TROOP1ST, BASE1ST, PLACE, NODE, REVIVE, PICK, SNIPE, PUSH } from './bot-sim.js';

// The turns of a game: { color, before, after, steps: [{ s, action, after, events }] }
export function turnsOf(start, acts) {
  const turns = []; let s = start;
  for (const action of acts) {
    const after = E.apply(s, action); let n = after.log.length - s.log.length;
    if (n <= 0) { const last = s.log.at(-1); n = after.log.length - 1 - after.log.findLastIndex((e) => JSON.stringify(e) === JSON.stringify(last)); } // (an old game's log is cut short)
    if (turns.at(-1)?.turn !== s.turn) turns.push({ turn: s.turn, color: s.current, before: s, steps: [] });
    const t = turns.at(-1); t.steps.push({ s, action, after, events: after.log.slice(-n) }); t.after = after; s = after;
  }
  return turns;
}

// An action as the bot's number for it (the other way round from toAction in bot-mind.js)
export function pack(s, a) {
  const at = mapInfo(s.mapId).at, kind = s.pending?.kind;
  if (a.type === 'draw') return DRAW; if (a.skip) return SKIP; if (a.use) return USE;
  if (a.first) return a.first === 'base' ? BASE1ST : TROOP1ST;
  if (a.type === 'place' || kind === 'extra') return PLACE + E.typeOf(a.id) * 32 + at[a.node];
  if (kind === 'push') return PUSH + at[a.node] * 32 + at[a.dest];
  if (kind === 'revive') return REVIVE + E.typeOf(a.id);
  if (kind === 'pick') return PICK + E.typeOf(s.players[E.other(s.current)].rack[a.index]);
  if (kind === 'snipe') return SNIPE;
  return NODE + at[a.node];
}
// ... and back, in words the page can draw: { draw } | { skip } | { use } | { first } | { t, node } | { node, dest? } | { t }
export function unpack(s, a) {
  const { ids } = mapInfo(s.mapId);
  if (a === DRAW) return { draw: true }; if (a === SKIP) return { skip: true }; if (a === USE || a === SNIPE) return { use: true };
  if (a === TROOP1ST || a === BASE1ST) return { first: a === BASE1ST ? 'base' : 'troop' };
  if (a >= PUSH) return { node: ids[(a - PUSH) >> 5], dest: ids[(a - PUSH) & 31] };
  if (a >= PICK) return { t: a - PICK }; if (a >= REVIVE) return { t: a - REVIVE }; if (a >= NODE) return { node: ids[a - NODE] };
  return { t: (a - PLACE) >> 5, node: ids[(a - PLACE) & 31] };
}

// How good was this one choice? { best, played, second: packed moves; qBest, qPlayed, qSecond: chances to win; sims }
export function weigh(s, action, { first = 380, then = 420, simsFirst = 25000, simsThen = 25000 } = {}) {
  const played = pack(s, action), legal = toSim(s).moves();
  const look = search(s, { budgetMs: first, maxSims: simsFirst });
  if (legal.length < 2) return { played, best: played, qPlayed: look[0]?.q ?? .5, qBest: look[0]?.q ?? .5, sims: look.sims, only: true };
  const top = look[0].a === SKIP && look[1]?.n > look[0].n * .6 ? look[1].a : look[0].a, rival = played !== top ? played : look.find((e) => e.a !== top).a; // the best one against yours (or, when they are the same, against the next best)
  const duel = search(s, { budgetMs: then, maxSims: simsThen, only: [top, rival] }), q = (a) => duel.find((e) => e.a === a).q;
  const out = { played, best: top, qPlayed: q(played), qBest: q(top), sims: look.sims + duel.sims, legal: legal.length };
  if (played === top) { out.second = rival; out.qSecond = q(rival); if (out.qSecond > out.qBest) out.qBest = out.qSecond; }
  else if (out.qPlayed >= out.qBest) { out.second = top; out.qSecond = out.qBest; out.best = played; out.qBest = out.qPlayed; }
  return out;
}
