// "Play by message": the whole game travels inside a link that players send
// each other (e.g. in iMessage). No server. Each phone also keeps its own copy
// of every message game so it can resume and detect old links.

import { pack, unpack } from './link.js';
import { settleFriend } from './trophies.js';
import { tale } from './record.js';

const KEY = 'tt.msg.games';
const VERSION = 1;

// ---------------------------------------------------------------- encoding
const toB64u = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64u = (str) => {
  const b = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
};
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function encode(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined') return 'z' + toB64u(await pipe(raw, new CompressionStream('deflate-raw')));
  return 'j' + toB64u(raw);
}

export async function decode(str) {
  const kind = str[0], bytes = fromB64u(str.slice(1));
  const raw = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
  return JSON.parse(new TextDecoder().decode(raw));
}

// This player wants none of their games kept for the bots and the Coach to learn from (js/learn.js)
const QUIET = 'tt.quiet';
export const quiet = () => { try { return localStorage.getItem(QUIET) === '1'; } catch { return false; } };
export const setQuiet = (on) => { if (on) localStorage.setItem(QUIET, '1'); else localStorage.removeItem(QUIET); };
let over = () => {};
export const whenOver = (fn) => { over = fn; };

// Keep links short: only recent log entries are needed (for the move recap).
function slim(state) {
  const s = JSON.parse(JSON.stringify(state));
  s.log = s.log.slice(-40);
  return s;
}

