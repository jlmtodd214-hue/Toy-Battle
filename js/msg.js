// "Play by message": the whole game travels inside a link that players send
// each other (e.g. in iMessage). No server. Each phone also keeps its own copy
// of every message game so it can resume and detect old links.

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

// Keep links short: only recent log entries are needed (for the move recap).
function slim(state) {
  const s = JSON.parse(JSON.stringify(state));
  s.log = s.log.slice(-40);
  return s;
}

// Links end with ".<length>z" so they always finish on a letter: Messages tends to leave a
// trailing "-" or "_" out of the tappable link, which would cut off the game data.
export async function linkFor(game, fromColor) {
  const env = { v: VERSION, id: game.id, n: game.names, f: fromColor, s: slim(game.state) };
  // The moves made this turn, so the other phone can replay them step by step.
  const t = game.turnLog;
  if (t && t.color === fromColor && t.acts.length) { // (the receiving phone checks these lead to the sent position)
    env.a = t.acts; env.h = t.base;
    if (t.start) env.b = slim(t.start);
  }
  const data = await encode(env);
  return `${location.origin}${location.pathname}#g=${data}.${data.length.toString(36)}z`;
}

export function readHash() {
  const m = location.hash.match(/^#g=([A-Za-z0-9_.-]+)$/);
  return m ? m[1] : null;
}

// Decode a link's game data. Also repairs older links (no end marker) whose last
// "-" or "_" characters were dropped by the messaging app.
export async function decodeLink(code) {
  const dot = code.lastIndexOf('.');
  if (dot > 0) {
    const data = code.slice(0, dot), want = parseInt(code.slice(dot + 1, -1), 36);
    const fixed = data.length < want ? data + '-'.repeat(want - data.length) : data;
    for (const cand of data.length < want ? candidates(data, want - data.length) : [fixed]) {
      try { return await decode(cand); } catch { /* try next */ }
    }
    throw new Error('damaged link');
  }
  for (const cand of [code, ...candidates(code, 1), ...candidates(code, 2)]) {
    try { return await decode(cand); } catch { /* try next */ }
  }
  throw new Error('damaged link');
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
export function get(id) { return all()[id] || null; }
export function save(game) {
  const games = all();
  games[game.id] = { ...game, updated: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(games)); } catch { /* storage full or blocked */ }
}
export function remove(id) {
  const games = all();
  delete games[id];
  try { localStorage.setItem(KEY, JSON.stringify(games)); } catch { /* ignore */ }
}
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

// How far along a copy of the game is (links are always sent at the end of a turn).
export const progress = (s) => s.turn * 2 + (s.phase === 'over' ? 1 : 0);

// Fingerprint of a game position (ignores the event log, which links trim).
export function hashState(state) {
  const { log, ...rest } = state;
  const str = JSON.stringify(rest);
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
