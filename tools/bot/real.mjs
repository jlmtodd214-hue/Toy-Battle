// Games real people played (Settings, Saved games, "Share the file"), turned into positions to learn from, as games.mjs makes them from
// practice games: node real.mjs toybox-games.txt out.bin [practice games per position]. Also prints how the people did, by bot and by board.
import fs from 'fs'; import * as E from '../../js/engine.js'; import { search } from '../../js/bot-mind.js'; import { toSim } from '../../js/bot-sim.js'; import * as Eye from '../../js/bot-eye.js';
const [,, file, out, sims = 300] = process.argv, W = Eye.SIZE + 28, rows = [], bots = {}, maps = {}; let bad = 0, resigned = 0;
for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
  if (!line.trim()) continue;
  try {
    const g = JSON.parse(line); let s = g.s; const mine = [];
    for (const a of g.a) {
      if (s.phase === 'over') break; const before = s; s = E.apply(s, a); // (first: a game from before its board changed stops here)
      const l = search(before, { budgetMs: 1e6, maxSims: +sims, plies: 1 }); if (l.length < 2) continue;
      const x = toSim(before), b = new Float32Array(W); b.set(Eye.facts(x)); b[Eye.SIZE] = l[0].q; b[Eye.SIZE + 1] = before.current === g.w ? 1 : 0;
      x.st.forEach((q, i) => { b[Eye.SIZE + 2 + i] = q ? ((q.c >> 3) === x.cur ? 1 : -1) * ((q.c & 7) + 1) : 0; }); b[W - 1] = x.cur; mine.push(b);
    }
    const r = g.b ? (bots[g.b] ??= { games: 0, peopleWon: 0 }) : null; if (r) { r.games++; if (g.w === g.h) r.peopleWon++; }
    const m = maps[g.s.mapId] ??= { games: 0 }; m.games++; m[g.r] = (m[g.r] || 0) + 1;
    if (g.r === 'resign') { resigned++; continue; } // (who gives up does not always lose the position)
    rows.push(...mine);
  } catch { bad++; }
}
const all = new Float32Array(rows.length * W); rows.forEach((r, i) => all.set(r, i * W)); fs.writeFileSync(out, Buffer.from(all.buffer));
console.log(JSON.stringify({ positions: rows.length, resigned, unreadable: bad, bots, maps }, null, 1));
