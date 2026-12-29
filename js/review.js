// A finished game against the bot, gone through turn by turn: how good each move was, why, and what was better.
import * as E from './engine.js';
import { GameView } from './game.js';
import { TROOPS, badgeHTML, cardArtSrc, paintedSrc } from './troops.js';
import { change, calm } from './moves.js';
import { sfx } from './sfx.js';
import { turnsOf, weigh, unpack } from './review-mind.js';
import { toAction } from './bot-mind.js';
import { CLASSES, classOf, accuracy, explain, told } from './review-words.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const name = (t) => TROOPS[t].name, mark = (cls) => `<i class="rv-mark ${cls}">${CLASSES[cls][1]}</i>`;
const arrow = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 4L7 12L15 20' : 'M9 4L17 12L9 20'}" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// Weighs every choice of the game, a few at a time in workers. Resolves to a list of answers; stop() ends it.
function weighAll(steps, tell) {
  let halt, next = 0, done = 0, stopped = false; const out = new Array(steps.length), crew = [];
  const all = new Promise((finish) => {
    const got = (i, r) => { if (stopped) return; out[i] = r; tell(++done / steps.length); if (done === steps.length) { stop(); finish(out); } };
    const alone = async () => { while (next < steps.length && !stopped) { const i = next++; await new Promise((r) => setTimeout(r, 20)); let r = null; try { r = weigh(steps[i].s, steps[i].action, { first: 120, then: 140 }); } catch { /* left out */ } got(i, r); } };
    const stop = () => { stopped = true; crew.forEach((w) => w.terminate()); };
    halt = stop;
    try {
      for (let k = 0; k < Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 3) - 1)); k++) {
        const w = new Worker(new URL('./review-worker.js', import.meta.url), { type: 'module' }); let now = -1; crew.push(w);
        const feed = () => { if (next < steps.length && !stopped) { now = next++; w.postMessage({ id: now, s: steps[now].s, action: steps[now].action }); } else now = -1; };
        w.onmessage = ({ data }) => { got(data.id, data.out); feed(); };
        w.onerror = () => { w.terminate(); if (now >= 0) { const i = now; now = -1; let r = null; try { r = weigh(steps[i].s, steps[i].action, { first: 120, then: 140 }); } catch { /* left out */ } got(i, r); } if (!stopped) alone(); };
        feed();
      }
    } catch { alone(); }
  });
  return { all, stop: () => halt?.() };
}

