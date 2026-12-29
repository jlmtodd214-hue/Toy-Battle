// The bot's thinking: a look-ahead search over possible hidden cards (information-set Monte Carlo tree search).
import { dealer, mapInfo, pop, DRAW, SKIP, USE, TROOP1ST, BASE1ST, PLACE, NODE, REVIVE, PICK, SNIPE, PUSH, K } from './bot-sim.js';

const low = (x) => 31 - Math.clz32(x & -x);

// How far each base is from each H.Q. (once per map)
function info(M) {
  if (M.far) return M;
  M.far = [0, 1].map((c) => { const d = new Array(M.N).fill(9); let ring = M.hq[c], seen = ring; for (let k = 0; ring; k++) { let next = 0; for (let b = ring; b; b &= b - 1) { d[low(b)] = k; next |= M.adj[low(b)]; } ring = next & ~seen; seen |= ring; } return d; });
  return M;
}
// How many more bases c needs before it can walk into the enemy H.Q. (0 = it can now)
function steps(x, c) {
  const { adj, hq, hqs } = x.M; let near = x.conn(c), own = x.own(c);
  for (let k = 0; k < 6; k++) { if (near & hq[1 - c]) return k; const took = near & ~hqs; own |= took; near = x.conn(c, own); if (!took) break; }
  return 6;
}

// ---- how good a position looks for the player to move, in numbers (weights learned from the bot's own games)
export function features(x, c) {
  const o = 1 - c, own = x.own(c), foe = x.own(o), M = x.M; let part = 0, close = 0;
  for (let i = 0; i < M.regions.length; i++) {
    if (x.taken >> i & 1) continue;
    const r = M.regions[i], a = pop(own & r.mask), b = pop(foe & r.mask); part += r.medals * (a * a - b * b) / (r.size * r.size);
    if (a === r.size - 1) close += r.medals; if (b === r.size - 1) close -= r.medals;
  }
  let str = 0; for (let b = own | foe; b; b &= b - 1) { const i = low(b), t = x.st[i].c & 7; str += own >> i & 1 ? t : -t; }
  const sc = steps(x, c), so = steps(x, o), g = M.objective, a = x.medals(c), b = x.medals(o);
  let hand = 0; for (let t = 0; t < 8; t++) hand += (x.rack[c * 8 + t] - x.rack[o * 8 + t]) * (t === 0 ? 5 : t);
  return [1, (a - b) / g, 1 / Math.max(1, g - a) - 1 / Math.max(1, g - b), part / g, close / g, (pop(own) - pop(foe)) / 5, str / 20,
    (x.rn(c) - x.rn(o)) / 4, Math.min(2, x.rn(c)) - Math.min(2, x.rn(o)), (x.left(c) - x.left(o)) / 8, hand / 20, (so - sc) / 3, sc === 0 ? 1 : 0, so === 0 ? 1 : 0, so === 1 ? 1 : 0, sc === 1 ? 1 : 0];
}
export const WEIGHTS = [0.432, 1.872, 1.001, 0.981, 0.578, 0.467, 0.293, 2.3, 0.148, 0.838, -0.414, 1.097, 0.773, -0.249, 0.026, 0.079];
export function judge(x, c, w = WEIGHTS) { // chance that c wins
  if (x.win >= 0) return x.win === c ? 1 : 0;
  const f = features(x, x.cur); let v = 0; for (let i = 0; i < f.length; i++) v += f[i] * w[i];
  const p = 1 / (1 + Math.exp(-v)); return x.cur === c ? p : 1 - p;
}

