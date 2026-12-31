// The rules again, packed into numbers and bit masks so the bot can play thousands of games in its head per
// second. Players are 0 (red) and 1 (blue); a card is player * 8 + strength (which copy it is never matters).
// tests/engine.test.mjs checks that this always agrees with engine.js.
import { MAPS } from './maps.js';

export const DRAW = 0, SKIP = 1, USE = 2, TROOP1ST = 3, BASE1ST = 4, PLACE = 100, NODE = 500, REVIVE = 600, PICK = 620, SNIPE = 640, PUSH = 1000;
const RACK = 8, FIRES = 0b1101110; // strengths with an ability when placed: 1 2 3 5 6
const KINDS = ['', 'draw', 'extra', 'smash', 'steal', 'retreat', 'push', 'revive', 'pick', 'snipe', 'order', 'jam']; // (jam: only in a real position, waiting to be cast; in practice games it is cast at once)
export const K = Object.fromEntries(KINDS.map((k, i) => [k, i]));

const compiled = {};
export function mapInfo(id) {
  if (compiled[id]) return compiled[id];
  const m = MAPS[id], ids = Object.keys(m.nodes), at = Object.fromEntries(ids.map((n, i) => [n, i]));
  const bits = (list) => list.reduce((b, n) => b | (1 << at[n]), 0);
  const M = {
    id, ids, at, N: ids.length, objective: m.objective, adj: ids.map((n) => bits(m.adj[n])), all: (1 << ids.length) - 1,
    hq: [bits(m.hqs.red), bits(m.hqs.blue)], special: ids.map((n) => m.nodes[n].special || null),
    shield: bits(ids.filter((n) => m.nodes[n].special === 'shield')),
    allow: [0, 1, 2, 3, 4, 5, 6, 7].map((t) => bits(ids.filter((n) => !m.nodes[n].allow || t === 0 || m.nodes[n].allow.includes(t)))),
    regions: m.regions.map((r) => ({ mask: bits(r.bases), medals: r.medals, size: r.bases.length })),
  };
  M.hqs = M.hq[0] | M.hq[1];
  M.regionsAt = ids.map((_, i) => M.regions.map((r, k) => k).filter((k) => M.regions[k].mask >> i & 1));
  return (compiled[id] = M);
}

export const pop = (x) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
const low = (x) => 31 - Math.clz32(x & -x);

export class Sim {
  copy() {
    const s = new Sim();
    s.M = this.M; s.st = this.st.slice(); s.own0 = this.own0; s.own1 = this.own1; s.rack = this.rack.slice(); s.lock = this.lock.slice();
    s.rn0 = this.rn0; s.rn1 = this.rn1; s.ln0 = this.ln0; s.ln1 = this.ln1; s.res0 = this.res0; s.res1 = this.res1; s.p0 = this.p0; s.p1 = this.p1;
    s.dis = this.dis.slice(); s.jam = this.jam; s.taken = this.taken; s.m0 = this.m0; s.m1 = this.m1; s.cur = this.cur; s.win = this.win;
    s.pk = this.pk; s.pn = this.pn; s.pc = this.pc; s.tq = this.tq.length ? this.tq.slice() : []; s.bq = this.bq.length ? this.bq.slice() : [];
    return s;
  }
  own(c) { return c ? this.own1 : this.own0; }
  rn(c) { return c ? this.rn1 : this.rn0; }
  left(c) { return c ? this.p1 : this.p0; } // cards in reserve
  medals(c) { return c ? this.m1 : this.m0; }
  setTop(i) { const b = 1 << i, l = this.st[i]; this.own0 &= ~b; this.own1 &= ~b; if (l) { if (l.c >> 3) this.own1 |= b; else this.own0 |= b; } }

  // every space next to an H.Q. of c or next to a base joined to it
  conn(c, own = this.own(c)) {
    const { adj, hqs, hq } = this.M; let seen = hq[c], todo = seen, near = 0; own &= ~hqs;
    while (todo) { const i = low(todo); todo &= todo - 1; near |= adj[i]; const add = adj[i] & own & ~seen; seen |= add; todo |= add; }
    return near;
  }
  // where a Troop of strength t may go
  spots(c, t, near) {
    const { M } = this, foe = this.own(1 - c); let cover = 0;
    if (t === 0) cover = foe; else for (let f = foe; f; f &= f - 1) { const i = low(f), tt = this.st[i].c & 7; if (tt === 0 || t > tt) cover |= 1 << i; }
    const reach = t === 4 && !(this.jam >> c & 1) ? near | (M.all & ~M.shield & ~M.hqs) : near;
    return reach & M.allow[t] & ~M.hq[c] & (~foe | cover);
  }
  drawable(c, n) { return Math.max(0, Math.min(n, RACK - this.rn(c), this.left(c))); }
  canPlace(c) { const near = this.conn(c); for (let t = 0; t < 8; t++) if (this.rack[c * 8 + t] > this.lock[c * 8 + t] && this.spots(c, t, near)) return true; return false; }
  places(out) { const c = this.cur, near = this.conn(c); for (let t = 0; t < 8; t++) if (this.rack[c * 8 + t] > this.lock[c * 8 + t]) for (let b = this.spots(c, t, near); b; b &= b - 1) out.push(PLACE + t * 32 + low(b)); }
  foesBy(i) { return this.M.adj[i] & this.own(1 - this.cur) & ~this.M.hqs; }

