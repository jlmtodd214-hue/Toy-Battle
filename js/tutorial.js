// The tutorial: the Coach teaches the game by playing a short one with you on Castle Field. The game is a real one, only that
// both hands and all of its moves are fixed: at each step just the move being taught can be made, and an arrow shows where.
import * as E from './engine.js';
import { GameView } from './game.js';
import { LESSON, opening, ME } from './lesson.js';
import { calm, BLAST } from './moves.js';
import { sfx } from './sfx.js';

const ARROW = '<svg viewBox="0 0 48 56" aria-hidden="true"><path d="M16 4h16q3 0 3 3v20h7q5 0 2 4L27 51q-3 4-6 0L4 31q-3-4 2-4h7V7q0-3 3-3z" fill="#ffd23f" stroke="#5a2a04" stroke-width="3.4" stroke-linejoin="round"/><path d="M18 8.500h5v23h-5z" fill="#fff6c4" opacity=".8"/></svg>';

// o: what the board needs (names, colours, avatars, face); onMenu(view), onLeave(); done: the buttons at the end, [[label, action, class]]; onDone(): it was played to its end
export function openTutorial(root, { done, onDone, onLeave, ...o }) {
  const steps = LESSON(), own = steps.filter((x) => !x.foe).length; let at = 0, busy = false, read = false, taught = false, view = null;
  const now = () => steps[at];
  // which step of yours this is, and what may be done in it just now
  const extra = () => view.s.pending?.kind === 'extra';
  const want = () => { const x = now(); return busy || !x?.put ? null : extra() ? x.more : x.put; };

  const guide = {
    // may this be tapped? A wrong tap only makes the arrow jump.
    may(what, v) {
      const x = now(), w = want();
      const ok = what === 'card' ? w?.[0] === v && !(view.s.pending && !extra()) : what === 'node' ? w?.[1] === v && !!view.sel : !busy && !!x?.draw;
      if (!ok) { const a = view.$('.tut-arrow svg'); if (a && !calm()) a.animate([{ scale: 1 }, { scale: 1.35 }, { scale: .95 }, { scale: 1 }], 340); }
      return ok;
    },
    acting: () => !busy && !!(now()?.put || now()?.draw),
    only: (t, nodes) => { const w = want(); return w && E.typeOf(w[0]) === t ? nodes.filter((n) => n === w[1]) : []; },
    marks: () => (busy ? [] : (now()?.marks || []).map((n) => [n, 'place'])),
    // the words for what is on the board, asked for before each drawing of it
    tell(v) {
      view = v;
      const x = now(), s = view.s; view.say = null; if (busy || !x || x.foe || view.flying || s.phase === 'over') return;
      const step = steps.slice(0, at + 1).filter((y) => !y.foe).length;
      const say = (w, btn = '') => { view.say = { title: w[0], text: w[1], btns: btn ? [['guide-next', btn]] : [], stay: true, step: step / own }; };
      if (x.talk) return say(x.talk, x.talk[2] || 'Next');
      if (x.draw) { if (!view.asks) say(x.draw); return; }
      if (s.pending && !extra()) { if (!read) say(x.use, 'OK'); return; }
      if (view.ghost) return;
      say(extra() ? (view.sel ? x.moreBase : x.moreCard) : view.sel ? x.base : x.card);
    },
    // the arrow, at what is to be tapped (or looked at)
    point() {
      const x = now(), game = view.$('.game'); let el = view.$('.tut-arrow'), to = null;
      if (!busy && x && !view.flying && view.s.phase !== 'over' && !view.$('.sheet')) {
        const w = want(), hit = (n) => view.$(`.bl-dyn .hit[data-node="${n}"]`);
        if (x.talk) to = (x.at || []).map(hit);
        else if (view.ghost || view.asks || (view.s.pending && !extra())) to = view.say ? [] : [view.$('.mount-gem')];
        else if (x.draw) to = [view.$('.draw-btn')];
        else to = [view.sel ? hit(w[1]) : view.$(`.hand .card[data-id="${w[0]}"]`)];
      }
      const r = (to || []).filter(Boolean).map((e) => e.getBoundingClientRect()); if (!r.length) { el?.remove(); return; }
      if (!el) { el = document.createElement('div'); el.className = 'tut-arrow'; el.innerHTML = ARROW; game.append(el); }
      const g = game.getBoundingClientRect(), mean = (f) => r.reduce((a, q) => a + f(q), 0) / r.length, X = mean((q) => q.x + q.width / 2) - g.x, one = r.length === 1, board = to[0].matches('.hit');
      // over the head of a toy that stands there; beneath a base too near the top for it
      const y = one ? r[0].top - g.y + (board ? (view.s.stacks[to[0].dataset.node]?.length ? -r[0].height * .12 : r[0].height * .2) : to[0].matches('.mount-gem') ? -1 : -10) : mean((q) => q.y + q.height / 2) - g.y, up = one && board && y < view.$('.hud-top').offsetHeight + 50;
      el.classList.toggle('up', up); el.classList.toggle('small', !board); el.style.transform = `translate(${X.toFixed(1)}px, ${(up ? r[0].bottom - g.y : y).toFixed(1)}px)`;
    },
    next() {
      const x = now(); sfx('tap');
      if (x.talk) return on(); read = true; view.render();
    },
    // the end, in place of a result: what else is good to know
    over: () => `<div class="overlay over"><div class="panel tut-end"><h2>You're ready!</h2>
      <div class="coach-note"><img src="assets/cards/coach.webp" alt=""><p>Well played! That's really all there is to it. Three last things:</p></div>
      <ul><li>You can hold up to <b>8 cards</b>.</li><li>If someone can't place or draw, the game ends and <b>the most coins win</b>.</li><li>Tap any <b>base</b> to see what it does. Each board has its own special bases and coin goal.</li></ul>
      <div class="col">${done.map(([label, , cls], i) => `<button class="btn ${cls}" data-act="guide-end" data-i="${i}">${label}</button>`).join('')}</div></div></div>`,
    end(i) { sfx('tap'); done[i][1](); },
    finish() { if (!taught) { taught = true; onDone?.(); } },
  };

  const wait = (ms) => new Promise((r) => { view.botTimer = setTimeout(r, calm() ? Math.min(ms, 500) : ms); });
  const on = async () => {
    at++; read = false; const x = now(); if (!x) return;
    if (!x.foe) { busy = false; return view.render(); }
    busy = true; view.render();
    for (const action of x.foe) {
      const s = view.s, next = E.apply(s, action), events = next.log.slice(s.log.length), drew = events.filter((e) => e.kind === 'draw');
      await new Promise((go) => { const make = () => { view.setState(next); go(); }; if (!view.foePlays(events, s, make)) make(); });
      drew.forEach((e) => view.drewNote(e));
      await wait(drew.length ? 1300 : 1100); if (view.gone) return;
    }
    on();
  };

  view = new GameView(root, {
    ...o, state: opening(), mode: 'bot', myColor: ME, guide, onExit: onLeave,
    onCommit: async (s) => {
      if (s.phase === 'over') return;
      busy = true; view.render(); // (its coins land, or its card is blasted, before the Coach goes on)
      const shot = s.log.some((e) => e.kind === 'steal' && e.turn === s.turn - 1);
      await wait(Math.max(shot ? BLAST : 900, (view.coinsDone || 0) - performance.now() + 200)); if (!view.gone) on();
    },
  });
  view.$('.game').classList.add('lesson'); view.noting = view.hush = true; // no "Your turn!" and no Replay: the Coach says what is next
  view.render();
  return view;
}
