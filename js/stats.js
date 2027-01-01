// What this phone's player has done in games with friends, for their card on the leaderboard: kept as games end (js/trophies.js),
// and begun from the games this phone still remembers. Sent along with their row as one short text:
// games counted, wins, most trophies, win streak now, longest streak, favorite Troop, favorite map.
const KEY = 'tt.stats';
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ } };
const num = (n, most = 1e6) => (Number.isInteger(n) && n >= 0 && n <= most ? n : 0);
// whatever it was, made whole
const whole = (s) => ({ c: num(s.c), w: num(s.w), best: num(s.best), run: num(s.run), top: num(s.top), toys: Array.from({ length: 8 }, (_, t) => num(s.toys?.[t])), maps: Object.fromEntries(Object.entries(s.maps || {}).filter(([k, n]) => /^\w{1,16}$/.test(k) && num(n))) });

function add(s, won, n) { s.c++; if (won) { s.w++; s.run++; s.top = Math.max(s.top, s.run); } else s.run = 0; s.best = Math.max(s.best, n); }
// the Troops they placed in a game, and its map
function seen(s, g) {
  const mine = g.myColor[0], put = g.acts ? g.acts.filter((a) => a.id && a.node).map((a) => a.id) : Object.values(g.state.stacks || {}).flat();
  for (const id of put) if (id[0] === mine && s.toys[id[1]] !== undefined) s.toys[id[1]]++;
  s.maps[g.state.mapId] = (s.maps[g.state.mapId] || 0) + 1;
}
// done: the games that changed their trophies, [id, trophies after it, the change]
function past(now, done, games = Object.values(get('tt.msg.games') || {})) {
  const s = whole({ best: Math.max(1000, now) });
  for (const [, n, d] of done) add(s, d > 0, n);
  for (const g of games) if (g.state?.phase === 'over' && g.gain) try { seen(s, g); } catch { /* an old one */ }
  return s;
}
export function stats(now, done) { const had = get(KEY); if (had) return whole(had); const s = past(now, done); set(s); return s; }
export function count(s, won, n, game) { add(s, won, n); if (game) try { seen(s, game); } catch { /* goes without */ } set(s); }
// the player came from another phone: `s` as it was there, if its version knew
export const become = (s, now, done) => set(s ? whole(s) : past(now, done, []));
export const raw = () => get(KEY);

const most = (l) => l.reduce((a, [k, n]) => (n > a[1] ? [k, n] : a), ['', 0])[0];
export const write = (s) => [s.c, s.w, s.best, s.run, s.top, most(Object.entries(s.toys)), most(Object.entries(s.maps))].join();
export function read(text) {
  const m = /^(\d{1,6}),(\d{1,6}),(\d{1,5}),(\d{1,6}),(\d{1,6}),([0-7]?),(\w{0,16})$/.exec(text || ''); if (!m) return null;
  const [c, w, best, run, top] = m.slice(1, 6).map(Number); return { c, w: Math.min(w, c), best, run, top: Math.max(run, top), toy: m[6] === '' ? null : +m[6], map: m[7] };
}
// played on two phones: `there` is what the other one has sent since this one last sent `sent`
export function merge(s, sent, there) {
  const a = read(sent), b = read(there); if (!b) return;
  const c = Math.max(0, s.c - (a?.c ?? s.c)), w = Math.max(0, s.w - (a?.w ?? s.w));
  set({ ...s, c: b.c + c, w: b.w + w, best: Math.max(s.best, b.best), run: c ? s.run : b.run, top: Math.max(s.top, b.top) });
}
