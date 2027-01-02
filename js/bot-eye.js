// What the Master bot sees in a position: a longer list of plain facts than features() in bot-mind.js, weighed by a small
// network that learned from the bot's own games (made with tools/bot/). judge2 gives the chance that c wins.
import { pop } from './bot-sim.js';
import { features } from './bot-mind.js';
import { MAP_LIST } from './maps.js';

const MAPNO = Object.fromEntries(MAP_LIST.map((m, i) => [m.id, i])); MAPNO.princess2d = MAPNO.fort2d; // (newer than the network, and with one of its own, which began from that one)
const low = (x) => 31 - Math.clz32(x & -x);
export const SIZE = 16 + 32 + 6 + 14 + 2 + 11 + 12;
export function facts(x, out = new Float32Array(SIZE)) {
  const c = x.cur, o = 1 - c, M = x.M; out.fill(0); const f = features(x, c); for (let i = 0; i < 16; i++) out[i] = f[i];
  for (let t = 0; t < 8; t++) { out[16 + t] = x.rack[c * 8 + t] / 2; out[24 + t] = x.rack[o * 8 + t] / 2; }
  for (let b = x.own(0) | x.own(1); b; b &= b - 1) { const l = x.st[low(b)].c; out[(l >> 3 === c ? 32 : 40) + (l & 7)] += .5; }
  const g = M.objective, mine = g - x.medals(c), theirs = g - x.medals(o), A = x.own(c), B = x.own(o), na = x.conn(c), nb = x.conn(o);
  out[48] = mine / 7; out[49] = theirs / 7; out[50] = x.left(c) / 16; out[51] = x.left(o) / 16; out[52] = x.rn(c) / 8; out[53] = x.rn(o) / 8;
  let ga = 0, gb = 0, ra = 0, rb = 0;
  for (let i = 0; i < M.regions.length; i++) if (!(x.taken >> i & 1)) {
    const r = M.regions[i], ma = r.mask & ~A, mb = r.mask & ~B;
    if (pop(ma) === 1) { ga += r.medals; if (na & ma) ra += r.medals; if (r.medals >= mine) out[na & ma ? 54 : 55] = 1; }
    if (pop(mb) === 1) { gb += r.medals; if (nb & mb) rb += r.medals; if (r.medals >= theirs) out[nb & mb ? 56 : 57] = 1; }
  }
  out[58] = ga / 4; out[59] = gb / 4; out[60] = ra / 4; out[61] = rb / 4; out[62] = na & M.hq[o] ? 1 : 0; out[63] = nb & M.hq[c] ? 1 : 0;
  out[64] = pop(A) / 6; out[65] = pop(B) / 6; out[66] = x.rn(c) < 2 ? 1 : 0; out[67] = x.rn(o) < 2 ? 1 : 0;
  out[68] = x.jam >> c & 1; out[69] = x.jam >> o & 1;
  out[70 + (x.pk < 11 ? x.pk : 0)] = 1; out[81 + (MAPNO[M.id] ?? 0)] = 1;
  return out;
}
const NETS = {}; const buf = new Float32Array(SIZE); let hid = null;
// map: for that one alone. Such a network may also weigh every base, by who is to move and who holds it: n, and s by the toy's strength.
export const load = (net, map = '') => { NETS[map] = net; hid = new Float32Array(net.h); };
export function judge2(x, c) {
  if (x.win >= 0) return x.win === c ? 1 : 0;
  facts(x, buf); const { a, b, h, n, s } = NETS[x.M.id] || NETS['']; let v = b[h]; hid.fill(0);
  for (let i = 0; i < SIZE; i++) { const f = buf[i]; if (f) for (let j = 0, k = i * h; j < h; j++) hid[j] += f * a[k + j]; }
  if (n) for (let i = 0, N = x.M.N; i < N; i++) {
    const t = x.st[i]; if (!t) continue; const k = ((x.cur * N + i) * 2 + (t.c >> 3 === x.cur ? 0 : 1)) * h, f = (t.c & 7) / 14;
    for (let j = 0; j < h; j++) hid[j] += .5 * n[k + j] + f * s[k + j];
  }
  for (let j = 0, k = SIZE * h; j < h; j++) { const z = hid[j] + a[k + j]; if (z > 0) v += z * b[j]; }
  const p = 1 / (1 + Math.exp(-v)); return x.cur === c ? p : 1 - p;
}
