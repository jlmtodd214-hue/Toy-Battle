// The coach: an opponent who teaches. It says why it moves, warns of what it threatens, weighs every turn of yours and lets
// you take a bad one back, and gives a hint when asked. Everything it says is read off the board (js/review-words.js).
import * as E from './engine.js';
import { TROOPS } from './troops.js';
import { toSim, pop } from './bot-sim.js';
import { together } from './bot.js';
import { turnsOf, measure, unpack, pack } from './review-mind.js';
import { CLASSES, COACH, classOf, explain, reasons, leaves, told } from './review-words.js';
import { TIPS } from './coach-tips.js';
import { sfx } from './sfx.js';

export const FACE = 2; // its character: the captain
export const STRENGTHS = ['easy', 'medium', 'hard', 'expert', 'master'];
const name = (t) => TROOPS[t].name, coins = (n) => `${n} coin${n > 1 ? 's' : ''}`, cap = (s) => s[0].toUpperCase() + s.slice(1), any = (l) => l[Math.floor(Math.random() * l.length)];
const sure = (e) => e.text.split(/(?<=[^Q][.!?]|H\.Q\.) (?=[A-Z])/).slice(0, 2).join(' ');

// The grade of a move, on the board beside its toy.
export function pin(view, node, cls) {
  view.$('.bl-fx .rv-pin')?.remove(); const hit = node && view.$(`.bl-dyn .hit[data-node="${node}"]`); if (!hit) return;
  const a = hit.getBoundingClientRect(), box = view.$('.board-holder').getBoundingClientRect(), el = document.createElement('div');
  el.className = 'rv-pin'; el.innerHTML = `<i class="rv-mark ${cls}">${CLASSES[cls][1]}</i>`; el.style.left = `${a.right - box.x - 4}px`; el.style.top = `${a.bottom - box.y - a.height * .34}px`; view.$('.bl-fx').append(el);
}

// What matters most as your turn begins: [what it is about, words].
export function alert(s, me) {
  const x = toSim(s), c = me === 'red' ? 0 : 1, o = 1 - c, M = x.M;
  if (x.moves().some((a) => a >= 100 && x.copy().play(a).win === c)) return ['win', 'You can win this turn. Can you see how?'];
  if (x.conn(o) & M.hq[c]) return ['hq', 'Careful: I have an open path to your H.Q.'];
  let mine = 0, yours = 0; const na = x.conn(c), nb = x.conn(o);
  M.regions.forEach((r, i) => { if (x.taken >> i & 1) return; const a = r.mask & ~x.own(c), b = r.mask & ~x.own(o); if (pop(a) === 1 && na & a) yours = Math.max(yours, r.medals); if (pop(b) === 1 && nb & b) mine = Math.max(mine, r.medals); });
  if (mine && mine >= M.objective - x.medals(o)) return ['last', `Careful: I'm one base away from my last ${mine > 1 ? 'coins' : 'coin'}.`];
  if (yours > mine) return ['take', `There ${yours > 1 ? 'are' : 'is'} ${coins(yours)} within your reach.`];
  if (mine) return ['stop', `I'm one base away from ${coins(mine)}.`];
  if (x.rn(c) <= 1 && x.drawable(c, 1)) return ['draw', 'Your hand is nearly empty, so think about drawing.'];
  return null;
}

