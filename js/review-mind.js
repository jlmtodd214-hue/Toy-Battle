// The thinking behind a game review: the game played again from its first deal, and every choice weighed as the bot weighs its
// own - by practice games that know only what that player could know then. Luck in the draw is never held against a move.
import * as E from './engine.js';
import { toAction } from './bot-mind.js';
import { mapInfo, DRAW, SKIP, USE, TROOP1ST, BASE1ST, PLACE, NODE, REVIVE, PICK, SNIPE, PUSH } from './bot-sim.js';

// The turns of a game: { color, before, after, steps: [{ s, action, after, events }] }
export function turnsOf(start, acts) {
  const turns = []; let s = start;
  for (const action of acts) {
    if (s.pending?.kind === 'jam' && !action.use) s = E.apply(s, { type: 'choose', use: true }); // (a game from when it was cast by itself)
    if (s.pending?.kind === 'order' && s.pending.special === 'pick' && !action.first) s = E.apply(s, { type: 'choose', first: 'troop' }); // (three for games on the Shire from when its burrows let you draw a card)
    if (s.pending?.src === 'pick' && action.type !== 'choose') s = E.apply(s, { type: 'choose', skip: true });
    if (s.pending?.src === 'pick' && action.use) s = { ...s, pending: { kind: 'draw', src: 'draw', node: s.pending.node, n: 1 } };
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

// Puts the answers of weigh (js/weigh.js) into a turn: what it gave away, and its worst choice next to the better one.
export function measure(t) {
  for (const x of t.steps) { x.blank = !x.answer; Object.assign(x, x.answer || { qBest: .5, qPlayed: .5, best: null }); x.did = x.answer ? unpack(x.s, x.played) : null; }
  const known = t.steps.filter((x) => !x.blank), loss = (x) => Math.max(0, x.qBest - x.qPlayed); if (!known.length) { t.steps[0].did = {}; t.blank = true; }
  t.loss = known.reduce((a, x) => a + loss(x), 0); const w = known.reduce((a, x) => (!a || loss(x) > loss(a) ? x : a), null);
  if (w) t.worst = { s: w.s, did: w.did, best: unpack(w.s, w.best), alt: E.apply(w.s, toAction(w.s, w.best)) };
  return t;
}
