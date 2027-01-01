// Bug reports: what a player writes goes into the game's free database (collection `bugs`, rules in firestore.rules), along with what is
// needed to find the bug: the version, the phone, how the game stood, the list of their message games and the last errors.
// Anyone can send one; only the owner's player can read them, in the game (Settings, Bug reports).
import { token, myId } from './leaders.js';

export const ROOT = 'projects/toybox-tactics/databases/(default)/documents';
export const DB = `https://firestore.googleapis.com/v1/${ROOT}`;
const OWNER = 'kQgPG1XVu5fdbnDIhguyaoah05y2'; // the same as in the rules, which are what really decides
const WAIT = 'tt.bugs', MOST = 1000, SHOT = 480000;
export const isOwner = () => myId() === OWNER;

const errors = [], note = (m) => { errors.push(`${new Date().toISOString().slice(11, 19)} ${String(m).slice(0, 300)}`); if (errors.length > 6) errors.shift(); };
addEventListener('error', (e) => note(e.error?.stack || e.message || 'error'));
addEventListener('unhandledrejection', (e) => note(e.reason?.stack || e.reason || 'rejected'));

const str = (v) => ({ stringValue: v });
export async function call(url, { method = 'POST', body } = {}) {
  const a = await token(), res = await fetch(url, { method, headers: { Authorization: `Bearer ${a.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout?.(25000) });
  const out = await res.json().catch(() => ({})); if (!res.ok) throw new Error(out.error?.message || `Error ${res.status}`);
  return out;
}
const put = ({ id, ...r }) => call(`${DB}:commit`, { body: { writes: [{ update: { name: `${ROOT}/bugs/${id}`, fields: Object.fromEntries(Object.entries(r).map(([k, v]) => [k, str(v)])) }, currentDocument: { exists: false }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] } })
  .catch((e) => { if (!/exist/i.test(e.message)) throw e; }); // (it had got there the first time)

const waiting = () => { try { return JSON.parse(localStorage.getItem(WAIT)) || []; } catch { return []; } };
const keep = (l) => { try { if (l.length) localStorage.setItem(WAIT, JSON.stringify(l)); else localStorage.removeItem(WAIT); return true; } catch { return false; } };

// Sends a report: { text, who, v, where, game, games, shot }. True when it has arrived; false when it waits on the phone for the next time.
export async function send(r) {
  const cut = (v, n) => String(v ?? '').slice(0, n);
  const out = { id: Array.from({ length: 20 }, () => Math.floor(Math.random() * 36).toString(36)).join(''), text: cut(r.text, MOST), who: cut(r.who, 16), v: cut(r.v, 12), where: cut(r.where, 80), game: r.game?.length <= 9000 ? r.game : '', games: cut(r.games, 3000),
    phone: cut(`${navigator.userAgent} | ${innerWidth}x${innerHeight}${navigator.standalone ? ' | Home Screen app' : ''}`, 400), errors: cut(errors.join('\n'), 1900), shot: cut(r.shot, SHOT) };
  try { await put(out); return true; } catch { if (!keep([...waiting(), out].slice(-5)) && !keep([...waiting(), { ...out, shot: '' }].slice(-5))) throw new Error('full'); return false; }
}
let busy = false;
export async function retry() {
  if (busy || !waiting().length || navigator.onLine === false) return; busy = true;
  try { for (const r of waiting()) { await put(r); keep(waiting().filter((x) => x.id !== r.id)); } } catch { /* next time */ } finally { busy = false; }
}
addEventListener('online', retry);

// A picture made small enough to send
export async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    for (let side = 1400, q = .75; side > 300; side *= .8, q -= .06) {
      const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); const out = c.toDataURL('image/jpeg', q); if (out.startsWith('data:image/jpeg') && out.length < SHOT) return out;
    }
    throw new Error('too big');
  } finally { URL.revokeObjectURL(url); }
}

// For the owner: the newest reports, without their pictures; a picture; and taking one away
const PARTS = ['text', 'who', 'v', 'where', 'game', 'games', 'phone', 'errors', 'at'];
export async function list() {
  const out = await call(`${DB}:runQuery`, { body: { structuredQuery: { select: { fields: PARTS.map((fieldPath) => ({ fieldPath })) }, from: [{ collectionId: 'bugs' }], orderBy: [{ field: { fieldPath: 'at' }, direction: 'DESCENDING' }], limit: 50 } } });
  return out.filter((x) => x.document).map(({ document: d }) => ({ id: d.name.split('/').pop(), ...Object.fromEntries(PARTS.map((k) => [k, d.fields[k]?.stringValue ?? d.fields[k]?.timestampValue ?? ''])) }));
}
export const shot = (id) => call(`${DB}/bugs/${id}?mask.fieldPaths=shot`, { method: 'GET' }).then((d) => { const s = d.fields?.shot?.stringValue || ''; return /^data:image\/jpeg;base64,[\w+/=]+$/.test(s) ? s : ''; });
export const remove = (id) => call(`${DB}/bugs/${id}`, { method: 'DELETE' });
