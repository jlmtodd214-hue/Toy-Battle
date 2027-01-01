// "Move your player": a private link that holds this phone's player: name, avatar, trophies, games won against each friend,
// and the key to their row on the leaderboard. Whoever opens it plays as them, here and there (js/leaders.js keeps the two in step).
import * as Leaders from './leaders.js';
import * as Trophies from './trophies.js';
import * as Stats from './stats.js';
import { encode, decode } from './msg.js';

const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const WINS = 'tt.msg.wins', num = (n) => Number.isInteger(n) && n >= 0;

// Letters and digits only, with its length first, so that nothing stuck on behind it matters (as in js/msg.js)
export async function make() {
  const key = await Leaders.key(), p = Leaders.player(), wins = Object.entries(get(WINS) || {}).slice(-20);
  const data = (await encode({ p: [p.name, p.pic, p.on === false ? 0 : 1], t: Trophies.count(), d: Trophies.settled().slice(-20), w: wins.map(([k, r]) => [k, r.me, r.them]), k: key, s: Stats.raw() })).replace(/[-_Q]/g, (c) => `Q${'-_Q'.indexOf(c)}`);
  return `${new URL('./', location.href.split(/[?#]/)[0])}#P${data.length.toString(36).padStart(3, '0')}${data}`;
}
export const isMove = (text) => /#P[0-9a-z]{3}\w/.test(text);
// { name, pic, ... } from a link, or null when it is not one, or not all of it
export async function read(text) {
  const m = text.match(/#P([0-9a-z]{3})([A-Za-z0-9]+)/), n = m && parseInt(m[1], 36);
  if (!m || m[2].length < n) return null;
  try {
    const { p, t, d, w, k, s } = await decode(m[2].slice(0, n).replace(/Q([012])/g, (_, i) => '-_Q'[i]));
    const name = String(p[0]).trim().slice(0, 16);
    return name && num(p[1]) && num(t.n) && num(t.g) ? { name, pic: p[1], on: !!p[2], n: t.n, g: t.g, done: d || [], wins: w || [], key: k, stats: s } : null;
  } catch { return null; }
}
// Become that player. Throws, with nothing changed, when the leaderboard cannot be reached.
export async function take(m) {
  await Leaders.become(m);
  Trophies.restore({ n: m.n, g: m.g }, m.done); Stats.become(m.stats, m.n, m.done);
  const wins = get(WINS) || {}, ids = m.done.map(([id]) => id); // (games already counted there are not counted again here)
  for (const [k, me, them] of m.wins) wins[k] = { me, them, ids };
  set(WINS, wins); set('tt.myname', m.name);
  await Leaders.sync().catch(() => {});
}
