// How good a choice was, for the game review and the coach: weighed with Master's eye (js/bot-eye.js), so only loaded where that is needed.
import { search } from './bot-mind.js';
import { toSim, SKIP } from './bot-sim.js';
import { judge2 } from './bot-eye.js';
import { pack } from './review-mind.js';
import './bot-master.js'; // (gives the eye what it learned)

// For a game review: always the same answer to the same move, on whichever phone. So it is not the clock that ends the thinking but the
// number of practice games, and their luck follows from the game itself.
export const GRADED = 3; // (one more whenever the answers change: those a phone has kept are worked out again)
export function grade(s, action) {
  const chance = Math.random; let x = (s.rng ^ Math.imul(s.turn + 1, 0x9e3779b1)) | 0;
  Math.random = () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return { ...weigh(s, action, { first: Infinity, then: Infinity, simsFirst: 16000, simsThen: 16000 }), v: GRADED }; } finally { Math.random = chance; }
}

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
