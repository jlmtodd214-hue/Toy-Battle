// Finished games with friends, kept for the bots and the Coach to learn from: the deal and every move, with no names, in the game's
// free database (collection `plays`, rules in firestore.rules). Only the owner's player can read them (Settings, Saved games).
// Nothing is kept of a game when either of its players has switched this off: their links say so (`quiet`, js/msg.js).
import * as E from './engine.js';
import * as Msg from './msg.js';
import { call, DB, ROOT } from './bug.js';

const DONE = 'tt.learn.sent', MOST = 20000;
const sent = () => { try { return JSON.parse(localStorage.getItem(DONE)) || []; } catch { return []; } };
// the same on both phones, and no way back to the game it was
const hidden = async (id) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`play ${id}`)))].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');

// A game from its first deal to its end as text, or null when this phone did not see all of it
export function story(g) {
  const { start, acts, state } = g; if (state?.phase !== 'over' || start?.turn !== 1 || !acts?.length) return null;
  try {
    let s = start; for (const a of acts) s = E.apply(s, a);
    if (state.reason !== 'resign' && (s.phase !== 'over' || s.winner !== state.winner)) return null;
    const out = JSON.stringify({ v: 2, s: start, a: acts, w: state.winner, r: state.reason }); return out.length <= MOST ? out : null;
  } catch { return null; }
}
let busy = false, again = false;
export async function gather() {
  if (busy) { again = true; return; } if (Msg.quiet() || navigator.onLine === false) return; busy = true;
  try {
    for (const g of Object.values(Msg.all())) {
      if (g.state?.phase !== 'over' || g.quiet || !g.start || sent().includes(g.id)) continue;
      const game = story(g);
      if (game) await call(`${DB}:commit`, { body: { writes: [{ update: { name: `${ROOT}/plays/${await hidden(g.id)}`, fields: { map: { stringValue: g.state.mapId }, game: { stringValue: game } } }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] } });
      localStorage.setItem(DONE, JSON.stringify([...sent(), g.id].slice(-300)));
    }
  } catch { /* the next time */ } finally { busy = false; if (again) { again = false; gather(); } }
}
Msg.whenOver(() => setTimeout(gather, 1500)); // (after the end of the game has been shown)
addEventListener('online', gather);

// For the owner: every game saved so far, oldest first
export async function saved() {
  const out = []; let from = null;
  for (;;) {
    const got = (await call(`${DB}:runQuery`, { body: { structuredQuery: { from: [{ collectionId: 'plays' }], orderBy: [{ field: { fieldPath: 'at' } }, { field: { fieldPath: '__name__' } }], limit: 200, ...(from ? { startAt: { values: [{ timestampValue: from.fields.at.timestampValue }, { referenceValue: from.name }], before: false } } : {}) } } })).filter((x) => x.document).map((x) => x.document);
    out.push(...got); if (got.length < 200) break; from = got.at(-1);
  }
  return out.map((d) => ({ at: d.fields.at.timestampValue, map: d.fields.map.stringValue, game: d.fields.game.stringValue }));
}
