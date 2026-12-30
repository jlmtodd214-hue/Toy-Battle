// The computer opponent. It only uses what a player in its seat could know: your hidden Troops are guessed, never read.
import * as E from './engine.js';
import { search, decide, toAction, glance } from './bot-mind.js';
import { toSim } from './bot-sim.js';

// How much each strength thinks: Expert by the clock, the others by a fixed small number of practice games, Easy by a glance
// alone (the higher, the more it wavers). Master (js/bot-master.js) thinks in several workers; here it plays as Expert.
const LEVELS = { master: { budgetMs: 1100 }, expert: { budgetMs: 1100 }, hard: { budgetMs: 1100, maxSims: 60 }, medium: { budgetMs: 1100, maxSims: 15 }, easy: { waver: .7 } };
LEVELS.normal = LEVELS.hard; // (its name in games begun before there were five)

function atAGlance(s, waver) {
  const x = toSim(s), mv = x.moves(); let a = mv[0], top = -1e9;
  glance(x, mv).forEach((v, i) => { const w = v > 40 ? 1e6 : v - waver * Math.log(-Math.log(Math.random() + 1e-12) + 1e-12); if (w > top) { top = w; a = mv[i]; } }); // (a win is never missed)
  return a;
}

// Any legal move, should thinking ever fail (the game must not get stuck).
function anyMove(s) {
  const pd = s.pending;
  if (pd) return pd.kind === 'draw' || pd.kind === 'steal' || pd.kind === 'jam' ? { type: 'choose', use: true } : pd.kind === 'order' ? { type: 'choose', first: 'troop' } : pd.mandatory ? { type: 'choose', index: E.lockedSlots(s, E.other(s.current)).indexOf(false) } : { type: 'choose', skip: true };
  if (E.canDraw(s, s.current)) return { type: 'draw' };
  for (const id of E.placeableRack(s, s.current)) { const [node] = E.legalNodesForType(s, s.current, E.typeOf(id)); if (node) return { type: 'place', id, node }; }
  return null;
}

// Two Troops that may each be placed again can take one another back for ever: three times in a turn is enough.
const roundAgain = (s) => s.pending?.kind === 'retreat' && s.log.filter((e) => e.turn === s.turn && e.kind === 'retreat').length >= 3;

export function expertAction(s, opts = LEVELS.expert) {
  if (roundAgain(s)) return { type: 'choose', skip: true };
  try { const a = toAction(s, opts.waver ? atAGlance(s, opts.waver) : decide(search(s, opts))); E.apply(s, a); return a; } catch { return anyMove(s); }
}
export const botAction = (s, level = 'hard') => expertAction(s, LEVELS[level] || LEVELS.hard);

// Convenience for tests: the next action for the current player.
export function botTurnActions(s, _color, level) { return [botAction(s, level)]; }

// Master: what several workers found out, put together.
export function together(s, looks) {
  if (roundAgain(s)) return { type: 'choose', skip: true };
  const all = new Map(); for (const l of looks) for (const { a, n, q } of l) { const e = all.get(a) || { a, n: 0, w: 0 }; e.n += n; e.w += n * q; all.set(a, e); }
  try { const a = toAction(s, decide([...all.values()].map((e) => ({ ...e, q: e.n ? e.w / e.n : 0 })).sort((p, q) => q.n - p.n))); E.apply(s, a); return a; } catch { return null; }
}