export function openReview(root, g, { save, close }) {
  const human = g.human, bot = E.other(human), turns = turnsOf(g.start, g.acts), steps = turns.flatMap((t) => t.steps);
  const view = new GameView(root, { state: g.state, names: g.names, mode: 'bot', face: g.face, myColor: human }), $ = (q) => root.querySelector(q);
  let at = 0, run = 0, better = false, job = null, only = false, graded = false; // only: from one of your mistakes to the next
  view.dismissedOver = true; view.shown = g.start; let marks = []; view.highlights = () => marks;
  $('.game').classList.add('reviewing');
  const panel = document.createElement('section'); panel.className = 'rv'; $('.hand-area').append(panel);
  const cover = document.createElement('div'); cover.className = 'rv-cover'; $('.game').append(cover);
  const draw = (s, placed) => { view.shown = s; view.fresh = placed || new Set(); view.render(); };

  // ---- the numbers
  const judge = (answers) => {
    steps.forEach((x, i) => { const r = answers[i]; Object.assign(x, r || { qBest: .5, qPlayed: .5, best: null, blank: true }); x.did = r ? unpack(x.s, r.played) : null; });
    turns.forEach((t, i) => {
      const known = t.steps.filter((x) => !x.blank), loss = (x) => Math.max(0, x.qBest - x.qPlayed); if (!known.length) { t.steps[0].did = {}; t.loss = 0; t.blank = true; }
      t.loss = known.reduce((a, x) => a + loss(x), 0); const w = known.reduce((a, x) => (!a || loss(x) > loss(a) ? x : a), null);
      if (w) { const act = toAction(w.s, w.best); t.worst = { s: w.s, did: w.did, best: unpack(w.s, w.best), alt: E.apply(w.s, act) }; }
      t.cls = classOf(t); const n = turns[i + 1]; t.next = !n ? 0 : n.after.reason === 'hq' ? 'hq' : n.after.players[n.color].medals - n.before.players[n.color].medals;
      const q = t.steps[0].qBest; t.from = t.color === human ? q : 1 - q; t.to = t.after.phase === 'over' ? (t.after.winner === human ? 1 : 0) : null;
    });
    // your chance after a turn is what it is when the next one of yours begins (after your own: what the move itself was worth)
    turns.forEach((t, i) => { if (t.to === null) t.to = t.color === human ? Math.max(0, t.from - t.loss) : turns[i + 1]?.from ?? t.from; });
  };

  const bads = () => turns.flatMap((t, i) => (t.color === human && !t.blank && ['inaccuracy', 'mistake', 'blunder'].includes(t.cls) ? [i + 1] : []));
  const near = (d) => (only ? (d > 0 ? bads().find((i) => i > at) : bads().findLast((i) => i < at)) : at + d >= 0 && at + d <= turns.length ? at + d : undefined);

  // ---- the first page
  const face = (c) => (c === human ? `<b>You</b>` : '<b>Bot</b>');
  const graph = () => {
    const W = 300, H = 74, p = [turns[0].from, ...turns.map((t) => t.to)], x = (i) => (i / (p.length - 1)) * W, y = (v) => H - 3 - v * (H - 6), line = p.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L');
    return `<svg class="rv-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="Your chance to win through the game"><rect width="${W}" height="${H}" rx="7"/><path class="area" d="M0 ${H}L${line}L${W} ${H}Z"/><path class="half" d="M0 ${H / 2}H${W}"/><path class="line" d="M${line}"/>${turns.map((t, i) => (['mistake', 'blunder', 'great'].includes(t.cls) && !t.blank ? `<circle class="${t.cls}" cx="${x(i + 1).toFixed(1)}" cy="${y(t.to).toFixed(1)}" r="4.500"/>` : '')).join('')}</svg>`;
  };
  const summary = () => {
    const by = (c) => turns.filter((t) => t.color === c && !t.blank), mine = by(human), theirs = by(bot), n = (l, k) => l.filter((t) => t.cls === k).length, worst = bads();
    cover.innerHTML = `<div class="overlay rv-first"><div class="panel ${human}"><h2>Game review</h2>
      <div class="rv-acc">${[[human, mine], [bot, theirs]].map(([c, l]) => `<div class="${c}">${face(c)}<strong>${accuracy(l) ?? '–'}</strong><small>accuracy</small></div>`).join('')}</div>
      <div><small class="rv-cap">Your chance to win</small>${graph()}</div>
      <table class="rv-table"><tbody>${Object.keys(CLASSES).map((k) => `<tr><td>${n(mine, k)}</td><th>${mark(k)}${CLASSES[k][0]}</th><td>${n(theirs, k)}</td></tr>`).join('')}</tbody></table>
      <button class="btn go big" data-rv="start">Go through the game</button>
      <div class="row">${worst.length ? `<button class="btn" data-rv="worst">My mistakes</button>` : ''}<button class="btn ghosty" data-rv="close">Back</button></div></div></div>`;
  };
  const waiting = (p) => { cover.innerHTML ||= `<div class="overlay rv-first"><div class="panel ${human}"><h2>Game review</h2><p>The bot is thinking over every move…</p><div class="rv-load"><i></i></div><div class="row"><button class="btn ghosty" data-rv="close">Cancel</button></div></div></div>`; const bar = cover.querySelector('.rv-load i'); if (bar) bar.style.transform = `scaleX(${p})`; };

  // ---- a turn
  const spot = (t) => t.steps.map((x) => x.did?.node).find(Boolean);
  const badge = (node, cls) => {
    view.$('.bl-fx .rv-pin')?.remove(); const hit = node && view.$(`.bl-dyn .hit[data-node="${node}"]`); if (!hit) return;
    const a = hit.getBoundingClientRect(), box = view.$('.board-holder').getBoundingClientRect(), pin = document.createElement('div');
    pin.className = 'rv-pin'; pin.innerHTML = mark(cls); pin.style.left = `${a.right - box.x - 4}px`; pin.style.top = `${a.bottom - box.y - a.height * .34}px`; view.$('.bl-fx').append(pin);
  };
  const hand = (t) => {
    const s = better && t.worst ? t.worst.s : t.before, did = new Set(better ? [] : t.steps.filter((x) => x.action.id && x.did?.t !== undefined && x.did.node).map((x) => x.action.id)); let want = better && t.worst.best.node && t.worst.best.t !== undefined ? t.worst.best.t : -1;
    return `<div class="rv-hand" aria-label="${t.color === human ? 'Your' : "The bot's"} hand">${s.players[t.color].rack.map((id) => { const k = E.typeOf(id), lit = did.has(id) || k === want; if (k === want) want = -1; return `<div class="rv-card ${t.color}${lit ? (better ? ' want' : ' did') : ''}"><b>${badgeHTML(k)}</b><img src="${paintedSrc(k, t.color) || cardArtSrc(k, t.color)}" alt="${esc(name(k))}"></div>`; }).join('') || '<small>No cards in hand</small>'}${(better ? t.worst.best.draw : t.steps[0].did?.draw) ? `<div class="rv-card plus ${t.color} ${better ? 'want' : 'did'}">+${Math.min(2, 8 - s.players[t.color].rack.length)}</div>` : ''}</div>`;
  };
  const tell = () => {
    const t = turns[at - 1], q = t ? (better ? (t.color === human ? t.from : 1 - t.steps[0].qBest) : t.to) : turns[0].from, pct = Math.round(q * 100);
    const e = !t ? { title: 'The game begins', text: `${g.start.current === human ? 'You go' : 'The bot goes'} first. Tap the arrow to go through it move by move.` } : t.blank ? { title: 'This move', text: 'This one could not be worked out.' } : better ? { title: `Better: ${told(t.worst.s, t.worst.best, name)}`, text: explain(t, human, name).text } : explain(t, human, name);
    const can = t && !t.blank && t.loss >= .02;
    panel.innerHTML = `<div class="rv-bar" role="img" aria-label="Your chance to win: ${pct}%"><i style="transform:scaleX(${q.toFixed(3)})"></i><b>You ${pct}%</b><b>Bot ${100 - pct}%</b></div>
      <div class="rv-say">${t && !t.blank ? mark(better ? 'best' : t.cls) : ''}<div><h3>${t && !better && !t.blank ? `<em class="${t.cls}">${CLASSES[t.cls][0]}${only ? ` · ${bads().indexOf(at) + 1} of ${bads().length}` : ''}</em>` : ''}${esc(e.title)}</h3><p>${esc(e.text)}</p></div></div>
      ${t ? hand(t) : ''}
      <div class="rv-ticks">${turns.map((x, i) => `<button data-at="${i + 1}" class="${x.cls}${x.color === human ? '' : ' foe'}${i + 1 === at ? ' now' : ''}" aria-label="Move ${i + 1}"></button>`).join('')}</div>
      <div class="rv-nav"><button class="btn ghosty" data-rv="list" aria-label="Back to the summary">Summary</button>
        <button class="btn arrow" data-rv="prev" aria-label="Previous move" ${near(-1) !== undefined ? '' : 'disabled'}>${arrow(-1)}</button><button class="btn go arrow" data-rv="next" aria-label="Next move" ${near(1) !== undefined ? '' : 'disabled'}>${arrow(1)}</button>
        <button class="btn" data-rv="better" ${can ? '' : 'disabled'}>${better ? 'Real move' : 'Better move'}</button></div>`;
  };
  const go = async (to, play = false) => {
    const me = ++run; at = Math.max(0, Math.min(turns.length, to)); better = false; marks = []; view.ghost = null; view.$('.bl-fx .rv-pin')?.remove(); view.$('.toast-layer').replaceChildren();
    const t = turns[at - 1]; tell(); if (!t) return draw(g.start);
    draw(t.before);
    if (play && !calm()) for (const [i, x] of t.steps.entries()) {
      if (x.action.skip || x.action.first) continue;
      if (i) { await new Promise((r) => setTimeout(r, 850)); if (me !== run || !root.isConnected) return; }
      change(view, x.events, view.shown, x.after, (placed) => draw(x.after, placed));
    }
    if (!play || calm()) draw(t.after); if (view.shown !== t.after) draw(t.after);
    if (play && !calm()) { await new Promise((r) => setTimeout(r, 420)); if (me !== run || !root.isConnected) return; }
    if (!t.blank) badge(spot(t), t.cls);
  };
  const showBetter = () => {
    const t = turns[at - 1]; if (!t?.worst) return; run++; better = !better; view.$('.bl-fx .rv-pin')?.remove(); if (!better) { marks = []; view.ghost = null; tell(); draw(t.after); return badge(spot(t), t.cls); }
    const { s, best } = t.worst; marks = []; view.ghost = null;
    if (best.node && best.t !== undefined) { view.ghost = { id: s.players[t.color].rack.find((id) => E.typeOf(id) === best.t), node: best.node }; marks = [[best.node, 'place']]; }
    else if (best.dest) marks = [[best.node, 'target'], [best.dest, 'dest']]; else if (best.node) marks = [[best.node, s.pending?.kind === 'retreat' ? 'own' : 'target']];
    tell(); draw(s); if (best.node) badge(best.dest || best.node, 'best');
  };

  $('.game').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-rv], [data-at]'); if (!b) { ev.stopPropagation(); if (ev.target.closest('[data-act=menu]') && graded) { run++; summary(); } return; }
    ev.stopPropagation(); if (b.disabled) return; sfx('tap');
    if (b.dataset.at) { only = false; return go(+b.dataset.at); }
    switch (b.dataset.rv) {
      case 'start': cover.innerHTML = ''; only = false; return go(at);
      case 'worst': cover.innerHTML = ''; only = true; return go(bads()[0], true);
      case 'list': run++; return summary();
      case 'close': job?.stop(); return close();
      case 'prev': return go(near(-1));
      case 'next': return go(near(1), true);
      case 'better': return showBetter();
    }
  }, true);
  const end = view.destroy.bind(view); view.destroy = () => { run++; job?.stop(); end(); };
  draw(g.start);
  const ready = (answers) => { graded = true; judge(answers); tell(); summary(); };
  if (g.review?.length === steps.length) ready(g.review);
  else { waiting(0); job = weighAll(steps, waiting); job.all.then((l) => { if (!root.isConnected) return; if (l.every(Boolean)) { g.review = l; save(); } ready(l); }); }
  return view;
}
