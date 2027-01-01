// The last turn, played again. A game holds only how it stands now and what was done (its log), so the turn is undone
// step by step, from the last to the first; that gives the board as it was before, and after each step.
import { ownerOf } from './engine.js';

const other = (c) => (c === 'red' ? 'blue' : 'red');
const need = (ok) => { if (!ok) throw new Error('does not fit'); };
const take = (list, id) => { const i = list.lastIndexOf(id); need(i >= 0); list.splice(i, 1); };
const lift = (s, node, id) => { need(s.stacks[node]?.at(-1) === id); s.stacks[node].pop(); };
const put = (s, node, id) => (s.stacks[node] ||= []).push(id);

const UNDO = {
  place: (s, e, p) => { lift(s, e.node, e.id); p.rack.push(e.id); },
  smash: (s, e) => { take(s.discard, e.id); put(s, e.node, e.id); },
  steal: (s, e) => { take(s.discard, e.id); s.players[ownerOf(e.id)].rack.push(e.id); },
  pick: (s, e) => UNDO.steal(s, e),
  retreat: (s, e, p) => { take(p.rack, e.id); put(s, e.node, e.id); },
  push: (s, e) => { lift(s, e.dest, e.id); put(s, e.node, e.id); },
  revive: (s, e, p) => { take(p.rack, e.id); s.discard.push(e.id); },
  draw: (s, e, p) => { need(p.rack.length >= e.n); p.reserve.push(...p.rack.splice(p.rack.length - e.n, e.n)); }, // whose cards these are stays hidden: only their number shows
  region: (s, e, p) => { need(s.taken[e.region]); delete s.taken[e.region]; p.medals -= e.medals; },
  snipe: (s, e) => { s.players[other(e.color)].locked.pop(); },
  jam: (s, e) => { s.players[other(e.color)].jam = false; },
  jammed: (s, e, p) => { p.jam = true; },
  mystery: () => {},
};
const WITH = new Set(['region', 'jam', 'jammed']); // happen together with the step before them

// { color, start, steps: [{ events, after }] } for the last turn, or null when it cannot be shown.
export function lastTurn(state) {
  const end = state.log.findLastIndex((e) => e.kind === 'end'), win = state.phase === 'over';
  if (win && !['hq', 'medals'].includes(state.reason)) return null;
  const turn = win ? state.turn : state.log[end]?.turn; if (turn === undefined) return null;
  const color = win ? state.log.findLast((e) => e.turn === turn && ['place', 'draw'].includes(e.kind))?.color : state.log[end].color;
  const evs = state.log.filter((e) => e.turn === turn && UNDO[e.kind]); if (!evs.length || !color) return null;
  try {
    let s = JSON.parse(JSON.stringify(state)); Object.assign(s, { current: color, phase: 'action', pending: null, winner: null, reason: null });
    const steps = [];
    for (const e of [...evs].reverse()) {
      if (steps[0]?.open) { steps[0].events.unshift(e); steps[0].open = WITH.has(e.kind); } else steps.unshift({ events: [e], after: s, open: WITH.has(e.kind) });
      s = JSON.parse(JSON.stringify(s)); UNDO[e.kind](s, e, s.players[e.color]);
    }
    const over = state.log[end], kept = win || !over ? [] : [over.id, over.covered].filter(Boolean); // (Princesses: what was in the tower or in ice until the turn was over)
    for (const x of [s, ...steps.map((q) => q.after)]) x.players[color].locked = kept.filter((id) => x.players[color].rack.includes(id));
    return { color, start: s, steps: steps.map(({ events, after }) => ({ events, after })) };
  } catch { return null; }
}