// g: the game as app.js keeps it. ask(worker number, message): an answer from a worker. save(): the game is stored.
export function makeCoach(g, { ask, save }) {
  const human = g.human, log = (g.lessons ||= {}); let hintFor = null, best = null;
  // what it says stays until you pick up a card (or draw, or make a move), or it has something new to say
  const say = (v, title, text, btns = [], more = {}) => { text = text.replace(/H\.Q\.\./g, 'H.Q.').trim(); v.say = { title, text, btns, ...more }; v.render(); };
  const note = (k) => { log[k] = (log[k] || 0) + 1; };
  const HINT = ['coach-hint', 'Hint'];

  return {
    face: FACE,
    hello(v) {
      const t = (TIPS[g.state.mapId] || '').replace('{4}', name(4));
      say(v, any(['Ready when you are!', "Let's play!", 'Good to see you!']), v.myTurn ? t : `${t} Ask for a hint any time.`, v.myTurn ? [HINT] : []);
    },
    // After your turn: true when the game goes on, false when it was taken back.
    async after(v, before, mine) {
      hintFor = null; const s = v.s, [t] = turnsOf(before, mine); if (!t) return true;
      const answers = await Promise.all(t.steps.map((x, i) => ask(i, { state: x.s, action: x.action, level: 'weigh' })));
      if (!v.root.isConnected || v.s !== s) return false;
      t.steps.forEach((x, i) => { x.answer = answers[i]; }); measure(t); if (t.blank) return true;
      t.cls = classOf(t); t.next = 0; g.last = t.cls;
      const e = explain(t, human, name, COACH), spot = t.steps.map((x) => x.did?.node).find(Boolean); pin(v, spot, t.cls);
      if (t.cls !== 'mistake' && t.cls !== 'blunder') {
        const head = { great: ['Brilliant!', 'What a move!'], best: ['Exactly right.', 'Good one!', "That's the move."], good: ['Solid.', 'Not bad.'], inaccuracy: ['Slightly off.'] }[t.cls];
        note('fine'); say(v, any(head), t.steps[0].did.draw && t.cls !== 'inaccuracy' ? 'Nothing on the board was worth more than new cards.' : sure(e).replace(/ It also .*$/, ''), [], { cls: t.cls }); return true;
      }
      // a bad one: what is wrong with it, not yet what was better
      const cured = new Set(leaves(t.worst.alt, human, true, COACH).map((r) => r[0])), fault = leaves(t.after, human, true, COACH).find((l) => !cured.has(l[0]));
      const had = new Set(reasons(t.worst.s, t.after, human, true, COACH).map((r) => r[1])), miss = reasons(t.worst.s, t.worst.alt, human, true, COACH).map((r) => r[1]).find((r) => !had.has(r));
      note(fault ? (fault[0] === 'hq' ? 'hq' : 'coins') : t.worst.best.draw ? 'draw' : t.worst.did.t === 4 && t.worst.did.node ? 'hook' : 'other');
      const why = fault ? `This ${fault[1]}.` : t.worst.best.draw ? 'Drawing cards was stronger here.' : miss ? `You had a move that ${miss}.` : 'You had a stronger move.';
      sfx('spot');
      const again = await new Promise((done) => { v.onSay = (act) => { if (act === 'coach-back') done(true); else if (act === 'coach-on') done(false); }; say(v, t.cls === 'blunder' ? 'Wait! That one hurts.' : 'Hold on a second.', `${why} Want to try again?`, [['coach-back', 'Take back'], ['coach-on', 'Play on', 'quiet']], { cls: t.cls, keep: true }); });
      v.onSay = null; if (!v.root.isConnected || v.s !== s) return false;
      v.$('.bl-fx .rv-pin')?.remove();
      if (!again) { v.say = null; v.render(); return true; }
      note('back'); g.state = before; g.acts.length -= mine.length; save(); v.say = null; v.setState(before, { animate: false });
      const idea = t.worst.best.draw && t.worst.s === t.steps[0].s ? 'Think about your hand.' : miss ? `Look for a move that ${miss}.` : fault ? `Look for a move that doesn't ${fault[1].replace(/^leaves/, 'leave')}.` : 'Look around the whole board once more.';
      say(v, 'Try again', idea, [HINT]); return false;
    },
    // After its own turn, in place of the usual message: what it did, why, and what to look out for.
    before(v) {
      const s = v.s; v.recap = null; v.$('.bl-fx .rv-pin')?.remove(); if (s.phase === 'over') return;
      const t = turnsOf(g.start, g.acts).filter((x) => x.color !== human).pop(); if (!t) return; const steps = t.steps; // (from the record, so a game opened again works too)
      steps.forEach((x) => { x.did = unpack(x.s, pack(x.s, x.action)); });
      const e = explain({ ...t, cls: 'best', loss: 0, next: 0, worst: null }, human, name, COACH);
      const w = alert(s, human), own = w && reasons(t.before, t.after, t.color, false, COACH).map((r) => r[1]).filter((r) => !(w[0] === 'hq' ? /path right up/ : ['stop', 'last'].includes(w[0]) ? /sets up/ : /^$/).test(r))[0];
      const why = steps[0].did.draw ? (t.before.players[E.other(human)].rack.length <= 2 ? 'I was running out of cards.' : 'I wanted more to choose from.') : w ? (own ? `It ${own}.` : '') : e.text.split(/(?<=[^Q][.!?]|H\.Q\.) (?=[A-Z])/)[0];
      say(v, e.title, w ? `${why} ${w[1]}` : why, [HINT, ['replay', 'Replay', 'quiet']]);
    },
    async hint(v) {
      const s = v.s; if (!v.myTurn) return; sfx('tap'); v.sel = null; v.ghost = null; v.asks = false; v.recap = null;
      if (hintFor !== s) {
        say(v, 'Let me think…', '', [], { keep: true }); note('hint');
        const looks = (await Promise.all([0, 1, 2].map((i) => ask(i, { state: s, level: 'master', ms: 700 })))).filter(Boolean);
        if (!v.root.isConnected || v.s !== s) return; const a = looks.length && together(s, looks); if (!a) { v.say = null; return v.render(); }
        best = a; hintFor = s;
      }
      const did = unpack(s, pack(s, best)), then = E.apply(s, best), why = reasons(s, then, human, true, COACH).map((r) => r[1]);
      const idea = did.draw ? 'Nothing on the board is urgent. More cards would give you more choices.' : did.skip ? "This ability doesn't help you right now." : why.length ? `Look for a move that ${why[0]}.` : `Think about ${did.t !== undefined ? name(did.t) : 'the middle of the board'}.`;
      say(v, 'Hint', idea, [['coach-show', 'Show me'], ['coach-ok', 'OK', 'quiet']]);
    },
    show(v) {
      if (hintFor !== v.s || !best) return; const s = v.s, did = unpack(s, pack(s, best)); v.say = null; sfx('spot');
      if (did.draw) v.asks = true; else if (best.id && best.node) { v.sel = best.id; v.ghost = { id: best.id, node: best.node }; }
      else { v.recent = new Set([did.node, did.dest].filter(Boolean)); v.toast(`${cap(told(s, did, name))}.`); }
      v.render();
    },
    // The result, and how the next lesson will be.
    end() {
      if (g.told) return g.told; const won = g.state.winner === human, at = STRENGTHS.indexOf(g.strength), next = STRENGTHS[Math.max(0, Math.min(4, at + (won ? 1 : -1)))];
      const worst = ['hq', 'coins', 'draw', 'hook'].filter((k) => log[k]).sort((a, b) => log[b] - log[a])[0], times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
      const word = worst ? { hq: `You left the path to your H.Q. open ${times(log.hq)}. Check it before every move.`, coins: `You left me one base from coins ${times(log.coins)}. Watch my almost-finished areas.`, draw: `You ran short of cards ${times(log.draw)}. Draw a little sooner.`, hook: `${name(4)} went out too early ${times(log.hook)}. Save ${name(4)} for a base nothing else can reach.` }[worst]
        : log.other ? `There was a clearly stronger move ${times(log.other)}. The game review shows where.` : won ? 'You played that really well.' : "I didn't see any big mistakes. The cards can be cruel.";
      g.told = `${word}${next !== g.strength ? ` Next time I'll play a bit ${won ? 'harder' : 'easier'}.` : ''}`; g.next = next; save(); return g.told;
    },
  };
}
