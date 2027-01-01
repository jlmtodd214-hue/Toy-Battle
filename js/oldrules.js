// Until version 476 a player chose whether a character's ability or the special base's went first; now the character's always does.
// Once, on each phone: the turns of games played until then are marked as such (see `old` in js/engine.js), so that they
// can still be gone through, and a choice left open in a saved game is made for its player.
import * as E from './engine.js';

const DONE = 'tt.rules', get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
function mark(g) {
  if (!g || typeof g !== 'object') return;
  for (const a of g.acts || []) if (a.type === 'place') a.old = true;
  if (g.state?.pending?.kind === 'order') { const a = { type: 'choose', first: 'troop' }; g.state = E.apply(g.state, a); g.acts?.push(a); }
}
try {
  if (!localStorage.getItem(DONE)) {
    const all = get('tt.msg.games');
    if (all) { Object.values(all).forEach(mark); localStorage.setItem('tt.msg.games', JSON.stringify(all)); }
    for (const k of ['tt.bot', 'tt.local']) { const g = get(k); if (g) { mark(g); localStorage.setItem(k, JSON.stringify(g)); } }
    localStorage.setItem(DONE, '2');
  }
} catch { /* storage full or blocked: they go without their review */ }
