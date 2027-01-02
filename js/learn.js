// Finished games with friends and with the bots, kept for the bots and the Coach to learn from: the deal and every move, with no names, in the game's
// free database (collection `plays`, rules in firestore.rules). Only the owner's player can read them (Settings, Saved games).
// Nothing is kept of a game when either of its players has switched this off: their links say so (`quiet`, js/msg.js).
// A game with a bot also says which bot (`b`, and for the Coach how strong it was) and which side was the person (`h`).
import * as E from './engine.js';
import * as Msg from './msg.js';
import { call, DB, ROOT } from './bug.js';

const DONE = 'tt.learn.sent', WAIT = 'tt.learn.bots', MOST = 20000;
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
const waiting = () => { try { return JSON.parse(localStorage.getItem(WAIT)) || []; } catch { return []; } };
const send = (name, map, game) => call(`${DB}:commit`, { body: { writes: [{ update: { name: `${ROOT}/plays/${name}`, fields: { map: { stringValue: map }, game: { stringValue: game } } }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }] }] } });
// A game with a bot is over. The phone holds only the latest one, so it waits in a list of its own until it has been sent (not one given up at once).
export function keepBot(g) {
  if (g.kept || g.state.phase !== 'over') return; g.kept = true; if (Msg.quiet() || (g.state.reason === 'resign' && g.acts?.length < 12)) return;
  const text = story(g); if (!text) return; const game = JSON.stringify({ ...JSON.parse(text), b: g.level === 'coach' ? `coach-${g.strength}` : g.level, h: g.human }); if (game.length > MOST) return;
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try { localStorage.setItem(WAIT, JSON.stringify([...waiting(), { id, map: g.state.mapId, game }].slice(-20))); } catch { return; } setTimeout(gather, 1500);
}
let busy = false, again = false;
export async function gather() {
  if (Msg.quiet()) localStorage.removeItem(WAIT); // (switched off: nor those not sent yet)
  if (busy) { again = true; return; } if (Msg.quiet() || navigator.onLine === false) return; busy = true;
  try {
    for (const g of Object.values(Msg.all())) {
      if (g.state?.phase !== 'over' || g.quiet || !g.start || sent().includes(g.id)) continue;
      const game = story(g);
      if (game) await send(await hidden(g.id), g.state.mapId, game);
      localStorage.setItem(DONE, JSON.stringify([...sent(), g.id].slice(-300)));
    }
    for (const { id, map, game } of waiting()) { await send(id, map, game); localStorage.setItem(WAIT, JSON.stringify(waiting().filter((x) => x.id !== id))); }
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