// ---- how sensible each move looks at a glance
const HANDY = [0, 1.6, 1.8, 0, 0, 1.6, .9, 0];
export function glance(x, mv) {
  const M = info(x.M), c = x.cur, o = 1 - c, own = x.own(c), foe = x.own(o), home = M.hq[c], goal = M.hq[o];
  const danger = (x.conn(o) & home) !== 0, near = x.conn(c), open = (near & goal) !== 0, need = M.objective - x.medals(c), fear = M.objective - x.medals(o);
  const out = new Array(mv.length);
  // what it is worth to have base i ours / no longer theirs
  const lose = (i, own2, foe2) => { // the enemy leaves base i
    let v = 0; if (danger && !(x.conn(o, foe2) & home)) v += 14;
    for (const k of M.regionsAt[i]) if (!(x.taken >> k & 1)) { const r = M.regions[k], n = pop(foe & r.mask); if (n >= r.size - 1) v += r.medals >= fear ? 8 : 1.5 * r.medals; }
    return v;
  };
  const gain = (i, own2) => {
    let v = 0, got = 0; for (const k of M.regionsAt[i]) if (!(x.taken >> k & 1)) { const r = M.regions[k], n = pop(own2 & r.mask); if (n === r.size) got += r.medals; else if (n === r.size - 1) v += .5 * r.medals; }
    if (got >= need) return 60; return v + 2.5 * got;
  };
  for (let j = 0; j < mv.length; j++) {
    const a = mv[j]; let v = 0;
    if (a === DRAW) { const n = x.rn(c); v = n <= 1 ? 5 : n <= 2 ? 3.5 : n <= 4 ? 2 : .5; if (danger) v -= 8; }
    else if (a === SKIP) v = -4;
    else if (a === USE || a === SNIPE || a === TROOP1ST) v = 3; else if (a === BASE1ST) v = 2.6;
    else if (a >= PUSH) {
      const i = (a - PUSH) >> 5, d = (a - PUSH) & 31, l = x.st[i], b = 1 << i, e = 1 << d; let own2 = own & ~e, foe2 = foe & ~b | e; if (l.u && l.u.c >> 3 === c) own2 |= b; else if (l.u) foe2 |= b;
      v = lose(i, own2, foe2) + .15 * (l.c & 7) - (own & e ? 3 : 0) + (foe & e ? 1 : 0); if (own2 & b) v += gain(i, own2);
      if (!danger && (x.conn(o, foe2) & home)) v -= 10;
      if (gain.call(null, d, foe2) > 40) v -= 3;
    } else if (a >= PICK) v = [2.5, 1, 1.2, 1.5, 1.6, 1.6, 1.5, 2.2][a - PICK];
    else if (a >= REVIVE) v = [2.4, 1.6, 1.8, 1.6, 1.6, 1.8, 1.8, 2.2][a - REVIVE];
    else if (a >= NODE) {
      const i = a - NODE, l = x.st[i], b = 1 << i;
      if (x.pk === K.smash) { const mine = l.u && l.u.c >> 3 === c, theirs = l.u && !mine, own2 = mine ? own | b : own; v = .2 * (l.c & 7) + (theirs ? 0 : lose(i, own2, foe & ~b)) + (mine ? 1.5 + gain(i, own2) : 0) + (theirs ? 0 : 1); }
      else { v = l.u && l.u.c >> 3 === c ? 1 : -5; if (l.u && l.u.c >> 3 !== c) v -= 3; v += x.rn(c) < 2 ? 2 : 0; }
    } else {
      const p = a - PLACE, t = p >> 5, i = p & 31, b = 1 << i;
      if (goal & b) { out[j] = 99; continue; }
      const own2 = own | b, had = foe & b, mine = own & b;
      if (had) v += 1.2 + .12 * (x.st[i].c & 7) + lose(i, own2, foe & ~b);
      else if (!mine) for (const k of M.regionsAt[i]) if (!(x.taken >> k & 1)) { const r = M.regions[k]; if (pop(foe & r.mask) === r.size - 1) v += r.medals >= fear ? 6 : r.medals; }
      if (mine) v -= 2.5; else v += gain(i, own2);
      if (!open && !mine && (x.conn(c, own2) & goal)) v += 3;
      v += .45 * (M.far[c][i] - M.far[o][i]) * .5 - (t === 0 ? .8 : .1 * t);
      if (M.special[i] !== 'shield') {
        if (t === 3) { let near3 = 0; for (let f = M.adj[i] & foe & ~M.hqs & ~b; f; f &= f - 1) { const q = low(f); const u = x.st[q].u; near3 = Math.max(near3, 1.6 + (u && u.c >> 3 !== c ? 0 : lose(q, own2, foe & ~b & ~(1 << q)))); } v += near3 || -1; }
        else if (t === 1 || t === 6) v += x.drawable(c, 1) ? HANDY[t] : -.3; else if (t === 5) v += x.rn(o) ? HANDY[5] : -.5; else v += HANDY[t];
        if (M.special[i] && M.special[i] !== 'restrict') v += 1;
      }
    }
    out[j] = v;
  }
  return out;
}

// Plays on with sensible moves for a while, then judges the position.
function playOn(x, me, plies, heat, w, eye) {
  for (let i = 0; i < plies && x.win < 0; i++) {
    const mv = x.moves(); if (!mv.length) break;
    let b = 0; if (mv.length > 1) { const g = glance(x, mv); let bv = -1e9; for (let j = 0; j < g.length; j++) { const v = g[j] - heat * Math.log(-Math.log(Math.random() + 1e-12) + 1e-12); if (v > bv) { bv = v; b = j; } } }
    x.play(mv[b]);
  }
  return eye(x, me, w);
}

const fresh = () => ({ n: 0, kids: new Map() });
const kid = (c, p) => ({ n: 0, w: 0, seen: 0, p, c, node: null });