  moves(out = []) {
    const c = this.cur;
    switch (this.pk) {
      case 0: this.places(out); if (this.drawable(c, 2)) out.push(DRAW); return out;
      case K.draw: case K.steal: out.push(USE); break;
      case K.extra: this.places(out); break;
      case K.smash: for (let b = this.foesBy(this.pn); b; b &= b - 1) out.push(NODE + low(b)); break;
      case K.retreat: for (let b = this.own(c) & ~(1 << this.pn); b; b &= b - 1) out.push(NODE + low(b)); break;
      case K.push: for (let b = this.foesBy(this.pn); b; b &= b - 1) { const i = low(b); for (let d = this.M.adj[i] & ~this.M.hqs; d; d &= d - 1) out.push(PUSH + i * 32 + low(d)); } break;
      case K.revive: for (let t = 0; t < 8; t++) if (this.dis[c * 8 + t]) out.push(REVIVE + t); break;
      case K.pick: for (let t = 0; t < 8; t++) if (this.rack[(1 - c) * 8 + t]) out.push(PICK + t); break;
      case K.jam: out.push(USE); return out;
      case K.order: out.push(TROOP1ST, BASE1ST); return out;
      case K.snipe: out.push(SNIPE); return out; // must be used; which hidden card it pins is luck
    }
    out.push(SKIP);
    return out;
  }

