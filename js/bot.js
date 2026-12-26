// The computer opponent. It only uses what a player in its seat could know: your hidden Troops are guessed, never read.
import * as E from './engine.js';
import { search, decide, toAction } from './bot-mind.js';

// How much each strength thinks: Expert by the clock, the others by a fixed small number of practice games.
const LEVELS = { expert: { budgetMs: 1100 }, normal: { budgetMs: 1100, maxSims: 60 }, easy: { budgetMs: 1100, maxSims: 8 } };

// Any legal move, should thinking ever fail (the game must not get stuck).
function anyMove(s) {
  const pd = s.pending;
  if (pd) return pd.kind === 'draw' || pd.kind === 'steal' ? { type: 'choose', use: true } : pd.kind === 'order' ? { type: 'choose', first: 'troop' } : pd.mandatory ? { type: 'choose', index: E.lockedSlots(s, E.other(s.current)).indexOf(false) } : { type: 'choose', skip: true };
  if (E.canDraw(s, s.current)) return { type: 'draw' };
  for (const id of E.placeableRack(s, s.current)) { const [node] = E.legalNodesForType(s, s.current, E.typeOf(id)); if (node) return { type: 'place', id, node }; }
  return null;
}

export function expertAction(s, opts = LEVELS.expert) {
  try { const a = toAction(s, decide(search(s, opts))); E.apply(s, a); return a; } catch { return anyMove(s); }
}
export const botAction = (s, level = 'normal') => expertAction(s, LEVELS[level] || LEVELS.normal);

// Convenience for tests: the next action for the current player.
export function botTurnActions(s, _color, level) { return [botAction(s, level)]; }
