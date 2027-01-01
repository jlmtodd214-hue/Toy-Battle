// The game data in a link, packed as tightly as it goes: Messages cuts very long links short, and written out plainly a
// game runs to a thousand characters. Everything becomes one big number, each part taking only the room it needs
// (a color is 1 of 2, the next Troop of a pile 1 of those not yet placed ...), written in letters and digits.
import { MAPS } from './maps.js';

const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', SMALL = '0123456789abcdefghijklmnopqrstuvwxyz';
const COLORS = ['red', 'blue'], IDS = COLORS.flatMap((c) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((t) => ['a', 'b', 'c'].map((k) => c[0] + t + k)));
// These lists are part of links already sent: only ever add to the end.
const PHASES = ['action', 'over'], REASONS = [null, 'hq', 'medals', 'stuck', 'resign'];
const KINDS = ['start', 'end', 'win', 'place', 'draw', 'skip', 'region', 'smash', 'steal', 'retreat', 'push', 'revive', 'pick', 'snipe', 'mystery', 'jam', 'jammed'];
const WORN = [null, 'red', 'blue', 'green', 'purple', 'gold', 'brown'];
const WORDS = [null, 'draw', 'push', 'revive', 'retreat', 'mystery', 'snipe', 'pick', 'jam', 'hq', 'medals', 'stuck', 'resign', 0, 1, 2, 3, 4, 5, 6, 7];

// `io(value, size)` writes a whole number below `size`, or reads the next one: the same description of a game does both.
const one = (io, list, v) => { const i = list.indexOf(v); return list[io(i, list.length)]; };
const list = (io, arr, each) => { const out = []; for (let i = 0; io(+(i < arr?.length), 2); i++) out.push(each(arr?.[i])); return out; };
const word = (io, s, letters) => list(io, s && [...s], (c) => one(io, letters, c)).join('');
const text = (io, s) => new TextDecoder().decode(Uint8Array.from(list(io, s && [...new TextEncoder().encode(s)], (b) => io(b, 256))));
const color = (io, c) => one(io, COLORS, c);
const pair = (f) => Object.fromEntries(COLORS.map((c) => [c, f(c)]));

function game(io, e) {
  const s = e?.s, out = { v: 1, id: word(io, e?.id, SMALL), n: pair((c) => text(io, e?.n[c])), f: color(io, e?.f) };
  const mapId = word(io, s?.mapId, SMALL), nodes = Object.keys(MAPS[mapId].nodes), left = [...IDS];
  const pile = (ids) => list(io, ids, (id) => { const i = io(left.indexOf(id), left.length); return left.splice(i, 1)[0]; });
  const g = out.s = { v: 1, mapId, rng: io(s && s.rng >>> 0, 2 ** 32) | 0 };
  g.players = pair((c) => {
    const p = s?.players[c], rack = pile(p?.rack);
    const q = { rack, reserve: pile(p?.reserve), medals: io(p?.medals, 64), locked: list(io, p?.locked, (id) => one(io, rack, id)) };
    const jam = one(io, [undefined, false, true], p?.jam); if (jam !== undefined) q.jam = jam;
    return q;
  });
  g.stacks = {}; for (const n of nodes) { const st = pile(s?.stacks[n]); if (st.length) g.stacks[n] = st; }
  g.taken = {}; for (let i = 0; i < 24; i++) { const c = one(io, [undefined, ...COLORS], s?.taken[i]); if (c) g.taken[i] = c; }
  g.discard = pile(s?.discard); g.current = color(io, s?.current); g.turn = io(s?.turn, 512); g.phase = one(io, PHASES, s?.phase);
  g.queue = { troop: [], base: [] }; g.pending = null; g.winner = one(io, [null, ...COLORS], s?.winner); g.reason = one(io, REASONS, s?.reason);
  const node = (v) => one(io, nodes, v), id = (v) => one(io, [null, ...IDS], v), small = (v) => io(v, 64);
  const FIELDS = { color: (v) => color(io, v), id, node, covered: id, extra: (v) => !!io(+v, 2), n: small, src: (v) => one(io, WORDS, v), index: small, dest: node, region: small, medals: small, ability: (v) => one(io, WORDS, v), reason: (v) => one(io, WORDS, v) };
  g.log = list(io, s?.log, (ev) => {
    const o = { turn: g.turn - io(ev && s.turn - ev.turn, 8), kind: one(io, KINDS, ev?.kind) };
    for (const [k, f] of Object.entries(FIELDS)) if (io(+(ev?.[k] !== undefined), 2)) o[k] = f(ev?.[k]);
    return o;
  });
  if (io(+!!e?.w, 2)) {
    out.w = pair((c) => io(e?.w[c], 4096));
    if (io(+!!e?.w.last, 2)) out.w.last = [word(io, e?.w.last[0], SMALL), color(io, e?.w.last[1])];
  }
  // the armies' colours, each a player's choice or none yet: written last, so that an older version of the game reads all but these
  if (e ? e.c : io.more()) out.c = pair((c) => one(io, WORN, e?.c[c] ?? null));
  // each player's trophies and games played, the same way: after all that older versions know of
  if (e ? e.t && e.c : out.c && io.more()) out.t = pair((c) => { const t = e?.t[c]; return io(+!!t, 2) ? [io(t?.[0], 65536), io(t?.[1], 11)] : null; });
  // and their avatars (js/avatar.js)
  if (e ? e.a && e.t && e.c : out.t && io.more()) out.a = pair((c) => { const p = e?.a[c]; return io(+(p != null), 2) ? io(p, 512) : null; });
  // and the sender's reactions: one for before the move, one for after it (js/react.js)
  if (e ? e.r && e.a && e.t && e.c : out.a && io.more()) out.r = [0, 1].map((i) => { const k = e?.r[i]; return io(+Number.isInteger(k), 2) ? io(k, 64) : null; });
  // those of them that are words they typed themselves
  if (e ? out.r && (e.q || e.h || e.r.some((k) => typeof k === 'string')) : out.r && io.more()) out.r = out.r.map((k, i) => (io(+(typeof e?.r[i] === 'string'), 2) ? text(io, e?.r[i]) : k));
  // and that they want nothing kept of the game (js/learn.js)
  if (e ? out.r && (e.q || e.h) : out.r && io.more()) { if (io(+!!e?.q, 2)) out.q = 1; }
  // and every move of the game so far (js/record.js), for a phone that missed some
  if (e ? out.r && e.h : out.r && io.more()) out.h = Array.from({ length: io(e?.h.length, 256) }, (_, i) => io(e?.h[i], 65536));
  return out;
}