  drawInto(c, n) {
    n = this.drawable(c, n);
    for (let i = 0; i < n; i++) this.rack[c * 8 + (c ? this.res1[--this.p1] : this.res0[--this.p0])]++;
    if (c) this.rn1 += n; else this.rn0 += n;
  }
  give(c, t) { this.rack[c * 8 + t]++; if (c) this.rn1++; else this.rn0++; }
  lose(c, t) {
    const k = c * 8 + t; this.rack[k]--; if (c) this.rn1--; else this.rn0--;
    if (this.lock[k] > this.rack[k]) { this.lock[k]--; if (c) this.ln1--; else this.ln0--; }
  }
  anyCard(c, free) { // a random card of c's rack (free: not pinned)
    let r = Math.floor(Math.random() * (this.rn(c) - (free ? (c ? this.ln1 : this.ln0) : 0)));
    for (let t = 0; t < 8; t++) { r -= this.rack[c * 8 + t] - (free ? this.lock[c * 8 + t] : 0); if (r < 0) return t; }
    return 0;
  }
  score() {
    const { regions, objective } = this.M;
    for (let k = 0; k < 2; k++) {
      const c = k ? 1 - this.cur : this.cur, own = this.own(c);
      for (let i = 0; i < regions.length; i++) { const r = regions[i]; if (!(this.taken >> i & 1) && (own & r.mask) === r.mask) { this.taken |= 1 << i; if (c) this.m1 += r.medals; else this.m0 += r.medals; } }
      if (this.medals(c) >= objective) { this.win = c; return; }
    }
  }
  place(t, i) {
    const c = this.cur, M = this.M, sp = M.special[i]; this.lose(c, t);
    this.st[i] = { c: c * 8 + t, u: this.st[i] }; this.setTop(i);
    if (t === 4 && sp !== 'shield' && (this.jam >> c & 1)) this.jam &= ~(1 << c);
    if (M.hqs >> i & 1) { this.win = c; return; }
    this.score(); if (this.win >= 0) return;
    if (sp !== 'shield' && (FIRES >> t & 1)) this.tq.unshift({ t, i, l: this.st[i] });
    if (sp && sp !== 'shield' && sp !== 'restrict') this.bq.push({ t: sp, i, l: this.st[i] });
  }
  // which kind of choice an ability would bring now (0: nothing it can do), as troopEffect and baseEffect in engine.js
  troopKind(e) {
    const c = this.cur; if (this.st[e.i] !== e.l) return 0;
    if (e.t === 1 || e.t === 6) return this.drawable(c, 1) ? K.draw : 0;
    if (e.t === 2) return this.canPlace(c) ? K.extra : 0;
    if (e.t === 3) return this.foesBy(e.i) ? K.smash : 0;
    return this.rn(1 - c) ? K.steal : 0;
  }
  back(c) { for (let t = 0; t < 8; t++) if (this.dis[c * 8 + t]) return true; return false; }
  baseKind(e) { // -1: a mystery tower
    const c = this.cur, o = 1 - c, room = this.rn(c) < RACK; if (this.st[e.i] !== e.l) return 0;
    switch (e.t) {
      case 'retreat': return room && (this.own(c) & ~(1 << e.i)) ? K.retreat : 0;
      case 'draw': return this.drawable(c, 1) ? K.draw : 0;
      case 'push': for (let b = this.foesBy(e.i); b; b &= b - 1) if (this.M.adj[low(b)] & ~this.M.hqs) return K.push; return 0;
      case 'revive': return room && this.back(c) ? K.revive : 0;
      case 'snipe': return this.rn(o) > (o ? this.ln1 : this.ln0) ? K.snipe : 0;
      case 'pick': return this.rn(o) ? K.pick : 0;
      case 'mystery': return -1;
    }
    return 0;
  }
  startBase(e) {
    const c = this.cur, o = 1 - c, k = this.baseKind(e); this.pn = e.i; if (k === K.draw) this.pc = 1;
    if (k >= 0) { this.pk = k; return; }
    const opts = ['jam']; if (this.rn(c) < RACK && this.back(c)) opts.push('revive'); if (this.rn(o)) opts.push('pick');
    const a = opts[Math.floor(Math.random() * opts.length)]; if (a === 'jam') this.jam |= 1 << o; else this.pk = K[a];
  }
  baseFirst(k) { const [e] = this.bq.splice(k, 1); this.startBase(e); }
  advance() {
    while (!this.pk && this.win < 0) {
      if (this.tq.length) {
        const e = this.tq[0], c = this.cur, T = this.troopKind(e);
        if (!e.asked && !(this.jam >> c & 1) && this.st[e.i] === e.l) {
          const k = this.bq.findIndex((b) => b.l === e.l), B = k < 0 ? 0 : this.baseKind(this.bq[k]);
          if (B && !T) { this.baseFirst(k); continue; }
          if (B && !(T === K.draw && B === K.draw)) { this.pk = K.order; this.pn = e.i; return; }
        }
        this.tq.shift(); this.pn = e.i; this.pk = T;
        if (T === K.draw) this.pc = this.drawable(c, e.t === 1 ? 2 : 1);
        if (T && (this.jam >> c & 1)) { this.pk = 0; this.jam &= ~(1 << c); }
      } else if (this.bq.length) this.startBase(this.bq.shift());
      else { this.endTurn(); return; }
    }
  }
  endTurn() {
    let c = this.cur; if (c ? this.ln1 : this.ln0) { for (let t = 0; t < 8; t++) this.lock[c * 8 + t] = 0; if (c) this.ln1 = 0; else this.ln0 = 0; }
    c = this.cur = 1 - c;
    if (!this.drawable(c, 1) && !this.canPlace(c)) this.win = this.medals(c) > this.medals(1 - c) ? c : 1 - c;
  }
  // plays move a (changes this position)
  play(a) {
    const c = this.cur, o = 1 - c, pk = this.pk;
    if (a === DRAW) { this.drawInto(c, 2); this.endTurn(); return this; }
    this.pk = 0;
    if (a === SKIP) { /* nothing */ }
    else if (a === TROOP1ST) this.tq[0] = { ...this.tq[0], asked: true };
    else if (a === BASE1ST) this.baseFirst(this.bq.findIndex((b) => b.l === this.tq[0].l));
    else if (a === USE) {
      if (pk === K.draw) this.drawInto(c, this.pc); else if (pk === K.jam) this.jam |= 1 << o; else { const t = this.anyCard(o); this.lose(o, t); this.dis[o * 8 + t]++; }
    } else if (a >= PUSH) {
      const i = (a - PUSH) >> 5, d = (a - PUSH) & 31, l = this.st[i]; this.st[i] = l.u; this.setTop(i); this.st[d] = { c: l.c, u: this.st[d] }; this.setTop(d); this.score();
    } else if (a === SNIPE) { this.lock[o * 8 + this.anyCard(o, true)]++; if (o) this.ln1++; else this.ln0++; }
    else if (a >= PICK) { this.lose(o, a - PICK); this.dis[o * 8 + a - PICK]++; }
    else if (a >= REVIVE) { this.dis[c * 8 + a - REVIVE]--; this.give(c, a - REVIVE); }
    else if (a >= NODE) {
      const i = a - NODE, l = this.st[i]; this.st[i] = l.u; this.setTop(i); if (pk === K.smash) this.dis[l.c]++; else this.give(c, l.c & 7); this.score();
    } else this.place((a - PLACE) >> 5, (a - PLACE) & 31);
    this.advance();
    return this;
  }
}

