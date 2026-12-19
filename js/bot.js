// A simple practice opponent: greedy one-step look-ahead with a few heuristics.
import * as E from './engine.js';

function distances(m, from) {
  const d = {};
  const q = [...from];
  for (const f of from) d[f] = 0;
  while (q.length) {
    const u = q.shift();
    for (const w of m.adj[u]) if (d[w] === undefined) { d[w] = d[u] + 1; q.push(w); }
  }
  return d;
}

function scorePlacement(s, me, id, node, level) {
  const m = E.mapOf(s);
  const t = E.typeOf(id);
  let s2;
  try { s2 = E.apply(s, s.pending ? { type: 'choose', id, node } : { type: 'place', id, node }); } catch { return -Infinity; }
  if (s2.winner === me) return 1e6;
  if (s2.winner && s2.winner !== me) return -1e6;
  const dist = distances(m, m.hqs[E.other(me)]);
  let sc = 0;
  sc += 60 * (s2.players[me].medals - s.players[me].medals);
  sc -= 40 * (s2.players[E.other(me)].medals - s.players[E.other(me)].medals);
  const covered = E.topOf(s, node);
  if (covered && E.ownerOf(covered) !== me) sc += 10 + E.typeOf(covered) * 2;
  if (covered && E.ownerOf(covered) === me) sc -= 6;
  sc -= 3 * (dist[node] ?? 5);
  sc -= t === 0 ? 4 : t * 1.2;
  if ([1, 2, 3, 5, 6].includes(t) && m.nodes[node].special !== 'shield') sc += 4;
  if (m.nodes[node].special && m.nodes[node].special !== 'shield') sc += 5;
  // Is the enemy threatening our H.Q.? Prefer blocking nodes next to it.
  const myDist = distances(m, m.hqs[me]);
  if ((myDist[node] ?? 9) <= 1) sc += 6;
  if (level === 'easy') sc += Math.random() * 25;
  else sc += Math.random() * 3;
  return sc;
}

function bestPlacement(s, me, level) {
  let best = null;
  const seen = new Set();
  for (const id of E.placeableRack(s, me)) {
    const t = E.typeOf(id);
    if (seen.has(t)) continue;
    seen.add(t);
    for (const node of E.legalNodesForType(s, me, t)) {
      const sc = scorePlacement(s, me, id, node, level);
      if (!best || sc > best.sc) best = { id, node, sc };
    }
  }
  return best;
}

export function botAction(s, level = 'normal') {
  if (level === 'expert') return expertAction(s);
  const me = s.current;
  const pd = s.pending;
  if (!pd) {
    const best = bestPlacement(s, me, level);
    const rack = s.players[me].rack.length;
    let drawScore = -Infinity;
    if (E.canDraw(s, me)) drawScore = rack <= 1 ? 40 : rack <= 3 ? 8 : -20;
    if (!best || drawScore > best.sc) {
      if (E.canDraw(s, me)) return { type: 'draw' };
    }
    return { type: 'place', id: best.id, node: best.node };
  }
  const topType = (n) => E.typeOf(E.topOf(s, n));
  switch (pd.kind) {
    case 'draw': return { type: 'choose', use: true };
    case 'steal': return { type: 'choose', use: true };
    case 'extra': {
      const best = bestPlacement(s, me, level);
      return best && best.sc > -60 ? { type: 'choose', id: best.id, node: best.node } : { type: 'choose', skip: true };
    }
    case 'smash': {
      const node = [...pd.targets].sort((a, b) => topType(b) - topType(a))[0];
      return { type: 'choose', node };
    }
    case 'push': {
      const node = [...pd.targets].sort((a, b) => topType(b) - topType(a))[0];
      const dests = E.pushDestinations(s, node);
      const rank = (d) => {
        const t = E.topOf(s, d);
        if (!t) return 0;
        return E.ownerOf(t) === me ? 2 : 1;
      };
      const dest = [...dests].sort((a, b) => rank(a) - rank(b))[0];
      return { type: 'choose', node, dest };
    }
    case 'retreat': {
      if (s.players[me].rack.length > 1) return { type: 'choose', skip: true };
      const node = [...pd.targets].sort((a, b) => topType(b) - topType(a))[0];
      return { type: 'choose', node };
    }
    case 'revive': {
      const id = [...pd.targets].sort((a, b) => E.typeOf(b) - E.typeOf(a))[0];
      return { type: 'choose', id };
    }
    case 'pick': {
      const cards = s.players[E.other(me)].rack;
      let best = 0;
      cards.forEach((id, i) => { if (E.typeOf(id) > E.typeOf(cards[best])) best = i; });
      return { type: 'choose', index: best };
    }
    case 'snipe': {
      const slots = E.lockedSlots(s, E.other(me));
      const free = slots.map((l, i) => (l ? -1 : i)).filter((i) => i >= 0);
      return { type: 'choose', index: free[Math.floor(Math.random() * free.length)] };
    }
  }
  return { type: 'choose', skip: true };
}

// Convenience for tests: the next action for the current player.
export function botTurnActions(s, _color, level) { return [botAction(s, level)]; }

// ============================================================== Expert: Monte Carlo search
// For each candidate move, play many games to the end in its head and keep the move that wins most.
// Hidden information is respected: in every simulated game the opponent's rack and both reserves are
// re-dealt at random from the cards that could still be there (determinization).

