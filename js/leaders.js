// The live leaderboard: one row per player who joined, kept in the game's free Firebase database (rules in firestore.rules).
// Talks to it directly, without Google's library. Nobody signs in: a phone gets its own nameless account when its player joins.
import * as Trophies from './trophies.js';
import * as Stats from './stats.js';
import { LAST } from './avatar.js';

const KEY = 'AIzaSyCoROS2vOZjJ3fG3TPa5uOV4ptjVjQM8E4'; // public by design; what may be written is decided by the rules
const ROOT = 'projects/toybox-tactics/databases/(default)/documents', DB = `https://firestore.googleapis.com/v1/${ROOT}`;
export const SHOWN = 50;

const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* storage full or blocked */ } };
export const player = () => get('tt.player'); // { name, pic, on, sent, two }: this phone's player, once made. two: played on another phone as well (js/carry.js). on: false = not on the leaderboard; sent: their row there, as last sent
export const me = () => { const p = player(); return p && p.on !== false ? p : null; };
export const myId = () => get('tt.account')?.id;

async function call(url, body, { method = 'POST', auth, form } = {}) {
  const res = await fetch(url, { method, headers: { ...(body ? { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' } : {}), ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    body: body ? (form ? new URLSearchParams(body) : JSON.stringify(body)) : undefined, signal: AbortSignal.timeout?.(12000) });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(out.error?.message || `Error ${res.status}`); e.status = res.status; throw e; }
  return out;
}

let asking = null; // (asked for twice at once, by the leaderboard and a live game: still one account)
export const token = () => (asking ||= account().finally(() => { asking = null; }));
async function account() {
  let a = get('tt.account');
  if (a && a.until > Date.now() + 60000) return a;
  const t = a && await call(`https://securetoken.googleapis.com/v1/token?key=${KEY}`, { grant_type: 'refresh_token', refresh_token: a.refresh }, { form: true })
    .catch((e) => { if (e.status === 400) return null; throw e; }); // (that account is gone: make a new one)
  if (t) {
    a = { id: t.user_id, refresh: t.refresh_token, token: t.id_token, until: Date.now() + 1000 * t.expires_in };
  } else {
    const t = await call(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${KEY}`, { returnSecureToken: true });
    a = { id: t.localId, refresh: t.refreshToken, token: t.idToken, until: Date.now() + 1000 * t.expiresIn };
  }
  set('tt.account', a);
  return a;
}

const row = (d) => { const f = d.fields || {}; return { id: d.name.split('/').pop(), name: String(f.name?.stringValue || '?'), pic: Math.min(LAST, Math.max(0, +f.pic?.integerValue || 0)), n: +f.n?.integerValue || 0, g: +f.g?.integerValue || 0, s: String(f.s?.stringValue || '') }; };
const did = () => Stats.write(Trophies.stats());
const write = (a, { name, pic, n, g, s }) => call(`${DB}:commit`, { writes: [{ update: { name: `${ROOT}/players/${a.id}`, fields: { name: { stringValue: name }, pic: { integerValue: `${pic}` }, n: { integerValue: `${n}` }, g: { integerValue: `${g}` }, ...(s ? { s: { stringValue: s } } : {}) } },
  updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] }, { auth: a.token });

// Sends this phone's row, if anything in it changed since the last time. One at a time; what fails is sent the next time.
let busy = null, again = false, top = null; // top: the list as last loaded { at, rows }
export function sync() {
  if (busy) { again = true; return busy; }
  busy = send().finally(() => { busy = null; if (again) { again = false; sync().catch(() => {}); } });
  return busy;
}
async function send() {
  const p = player();
  if (!p) return;
  if (p.on === false) { // taken off the leaderboard: take their row away
    if (!p.sent) return;
    const a = await token();
    await call(`${DB}/players/${a.id}`, null, { method: 'DELETE', auth: a.token });
    top = null;
    set('tt.player', { ...player(), sent: undefined });
    return;
  }
  let c = Trophies.count();
  const what = () => JSON.stringify([p.name, p.pic, c.n, c.g, did()]);
  if (p.two && p.sent) { // the other phone may have played since: add what is new here to what is there
    const [name, pic, n, g, s] = JSON.parse(p.sent), there = await call(`${DB}/players/${myId()}`, null, { method: 'GET' }).then(row, (x) => { if (x.status === 404) return null; throw x; });
    if (there && (there.name !== name || there.pic !== pic || there.n !== n || there.g !== g)) {
      const now = player();
      if (now.sent !== p.sent || now.name !== p.name || now.pic !== p.pic) { again = true; return; } // changed while asking: look again
      c = Trophies.count(); // (a game may have ended meanwhile)
      c = { n: Math.max(100, there.n + c.n - n), g: there.g + Math.max(0, c.g - g) };
      if (there.s && there.s !== s) Stats.merge(Trophies.stats(), s, there.s);
      if (p.name === name) p.name = there.name;
      if (p.pic === pic) p.pic = there.pic;
      Trophies.restore(c); set('tt.myname', p.name);
      set('tt.player', { ...now, name: p.name, pic: p.pic, sent: JSON.stringify([there.name, there.pic, there.n, there.g, there.s]) });
      p.sent = JSON.stringify([there.name, there.pic, there.n, there.g, there.s]); top = null; moved();
    }
  }
  if (p.sent === what()) return;
  const a = await token();
  let bare = false; // (the row goes without the rest when the rules do not know of it yet)
  const put = (r) => write(a, { ...r, s: did() }).catch((e) => { if (e.status !== 403) throw e; return write(a, { ...r, s: '' }).then(() => { bare = true; }); });
  try { await put({ ...p, ...c }); } catch (e) {
    if (e.status !== 403) throw e;
    // refused: this phone and the leaderboard disagree. The one that has seen more games is right.
    const had = await call(`${DB}/players/${a.id}`, null, { method: 'GET' }).then(row, (x) => { if (x.status === 404) return null; throw x; });
    if (had && had.g > c.g) { Trophies.restore(had); c = Trophies.count(); } else if (had) c = { g: Math.min(c.g, had.g + 100), n: Math.min(c.n, had.n + 64 * Math.min(100, c.g - had.g)) }; else c = { g: c.g, n: Math.min(c.n, 1000 + 64 * c.g) };
    await put({ ...p, ...c });
  }
  const now = player();
  if (now) set('tt.player', { ...now, sent: bare ? JSON.stringify([p.name, p.pic, c.n, c.g, '']) : what() }); // (a name changed meanwhile does not match this, so it is sent too)
  top = null;
}
Trophies.onChange(() => sync().catch(() => {}));
addEventListener('online', () => sync().catch(() => {}));
document.addEventListener('visibilitychange', () => { if (!document.hidden && player()?.two) sync().catch(() => {}); });
let moved = () => {};
export const onMoved = (fn) => { moved = fn; }; // the other phone's news has come in

// For moving to another phone: the key to this player's row, or null when they have none
export async function key() {
  if (!me()) return null;
  await sync();
  const a = await token();
  set('tt.player', { ...player(), two: true });
  return a.refresh;
}
// This phone becomes the player from a link, and gives up the row of the one it had
export async function become({ name, pic, on, n, g, key: refresh }) {
  while (busy) await busy.catch(() => {});
  let a = null;
  if (refresh) {
    const t = await call(`https://securetoken.googleapis.com/v1/token?key=${KEY}`, { grant_type: 'refresh_token', refresh_token: refresh }, { form: true }).catch((e) => { if (e.status === 400) return null; throw e; });
    if (t) a = { id: t.user_id, refresh: t.refresh_token, token: t.id_token, until: Date.now() + 1000 * t.expires_in };
  }
  if (player()?.sent && myId() !== a?.id) { const old = await token(); await call(`${DB}/players/${old.id}`, null, { method: 'DELETE', auth: old.token }); }
  set('tt.account', a);
  set('tt.player', { name, pic, on, two: !!a, sent: a && on ? JSON.stringify([name, pic, n, g]) : undefined });
  top = null;
}

// Make this phone's player, or change them. The leaderboard hears of it when it can.
export async function save({ name, pic, on }) {
  set('tt.player', { ...player(), name, pic, on });
  while (busy) await busy.catch(() => {});
  await sync();
}

// The best players, and where this phone's player stands if that is further down
export async function load(once) {
  await sync().catch(() => {}); // the list still shows without it
  if (!top || Date.now() - top.at > 30000) {
    const out = await call(`${DB}:runQuery`, { structuredQuery: { from: [{ collectionId: 'players' }], orderBy: [{ field: { fieldPath: 'n' }, direction: 'DESCENDING' }], limit: SHOWN } });
    top = { at: Date.now(), rows: out.filter((x) => x.document).map((x) => row(x.document)) };
  }
  const id = me() && myId(), rows = top.rows.map((r) => ({ ...r, me: r.id === id }));
  rows.forEach((r, i) => { r.rank = i && rows[i - 1].n === r.n ? rows[i - 1].rank : i + 1; }); // the same trophies, the same place
  if (!once && me()?.sent && rows.length < SHOWN && !rows.some((r) => r.me)) { // their row was deleted from the database: put it back
    set('tt.player', { ...player(), sent: undefined }); top = null;
    return load(true);
  }
  let mine = null;
  if (me()?.sent && !rows.some((r) => r.me)) {
    const n = Trophies.total();
    const out = await call(`${DB}:runAggregationQuery`, { structuredAggregationQuery: { structuredQuery: { from: [{ collectionId: 'players' }], where: { fieldFilter: { field: { fieldPath: 'n' }, op: 'GREATER_THAN', value: { integerValue: `${n}` } } } }, aggregations: [{ alias: 'c', count: {} }] } });
    mine = { ...me(), n, g: Trophies.count().g, me: true, rank: 1 + (+out[0]?.result?.aggregateFields?.c?.integerValue || 0) };
  }
  return { rows, mine };
}
