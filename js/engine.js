// Rules engine. Pure functions over a plain JSON state, so it runs the same in
// the browser, in tests (node) and for the practice bot.
import { MAPS } from './maps.js';

export const RACK_MAX = 8;
export const COPIES = ['a', 'b', 'c'];
export const STRENGTHS = [0, 1, 2, 3, 4, 5, 6, 7]; // 0 = joker
export const COLORS = ['red', 'blue'];

export const other = (c) => (c === 'red' ? 'blue' : 'red');
export const typeOf = (id) => +id[1];
export const ownerOf = (id) => (id[0] === 'r' ? 'red' : 'blue');

// ---------------------------------------------------------------- randomness
function rand(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(s, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand(s) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---------------------------------------------------------------- setup
export function newGame({ mapId, seed = (Math.random() * 2 ** 31) | 0, first = null }) {
  if (!MAPS[mapId]) throw new Error('Unknown map ' + mapId);
  const s = {
    v: 1, mapId: MAPS[mapId].id, rng: seed | 0,
    players: {}, stacks: {}, taken: {}, discard: [],
    current: null, turn: 1, phase: 'action',
    queue: { troop: [], base: [] }, pending: null,
    winner: null, reason: null, log: [],
  };
  for (const c of COLORS) {
    const ids = [];
    for (const t of STRENGTHS) for (const k of COPIES) ids.push(c[0] + t + k);
    shuffle(s, ids);
    ids.splice(0, 4); // 4 Troops go back to the box unseen
    s.players[c] = { rack: [], reserve: ids, medals: 0, locked: [] };
  }
  s.current = first || (rand(s) < 0.5 ? 'red' : 'blue');
  drawInto(s, s.current, 3);
  drawInto(s, other(s.current), 4);
  log(s, { kind: 'start', color: s.current });
  return s;
}

// ---------------------------------------------------------------- helpers
export const mapOf = (s) => MAPS[s.mapId];
export const topOf = (s, node) => {
  const st = s.stacks[node];
  return st && st.length ? st[st.length - 1] : null;
};
const clone = (s) => JSON.parse(JSON.stringify(s));

function log(s, e) {
  s.log.push({ turn: s.turn, ...e });
  if (s.log.length > 120) s.log.splice(0, s.log.length - 120);
}

function drawInto(s, color, n) {
  const p = s.players[color];
  const k = Math.min(n, RACK_MAX - p.rack.length, p.reserve.length);
  for (let i = 0; i < k; i++) p.rack.push(p.reserve.pop());
  return k;
}

export const drawableCount = (s, color, n) => {
  const p = s.players[color];
  return Math.max(0, Math.min(n, RACK_MAX - p.rack.length, p.reserve.length));
};

export const canDraw = (s, color) => drawableCount(s, color, 2) > 0;

function allowed(node, t) {
  return !node.allow || t === 0 || node.allow.includes(t);
}

function canCover(color, t, topId) {
  if (ownerOf(topId) === color) return true;
  if (t === 0) return true; // the joker may cover any enemy Troop
  const tt = typeOf(topId);
  if (tt === 0) return true; // any Troop may cover an enemy joker
  return t > tt;
}

// Is `target` connected to one of `color`'s H.Q. through bases that `color` occupies?
export function isConnected(s, color, target) {
  const m = mapOf(s);
  const seen = new Set(m.hqs[color]);
  const q = [...m.hqs[color]];
  while (q.length) {
    const u = q.shift();
    for (const w of m.adj[u]) {
      if (w === target) return true;
      if (seen.has(w) || m.nodes[w].hq) continue;
      const top = topOf(s, w);
      if (top && ownerOf(top) === color) { seen.add(w); q.push(w); }
    }
  }
  return false;
}

export function canPlaceType(s, color, t, nodeId) {
  const node = mapOf(s).nodes[nodeId];
  if (!allowed(node, t)) return false;
  if (node.hq) return node.hq !== color && isConnected(s, color, nodeId);
  const top = topOf(s, nodeId);
  if (top && !canCover(color, t, top)) return false;
  // Paper-plane (4): ignore the connection rule for bases (not on Force Fields), unless jinxed.
  if (t === 4 && node.special !== 'shield' && !s.players[color].jam) return true;
  return isConnected(s, color, nodeId);
}

export function legalNodesForType(s, color, t) {
  return Object.keys(mapOf(s).nodes).filter((n) => canPlaceType(s, color, t, n));
}

export const placeableRack = (s, color) => {
  const p = s.players[color];
  const locked = [...p.locked];
  return p.rack.filter((id) => {
    const i = locked.indexOf(id);
    if (i >= 0) { locked.splice(i, 1); return false; }
    return true;
  });
};

export function anyPlacement(s, color) {
  const types = new Set(placeableRack(s, color).map(typeOf));
  for (const t of types) if (legalNodesForType(s, color, t).length) return true;
  return false;
}

// ---------------------------------------------------------------- core steps
function checkRegions(s) {
  const m = mapOf(s);
  for (const c of [s.current, other(s.current)]) {
    m.regions.forEach((r, i) => {
      if (s.taken[i]) return;
      if (r.bases.every((b) => { const t = topOf(s, b); return t && ownerOf(t) === c; })) {
        s.taken[i] = c;
        s.players[c].medals += r.medals;
        log(s, { kind: 'region', color: c, region: i, medals: r.medals });
      }
    });
    if (s.players[c].medals >= m.objective) return finish(s, c, 'medals');
  }
}

function finish(s, winner, reason) {
  s.winner = winner;
  s.reason = reason;
  s.phase = 'over';
  s.pending = null;
  delete s.free;
  log(s, { kind: 'win', color: winner, reason });
}

function removeFromRack(p, id) {
  const i = p.rack.indexOf(id);
  if (i < 0) throw new Error('Troop not on rack');
  p.rack.splice(i, 1);
  const j = p.locked.indexOf(id);
  if (j >= 0) p.locked.splice(j, 1);
}

function doPlace(s, color, id, nodeId, extra) {
  const m = mapOf(s);
  const node = m.nodes[nodeId];
  const t = typeOf(id);
  removeFromRack(s.players[color], id);
  const covered = topOf(s, nodeId);
  (s.stacks[nodeId] ||= []).push(id);
  log(s, { kind: 'place', color, id, node: nodeId, covered, extra: !!extra });
  if (t === 4 && node.special !== 'shield' && s.players[color].jam) { // the jinx stopped this 4's ability
    s.players[color].jam = false;
    log(s, { kind: 'jammed', color, id });
  }
  if (node.hq) return finish(s, color, 'hq');
  checkRegions(s);
  if (s.phase === 'over') return;
  if (node.special !== 'shield' && [1, 2, 3, 5, 6].includes(t)) {
    s.queue.troop.unshift({ t, node: nodeId, id });
  }
  if (['retreat', 'draw', 'push', 'revive', 'snipe', 'pick', 'mystery'].includes(node.special)) {
    s.queue.base.push({ special: node.special, node: nodeId, id });
  }
}

function enemyNeighbors(s, color, nodeId) {
  const m = mapOf(s);
  return m.adj[nodeId].filter((n) => {
    if (m.nodes[n].hq) return false;
    const t = topOf(s, n);
    return t && ownerOf(t) !== color;
  });
}

export function pushDestinations(s, from) {
  const m = mapOf(s);
  return m.adj[from].filter((n) => !m.nodes[n].hq);
}

// What a character's ability would ask its player now, or null when there is nothing it can do.
function troopEffect(s, e) {
  const c = s.current;
  if (topOf(s, e.node) !== e.id) return null; // no longer visible
  switch (e.t) {
    case 1: case 6: {
      const n = drawableCount(s, c, e.t === 1 ? 2 : 1);
      return n ? { kind: 'draw', n, src: e.t, node: e.node } : null;
    }
    case 2: return anyPlacement(s, c) ? { kind: 'extra', src: 2, node: e.node } : null;
    case 3: {
      const targets = enemyNeighbors(s, c, e.node);
      return targets.length ? { kind: 'smash', src: 3, node: e.node, targets } : null;
    }
    case 5: return s.players[other(c)].rack.length ? { kind: 'steal', src: 5, node: e.node } : null;
  }
  return null;
}

function startTroopEffect(s, e) {
  const c = s.current;
  s.pending = troopEffect(s, e);
  // A jinx (from a mystery tower) cancels the next character ability this player would get.
  if (s.pending && s.players[c].jam) {
    s.pending = null;
    s.players[c].jam = false;
    log(s, { kind: 'jammed', color: c, id: e.id });
  }
}

// The same for a special base (a mystery tower always does something, but what is luck: see startBaseEffect).
function baseEffect(s, e) {
  const c = s.current, p = s.players[c], opp = s.players[other(c)], src = e.special, node = e.node;
  if (topOf(s, node) !== e.id) return null;
  switch (src) {
    case 'retreat': {
      if (p.rack.length >= RACK_MAX) return null;
      const targets = Object.keys(s.stacks).filter((n) => {
        const t = topOf(s, n);
        return n !== node && t && ownerOf(t) === c;
      });
      return targets.length ? { kind: 'retreat', src, node, targets } : null;
    }
    case 'draw': return drawableCount(s, c, 1) ? { kind: 'draw', n: 1, src, node } : null;
    case 'push': {
      const targets = enemyNeighbors(s, c, node).filter((n) => pushDestinations(s, n).length);
      return targets.length ? { kind: 'push', src, node, targets } : null;
    }
    case 'revive': {
      if (p.rack.length >= RACK_MAX) return null;
      const targets = [...new Set(s.discard.filter((id) => ownerOf(id) === c))];
      return targets.length ? { kind: 'revive', src, node, targets } : null;
    }
    case 'snipe': return opp.rack.length > opp.locked.length ? { kind: 'snipe', src, node, mandatory: true } : null;
    case 'pick': return opp.rack.length ? { kind: 'pick', src, node, cards: [...opp.rack] } : null;
    case 'mystery': return { kind: 'mystery' };
  }
  return null;
}

function startBaseEffect(s, e) {
  const c = s.current, p = s.players[c], pd = baseEffect(s, e);
  if (pd?.kind !== 'mystery') { s.pending = pd; return; }
  // 1 of 3 random abilities (only ones that can do something right now)
  const opp = s.players[other(c)];
  const mine = [...new Set(s.discard.filter((id) => ownerOf(id) === c))];
  const options = [];
  if (p.rack.length < RACK_MAX && mine.length) options.push('revive');
  if (opp.rack.length) options.push('pick');
  options.push('jam');
  const ability = options[Math.floor(rand(s) * options.length)];
  log(s, { kind: 'mystery', color: c, ability });
  if (ability === 'revive') s.pending = { kind: 'revive', src: 'mystery', ability, node: e.node, targets: mine };
  else if (ability === 'pick') s.pending = { kind: 'pick', src: 'mystery', ability, node: e.node, cards: [...opp.rack] };
  else s.pending = { kind: 'jam', src: 'mystery', ability, node: e.node, mandatory: true }; // (nothing to choose, only to be cast)
}

// The character's ability always goes first, then the special base's. Only in turns played until version 476 (`free`: their place action
// is marked `old`) did the player choose, and the base went first by itself when only it could do something: kept to go through those again.
function chooseOrder(s) {
  const e = s.queue.troop[0], b = baseOf(s, e);
  if (!b || e.asked || s.players[s.current].jam) return false;
  const B = baseEffect(s, b); if (!B) return false;
  const T = troopEffect(s, e);
  if (!T) { if (topOf(s, e.node) === e.id) baseFirst(s, b); else return false; }
  else if (T.kind === 'draw' && B.kind === 'draw') return false;
  else s.pending = { kind: 'order', src: e.t, special: b.special, node: e.node, mandatory: true };
  return true;
}
const baseOf = (s, e) => s.queue.base.find((x) => x.node === e.node && x.id === e.id);
function baseFirst(s, b) { s.queue.base.splice(s.queue.base.indexOf(b), 1); startBaseEffect(s, b); }

function advance(s) {
  while (!s.pending && s.phase !== 'over') {
    if (s.queue.troop.length) { if (!s.free || !chooseOrder(s)) startTroopEffect(s, s.queue.troop.shift()); continue; }
    if (s.queue.base.length) { startBaseEffect(s, s.queue.base.shift()); continue; }
    endTurn(s);
    return;
  }
}

// Of the cards a player cannot use, those in the tower (the others are in ice): the map Princesses.
export const heldCards = (s, color) => (mapOf(s).freeze ? s.players[color].locked.filter((id) => { const e = s.log.findLast((x) => (x.kind === 'snipe' && x.id === id) || (x.kind === 'end' && (x.id === id || x.covered === id))); return e?.kind === 'end' ? e.id === id : mapOf(s).nodes[e?.node]?.look === 'hair'; }) : []);

function endTurn(s) {
  const p = s.players[s.current], held = heldCards(s, s.current), ice = p.locked.filter((id) => !held.includes(id)), end = { kind: 'end', color: s.current };
  if (mapOf(s).freeze) { if (held.length) end.id = held.at(-1); if (ice.length) end.covered = ice.at(-1); } // (for the turn to be seen again: js/replay.js)
  p.locked = []; // a pinned Troop is available again at the end of its owner's turn
  log(s, end);
  delete s.free;
  s.current = other(s.current);
  s.turn += 1;
  s.phase = 'action';
  s.queue = { troop: [], base: [] };
  if (!canDraw(s, s.current) && !anyPlacement(s, s.current)) {
    const me = s.players[s.current].medals;
    const op = s.players[other(s.current)].medals;
    finish(s, me > op ? s.current : other(s.current), 'stuck');
  }
}

// ---------------------------------------------------------------- public API
// action: { type: 'draw' }
//       | { type: 'place', id, node, old? }
//       | { type: 'choose', skip?, use?, first?: 'troop' | 'base', node?, dest?, id?, index? }
export function apply(state, action) {
  const s = clone(state);
  if (s.phase === 'over') throw new Error('Game is over');
  const c = s.current;
  const p = s.players[c];

  if (action.type === 'draw') {
    if (s.pending || s.phase !== 'action') throw new Error('Not now');
    const n = drawInto(s, c, 2);
    if (!n) throw new Error('Cannot draw');
    log(s, { kind: 'draw', color: c, n });
    endTurn(s);
    return s;
  }

  if (action.type === 'place') {
    if (s.pending || s.phase !== 'action') throw new Error('Not now');
    if (!placeableRack(s, c).includes(action.id)) throw new Error('Troop not available');
    if (!canPlaceType(s, c, typeOf(action.id), action.node)) throw new Error('Illegal placement');
    s.phase = 'resolving';
    if (action.old) s.free = true;
    doPlace(s, c, action.id, action.node, false);
    advance(s);
    return s;
  }

  if (action.type === 'choose') {
    const pd = s.pending;
    if (!pd) throw new Error('Nothing to choose');
    s.pending = null;
    if (action.skip) {
      if (pd.mandatory) throw new Error('This effect is mandatory');
      log(s, { kind: 'skip', color: c, src: pd.src });
      advance(s);
      return s;
    }
    switch (pd.kind) {
      case 'order': {
        if (action.first === 'base') baseFirst(s, baseOf(s, s.queue.troop[0]));
        else if (action.first === 'troop') s.queue.troop[0].asked = true;
        else throw new Error('Choose which goes first');
        break;
      }
      case 'draw': {
        const n = drawInto(s, c, pd.n);
        log(s, { kind: 'draw', color: c, n, src: pd.src });
        break;
      }
      case 'extra': {
        if (!placeableRack(s, c).includes(action.id)) throw new Error('Troop not available');
        if (!canPlaceType(s, c, typeOf(action.id), action.node)) throw new Error('Illegal placement');
        doPlace(s, c, action.id, action.node, true);
        break;
      }
      case 'smash': {
        if (!pd.targets.includes(action.node)) throw new Error('Bad target');
        const id = s.stacks[action.node].pop();
        s.discard.push(id);
        log(s, { kind: 'smash', color: c, id, node: action.node });
        checkRegions(s);
        break;
      }
      case 'steal': {
        const opp = s.players[other(c)];
        const i = Math.floor(rand(s) * opp.rack.length);
        const id = opp.rack[i];
        removeFromRack(opp, id);
        s.discard.push(id);
        log(s, { kind: 'steal', color: c, id });
        break;
      }
      case 'retreat': {
        if (!pd.targets.includes(action.node)) throw new Error('Bad target');
        const id = s.stacks[action.node].pop();
        p.rack.push(id);
        log(s, { kind: 'retreat', color: c, id, node: action.node });
        checkRegions(s);
        break;
      }
      case 'push': {
        if (!pd.targets.includes(action.node)) throw new Error('Bad target');
        if (!pushDestinations(s, action.node).includes(action.dest)) throw new Error('Bad destination');
        const id = s.stacks[action.node].pop();
        (s.stacks[action.dest] ||= []).push(id);
        log(s, { kind: 'push', color: c, id, node: action.node, dest: action.dest });
        checkRegions(s);
        break;
      }
      case 'revive': {
        const i = s.discard.indexOf(action.id);
        if (i < 0 || ownerOf(action.id) !== c) throw new Error('Bad target');
        s.discard.splice(i, 1);
        p.rack.push(action.id);
        log(s, { kind: 'revive', color: c, id: action.id, ...(s.mapId.startsWith('princess') && { node: pd.node }) }); // (the castle it was)
        break;
      }
      case 'pick': {
        const opp = s.players[other(c)];
        const id = opp.rack[action.index];
        if (!id) throw new Error('Bad target');
        removeFromRack(opp, id);
        s.discard.push(id);
        log(s, { kind: 'pick', color: c, id });
        break;
      }
      case 'jam': s.players[other(c)].jam = true; log(s, { kind: 'jam', color: c }); break;
      case 'snipe': {
        const opp = s.players[other(c)];
        if (mapOf(s).freeze) { const free = lockedSlots(s, other(c)).map((x, i) => (x ? -1 : i)).filter((i) => i >= 0); action = { index: free[Math.floor(rand(s) * free.length)] }; } // the Ice Castle: luck decides
        const id = opp.rack[action.index];
        if (!id) throw new Error('Bad target');
        const lockedCount = opp.locked.filter((x) => x === id).length;
        const total = opp.rack.filter((x) => x === id).length;
        if (lockedCount >= total) throw new Error('Already pinned');
        opp.locked.push(id);
        log(s, mapOf(s).freeze ? { kind: 'snipe', color: c, id, node: pd.node, index: action.index } : { kind: 'snipe', color: c, index: action.index });
        break;
      }
      default:
        throw new Error('Unknown choice');
    }
    advance(s);
    return s;
  }
  throw new Error('Unknown action');
}

// Opponent's rack as the viewer sees it: which slots are pinned (laid down).
export function lockedSlots(s, color) {
  const p = s.players[color];
  const left = [...p.locked];
  return p.rack.map((id) => {
    const i = left.indexOf(id);
    if (i >= 0) { left.splice(i, 1); return true; }
    return false;
  });
}