// Returns every move at the table with how often it was tried (n) and how often it won (q), best first.
export function search(s, { budgetMs = 900, maxSims = 25000, c = 1, heat = .8, plies = 6, trust = 1.3, w = WEIGHTS, only = null, eye = judge } = {}) {
  const meName = s.current, me = meName === 'red' ? 0 : 1, deal = dealer(s, meName), root = fresh(), end = Date.now() + budgetMs; let sims = 0;
  while (sims < maxSims && ((sims & 15) || Date.now() < end)) {
    const x = deal(), path = []; let node = root; sims++;
    while (x.win < 0) {
      const mv = x.moves(); if (!mv.length) break;
      const who = x.cur; let pick, a;
      if (only && node === root) { for (const m of only) { let k = node.kids.get(m); if (!k) node.kids.set(m, k = kid(who, 1)); if (!pick || k.n < pick.n) { pick = k; a = m; } } } // (js/review.js: these moves only, each tried as often)
      else if (mv.length === 1) { a = mv[0]; pick = node.kids.get(a); if (!pick) node.kids.set(a, pick = kid(who, 1)); pick.seen++; }
      else {
        // (moves met again keep their first glance; only new ones are looked at)
        let missing = false; for (const m of mv) if (!node.kids.has(m)) { missing = true; break; }
        if (missing) { const g = glance(x, mv); let top = -1e9; for (const v of g) if (v > top) top = v; let sum = 0; const e = g.map((v) => { const q = Math.exp((v - top) / trust); sum += q; return q; }); mv.forEach((m, j) => { if (!node.kids.has(m)) node.kids.set(m, kid(who, e[j] / sum)); }); }
        let bv = -1e9; const base = node.n ? node.v / node.n : .5, mean = who === me ? base : 1 - base;
        for (const m of mv) { const k = node.kids.get(m); k.seen++; const v = (k.n ? k.w / k.n : mean - .1) + c * (k.p + .01) * Math.sqrt(k.seen) / (1 + k.n); if (v > bv) { bv = v; pick = k; a = m; } }
      }
      x.play(a); path.push(node, pick);
      if (!pick.node) { pick.node = fresh(); break; }
      node = pick.node;
    }
    const v = playOn(x, me, plies, heat, w, eye);
    for (let i = 0; i < path.length; i += 2) { const nd = path[i], k = path[i + 1]; nd.n++; nd.v = (nd.v || 0) + v; k.n++; k.w += k.c === me ? v : 1 - v; }
  }
  const list = [...root.kids].map(([a, k]) => ({ a, n: k.n, q: k.n ? k.w / k.n : 0 })).sort((p, q) => q.n - p.n || q.q - p.q);
  list.sims = sims; return list;
}

// An ability is used unless leaving it is clearly better: well tried, and winning noticeably more often.
export const SKIP_EDGE = .06;
export function decide(list) {
  let best = list[0]; const skip = list.find((e) => e.a === SKIP);
  if (skip && list.length > 1) { const use = list.find((e) => e.a !== SKIP); best = skip === list[0] && skip.q > use.q + SKIP_EDGE ? skip : use; }
  return best.a;
}

// A packed move as an action for the real game.
export function toAction(s, a) {
  const M = mapInfo(s.mapId), P = s.players[s.current], O = s.players[s.current === 'red' ? 'blue' : 'red'], type = s.pending ? 'choose' : 'place';
  const free = (p) => { const l = [...p.locked]; return p.rack.map((id, i) => { const k = l.indexOf(id); if (k >= 0) { l.splice(k, 1); return null; } return { id, i }; }).filter(Boolean); };
  if (a === DRAW) return { type: 'draw' };
  if (a === SKIP) return { type: 'choose', skip: true };
  if (a === USE) return { type: 'choose', use: true };
  if (a === TROOP1ST || a === BASE1ST) return { type: 'choose', first: a === BASE1ST ? 'base' : 'troop' };
  if (a >= PUSH) return { type: 'choose', node: M.ids[(a - PUSH) >> 5], dest: M.ids[(a - PUSH) & 31] };
  if (a === SNIPE) { const f = free(O); return { type: 'choose', index: f[Math.floor(Math.random() * f.length)].i }; }
  if (a >= PICK) return { type: 'choose', index: O.rack.findIndex((id) => +id[1] === a - PICK) };
  if (a >= REVIVE) return { type: 'choose', id: s.discard.find((id) => id[0] === s.current[0] && +id[1] === a - REVIVE) };
  if (a >= NODE) return { type: 'choose', node: M.ids[a - NODE] };
  const t = (a - PLACE) >> 5; return { type, id: free(P).find((f) => +f.id[1] === t).id, node: M.ids[(a - PLACE) & 31] };
}
