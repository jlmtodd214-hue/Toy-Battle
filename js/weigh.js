// How good a choice was, for the game review and the coach: weighed with Master's eye (js/bot-eye.js), so only loaded where that is needed.
import { search } from './bot-mind.js';
import { toSim, SKIP } from './bot-sim.js';
import { judge2 } from './bot-eye.js';
import { pack } from './review-mind.js';
import './bot-master.js'; // (gives the eye what it learned)

const KEEN = { plies: 1, eye: judge2 };
// How good was this one choice? { best, played, second: packed moves; qBest, qPlayed, qSecond: chances to win; sims }
export function weigh(s, action, { first = 380, then = 420, simsFirst = 25000, simsThen = 25000 } = {}) {
  const played = pack(s, action), legal = toSim(s).moves();
  const look = search(s, { budgetMs: first, maxSims: simsFirst, ...KEEN });
  if (legal.length < 2) return { played, best: played, qPlayed: look[0]?.q ?? .5, qBest: look[0]?.q ?? .5, sims: look.sims, only: true };
  const top = look[0].a === SKIP && look[1]?.n > look[0].n * .6 ? look[1].a : look[0].a, rival = played !== top ? played : look.find((e) => e.a !== top).a; // the best one against yours (or, when they are the same, against the next best)
  const duel = search(s, { budgetMs: then, maxSims: simsThen, only: [top, rival], ...KEEN }), q = (a) => duel.find((e) => e.a === a).q;
  const out = { played, best: top, qPlayed: q(played), qBest: q(top), sims: look.sims + duel.sims, legal: legal.length };
  if (played === top) { out.second = rival; out.qSecond = q(rival); if (out.qSecond > out.qBest) out.qBest = out.qSecond; }
  else if (out.qPlayed >= out.qBest) { out.second = top; out.qSecond = out.qBest; out.best = played; out.qBest = out.qPlayed; }
  return out;
}