// `page` picks what the link shows in Messages: 'turn.html', 'new.html' or 'end.html' (see tools/pages.py).
// The data is packed small (js/link.js). A game that does not fit that is sent in full, letters and digits only:
// "9", its length (three base-36 digits), then the data with - _ Q written as Q0 Q1 Q2.
export async function linkFor(game, fromColor, page = 'turn.html') {
  const env = { v: VERSION, id: game.id, n: game.names, f: fromColor, s: game.state, w: linkTally(game), ...(game.react?.r ? { r: game.react.r } : {}), ...(game.colours ? { c: { red: null, blue: null, ...game.colours }, ...(game.tr || game.av ? { t: { red: null, blue: null, ...game.tr } } : {}), ...(game.av ? { a: { red: null, blue: null, ...game.av } } : {}) } : {}) };
  const h = env.c && tale(game), q = quiet() && env.c; if (q) env.q = 1; if (h) env.h = h;
  if (q || h) { env.r ||= [null, null]; env.t ||= { red: null, blue: null }; env.a ||= { red: null, blue: null }; } // (each part only fits behind all those before it)
  const to = new URL(`./${page}`, location.href.split(/[?#]/)[0]), link = () => { const c = pack(env); return c && `${to}#${c}`; }; let small = link(); if (env.h && !(small?.length < 300)) { delete env.h; small = link(); } // (Messages cuts long links short)
  if (small) return small;
  const data = (await encode({ ...env, s: slim(game.state) })).replace(/[-_Q]/g, (c) => `Q${'-_Q'.indexOf(c)}`);
  return `${to}#g=9${data.length.toString(36).padStart(3, '0')}${data}`;
}

// the same data by itself, for sending it live (js/live.js)
export const codeFor = async (g) => (await linkFor(g, g.myColor)).split('#')[1].replace(/^g=/, '');

export function readHash() {
  const m = location.hash.match(/^#(?:g=?|(?=T))(.*)$/);
  return m ? m[1] : null;
}

// Decode a link's game data, whatever was stuck on behind it. Also reads the older links, "<data>.<length>z" and plain
// "<data>", and repairs those whose last "-" or "_" characters were dropped by the messaging app.
export async function decodeLink(code) {
  if (code[0] === 'T') return unpack(code);
  if (code[0] === '9') {
    const n = parseInt(code.slice(1, 4), 36), data = code.slice(4, 4 + n);
    if (!(data.length === n)) throw new Error('cut link');
    return decode(data.replace(/Q([012])/g, (_, k) => '-_Q'[k]));
  }
  const [, data, rest] = code.match(/^([\w-]*)(.*)$/s), end = rest.match(/^\.([0-9a-z]+)z/);
  const want = end && !rest.startsWith(`.${data.length.toString(36)}z`) ? parseInt(end[1], 36) - data.length : 0;
  for (const cand of want > 0 ? candidates(data, want) : end ? [data] : [data, ...candidates(data, 1), ...candidates(data, 2)]) {
    try { return await decode(cand); } catch { /* try next */ }
  }
  throw new Error('cut link');
}
function candidates(data, n) {
  if (n <= 0) return [data];
  if (n > 2) return [];
  return candidates(data, n - 1).flatMap((d) => [d + '-', d + '_']);
}

// ---------------------------------------------------------------- local copies
export function all() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}
const DAY = 864e5, WEEK = 7, endOf = (g) => g.ended ?? g.updated;
// The games to list, latest first: a finished one leaves the list a week after it ended. It stays on the phone for 60 days
// though, so that tapping one of its old links shows how it ended and does not start it again from that move.
export function listed(now = Date.now()) {
  settleKnown(); onePerFriend();
  const games = Object.values(all()), age = (g) => (g.state.phase === 'over' ? (now - endOf(g)) / DAY : 0);
  for (const g of games) if (age(g) >= 60) { count(g); remove(g.id); } else if (age(g) >= WEEK && g.start) { const all = JSON.parse(localStorage.getItem(KEY)); for (const k of ['start', 'acts', 'review']) delete all[g.id][k]; try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* ignore */ } } // (its review goes with it)
  const idle = (g) => (now - movedOf(g)) / DAY;
  for (const g of games) if (g.state.phase !== 'over' && idle(g) >= 60) remove(g.id);
  return games.filter((g) => (g.state.phase === 'over' ? age(g) < WEEK : !g.finished && !g.shelved && !untouched(g) && (isInvite(g) ? idle(g) < 3 : g.state.current === g.myColor ? idle(g) < 60 : idle(g) < 14))).sort((a, b) => movedOf(b) - movedOf(a));
}
// Off the list, but still on the phone: an invite nobody has answered in 3 days, and a game whose friend has not moved for two weeks.
// (Their move brings it back.) A game begun and left again before anything was played is not listed at all.
const movedOf = (g) => g.moved ?? g.updated;
export const isInvite = (g) => g.state.phase !== 'over' && g.names[g.myColor === 'red' ? 'blue' : 'red'] === 'Friend';
const untouched = (g) => isInvite(g) && g.state.turn === 1 && g.state.current === g.myColor;
// A game whose last move never reached this phone can still be known to be over: the friend's later links say which game they finished
// last and who won it, and the count of games won remembers all of those. Won by whom is only known of the latest; the others just leave the list.
function finish(g, won, at) {
  const me = g.myColor, op = me === 'red' ? 'blue' : 'red'; delete g.start; delete g.acts; delete g.review; delete g.unseen;
  Object.assign(g.state, { phase: 'over', winner: won ? me : op, reason: 'told', pending: null }); save(g); mark(g.id, 'ended', at); mark(g.id, 'moved', at);
}
function settleKnown() {
  const open = Object.values(all()).filter((g) => g.state.phase !== 'over' && !g.finished); if (!open.length) return;
  let wins; try { wins = JSON.parse(localStorage.getItem(WINS)); } catch { return; }
  for (const r of Object.values(wins || {})) for (const g of open) if (r.ids?.includes(g.id)) {
    if (r.last?.[0] === g.id) finish(g, r.last[1] === 'me', movedOf(g)); else mark(g.id, 'finished', true);
  }
}
// One game at a time with the same friend: when there are more, only the latest one played stays on the list. The others are still on the
// phone, and come back with the friend's next move (see save). Games used to count as played when they were only looked at; one that
// knows the friend's avatar is newer than one that does not, as every link has brought it since there are any.
function onePerFriend() {
  const best = {}, old = [], newer = (a, b) => { const k = (g) => g.av?.[g.myColor === 'red' ? 'blue' : 'red'] != null; return k(a) !== k(b) ? k(a) : movedOf(a) > movedOf(b); };
  for (const g of Object.values(all())) {
    const who = rival(g); if (g.state.phase === 'over' || g.finished || g.shelved || !who) continue;
    const b = Object.hasOwn(best, who) ? best[who] : null; if (!b || newer(g, b)) { best[who] = g; if (b) old.push(b); } else old.push(g);
  }
  for (const g of old) mark(g.id, 'shelved', true);
}
// writes one thing down in a saved game, without it counting as news
export function mark(id, k, v) {
  const games = all(); if (!games[id]) return;
  games[id][k] = v; try { localStorage.setItem(KEY, JSON.stringify(games)); } catch { /* ignore */ }
}
export function get(id) { return all()[id] || null; }
export function save(game) {
  if (game.state.phase === 'over' && game.tr?.red && game.tr.blue && !game.gain) { const me = game.myColor; game.gain = settleFriend(game.id, game.tr[me], game.tr[me === 'red' ? 'blue' : 'red'], game.state.winner === me, game); }
  const games = all(), was = games[game.id], now = Date.now();
  if (was && progress(was.state) !== progress(game.state)) { delete game.shelved; delete game.finished; }
  games[game.id] = { ...game, updated: now, moved: was && progress(was.state) === progress(game.state) ? movedOf(was) : now, ended: game.state.phase !== 'over' ? undefined : was?.state.phase === 'over' ? endOf(was) : now }; // (opening it again later does not change when it ended)
  try { localStorage.setItem(KEY, JSON.stringify(games)); } catch { /* storage full or blocked */ }
  if (game.state.phase === 'over') { count(game); over(); }
}
export function remove(id) {
  const games = all();
  delete games[id];
  try { localStorage.setItem(KEY, JSON.stringify(games)); } catch { /* ignore */ }
}
// ---------------------------------------------------------------- games won against each friend
// { "<friend's name>": { me, them, ids: [games counted], last: [id, 'me' | 'them'] } }. Every link carries the sender's
// tally too, so a phone that never opened a result, or lost its saved games, catches up with the next link.
const WINS = 'tt.msg.wins';
const rival = (g) => { const n = (g.names[g.myColor === 'red' ? 'blue' : 'red'] || '').trim().toLowerCase(); return n === 'friend' ? '' : n; }; // 'Friend' = no name yet
const add = (r, id, who) => { if (!r.ids.includes(id)) { r.ids.push(id); r[who]++; r.last = [id, who]; } };
function change(g, fn, was) {
  const key = rival(g); if (!key) return;
  let wins; try { wins = JSON.parse(localStorage.getItem(WINS)); } catch { /* start again */ }
  const put = (k, f) => f(Object.hasOwn(wins, k) ? wins[k] : (wins[k] = { me: 0, them: 0, ids: [] }));
  if (!wins) { // the first time: count the finished games already on this phone
    wins = {};
    for (const o of Object.values(all()).sort((a, b) => a.updated - b.updated)) if (o.state.phase === 'over' && rival(o)) put(rival(o), (r) => add(r, o.id, o.state.winner === o.myColor ? 'me' : 'them'));
  }
  if (was && was !== key && Object.hasOwn(wins, was)) { // the same friend under a new name: their count comes along
    const o = wins[was]; delete wins[was];
    put(key, (r) => { r.me = Math.max(r.me, o.me); r.them = Math.max(r.them, o.them); r.ids = [...new Set([...o.ids, ...r.ids])]; r.last ||= o.last; });
  }
  put(key, fn);
  try { localStorage.setItem(WINS, JSON.stringify(wins)); } catch { /* storage full or blocked */ }
  return wins[key];
}
// how often this phone's player and someone of that name have beaten each other: { me, them }
export function against(name) { const k = String(name).trim().toLowerCase(); try { const w = JSON.parse(localStorage.getItem(WINS)); return w && Object.hasOwn(w, k) && w[k].me + w[k].them ? w[k] : null; } catch { return null; } }
const count = (g) => change(g, (r) => add(r, g.id, g.state.winner === g.myColor ? 'me' : 'them'));
// The friend in game `g` has changed their name; `names` are the names from before. Call it before saving the game.
export const renamed = (g, names) => change(g, () => {}, rival({ ...g, names }));
// Games won by each color's player in this game, or null when they have not finished one yet.
export function tally(g) {
  const r = change(g, () => {});
  return r && r.me + r.them ? { [g.myColor]: r.me, [g.myColor === 'red' ? 'blue' : 'red']: r.them } : null;
}
export function linkTally(g) {
  const t = tally(g); if (!t) return undefined;
  const { last } = change(g, () => {}), who = last && (last[1] === 'me') === (g.myColor === 'red') ? 'red' : 'blue';
  return last ? { ...t, last: [last[0], who] } : t;
}
export function catchUp(g, w) {
  if (!w) return;
  const op = g.myColor === 'red' ? 'blue' : 'red';
  change(g, (r) => {
    if (w.last) add(r, w.last[0], w.last[1] === g.myColor ? 'me' : 'them');
    r.me = Math.max(r.me, w[g.myColor] || 0); r.them = Math.max(r.them, w[op] || 0);
  });
  settleKnown();
}

// The names and avatars in a game: `mine` { name, pic } as they are now, and the friend's from the link just opened
export function wear(g, mine, sent) {
  const op = g.myColor === 'red' ? 'blue' : 'red', av = { ...g.av };
  if (Number.isInteger(sent?.[op])) av[op] = sent[op];
  if (mine) { g.names[g.myColor] = mine.name; av[g.myColor] = mine.pic; }
  if (av.red != null || av.blue != null) g.av = av;
}

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// How far along a copy of the game is (links are always sent at the end of a turn).
export const progress = (s) => s.turn * 2 + (s.phase === 'over' ? 1 : 0);