// the same whatever order things were written in
const plain = (o) => JSON.stringify(o, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const check = (body) => { let h = 7; for (const c of body) h = (h * 31 + c.charCodeAt(0)) % 3844; return DIGITS[Math.floor(h / 62)] + DIGITS[h % 62]; };

// What only matters while playing is left out: the moves before the last turn, emptied bases, effects still open in a game that is over.
function trim(env) {
  const e = JSON.parse(JSON.stringify(env)), s = e.s, last = s.log.findLast?.((x) => x.kind === 'end') ?? [...s.log].reverse().find((x) => x.kind === 'end');
  s.log = s.log.filter((x) => x.kind === 'win' || (last && x.turn >= last.turn));
  for (const n in s.stacks) if (!s.stacks[n].length) delete s.stacks[n];
  if (s.phase === 'over') { s.queue = { troop: [], base: [] }; s.pending = null; }
  return e;
}

// "T", its length (two digits), a check (two), then the number. Null when a game holds something this cannot write.
export function pack(env) {
  try {
    const e = trim(env), parts = [];
    game((v, size) => { if (!(Number.isInteger(v) && v >= 0 && v < size)) throw new Error('no room'); parts.push([v, size]); return v; }, e);
    let n = 1n, body = '';
    while (parts.length) { const [v, size] = parts.pop(); n = n * BigInt(size) + BigInt(v); }
    for (; n; n /= 62n) body += DIGITS[Number(n % 62n)];
    const len = body.length, code = `T${DIGITS[Math.floor(len / 62)]}${DIGITS[len % 62]}${check(body)}${body}`;
    return plain(unpack(code)) === plain(e) ? code : null;
  } catch { return null; }
}

// Reads what pack() wrote, whatever is stuck on behind it. Throws when part of it is missing or changed.
export function unpack(code) {
  const len = DIGITS.indexOf(code[1]) * 62 + DIGITS.indexOf(code[2]), body = code.slice(5, 5 + len);
  if (code[0] !== 'T' || body.length !== len || check(body) !== code.slice(3, 5)) throw new Error('cut link');
  let n = 0n; for (const c of [...body].reverse()) n = n * 62n + BigInt(DIGITS.indexOf(c));
  return game(Object.assign((_, size) => { const v = n % BigInt(size); n /= BigInt(size); return Number(v); }, { more: () => n > 1n }));
}

// For a phone that still has an older version of the app saved: the pages links go to (see tools/pages.py) are new to it,
// so it fetches them and this file, and gets the link in the way that version reads.
export function forOlder() {
  const m = location.hash.match(/^#(?:g=)?((?:T|9).+)$/); if (!m) return;
  let d = 'x'; // a cut link stays one it cannot read
  try {
    if (m[1][0] === 'T') d = 'j' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(unpack(m[1]))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    else { const n = parseInt(m[1].slice(1, 4), 36), t = m[1].slice(4, 4 + n); if (t.length === n) d = t.replace(/Q([012])/g, (_, k) => '-_Q'[k]); }
  } catch { /* cut */ }
  history.replaceState(null, '', `${location.pathname}${location.search}#g=${d}.${d.length.toString(36)}z`);
}
