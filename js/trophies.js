// Trophies: an Elo rating. Beating someone with more of them earns more, losing to someone with fewer costs more.
// They live on this phone; in a message game each player's count from when they joined travels with the link, so both
// phones reckon with the same two numbers.
const KEY = 'tt.trophies', START = 1000, FLOOR = 100, NEW = 10; // the first games count double, to get to your level sooner
export const BOT_TROPHIES = { easy: 700, medium: 1000, hard: 1100, expert: 1250, master: 1400 }; // from how often they beat each other
const FRIEND = 32, BOT = 16;

const load = () => { try { const t = JSON.parse(localStorage.getItem(KEY)); if (Number.isInteger(t?.n)) return t; } catch { /* start again */ } return null; };
const put = (t) => { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* storage full or blocked */ } };
export const total = () => load()?.n ?? START;
export const stamp = () => { const t = load(); return [t?.n ?? START, Math.min(NEW, t?.g ?? 0)]; }; // what a link carries: trophies, and games played up to 10
export const count = () => { const t = load(); return { n: t?.n ?? START, g: t?.g ?? 0 }; };
export const restore = ({ n, g }, done = load()?.done || []) => put({ n, g, done }); // the leaderboard knew of more games than this phone, or the player came from another one
export const settled = () => load()?.done || [];
let changed = () => {};
export const onChange = (fn) => { changed = fn; };
export const show = (n) => n.toLocaleString('en-US');

const change = (mine, theirs, won, k) => Math.round(k * ((load()?.g ?? 0) < NEW ? 2 : 1) * ((won ? 1 : 0) - 1 / (1 + 10 ** ((theirs - mine) / 400)))) || 0;
// what a game against this bot would win and lose
export const stakes = (level) => (BOT_TROPHIES[level] ? { win: change(total(), BOT_TROPHIES[level], true, BOT), lose: change(total(), BOT_TROPHIES[level], false, BOT) } : null);

// A game is over: { n: trophies now, d: the change }. Each game counts once, however often it is opened.
function settle(id, d) {
  const t = load() || { n: START, g: 0, done: [] }, was = t.done.find(([x]) => x === id);
  if (was) return { n: was[1], d: was[2] };
  const n = Math.max(FLOOR, t.n + d);
  d = n - t.n; t.n = n; t.g++; t.done = [...t.done, [id, n, d]].slice(-300); put(t); changed();
  return { n, d };
}
export const settleBot = (id, stake, won) => settle(id, won ? stake.win : stake.lose);
export const settleFriend = (id, mine, theirs, won) => settle(id, change(mine[0], theirs[0], won, FRIEND));

const good = (t) => (Array.isArray(t) && Number.isInteger(t[0]) && t[0] >= 0 ? [t[0], Number.isInteger(t[1]) ? t[1] : 0] : undefined);
// Both players' trophies in a message game: `game.tr`, filled in from the link just opened. A player's count, once known, stays
// as it was when they joined. A game begun before there were trophies has none and does not count.
export function join(game, sent) {
  if (!sent) return;
  const me = game.myColor, op = me === 'red' ? 'blue' : 'red', tr = game.tr || {}, back = good(sent[me]);
  if (back && !load()) put({ n: back[0], g: back[1], done: [] }); // this phone lost its count: the friend's link still has it
  const theirs = tr[op] || good(sent[op]);
  if (theirs) game.tr = { [op]: theirs, [me]: tr[me] || back || stamp() };
}