const card = (id) => (id[0] === 'b' ? 8 : 0) + +id[1];

// A real position as a Sim, exactly as it is.
export function toSim(s) {
  const M = mapInfo(s.mapId), x = new Sim();
  x.M = M; x.st = M.ids.map((n) => (s.stacks[n] || []).reduce((u, id) => ({ c: card(id), u }), null)); x.own0 = x.own1 = 0; x.st.forEach((_, i) => x.setTop(i));
  const P = [s.players.red, s.players.blue];
  x.rack = new Array(16).fill(0); x.lock = new Array(16).fill(0); x.dis = new Array(16).fill(0);
  P.forEach((p) => { p.rack.forEach((id) => x.rack[card(id)]++); p.locked.forEach((id) => x.lock[card(id)]++); });
  s.discard.forEach((id) => x.dis[card(id)]++);
  [x.rn0, x.rn1] = P.map((p) => p.rack.length); [x.ln0, x.ln1] = P.map((p) => p.locked.length); [x.res0, x.res1] = P.map((p) => p.reserve.map((id) => +id[1])); [x.p0, x.p1] = P.map((p) => p.reserve.length);
  [x.m0, x.m1] = P.map((p) => p.medals); x.jam = (P[0].jam ? 1 : 0) | (P[1].jam ? 2 : 0);
  x.taken = Object.keys(s.taken).reduce((b, i) => b | (1 << +i), 0); x.cur = s.current === 'red' ? 0 : 1; x.win = s.winner ? (s.winner === 'red' ? 0 : 1) : -1;
  const pd = s.pending; x.pk = pd ? K[pd.kind] : 0; x.pn = pd ? M.at[pd.node] : 0; x.pc = pd?.n || 0;
  // (also under another Troop: when that one leaves, the ability counts again)
  const link = (e) => { const st = s.stacks[e.node] || [], k = st.indexOf(e.id); let l = x.st[M.at[e.node]]; if (k < 0) return 0; for (let n = st.length - 1; n > k; n--) l = l.u; return l; };
  x.tq = s.queue.troop.map((e) => ({ t: e.t, i: M.at[e.node], l: link(e), asked: e.asked })); x.bq = s.queue.base.map((e) => ({ t: e.special, i: M.at[e.node], l: link(e) }));
  return x;
}

// Cards of the other player that everyone has seen go into their rack (taken back or revived) and not leave it.
function seenInRack(s, op) {
  const seen = new Set();
  for (const e of s.log) {
    if (e.color === op && (e.kind === 'revive' || e.kind === 'retreat')) seen.add(e.id);
    else if (e.id && ['place', 'steal', 'pick'].includes(e.kind)) seen.delete(e.id);
  }
  return s.players[op].rack.filter((id) => seen.has(id));
}

// A maker of possible positions: everything `me` cannot see is dealt afresh each time.
export function dealer(s, me) {
  const base = toSim(s), op = me === 'red' ? 'blue' : 'red', o = op === 'red' ? 0 : 1, O = s.players[op], Me = s.players[me];
  const board = [...Object.values(s.stacks).flat(), ...s.discard];
  const pool = (col, known) => { const n = new Array(8).fill(3); for (const id of [...board, ...known]) if (id[0] === col[0]) n[+id[1]]--; return n.flatMap((k, t) => new Array(Math.max(0, k)).fill(t)); };
  // a mystery tower that shows the whole rack: it is known right now
  const known = s.pending?.kind === 'pick' ? O.rack : seenInRack(s, op), theirs = pool(op, known), mine = pool(me, Me.rack);
  const nRack = O.rack.length - known.length, fixed = new Array(8).fill(0); known.forEach((id) => fixed[+id[1]]++);
  const mix = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  return () => {
    const x = base.copy(), th = mix(theirs), my = mix(mine);
    for (let t = 0; t < 8; t++) { x.rack[o * 8 + t] = fixed[t]; x.lock[o * 8 + t] = 0; }
    for (let i = 0; i < nRack; i++) x.rack[o * 8 + th[i]]++;
    const pinned = O.locked.length; if (o) x.ln1 = 0; else x.ln0 = 0;
    for (let i = 0; i < pinned; i++) { x.lock[o * 8 + x.anyCard(o, true)]++; if (o) x.ln1++; else x.ln0++; }
    if (o) { x.res1 = th.slice(nRack); x.res0 = my; } else { x.res0 = th.slice(nRack); x.res1 = my; }
    return x;
  };
}