function legalActions(s) {
  const me = s.current, pd = s.pending, out = [];
  if (!pd) {
    const seen = new Set();
    for (const id of E.placeableRack(s, me)) {
      const t = E.typeOf(id); if (seen.has(t)) continue; seen.add(t);
      for (const node of E.legalNodesForType(s, me, t)) out.push({ type: 'place', id, node });
    }
    if (E.canDraw(s, me)) out.push({ type: 'draw' });
    return out;
  }
  const opt = pd.mandatory ? [] : [{ type: 'choose', skip: true }];
  switch (pd.kind) {
    case 'draw': case 'steal': return [{ type: 'choose', use: true }, ...opt];
    case 'extra': {
      const seen = new Set();
      for (const id of E.placeableRack(s, me)) {
        const t = E.typeOf(id); if (seen.has(t)) continue; seen.add(t);
        for (const node of E.legalNodesForType(s, me, t)) out.push({ type: 'choose', id, node });
      }
      return [...out, ...opt];
    }
    case 'smash': case 'retreat': return [...pd.targets.map((node) => ({ type: 'choose', node })), ...opt];
    case 'push': for (const node of pd.targets) for (const dest of E.pushDestinations(s, node)) out.push({ type: 'choose', node, dest }); return [...out, ...opt];
    case 'revive': return [...[...new Set(pd.targets)].map((id) => ({ type: 'choose', id })), ...opt];
    case 'pick': return [...new Set(s.players[E.other(me)].rack.map((id) => E.typeOf(id)))].map((t) => ({ type: 'choose', index: s.players[E.other(me)].rack.findIndex((x) => E.typeOf(x) === t) }));
    case 'snipe': { const l = E.lockedSlots(s, E.other(me)); return l.map((x, i) => (x ? null : { type: 'choose', index: i })).filter(Boolean).slice(0, 4); }
  }
  return [{ type: 'choose', skip: true }];
}

// Re-deal everything `me` cannot see.
function determinize(s, me) {
  const d = JSON.parse(JSON.stringify(s));
  const op = E.other(me);
  const onBoard = new Set([...Object.values(d.stacks).flat(), ...d.discard]);
  const all = (c) => E.STRENGTHS.flatMap((t) => E.COPIES.map((k) => c[0] + t + k));
  const shuf = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // opponent: keep the size of rack and reserve; pinned cards are known
  const P = d.players[op], keep = P.locked.slice();
  const pool = shuf(all(op).filter((id) => !onBoard.has(id) && !keep.includes(id)));
  const nRack = P.rack.length - keep.length;
  P.rack = [...keep, ...pool.slice(0, nRack)];
  P.reserve = pool.slice(nRack, nRack + P.reserve.length);
  // my own reserve order is unknown too
  const M = d.players[me];
  M.reserve = shuf(all(me).filter((id) => !onBoard.has(id) && !M.rack.includes(id))).slice(0, M.reserve.length);
  d.rng = (Math.random() * 2 ** 31) | 0;
  d.log = [];
  return d;
}

// Score a finished or cut-off game from `me`'s point of view, in [0, 1].
function evaluate(s, me) {
  if (s.winner) return s.winner === me ? 1 : 0;
  const m = E.mapOf(s), op = E.other(me);
  let v = (s.players[me].medals - s.players[op].medals) / m.objective;
  // board control: own bases, weighted toward the enemy H.Q.
  let mine = 0, theirs = 0;
  for (const n in s.stacks) { const t = E.topOf(s, n); if (!t) continue; if (E.ownerOf(t) === me) mine++; else theirs++; }
  v += 0.04 * (mine - theirs);
  return 1 / (1 + Math.exp(-3 * v));
}

function rollout(s, me, maxPlies) {
  let st = s;
  for (let i = 0; i < maxPlies && !st.winner; i++) {
    let a;
    try { a = botAction(st, 'normal'); st = E.apply(st, a); } catch { break; }
  }
  return evaluate(st, me);
}

export function expertAction(s, { budgetMs = 900, maxPlies = 18 } = {}) {
  const me = s.current;
  let acts = legalActions(s);
  if (acts.length <= 1) return acts[0] || botAction(s, 'normal');
  if (!s.pending && acts.length > 12) {
    const scored = acts.map((a) => ({ a, sc: a.type === 'draw' ? Infinity : scorePlacement(s, me, a.id, a.node, 'hard') })).sort((x, y) => y.sc - x.sc);
    acts = scored.slice(0, 12).map((x) => x.a);
  }
  for (const a of acts) { try { if (E.apply(s, a).winner === me) return a; } catch { /* illegal in this deal */ } }
  const stats = acts.map(() => ({ w: 0, n: 0 }));
  const t0 = Date.now();
  let total = 0;
  // UCB1: spend more simulations on the moves that look best
  while ((Date.now() - t0 < budgetMs || total < acts.length * 3) && total < 6000) {
    let i;
    if (total < acts.length * 2) i = total % acts.length;
    else { let bv = -1; stats.forEach((x, k) => { const v = x.w / x.n + 0.5 * Math.sqrt(Math.log(total) / x.n); if (v > bv) { bv = v; i = k; } }); }
    const d = determinize(s, me);
    let st; try { st = E.apply(d, acts[i]); } catch { stats[i].n++; total++; continue; }
    stats[i].w += rollout(st, me, maxPlies); stats[i].n++; total++;
  }
  let best = 0;
  stats.forEach((x, k) => { if (x.n > stats[best].n) best = k; });
  return acts[best];
}
