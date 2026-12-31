// A message game, live: while both players have it open, each move goes straight to the other phone, with no link to send.
// Uses the Realtime Database of the leaderboard's Firebase project (rules in database.rules.json), without Google's library.
// games/<id>: m = the newest move { c: the same data as in its link, p: how far the game is, by: which phone },
// here/<side> = when that player's phone was last heard of (0: gone), say/<side> = their newest reaction { k: which, t: when } (words of their own go with the newest move instead, behind its data: "~when~words"), next = the data of the rematch.
// Whoever has a game's link knows its id, and nobody else can find it. When any of this fails, there are still the links.
import { token } from './leaders.js';

const DB = 'https://toybox-tactics-default-rtdb.firebaseio.com/games', BEAT = 20000, GONE = 45000, NOW = { '.sv': 'timestamp' };
const ME = Math.random().toString(36).slice(2, 8).padEnd(6, '0');

async function call(path, body, { ms = 8000, keep = false } = {}) {
  const a = await token(), res = await fetch(`${DB}/${path}.json?auth=${a.token}`, { method: body === undefined ? 'GET' : 'PUT', body: body === undefined ? undefined : JSON.stringify(body), keepalive: keep, signal: keep ? undefined : AbortSignal.timeout?.(ms) });
  if (!res.ok) { const e = new Error(`Error ${res.status}`); e.status = res.status; throw e; }
  return res.json();
}
const bare = (c) => c.split('~')[0];
const refused = (e) => e.status === 401 || e.status === 403;

// Asks the friend in game `id` for a rematch. Gives back null, or the game they had already asked for themselves.
export async function rematch(id, code) {
  try { await call(`${id}/next`, code); return null; } catch (e) { return refused(e) ? call(`${id}/next`).catch(() => null) : null; }
}

// The newest move of game `id` without following it: { c, p }, or null. And puts a move there, when it is further than what is there.
export const peek = (id) => call(`${id}/m`).then((m) => m && { c: bare(m.c), p: m.p });
export const leave = (id, code, p) => call(`${id}/m`, { c: code, p, by: ME }).then(() => true, refused);

// Follows game `id` as the player on side `me`. on.move(code, p) is the newest move of the other phone, or null when there is none yet;
// on.here(yes) says whether the friend has the game open; on.next(code) is their rematch;
// on.say(k) is a reaction of theirs, just now.
export function follow(id, me, on) {
  const op = me === 'red' ? 'blue' : 'red';
  let es = null, seen = {}, here = false, ahead = 0, tries = 0, over = false, again = 0, now = '', run = 0, heard = 0, code = ''; // ahead: how far the database's clock is ahead of this phone's
  const look = () => { const yes = !!es && !!seen.here?.[op] && seen.here[op] > Date.now() + ahead - GONE; if (yes !== here) { here = yes; on.here(yes); } };
  const beat = async (v = NOW, keep = false) => { const at = await call(`${id}/here/${me}`, v, { keep }); if (at) ahead = at - Date.now(); };
  let left = null; // the goodbye on its way: "here again" waits for it, or it could arrive second
  const close = () => { run++; es?.close(); es = null; clearTimeout(again); };
  const retry = () => { close(); look(); if (!over && !document.hidden) again = setTimeout(open, Math.min(60000, 1000 * 2 ** tries++)); };
  const say = (t, what) => { if (!(t > heard)) return; heard = t; if (t > Date.now() + ahead - 8000) try { on.say(what()); } catch { /* not words */ } }; // (an old one is not said again)
  const news = (path, data) => { // what has changed: the whole of it, or one part
    const [a, b] = path.split('/').filter(Boolean), first = !a;
    if (!a) seen = data || {}; else if (!b) seen = { ...seen, [a]: data }; else if (a === 'here' || a === 'say') seen = { ...seen, [a]: { ...seen[a], [b]: data } };
    look();
    if (first || a === 'm') { const m = seen.m; if (!m) on.move(null, -1); else {
      const [c, t, said] = m.c.split('~'), same = c === code; code = c; if (first || (m.by !== ME && !same)) on.move(c, m.p);
      if (said && m.by !== ME) say(parseInt(t, 36), () => decodeURIComponent(said));
    } }
    const s = seen.say?.[op]; if (s) say(s.t, () => s.k);
    if (seen.next && seen.next !== now) { now = seen.next; on.next(now); }
  };
  async function open() {
    if (over || document.hidden) return;
    close(); const mine = run;
    try {
      await left; if (mine !== run) return;
      await beat(); if (mine !== run) return;
      const a = await token(); if (mine !== run) return;
      es = new EventSource(`${DB}/${id}.json?auth=${a.token}`);
      const get = (ev) => { tries = 0; const { path, data } = JSON.parse(ev.data); news(path, data); };
      es.addEventListener('put', get);
      es.addEventListener('patch', (ev) => { const { path, data } = JSON.parse(ev.data); for (const k in data) news(`${path}/${k}`, data[k]); });
      for (const k of ['error', 'cancel', 'auth_revoked']) es.addEventListener(k, () => { if (mine === run) retry(); });
    } catch (e) { if (mine === run && !refused(e) && e.status !== 404) retry(); } // (refused, or no such database: not switched on)
  }
  const ticks = [setInterval(() => { if (es) beat().catch(() => {}); }, BEAT), setInterval(look, 3000)];
  const bye = () => { if (es) left = Promise.race([beat(0, true).catch(() => {}), new Promise((r) => setTimeout(r, 3000))]); close(); look(); };
  const seenAgain = () => { if (document.hidden) bye(); else { tries = 0; open(); } }, back = () => { tries = 0; open(); };
  document.addEventListener('visibilitychange', seenAgain); addEventListener('pagehide', bye); addEventListener('pageshow', back); addEventListener('online', back);
  open();
  return {
    // Puts a move there. True once it is; false when it could not be, or when the game had already gone on without it (on.move tells).
    async put(code, p) {
      for (let n = 0; n < 2; n++) {
        try { await call(`${id}/m`, { c: code, p, by: ME }, { ms: 4000 }); return true; } catch (e) {
          if (!refused(e)) continue;
          const m = await call(`${id}/m`).catch(() => null); if (m && !over) on.move(bare(m.c), m.p);
          return false;
        }
      }
      return false;
    },
    async say(k) {
      if (typeof k !== 'string') return call(`${id}/say/${me}`, { k, t: NOW }, { ms: 5000 }).then(() => true, () => false);
      for (let n = 0; n < 3; n++) { // (refused: a move has just been made, and is on its way here)
        const { m } = seen; if (!m) return false;
        try { await call(`${id}/m`, { c: `${bare(m.c)}~${Math.round(Date.now() + ahead).toString(36)}~${encodeURIComponent(k).replace(/~/g, '%7E')}`, p: m.p, by: ME }, { ms: 5000 }); return true; } catch (e) { if (!refused(e)) return false; }
        await new Promise((r) => setTimeout(r, 400));
      }
      return false;
    },
    stop() { if (over) return; over = true; ticks.forEach(clearInterval); bye(); document.removeEventListener('visibilitychange', seenAgain); removeEventListener('pagehide', bye); removeEventListener('pageshow', back); removeEventListener('online', back); },
  };
}
