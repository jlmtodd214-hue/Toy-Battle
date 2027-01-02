// The in-game screen: board, HUD, hand (tap a card, then a base, to deploy), effect prompts.
import * as E from './engine.js';
import { hasWin, playWin, winReady } from './win.js';
import { MAPS, SPECIALS, specialName, lookOf } from './maps.js';
import { ringReady, flyRing } from './ring.js';
import { SPECIAL_ICON, groundReady, renderStatic, renderFlow, renderGlow, renderRiver, renderSea, renderPool, renderLava, renderWind, renderShire, renderYard, renderPitch, renderCity, templeBeam, renderRiders, renderDynamic, contentBox, flatCardImg, W as IMG_W, H as IMG_H } from './board.js';
import { playShow } from './show.js';
import { lastTurn } from './replay.js';
import { between, change, calm, throwCard, throwFoe, spell, comesBack, BLAST, comeBack, roseStand } from './moves.js';
import { ICE } from './ice.js';
import { carpetReady } from './carpet.js';
import { roseReady, bloomRose, BLOOM } from './rose.js';
import { hairReady, windowOf, CARD, LASSO } from './hair.js';
import { setArmies, wearArmies, dressed, dressAll, tone } from './army.js';
import { TROOPS, TEAM, wear, cardHTML, cardBackHTML, piece, troopArt, badgeHTML, cardArtSrc, faceArtSrc, paintedSrc, drawSprites, playSprites, actsOf, actSrc, sheetFor, got } from './troops.js';
import { setStage } from './looks.js';
import { patch } from './morph.js';
import { show as cupCount } from './trophies.js';
import { face as avatar, art as avatarArt, unpack } from './avatar.js';
import { abilityName, mysteryText } from './abilities.js';

const HAND_SHOWN = 4, CARD_STEP = 203; // cards shown in full; card spacing in chest units (see layoutHand)
const ICON_MENU = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6H20M4 12H20M4 18H20" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/></svg>';
const ICON_HINT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5a7.500 7.500 0 0 0-4.500 13.500c.8.7 1.200 1.500 1.300 2.500h6.400c.1-1 .5-1.800 1.300-2.500A7.500 7.500 0 0 0 12 1.500zM8.800 19h6.400v1.500a2 2 0 0 1-2 2h-2.400a2 2 0 0 1-2-2z" fill="currentColor"/></svg>';
const ICON_REPLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 9.2A7.6 7.6 0 1 1 4.6 14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M3.2 3.6L4.4 10.6L11 8.6Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
// How big the name of a random ability can be on the jewel (its owner may have renamed it), in units of the chest.
const spellSizes = new Map();
function spellSize(name) {
  const g = document.createElement('canvas').getContext('2d'), lines = name.split('\n'), ready = document.fonts?.check("100px 'Lilita One'") ?? true; g.font = "100px 'Lilita One', sans-serif";
  if (!spellSizes.has(name + ready)) spellSizes.set(name + ready, Math.min(58, 150 / lines.length, 21000 / Math.max(...lines.map((l) => g.measureText(l).width))).toFixed(1));
  return spellSizes.get(name + ready);
}
const LID_OVERLAP = 12; // px of the chest lid that may cover the bottom edge of the board
import { sfx, buzz } from './sfx.js';
import { ICON_SAY, openTray, react, known } from './react.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tName = (id) => `${TROOPS[E.typeOf(id)].name} (${badgeHTML(E.typeOf(id))})`;

// the backs of the cards someone drew, spread out
const drewHTML = (n, color) => `<span class="drew">${Array.from({ length: Math.min(3, n) }, (_, i) => cardBackHTML(color, false, -1, i + 1)).join('')}</span>`;

export function describeEvent(e, viewer, names, m) {
  const who = e.color === viewer ? 'You' : esc(names[e.color]);
  const your = (id) => (E.ownerOf(id) === viewer ? 'your' : `${esc(names[E.ownerOf(id)])}'s`);
  switch (e.kind) {
    case 'place': return `${who} placed ${tName(e.id)}${e.covered ? ` on top of ${your(e.covered)} ${tName(e.covered)}` : ''}${e.extra ? ' (extra)' : ''}.`;
    case 'draw': return `${who} drew ${e.n} card${e.n > 1 ? 's' : ''}.`;
    case 'smash': return `${who} smashed ${your(e.id)} ${tName(e.id)}.`;
    case 'steal': return `${who} blasted ${your(e.id)} ${tName(e.id)} from the rack.`;
    case 'retreat': return `${who} pulled ${tName(e.id)} back to the rack.`;
    case 'push': return `${who} pushed ${your(e.id)} ${tName(e.id)}.`;
    case 'revive': return `${who} revived ${tName(e.id)}.`;
    case 'snipe': if (m?.freeze) return `${who} ${m.nodes[e.node]?.look === 'hair' ? 'lassoed' : 'froze'} ${e.color === viewer ? "one of the opponent's cards" : 'one of your cards'}.`;
      return `${who} pinned down a Troop on ${e.color === viewer ? "the opponent's" : 'your'} rack.`;
    case 'mystery': return `${who} landed on a tower and got <b>${esc(abilityName(e.ability))}</b>!`;
    case 'pick': return `${who} used ${m && Object.values(m.nodes).some((n) => n.special === 'pick') ? 'the ring' : esc(abilityName('pick'))} to discard ${your(e.id)} ${tName(e.id)}.`;
    case 'jam': return `${who} cast ${esc(abilityName('jam'))}: ${e.color === viewer ? "your opponent's" : 'your'} next character ability won't work.`;
    case 'jammed': return `${esc(abilityName('jam'))} blocked ${your(e.id)} ${tName(e.id)}'s ability.`;
    case 'region': return `${who} captured a region: +${e.medals} medal${e.medals > 1 ? 's' : ''}!`;
    default: return '';
  }
}

export class GameView {
  constructor(root, opts) {
    this.root = root;
    this.o = opts; // { state, names, mode, myColor?, onCommit, onExit, botLevel }
    this.s = opts.state;
    this.m = MAPS[this.s.mapId];
    this.sel = null; // selected card id
    this.ghost = null; // { id, node }
    this.pushFrom = null;
    this.fresh = new Set();
    this.recent = new Set();
    this.recap = null;
    this.busy = false;
    setStage(this.m.theme); setArmies(opts.colours); // { red, blue }: what each side is shown in
    this.root.innerHTML = this.shell();
    wearArmies(this.$('.game'));
    this.bind();
    // a picture that failed to arrive (weak signal) is asked for again a few times
    this.$('.game').addEventListener('error', ({ target: im }) => {
      const n = +(im.dataset?.tries || 0); if (im.tagName !== 'IMG' || n >= 4) return;
      im.dataset.tries = n + 1; setTimeout(() => { if (im.isConnected) im.src = im.getAttribute('src'); }, 800 * (n + 1));
    }, true);
    window.addEventListener('resize', this._resize = () => this.fitBoard());
    window.addEventListener('pointerdown', this._stir = () => this.stir(), true);
    // a friend's winning move, opened from its link: the board as it was, then the move being made, then the celebration
    const lost = opts.celebrate && !calm() && this.s.winner !== this.viewer && lastTurn(this.s);
    if (lost) { this.playTurn(lost, () => this.celebrate(this.s.reason === 'medals' ? 400 : 0), { wait: 2000, sealed: true }); } // (the last coins land first)
    else if (opts.celebrate) this.celebrate(900);
    // any other move of theirs, the first time its link is opened: seen being made too, and then told (a tap goes straight to the end)
    const see = opts.arrive && !calm() && this.myTurn && lastTurn(this.s);
    this.showRecapFor(this.s, true, !!see);
    if (see) this.playTurn(see, null, { wait: 900 });
    this.render();
    // have every portrait ready before a message needs it, and both rings before a toy lands
    this.standing.then(() => { if (!this.root.isConnected) return; if (lost && hasWin(this.m)) winReady(this.m); this.faces = ['red', 'blue'].flatMap((c) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((t) => [cardArtSrc(t, c), paintedSrc(t, c)])).concat(['ask-g', 'ask-r', 'ask-p', 'draw-plate', 'carved', 'chain', 'dust', 'gem-r', 'gem-p', 'ring', 'slim'].map((n) => `assets/ui/${n}.webp`), dressed('assets/ring-r.webp'), dressed('assets/ring-b.webp'), dressed('assets/badge-r.webp'), dressed('assets/badge-b.webp')).filter(Boolean)
      .map((src) => { const im = new Image(); im.src = src; im.decode?.().catch(() => {}); return im; }); });
    this.stopSprites = playSprites(this.$('.bl-dyn'));
    this.warmTimer = setTimeout(() => this.warm(), 2500);
  }

  // Quietly fetch the toys that may still come, so a freshly placed one shows up at once.
  async warm() {
    await this.ground;
    if (hasWin(this.m)) winReady(this.m);
    const me = this.viewer;
    for (const act of [0, 1]) for (const t of [0, 1, 2, 3, 4, 5, 6, 7]) for (const url of actsOf(t).length < act ? [] : [actSrc(t, me, act, true), actSrc(t, E.other(me), act)]) {
      if (!this.root.isConnected || !this.$('.bl-dyn')) return;
      try { const r = await fetch(url); await r.blob(); if (r.ok) got(url); } catch { return; }
    }
  }

  get viewer() { return this.o.mode === 'local' ? this.held || this.s.current : this.o.myColor; } // held: whoever has just moved, until all of it has been seen
  get myTurn() { return this.s.phase !== 'over' && this.s.current === this.viewer && !this.busy && !this.passScreen && !this.shown && !this.counting && !this.flying; }

  shell() {
    return `
    <div class="game">
      <header class="hud hud-top"></header>
      <div class="board-wrap"><div class="board-holder"><div class="bl-static"></div><div class="bl-dyn"></div><div class="bl-held"></div><div class="bl-fx"></div><div class="bl-air"></div></div><div class="dcol mine"></div><div class="dcol theirs"></div><div class="toast-layer"></div></div>
      <footer class="hand-area chest">
        <div class="chest-lid">
          <div class="prompt"></div>
          <div class="hud-me"></div>
        </div>
        <div class="mount" aria-hidden="true"><div class="mount-lid"><img src="assets/ui/deploy-lid.webp" alt=""></div>
          <div class="mount-plate"><img class="mount-bg" src="assets/ui/deploy-plate2.webp" alt="" decoding="sync"><div class="mount-pic"></div><div class="mount-txt"><small></small><h4></h4><p></p></div>
            <button class="mount-x" data-act="cancel" aria-label="Cancel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="4" stroke-linecap="round"></path></svg></button>
            <button class="mount-gem" data-act="confirm"><span><img src="assets/ui/deploy-gem2.webp" alt="" decoding="sync"><i></i><b>Deploy</b></span></button>${'switch' in HTMLInputElement.prototype ? '<input type="checkbox" switch class="mount-tick" tabindex="-1" aria-hidden="true">' : ''}
            <button class="mount-skip" data-act="skip">Skip</button></div></div>
        <div class="chest-box">
          <button class="draw-btn" type="button"></button>
          <div class="hand-win"><div class="hand"></div></div>
          <div class="chest-front"></div>
          <div class="rack-meter"></div>
        </div>
      </footer>
      <div class="fx-layer"></div>
      <div class="turn-banner"></div>
      <div class="sheet-layer"></div>
    </div>`;
  }

  $(sel) { return this.root.querySelector(sel); }

  // Two minutes without a touch or a move and the scenery stands still, to spare the battery; either one stirs it again.
  stir() {
    clearTimeout(this.restTimer); this.$('.game')?.classList.remove('resting');
    this.restTimer = setTimeout(() => this.$('.game')?.classList.add('resting'), 120000);
  }

  // ------------------------------------------------------------ updates
  setState(s, { animate = true } = {}) {
    this.stopReplay();
    const prev = this.s, events = animate ? between(prev, s) : [];
    if (s.current !== prev.current || s.phase === 'over') { this.sel = null; this.ghost = null; this.asks = false; this.pushFrom = null; }
    const show = (placed) => { this.s = s; this.fresh = placed; if (animate && s.phase === 'over' && prev.phase !== 'over') this.celebrate(s.reason === 'medals' ? Math.max(900, (this.coinsDone || 0) - performance.now() - 300) : 500); this.render(); }; // the last coins land first
    if (events) change(this, events, prev, s, show); else show(this.diffNodes(prev, s));
  }

  // A toy that arrives drops in, and its ring gives softly under it (as does any ring it lands on). Played on the
  // elements themselves, so drawing the board again straight after does not cut it short.
  land(nodes) {
    if (!nodes.size) return;
    const { thrown } = this; sfx('place', { wait: calm() ? 0 : thrown ? 260 : 225 }); buzz(18, calm() ? 0 : thrown ? 260 : 225);
    if (calm()) return;
    const soft = 'ease-in-out';
    for (const n of nodes) {
      const st = this.$(`.bl-dyn .stack[data-node="${n}"]`), rings = [...(st?.querySelectorAll('.team-ring') || [])], top = rings.pop();
      if (!top) continue;
      // the toy touches down at 240 ms, and everything gives from there
      const toy = st.querySelector('.token');
      if (thrown?.node === n) { // out of its card's turn (throwCard in js/moves.js): on the ground at 275 ms
        const { up, big } = thrown, at = (ms) => ms / 640, down = { duration: 800, delay: 35, easing: soft, fill: 'backwards' };
        toy.animate([{ transform: `translateY(${-up}px) scale(0, ${big})`, easing: 'cubic-bezier(.1, .5, .4, 1)' }, { offset: at(105), transform: `translateY(${-up - 5}px) scale(${big})`, easing: 'cubic-bezier(.5, 0, .9, .6)' }, { offset: at(275), transform: 'none', easing: 'ease-out' }, { offset: at(375), transform: 'translateY(3px) scale(1.06, .92)', easing: soft }, { offset: at(515), transform: 'scale(.985, 1.02)', easing: soft }, { transform: 'none' }], 640);
        top.animate([{ transform: 'scale(.75)', opacity: 0 }, { offset: .3, transform: 'none', opacity: 1 }, { offset: .47, transform: 'scale(1.14, .86)' }, { offset: .66, transform: 'scale(.95, 1.06)' }, { offset: .84, transform: 'scale(1.025, .975)' }, { transform: 'none', opacity: 1 }], down);
        rings.forEach((r) => r.animate([{ transform: 'none' }, { offset: .28, transform: 'scale(1.07, .93)' }, { offset: .65, transform: 'scale(.98, 1.02)' }, { transform: 'none' }], { duration: 560, delay: 275, easing: soft }));
        for (const el of st.children) if (el.tagName === 'g' && el !== toy) el.animate([{ opacity: 0 }, { opacity: 0, offset: .7 }, { opacity: 1 }], 370); // its numbers
        const { under } = thrown;
        if (under) { under.classList.add('leaving'); toy.before(under); under.animate([{ transform: 'none', opacity: 1 }, { offset: .78, transform: 'none', opacity: 1, easing: 'ease-in' }, { transform: 'scale(1.18, .35)', opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => under.remove(); }
        continue;
      }
      toy.animate([{ opacity: 0 }, { opacity: 1 }], 110);
      toy.animate([{ transform: 'translateY(-75px) scale(1.3)', easing: 'cubic-bezier(.5, .1, .9, .7)' }, { offset: .4, transform: 'none', easing: 'ease-out' }, { offset: .57, transform: 'translateY(3px) scale(1.05, .93)', easing: soft }, { offset: .8, transform: 'scale(.985, 1.02)', easing: soft }, { transform: 'none' }], 600);
      top.animate([{ transform: 'scale(.75)', opacity: 0 }, { offset: .3, transform: 'none', opacity: 1 }, { offset: .47, transform: 'scale(1.14, .86)' }, { offset: .66, transform: 'scale(.95, 1.06)' }, { offset: .84, transform: 'scale(1.025, .975)' }, { transform: 'none', opacity: 1 }], { duration: 800, easing: soft });
      rings.forEach((r) => r.animate([{ transform: 'none' }, { offset: .28, transform: 'scale(1.07, .93)' }, { offset: .65, transform: 'scale(.98, 1.02)' }, { transform: 'none' }], { duration: 560, delay: 240, easing: soft }));
    }
  }

  // The opponent's card flies to its base (js/moves.js); then go() puts the toy there. False when there is nothing to fly.
  foePlays(events, s, go) {
    const e = events?.find((x) => x.kind === 'place'), how = e && throwFoe(this, e.id, e.node, s); if (!how) return false;
    this.foeCard = how;
    how.go = () => {
      if (this.foeCard !== how) return; this.foeCard = null; if (!this.root.isConnected) return;
      const under = this.$(`.bl-dyn .stack[data-node="${e.node}"] .token`); under?.remove(); this.thrown = { ...how, node: e.node, under };
      go(); this.thrown = null;
    };
    setTimeout(how.go, how.ms);
    return true;
  }

  // Plays a turn again (js/replay.js): the board as it was, then each thing that was done. The message about it waits, so nothing of the
  // board is covered; what cannot be seen there is told in a short note. A tap on the board goes to the end. The game itself
  // (this.s) stays as it is; `shown` is what the board draws meanwhile.
  // `sealed`: shown to its end, whatever is tapped.
  async playTurn({ start, steps }, then, { wait = 600, sealed = false } = {}) {
    const run = this.replay = { sealed }, on = () => this.replay === run && this.root.isConnected, pause = (ms) => new Promise((r) => { setTimeout(r, ms); run.skip = r; });
    const clear = () => { for (const el of this.$('.toast-layer').children) el.animate([{ opacity: 1 }, { opacity: 0 }], 180).onfinish = () => el.remove(); }; // one note at a time
    run.end = () => { if (!run.tail) clear(); this.stopReplay(); then?.(); this.render(); };
    this.sel = null; this.ghost = null; this.pushFrom = null; this.shown = start; this.render();
    const toys = [...new Set(steps.flatMap(({ events }) => events.filter((e) => e.kind === 'place' || e.kind === 'push').map((e) => e.id)))];
    const urls = [...this.root.querySelectorAll('.bl-static image, .bl-dyn image')].map((im) => im.getAttribute('href')).concat(toys.map((id) => sheetFor(id, E.ownerOf(id) === this.viewer)));
    const pics = Promise.all([...new Set(urls)].map((src) => { const im = new Image(); im.src = src; return im.decode().catch(() => {}); }));
    this.standing = Promise.all([this.ground, Promise.race([pics, new Promise((r) => setTimeout(r, 5000))])]); // the ground and every toy on it
    await this.standing; if (!on()) return;
    const k = this.first; this.first = null; if (known(k)) { wait = Math.max(wait, 2900); setTimeout(() => this.reaction(k, false), 300); }
    await pause(wait); // (so the wait counts from when all of it can be seen)
    let at = null;
    for (const [i, { events, after }] of steps.entries()) {
      if (!on()) return;
      const e = events[0], was = this.shown;
      clear();
      for (const x of events) if (x.kind === 'draw') this.drewNote(x); else if (x.kind !== 'place' && (calm() || (x.kind !== 'region' && !(['snipe', 'revive'].includes(x.kind) && this.m.freeze) && !(x.kind === 'steal' && x.color === this.viewer)))) this.toast(describeEvent(x, this.viewer, this.o.names, this.m), x.kind === 'region' ? 'gold' : '');
      const go = () => change(this, events, was, after, (placed) => { this.shown = after; this.fresh = placed; this.render(); });
      if (this.foePlays(events, was, () => { if (on()) go(); })) { await pause(this.foeCard.ms + 10); if (!on()) return; } else go();
      if (i === steps.length - 1) run.made = true; // all of it is on the board now
      if (e.kind === 'place') at = e.node;
      if (e.kind === 'draw' && e.src === 'draw' && at) this.beam(at);
      await pause(i < steps.length - 1 && !(e.kind === 'revive' && this.m.freeze) ? 1350 : e.kind === 'place' ? 1000 : e.kind === 'revive' && this.m.freeze && !calm() ? comeBack(after, e, false).all + 250 : ['steal', 'pick'].includes(e.kind) || (e.kind === 'snipe' && this.m.freeze) ? 2200 : 1300);
    }
    if (!on()) return;
    if (steps.at(-1).events.every((e) => e.kind === 'draw')) run.tail = true; // (what was drawn can still be read as you go on)
    run.end();
  }

  stopReplay() { this.foeCard?.off(); this.foeCard = null; const run = this.replay; this.replay = null; this.shown = null; run?.skip?.(); }

  // The board celebrates a win (js/win.js) before the result shows; a tap goes straight to the result. Boards without one go straight on.
  celebrate(wait = 500) {
    if (this.s.phase !== 'over' || ['resign', 'told'].includes(this.s.reason) || !hasWin(this.m)) return;
    this.winning = true;
    this.winDone = (async () => {
      let show; const pause = (ms) => new Promise((r) => setTimeout(r, ms));
      try {
        await null; await this.ground; const pics = winReady(this.m); await pause(wait); await Promise.race([pics, pause(2500)]);
        if (!this.root.isConnected) return;
        let rung = false; const ring = () => { if (!rung) this.endSound(true); rung = true; }, from = performance.now();
        show = playWin(this, ring);
        if (await Promise.race([show.done, new Promise((r) => { this.skipWin = () => { if (performance.now() - from > 350) r(true); }; })])) { show.finish(); ring(); } // (not by the tap that won the game)
      } catch (e) { console.error(e); } // the result shows all the same
      show?.end();
      this.winning = false; this.skipWin = null; if (this.root.isConnected) this.render();
    })();
  }

  endSound(now = false) { if (now || !this.winning) sfx(this.o.mode === 'local' || this.s.winner === this.viewer ? 'win' : 'lose'); }

  // After the result has been on its own for a second (first the celebration, if there is one).
  async afterResult(fn) {
    await this.winDone; await new Promise((r) => setTimeout(r, 1000));
    if (this.root.isConnected) fn();
  }

  // A friend's move that has just come in live (js/live.js): seen being made, and then told; their winning one with its celebration.
  comes(s) {
    this.stopReplay(); this.sel = null; this.ghost = null; this.asks = false; this.pushFrom = null; this.recap = null; this.recent = new Set();
    const turn = !calm() && lastTurn(s), won = s.phase === 'over' && s.winner === this.viewer; this.s = s; this.dismissedOver = false;
    if (s.phase !== 'over') { this.showRecapFor(s, true, !!turn); if (turn) this.playTurn(turn, null, { wait: 150 }); else this.render(); return; }
    if (turn && !won) return this.playTurn(turn, () => this.celebrate(s.reason === 'medals' ? 400 : 0), { wait: 400, sealed: true });
    this.celebrate(500); this.endSound(); this.render();
  }

  // A reaction (js/react.js): your own goes to the friend as well. Theirs can come with a move: one to be seen before it, and one after.
  reacts() {
    openTray(this.$('.game'), this.viewer, this.toyOf(this.viewer), (k) => { this.reaction(k, true); this.o.onReact(k); });
  }
  toyOf(side) { return unpack(this.o.avatars?.[side]).toy; }
  reaction(k, mine) { const side = mine ? this.viewer : E.other(this.viewer); react(this.$('.game'), k, side, mine, this.toyOf(side)); }
  reacted(k, before = null) { this.first = before; this.said = k; this.hear(); }
  hear() {
    if (this.shown || this.winning || this.held) return;
    const k = this.first ?? this.said, more = this.first != null && this.said != null; if (k == null) return;
    if (this.first != null) this.first = null; else this.said = null;
    this.reaction(k, false);
    if (more) { this.held = true; setTimeout(() => { this.held = false; if (this.root.isConnected) this.hear(); }, 3000); }
  }

  // When a new remote state arrives (online) — show what the opponent did.
  receive(s) {
    if (s.turn === this.s.turn && JSON.stringify(s) === JSON.stringify(this.s)) return;
    const prev = this.s;
    this.setState(s);
    if (s.turn > prev.turn) this.showRecapFor(s);
  }

  diffNodes(a, b) {
    const out = new Set();
    for (const n in b.stacks) if (E.topOf(a, n) !== E.topOf(b, n) && E.topOf(b, n)) out.add(n);
    return out;
  }

  showRecapFor(s, initial = false, seen = false) { // seen: the move is about to be played, beams and all
    const viewer = this.viewer;
    if (s.phase === 'over' && initial) return;
    // last finished turn of the opponent
    const ends = s.log.filter((e) => e.kind === 'end');
    const last = ends[ends.length - 1];
    if (!last || last.color === viewer) return;
    const evs = s.log.filter((e) => e.turn === last.turn && e.color === last.color && !['end', 'skip', 'start'].includes(e.kind));
    if (!evs.length) return;
    let at = null, n = 0; // the temples the opponent used, one after another
    for (const e of evs) { if (e.kind === 'place') at = e.node; else if (!seen && e.kind === 'draw' && e.src === 'draw' && at) this.beam(at, (initial ? 1400 : 700) + 900 * n++); }
    this.recent = new Set(evs.flatMap((e) => [e.node, e.dest].filter(Boolean)));
    const name = esc(this.o.names[last.color]) + ' ';
    const lines = evs.map((e) => describeEvent(e, viewer, this.o.names, this.m)).filter(Boolean)
      .map((l) => (l.startsWith(name) ? l[name.length].toUpperCase() + l.slice(name.length + 1) : l));
    if (!initial) sfx('turn');
    this.recap = null;
    if (evs.every((e) => e.kind === 'draw')) { // only cards drawn: the note on the board says it all (unless it is still to come, or a bot's, which has been)
      if (!seen && (initial || this.o.mode !== 'bot')) Promise.resolve().then(() => this.standing).then(() => { if (this.root.isConnected && this.s === s) evs.forEach((e) => this.drewNote(e)); });
      return;
    }
    this.recap = { color: last.color, lines, id: evs.find((e) => e.kind === 'place')?.id, again: !!lastTurn(s) };
  }

  // Ground and toys appear together: no toys over the blurred backdrop, no empty rings that fill one by one. On a very slow line they come as they are.
  async arrive(m, flip) {
    const game = this.$('.game'), t0 = performance.now(); game.classList.add('arriving');
    const ms = (n) => new Promise((r) => setTimeout(r, n)); await null; // (the toys are drawn right after this)
    const toys = Promise.all([...new Set([...game.querySelectorAll('.bl-dyn image')].map((im) => im.getAttribute('href')))].map((src) => { const im = new Image(); im.src = src; return im.decode().catch(() => {}); }));
    await Promise.race([groundReady(m, flip), ms(6000)]); await Promise.race([toys, ms(2500)]);
    game.classList.remove('arriving');
    if (performance.now() - t0 > 100) this.$('.board-holder')?.animate([{ opacity: 0 }, { opacity: 1 }], 220);
  }

  // ------------------------------------------------------------ rendering
  render() {
    this.stir(); this.o.guide?.tell(this); // (the tutorial: js/tutorial.js)
    const s = this.shown || this.s, m = this.m, me = this.viewer, op = E.other(me);
    const flip = me === 'blue';
    const highlight = this.highlights();
    const key = m.id + flip;
    if (this.staticKey !== key) {
      this.$('.bl-static').innerHTML = dressAll(renderStatic(m, { flip }) + renderFlow(m) + renderGlow(m, flip) + renderRiver(m, flip) + renderSea(m, flip) + renderPool(m, flip) + renderLava(m, flip) + renderWind(m, flip) + renderShire(m, flip) + renderYard(m, flip) + renderPitch(m, flip) + renderCity(m, flip)); this.staticKey = key; this.ground = this.standing = this.arrive(m, flip);
      if (m.id === 'stadium2d') this.ground.then(() => { if (this.root.isConnected && this.staticKey === key && !this.gone) this.stopShow = playShow(this.root); });
      this.$('.bl-air').innerHTML = renderRiders(m);
      this.stopShow?.(); this.stopShow = null;
      this.$('.board-wrap').style.setProperty('--board-img', `url(${new URL(`assets/boards/${m.id}-${flip ? 'b' : 'r'}-blur.webp`, document.baseURI).href})`);
    }
    patch(this.$('.bl-dyn'), renderDynamic(s, m, {
      flip, highlight, ghost: this.ghost, recent: this.shown ? null : this.recent,
    }));
    drawSprites(this.$('.bl-dyn'));
    this.land(this.fresh); this.fresh = new Set();

    // top HUD (opponent)
    const P = s.players;
    const lockedOp = E.lockedSlots(s, op), heldOp = E.heldCards(s, op), heldMe = E.heldCards(s, me); // (held: in the tower, not in the hand; one on its way there still is: `pulling`)
    const sniping = this.myTurn && s.pending?.kind === 'snipe' && !this.m.freeze;
    this.$('.game').dataset.theme = m.theme;
    // The opponent's side is built into a wooden rim that matches your chest: portrait, inlaid name, carved
    // coin sockets with the total, and their cards face down over the number still in their reserve.
    const held = P[op].rack.length, face = this.o.face ?? 7, faceSrc = faceArtSrc(face, op), turnOp = s.current === op && s.phase !== 'over';
    const sock = (c) => Array.from({ length: m.objective }, (_, i) => `<i class="${i < P[c].medals ? 'won' : ''}"></i>`).join('');
    patch(this.$('.hud-top'), `
      <div class="rim"></div>
      <button class="brass menu-btn" data-act="menu" aria-label="Menu">${ICON_MENU}</button>
      <div class="msg-pic ${op} ${turnOp ? 'turn' : ''} ${this.o.avatars?.[op] != null ? 'av' : ''}">${this.o.avatars?.[op] != null ? avatar(this.o.avatars[op]) : faceSrc ? `<img src="${faceSrc}" alt="">` : troopArt(face, op)}</div>
      <div class="rim-info">
        <div class="rim-name"><b>${esc(this.o.names[op])}</b>${this.o.here?.() ? '<i class="here" role="img" aria-label="Here now"></i>' : ''}${this.o.trophies?.() ? `<span class="cups" role="img" aria-label="${this.o.trophies()} trophies"><img src="assets/ui/trophy.webp" alt="">${cupCount(this.o.trophies())}</span>` : ''}${P[op].jam ? `<span class="np-jam">🚫 ${esc(abilityName('jam'))}</span>` : ''}</div>
        <div class="rim-coins" role="img" aria-label="${P[op].medals} of ${m.objective} medals">${sock(op)}<span class="coin-count" aria-hidden="true">${P[op].medals}<small>/${m.objective}</small></span></div>
      </div>
      <div class="rim-cards" aria-label="${held} cards in hand, ${P[op].reserve.length} in reserve">
        <div class="op-rack ${sniping ? 'sniping' : ''}" style="--step:${Math.min(14, 74 / Math.max(1, held - 1)).toFixed(1)}px">${P[op].rack.map((id, i) => cardBackHTML(op, heldOp.includes(id) ? id !== this.pulling && 'away' : lockedOp[i], i)).join('')}</div>
        <small>${P[op].reserve.length} left</small>
      </div>`);

    // my HUD
    const turnText = s.phase === 'over' ? 'Game over'
      : this.passScreen ? '' : s.current === me ? (s.pending ? 'Use your ability' : 'Your turn') : `${esc(this.o.names[op])}'s turn`;
    // your own HUD is part of the lid: coin sockets carved either side of the lock, and the turn sign
    const active = s.current === me && s.phase !== 'over', got = P[me].medals, half = Math.ceil(m.objective / 2);
    const sockets = (from, to) => Array.from({ length: to - from }, (_, i) => `<i class="${from + i < got ? 'won' : ''}"></i>`).join('');
    patch(this.$('.hud-me'), `
      <div class="lid-coins" role="img" aria-label="${got} of ${m.objective} medals"><div>${sockets(0, half)}</div><div>${sockets(half, m.objective)}<span class="coin-count" aria-hidden="true">${got}<small>/${m.objective}</small></span></div></div>
      <div class="lid-row">
        <div>${this.o.mode === 'bot' && this.myTurn && !this.shown && !this.recap && !this.say && !this.hush && this.o.coach ? `<button class="lid-replay" data-act="coach-hint">${ICON_HINT}Hint</button>` : this.o.mode === 'bot' && this.myTurn && !s.pending && !this.shown && !this.recap && !this.hush && !this.o.coach && lastTurn(s) ? `<button class="lid-replay" data-act="replay" aria-label="Replay the move">${ICON_REPLAY}Replay</button>` : this.o.onReact ? `<button class="brass say-btn" data-act="react" aria-label="Reactions">${ICON_SAY}</button>` : ''}</div>
        <div class="turn-sign ${active ? 'lit' : ''}">${P[me].jam ? `<span class="jam-sign"><i></i>${esc(abilityName('jam'))}!</span>` : `${s.phase !== 'over' && !this.passScreen && this.o.avatars?.[s.current] != null ? avatar(this.o.avatars[s.current]) : ''}<span>${turnText}</span>`}</div>
        <div></div>
      </div>`);

    // discarded troops shown face-up and faded beside the board: yours bottom-left, theirs top-right
    const showCols = !m.id.startsWith('stadium');
    for (const [sel, c] of [['.dcol.mine', me], ['.dcol.theirs', op]]) {
      const ids = showCols || (s.pending?.ability === 'revive' && s.current === c) ? s.discard.filter((id) => E.ownerOf(id) === c) : [];
      const col = this.$(sel); col.classList.toggle('brief', !showCols);
      patch(col, ids.map((id, i) => `<div class="dcard ${c}" data-k="${id}" style="z-index:${ids.length - i};--v:${wear(id)}">${flatCardImg(id)}</div>`).join(''));
    }

    // rack meter: 8 slots on the front of the chest, 4 on each side of the lock
    const lockedMe = E.lockedSlots(s, me);
    const pip = (i) => `<i class="${i < P[me].rack.length ? (lockedMe[i] ? 'on pin' : 'on') : ''}"></i>`;
    this.$('.rack-meter').setAttribute('aria-label', `${P[me].rack.length} of 8 Troops in your chest`);
    patch(this.$('.rack-meter'), [[0, 1, 2, 3], [4, 5, 6, 7]].map((g) => `<div class="rm-bar ${me}">${g.map(pip).join('')}</div>`).join(''));

    // the "Your turn!" sign when the turn comes to you
    const mineNow = this.myTurn && !s.pending;
    if (mineNow && !this.wasMine && !this.noting) { // (noting: the bot's cards are being told of first)
      const tb = this.$('.turn-banner'), sign = document.createElement('div');
      sign.className = 'turn-sign-big'; sign.innerHTML = '<i></i><i></i><b>Your turn!</b>';
      sign.addEventListener('animationend', (ev) => { if (ev.target === sign && ev.animationName !== 'signShine') sign.remove(); });
      // after cards drawn it gives the note about them half a second more (a blast times the sign itself: js/moves.js)
      const turn = s.log.findLast((e) => e.kind === 'end')?.turn, evs = s.log.filter((e) => e.turn === turn && e.kind !== 'end'), now = this.s;
      if (evs.at(-1)?.kind !== 'draw' || evs.some((e) => e.kind === 'steal' || e.kind === 'pick')) tb.replaceChildren(sign);
      else setTimeout(() => { if (this.s === now && this.wasMine && this.root.isConnected) tb.replaceChildren(sign); }, 500);
    }
    if (!this.flying && !this.noting) this.wasMine = mineNow;
    this.hear();

    // draw button
    const canDraw = this.myTurn && !s.pending && E.canDraw(s, me);
    const n = E.drawableCount(s, me, 2);
    this.$('.draw-btn').className = `draw-btn ${me} ${canDraw ? '' : 'disabled'}`;
    patch(this.$('.draw-btn'), `<div class="db-card">${[2, 1, 0].filter((i) => !i || P[me].reserve.length > i).map((i) => cardBackHTML(me, false, -1, P[me].reserve.length + 5 * i)).join('')}<u style="--v:${P[me].reserve.length % 6}">${piece('wear')}</u><b>+${n || 2}</b></div><small>${P[me].reserve.length} left</small>`);

    // hand
    this.$('.hand').classList.toggle('hexed', !!P[me].jam); // (a red cross on every ability it can stop)
    const hand = this.$('.hand');
    if (this.passScreen) {
      patch(hand, '');
    } else {
      // one card per troop (duplicates are shown separately), the one that came last first: next to the draw pile, always in view
      const lockedIds = [...P[me].locked];
      const cards = P[me].rack.map((id) => {
        const li = lockedIds.indexOf(id);
        const locked = li >= 0;
        if (locked) lockedIds.splice(li, 1);
        return { id, t: E.typeOf(id), locked: locked && !(heldMe.includes(id) && id === this.pulling) };
      }).filter((c) => !heldMe.includes(c.id) || c.id === this.pulling).reverse();
      const selectable = this.canSelectCards();
      const lay = [...hand.querySelectorAll('.card')].map((c) => [c, ['--x', '--y', '--r', '--z'].map((k) => [k, c.style.getPropertyValue(k)])]);
      patch(hand, cards.map((c) => cardHTML(c.id, {
        locked: c.locked,
        extraClass: `${this.sel === c.id ? 'selected' : ''} ${selectable && !c.locked && this.legalFor(c.t).length ? 'ready' : ''}`,
      })).join('') || '<div class="empty-hand">No Troops in your chest — draw!</div>');
      for (const [c, at] of lay) for (const [k, v] of at) c.style.setProperty(k, v); // each still lies where it did, and slides from there
    }
    const ice = this.m.freeze && !this.passScreen && P[me].locked.length ? s.turn + P[me].locked.join() : ''; if (ice && ice !== this.ice) { const i = [...hand.querySelectorAll('.card')].findLastIndex((c) => c.classList.contains('locked') || c.dataset.id === this.pulling); this.handPos = Math.min(Math.max(0, i), Math.max(i - HAND_SHOWN + 1, this.handPos || 0)); } this.ice = ice; // a card that has just been frozen is not left under the others
    this.layoutHand(); if (m.freeze) this.tower([...heldMe, ...heldOp]);
    this.shownHand = this.passScreen ? null : { color: me, ids: [...P[me].rack] };

    this.renderPrompt();
    this.renderOverlay();
    // Messages float over the lid, so the chest's height is constant. The lid is a little shorter than it
    // used to be (--lid-saved): that uncovers more map below the board instead of zooming it (see fitBoard).
    const g = this.$('.game');
    const chest = this.$('.hand-area'), tray = Math.round(chest.offsetHeight + parseFloat(getComputedStyle(chest).bottom)) - LID_OVERLAP, top = this.$('.hud-top').offsetHeight;
    if (!(Math.abs(tray - (this.trayH || 0)) <= 3)) { this.trayH = tray; g.style.setProperty('--tray-h', tray + 'px'); } // ignore pixel-level wobble
    g.style.setProperty('--top-h', Math.max(0, top - 22) + 'px');
    this.fitBoard();
    this.o.guide?.point();
  }

  // Lay the cards out in one row inside the chest: four show in full, the rest wait in a tight stack under the fourth,
  // and those gone past in another under the first.
  // Sliding the row deals them from one stack to the other (handPos = how many cards have gone past on the left).
  layoutHand() {
    const hand = this.$('.hand'), cards = [...hand.querySelectorAll('.card')], u = this.$('.chest-box').offsetWidth / 1229;
    this.handEnd = Math.max(0, cards.length - HAND_SHOWN);
    this.handStep = CARD_STEP * u;
    hand.classList.toggle('many', this.handEnd > 0);
    if (!this.laid && cards.length) { this.laid = true; hand.classList.add('sliding'); requestAnimationFrame(() => requestAnimationFrame(() => { if (!this.swipe?.sliding) hand.classList.remove('sliding'); })); } // the first time they lie there, and do not slide into place
    this.slideHand(this.handPos);
  }

  // Slides the row so that cards a to b are in view (as many as fit).
  reveal(a, b) {
    const pos = this.handPos || 0;
    if (b > pos + HAND_SHOWN - 1 || a < pos) this.slideHand(Math.min(a, Math.max(0, b - HAND_SHOWN + 1)));
  }

  // Where the card at a place in the row lies (0 is the first in view): from the fourth on each peeks out a little less.
  handSpot(p) {
    if (p < 0) { const peek = (-p) ** 0.8; return { x: -1.9 * peek, y: -2.4 * peek, r: -0.5 * peek, deep: -p }; }
    const deep = Math.max(0, p - HAND_SHOWN + 1), peek = deep ** 0.8;
    return { x: Math.min(p, HAND_SHOWN - 1) * this.handStep + 3.1 * peek, y: -2.4 * peek, r: 0.7 * peek, deep };
  }

  // Runs on every frame of a swipe: only moves the finished cards, so nothing is measured or redrawn.
  slideHand(pos) {
    this.handPos = Math.min(this.handEnd, Math.max(0, pos || 0));
    const hand = this.$('.hand');
    [...hand.children].forEach((c, i) => {
      if (!c.classList.contains('card')) return;
      const { x, y, r, deep } = this.handSpot(i - this.handPos), st = c.style;
      st.setProperty('--x', `${x.toFixed(1)}px`); st.setProperty('--y', `${y.toFixed(1)}px`); st.setProperty('--r', `${r.toFixed(2)}deg`); st.setProperty('--z', deep > 0 ? (i < this.handPos ? i - 9 : -i) : 1);
      c.classList.toggle('under', deep > 0.5);
    });
  }

  // Zoom the board so the playable area fills the space between the HUD and the tray.
  fitBoard() {
    // discard columns sit on opposite sides, so each may use nearly the board's full height; cards only
    // overlap once that runs out (a card is 48px tall plus a 9px tab)
    const space = this.$('.board-wrap').clientHeight - 16;
    for (const col of this.root.querySelectorAll('.dcol')) {
      const n = col.childElementCount, theirs = col.classList.contains('theirs'), room = col.classList.contains('brief') ? (theirs ? 76 : 128) : space - (theirs ? 10 : 0); // theirs starts lower, clear of the top rim; on the Quidditch pitch both keep clear of the towers
      col.style.setProperty('--dgap', `${n > 1 ? Math.min(4, (room - n * 57) / (n - 1)) : 4}px`);
    }
    const holder = this.$('.board-holder');
    const st = getComputedStyle(this.$('.chest')), saved = (parseFloat(st.getPropertyValue('--lid-saved')) || 0) + (parseFloat(st.scrollMarginBottom) || 0);
    const cw = holder.clientWidth, ch = holder.clientHeight - saved;
    if (!cw || !ch) return;
    const b = contentBox(this.m, this.viewer === 'blue');
    let w = b.x1 - b.x0, h = b.y1 - b.y0;
    const ca = cw / ch;
    if (w / h > ca) h = w / ca; else w = h * ca;
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    let x = cx - w / 2, y = cy - h / 2;
    h += saved * (w / cw); // the uncovered strip, at the same zoom
    // keep the view inside the rendered image when it fits, so its edges never show
    if (w <= IMG_W) x = Math.min(Math.max(x, 0), IMG_W - w);
    if (h <= IMG_H) y = Math.min(Math.max(y, 0), IMG_H - h);
    else { // map shorter than the space: tuck the gaps under the HUD (22px) and the lid first, then split the rest
      const px = w / cw, gap = (h - IMG_H) / px;
      y = -px * (gap <= 22 + LID_OVERLAP ? Math.min(gap, 22) : 22 + (gap - 22 - LID_OVERLAP) / 2);
    }
    // toys on the far row of a map seen straight down stand taller than the map: show a little ground above it
    if (this.m.flat) y = Math.min(y, -46 - 8 * (w / cw));
    const vb = `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
    holder.querySelectorAll('svg.board').forEach((el) => { if (el.getAttribute('viewBox') !== vb) el.setAttribute('viewBox', vb); });
    const k = cw / w;
    for (const flow of holder.querySelectorAll('.flow, .bl-held')) Object.assign(flow.style, { left: `${(-x * k).toFixed(1)}px`, top: `${(-y * k).toFixed(1)}px`, width: `${(IMG_W * k).toFixed(1)}px`, height: `${(IMG_H * k).toFixed(1)}px` });
  }

  canSelectCards() {
    if (!this.myTurn || (this.o.guide && !this.o.guide.acting())) return false;
    const pd = this.s.pending;
    return !pd || pd.kind === 'extra';
  }

  // The cards in Rapunzel's tower look out of its window: yours shows who it is, theirs only its back. One that is let go flies home.
  tower(held) {
    const box = this.$('.bl-held');
    if (this.haired !== this.viewer) { this.haired = this.viewer; hairReady(this.viewer === 'blue'); carpetReady(); roseReady(); }
    const s = this.s, me = this.viewer, [x, y, k] = windowOf(me === 'blue'), p = (v) => `${+(v / 16).toFixed(3)}%`, w = CARD * k, was = this.kept; held = held.filter((id) => id !== this.pulling);
    patch(box, held.map((id, i) => `<div class="kept" data-k="${id}" style="left:${p(x - w / 2 + 7 * k * i)};top:${p(y - w * .67)};width:${p(w)};height:${p(w * 1.335)}">${E.ownerOf(id) === me ? `<div class="dcard ${me}" style="--v:${wear(id)}">${flatCardImg(id)}</div>` : cardBackHTML(E.ownerOf(id), false, 0, wear(id))}</div>`).join(''));
    this.kept = { ids: held, me, turn: s.turn, shown: !!this.shown };
    if (was && was.me === me && !this.passScreen && !calm() && !this.shown && (was.shown || was.turn < s.turn)) for (const id of was.ids) if (!held.includes(id) && s.players[E.ownerOf(id)].rack.includes(id)) comesBack(this, id);
  }

  legalFor(t) { const l = E.legalNodesForType(this.s, this.viewer, t); return this.o.guide ? this.o.guide.only(t, l) : l; }

  highlights() {
    const out = this.o.guide?.marks() || [];
    if (!this.myTurn) return out;
    const pd = this.s.pending;
    if (this.sel && this.canSelectCards()) for (const n of this.legalFor(E.typeOf(this.sel))) out.push([n, 'place']);
    if (pd?.kind === 'smash') pd.targets.forEach((n) => out.push([n, 'target']));
    if (pd?.kind === 'retreat') pd.targets.forEach((n) => out.push([n, 'own']));
    if (pd?.kind === 'push') {
      if (!this.pushFrom) pd.targets.forEach((n) => out.push([n, 'target']));
      else E.pushDestinations(this.s, this.pushFrom).forEach((n) => out.push([n, 'dest']));
    }
    return out;
  }

  // Messages are one kind of panel set into the chest lid: portrait, gold headline, short text, buttons.
  renderPrompt() {
    const el = this.$('.prompt');
    const s = this.s, pd = s.pending;
    const face = (t, color, src = cardArtSrc(t, color)) => { return `<div class="msg-pic ${color}">${src ? `<img src="${src}" alt="" decoding="sync">` : troopArt(t, color)}</div>`; };
    const icon = (k) => `<div class="msg-pic base">${SPECIAL_ICON[k] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${SPECIAL_ICON[k]}</svg>` : '<b>★</b>'}</div>`;
    const btn = (act, label, cls = '') => `<button class="msg-btn ${cls}" data-act="${act}">${label}</button>`;
    const panel = (kind, pic, tag, title, text, btns = '', close = '') => `<div class="msg ${kind}">${pic}<div class="msg-txt">${tag ? `<small>${tag}</small>` : ''}<h4>${title}</h4>${text ? `<p>${text}</p>` : ''}</div>${btns ? `<div class="msg-btns">${btns}</div>` : ''}${close ? `<button class="msg-x" data-act="${close}" aria-label="Cancel"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg></button>` : ''}</div>`;
    const bare = (t) => { const src = cardArtSrc(t, this.viewer); return src ? `<img src="${src}" alt="" decoding="sync">` : troopArt(t, this.viewer); };
    if (this.say && !this.say.keep && !this.say.stay && (this.sel || this.ghost || this.asks)) this.say = null;
    let html = '', lid = null; // a question with one button goes on the chest's lid with a jewel; anything that needs the board keeps to the low plate
    const bot = this.o.mode === 'bot', told = this.recap;
    if (bot && told && !this.shown && !told.timer) told.timer = setTimeout(() => { // read by now: it makes way, and Replay stays on the chest
      told.timer = 0; if (this.recap !== told || this.shown || !this.root.isConnected) return;
      const away = () => { if (this.recap === told) { this.recap = null; this.render(); } }, msg = el.querySelector('.msg'); if (calm() || !msg) return away();
      msg.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(10px) scale(.96)', opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).onfinish = away;
    }, 3200);
    if (this.shown) html = '';
    else if (this.say && s.phase !== 'over' && (this.say.stay || (!this.sel && !this.ghost && !this.asks))) { // the coach speaks (js/coach.js)
      const w = this.say; html = panel(`recap says ${w.cls || ''}`, face(this.o.face, E.other(this.viewer), faceArtSrc(this.o.face, E.other(this.viewer))), '', w.title, esc(w.text), w.btns.map(([a, l, c = '']) => btn(a, l, c)).join('')) + (w.step ? `<i class="tut-way" style="--way:${w.step.toFixed(3)}"></i>` : '');
    }
    else if (this.recap && !this.ghost) {
      const { color, lines, id } = this.recap;
      html = panel('recap', id ? face(E.typeOf(id), E.ownerOf(id)) : icon('draw'), `${esc(this.o.names[color])}'s move`, lines[0].replace(/\.$/, ''), lines.slice(1).join(' '), (this.recap.again ? `<button class="msg-btn quiet again" data-act="replay" aria-label="Replay the move">${ICON_REPLAY}Replay</button>` : '') + btn('dismiss-recap', 'OK'));
    } else if (this.asks && this.myTurn && !pd && !this.sel && !this.ghost && E.canDraw(s, this.viewer)) {
      const n = E.drawableCount(s, this.viewer, 2);
      lid = { pic: `<div class="mount-deck">${[1, 0].slice(2 - n).map((i) => cardBackHTML(this.viewer, false, -1, s.players[this.viewer].reserve.length + 5 * i)).join('')}</div>`, title: `Draw ${n} Troop${n > 1 ? 's' : ''}?`, text: 'This uses your whole turn.', color: 'p', act: 'do-draw', label: 'Draw', cancel: true };
    } else if (this.ghost) {
      const t = E.typeOf(this.ghost.id);
      lid = { pic: bare(t), title: `Deploy ${TROOPS[t].name}?`, text: this.blocked(t) || TROOPS[t].brief, act: 'confirm', label: 'Deploy', cancel: true, hexed: !!this.blocked(t) };
    } else if ((this.myTurn || this.ringing) && pd) {
      const src = pd.ability ? esc(abilityName(pd.ability)) : typeof pd.src === 'number' ? TROOPS[pd.src].name : specialName(this.m, pd.src, pd.node);
      const pic = typeof pd.src === 'number' ? face(pd.src, this.viewer) : icon(lookOf(this.m, pd.src, pd.node));
      const toy = typeof pd.src === 'number' && !pd.ability;
      // the toy in the picture needs no name; a base or a random ability does, and then the text is one short line
      const jewel = (color, act, label, title, text, short = text, long = text) => { if (pd.ability) lid = { pic, spell: abilityName(pd.ability), title, text: long, color: pd.ability === 'revive' ? 'c' : 'r', act, skip: !pd.mandatory }; else lid = { pic: typeof pd.src === 'number' ? bare(pd.src) : pic, tag: toy ? '' : src, title, text: toy ? text : short, color, act, label, skip: !pd.mandatory }; };
      const ask = (title, text, btns = '', skip = true) => panel('effect', pic, toy ? '' : src, title, text, btns + (skip && !pd.mandatory ? btn('skip', 'Skip', 'quiet') : ''));
      switch (pd.kind) {
        case 'draw': jewel('p', 'use', 'Draw', `Draw ${pd.n} Troop${pd.n > 1 ? 's' : ''}?`, 'From your reserve.'); break;
        case 'steal': jewel('r', 'use', 'Blast!', 'Blast a Troop?', "Discards 1 random Troop from your opponent's rack.", 'Discards 1 at random.'); break;
        case 'extra': html = ask('Place 1 extra Troop', 'Pick a card, then a base.'); break;
        case 'smash': html = ask('Smash an enemy Troop', 'Tap one right next to your Troop.'); break;
        case 'retreat': html = ask('Bring a Troop back', 'Tap one of your other Troops to return it to your rack.'); break;
        case 'push': html = this.pushFrom ? ask('Push it where?', 'Tap a glowing base.', btn('push-back', 'Back', 'quiet'))
          : ask('Push an enemy Troop', 'Tap one right next to your Troop.'); break;
        case 'revive': if (lookOf(this.m, '', pd.node) === 'rose') { roseReady(); jewel('f', 'revive', 'Revive', 'Revive a Troop?', 'Pick 1 of your discards.'); break; }
          if (lookOf(this.m, '', pd.node) === 'carpet') { carpetReady(); jewel('p', 'revive', 'Revive', 'Revive a Troop?', 'Pick 1 of your discards.'); break; }
          jewel('g', 'revive', 'Revive', 'Revive a Troop?', 'Brings one of yours back from the discard.', 'From your discard pile.', 'Bring one back from your discards.'); break;
        case 'pick': if (pd.src === 'pick') { // the ring of the Shire: first the jewel fetches it, then it lies in the jewel's place
          const have = this.ringOf === s; if (!have && !calm()) ringReady();
          lid = { pic, tag: src, title: have ? 'Use the ring?' : 'A gold ring!', text: have ? 'Pick a card to discard.' : 'Tap to collect it.', color: 'g', act: have ? 'pick' : 'ring', label: have ? 'Use\nRing' : 'Collect\nRing', skip: true, ring: have ? 'ring' : this.ringing ? 'ring bare' : 'two' }; break;
        }
          jewel('r', 'pick', 'Discard', 'Discard a Troop?', "Choose 1 from your opponent's hand.", 'Pick 1 from their hand.', 'See their hand and choose one.'); break;
        case 'jam': jewel('r', 'use', '', 'Block an ability?', '', '', "Your opponent's next Troop ability won't work."); break;
        case 'snipe': if (lookOf(this.m, '', pd.node) === 'hair') { jewel('y', 'use', 'Lasso!', 'Lasso a card?', 'Takes 1 at random.'); break; }
          if (this.m.freeze) { jewel('c', 'use', 'Freeze!', 'Freeze a card?', 'Freezes 1 at random.'); break; }
          html = ask('Pin down a card', "Tap a card on your opponent's rack (top). They can't place it next turn.", '', false); break;
      }
    } else if (this.sel && this.myTurn) {
      const t = E.typeOf(this.sel), legal = this.legalFor(t).length;
      html = panel('info', face(t, this.viewer), TROOPS[t].title, TROOPS[t].name, `${this.blocked(t) ? `<b class="hexed">${this.blocked(t)}</b>` : TROOPS[t].brief}${legal ? '' : ' <em>No open base for it right now.</em>'}`);
    }
    const up = !!lid; // the lid rises with the question and the button on it, and goes down still showing them
    if (lid) {
      const put = (sel, k, v) => { const e = this.$(sel); if (e[k] !== v) e[k] = v; }, src = (sel, v) => { const e = this.$(sel); if (e.getAttribute('src') !== v) e.setAttribute('src', v); };
      const deploy = lid.act === 'confirm', c = lid.color || 'g';
      patch(this.$('.mount-pic'), lid.pic); put('.mount-txt small', 'textContent', lid.tag || ''); put('.mount-txt h4', 'textContent', lid.title); put('.mount-txt p', 'textContent', lid.text);
      src('.mount-bg', deploy ? 'assets/ui/deploy-plate2.webp' : lid.cancel ? 'assets/ui/draw-plate.webp' : `assets/ui/ask-${'yf'.includes(c) ? 'r' : c}${(lid.spell || c === 'y' || c === 'c') && !lid.skip ? 2 : ''}.webp`); src('.mount-gem img', lid.ring === 'ring' ? 'assets/ui/ring.webp' : c === 'g' ? 'assets/ui/deploy-gem2.webp' : `assets/ui/gem-${c}.webp`);
      const said = lid.spell ? lid.spell.replace(/ /g, '\n') : lid.label, b = this.$('.mount-gem b'); put('.mount-gem b', 'textContent', said); b.style.fontSize = lid.spell ? `calc(${spellSize(said)} * var(--u))` : ''; this.$('.mount-gem').dataset.act = lid.act;
      this.$('.mount').className = `mount ${c}${lid.cancel ? ' deploy' : ''}${lid.skip ? ' skips' : ''}${lid.spell ? ' spelt' : lid.label.length > 6 ? ' long' : ''}${lid.tag ? ' tagged' : ''}${lid.ring ? ` ${lid.ring}` : ''}${lid.hexed ? ' hexed' : ''}`;
    }
    this.$('.chest').classList.toggle('picking', !!html && !!this.sel);
    this.$('.chest').classList.toggle('mounted', up); this.$('.mount').setAttribute('aria-hidden', !up);
    patch(el, html); // a panel that is already up stays put and only changes its words and picture
  }

  renderOverlay() {
    const layer = this.$('.sheet-layer');
    const s = this.s;
    if (this.passScreen) {
      layer.innerHTML = `<div class="overlay pass ${s.current}"><div class="panel">
        <h2>${esc(this.o.names[s.current])}'s turn</h2><p>Pass the phone, then tap when ready.</p>
        <button class="btn go big" data-act="ready">I'm ${esc(this.o.names[s.current])}</button></div></div>`;
      return;
    }
    if (this.shown && !this.replay?.sealed) { if (!layer.querySelector('.sheet')) layer.innerHTML = ''; return; } // the result waits for the move
    if (this.shown || this.winning) { if (!layer.querySelector('.win-cover')) layer.innerHTML = '<div class="win-cover" data-act="skip-win"></div>'; return; }
    if (s.phase === 'over' && this.o.guide) { if (!layer.querySelector('.overlay')) layer.innerHTML = this.o.guide.over(); return this.o.guide.finish(); }
    if (s.phase === 'over' && !this.dismissedOver) {
      const won = this.o.mode === 'local' ? null : s.winner === this.viewer, tally = this.o.tally?.(), gain = this.o.gain?.();
      const reason = { told: 'This game ended on your friend\'s phone, and its last move never got here.', hq: 'H.Q. captured!', medals: 'Medal objective reached!', stuck: 'A player could not draw or place — most medals wins (ties go against the stuck player).', resign: won === null ? `${esc(this.o.names[E.other(s.winner)])} resigned.` : won ? 'Your opponent resigned.' : 'You resigned.' }[s.reason] || '';
      layer.innerHTML = `<div class="overlay over"><div class="panel ${s.winner}">
        <div class="trophy">${this.o.avatars?.[s.winner] != null ? `<img src="${avatarArt(this.o.avatars[s.winner])}" alt="">` : ((t) => (faceArtSrc(t, s.winner) ? `<img src="${faceArtSrc(t, s.winner)}" alt="">` : troopArt(t, s.winner)))(won === false ? this.o.face ?? 7 : 7)}</div>
        <h2>${won === null ? `${esc(this.o.names[s.winner])} wins!` : won ? 'Victory!' : 'Defeat'}</h2>
        <p>${reason}</p>${this.o.note ? `<div class="coach-note"><img src="${faceArtSrc(this.o.face, E.other(this.viewer))}" alt=""><p>${esc(this.o.note())}</p></div>` : ''}${gain ? `<div class="gain" role="img" aria-label="${gain.n} trophies, ${gain.d < 0 ? 'down' : 'up'} ${Math.abs(gain.d)}"><img src="assets/ui/trophy.webp" alt=""><b>${cupCount(gain.n)}</b><em class="${gain.d < 0 ? 'down' : 'up'}">${gain.d < 0 ? '−' : '+'}${Math.abs(gain.d)}</em></div>` : ''}<div class="score">${['red', 'blue'].map((c) => `<div class="${c}${c === s.winner ? ' won' : ''}"><small>${this.o.avatars?.[c] != null ? avatar(this.o.avatars[c]) : ''}<span>${esc(this.o.names[c])}</span></small><b><i></i>${s.players[c].medals}</b></div>`).join('')}</div>
        ${tally ? `<div class="tally"><small>Games won</small>${['red', 'blue'].map((c) => `<b class="${c}${c === s.winner ? ' up' : ''}">${tally[c]}</b>`).join('')}</div>` : ''}
        ${this.o.onReact && this.o.here?.() ? `<button class="btn small react-btn" data-act="react">${ICON_SAY}React</button>` : ''}
        ${this.o.onReview ? '<button class="btn review-btn" data-act="review">Game review</button>' : ''}
        <div class="row"><button class="btn ghosty" data-act="see-board">See board</button>
        ${this.o.onRematch ? '<button class="btn go" data-act="rematch">Rematch</button>' : ''}
        <button class="btn" data-act="exit">Home</button></div></div></div>`;
      if (gain && !this.gained) { this.gained = true; this.countCups(layer.querySelector('.gain'), gain); }
      return;
    }
    if (!layer.querySelector('.sheet')) layer.innerHTML = '';
  }

  // ------------------------------------------------------------ sheets
  // Close what is open. The send message slides back down first (see .sheet-layer.sending).
  closeSheet() {
    const layer = this.$('.sheet-layer'), el = layer.querySelector('.sheet');
    const done = () => { layer.classList.remove('sending', 'leaving'); layer.innerHTML = ''; this.renderOverlay(); };
    if (!el || calm()) return done();
    if (layer.classList.contains('leaving')) return;
    layer.classList.add('leaving');
    setTimeout(() => { if (el.isConnected) done(); }, layer.classList.contains('sending') ? 260 : 200);
  }
  // the trophies run up (or down) to the new total, once
  countCups(el, { n, d }) {
    if (calm() || !d) return;
    const b = el.firstElementChild.nextElementSibling, from = performance.now() + 650, long = 900;
    el.classList.add('run'); b.textContent = cupCount(n - d);
    const step = (now) => {
      if (!b.isConnected) return;
      const t = Math.min(1, Math.max(0, (now - from) / long)); b.textContent = cupCount(Math.round(n - d + d * (1 - (1 - t) ** 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  sheet(html) {
    // over one that is open already it only changes what is on it; the same one again does not move at all
    const layer = this.$('.sheet-layer'), was = !layer.classList.contains('leaving') && layer.querySelector('.sheet'), name = was && was.querySelector('h3')?.textContent, high = was ? was.offsetHeight : 0;
    layer.classList.remove('sending', 'leaving');
    layer.innerHTML = `<div class="sheet-bg" data-act="close-sheet"></div><div class="sheet carved">${html}<button class="mount-x sheet-x" data-act="close-sheet" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="4" stroke-linecap="round"></path></svg></button></div>`;
    if (was) layer.style.setProperty('--up', `${Math.max(0, layer.querySelector('.sheet').offsetHeight - high)}px`); layer.classList.toggle('swap', !!was); layer.classList.toggle('still', !!was && name === layer.querySelector('.sheet h3')?.textContent);
  }

  nodeInfo(nodeId) {
    const n = this.m.nodes[nodeId];
    const st = this.s.stacks[nodeId] || [];
    let title = n.hq ? `${tone(n.hq, TEAM[n.hq]).name} H.Q.` : n.special ? specialName(this.m, n.special, nodeId) : 'Base';
    let text = n.hq ? 'Place a Troop on the enemy H.Q. to win instantly. It must be connected to your H.Q.' : n.special === 'mystery' ? mysteryText() : n.special ? SPECIALS[lookOf(this.m, n.special, nodeId)].text : 'An ordinary base.';
    if (n.allow) text += ` Allowed: ${badgeHTML(0)} ${n.allow.join(', ')}.`;
    this.sheet(`<h3>${title}</h3><p>${text}</p>
      ${st.length ? `<h4>Stack (top first)</h4><div class="stack-list">${[...st].reverse().map((id) => cardHTML(id)).join('')}</div>` : ''}`);
  }

  // A temple of the City of Clouds lights up when it gives its extra Troop.
  beam(node, wait = 0) {
    const el = templeBeam(this.m, this.viewer === 'blue', node); if (!el) return;
    setTimeout(() => { const over = this.$('.city .beams'); if (!over) return; over.append(el); setTimeout(() => el.remove(), 3200); }, wait);
  }

  // ------------------------------------------------------------ actions
  act(action) {
    let next;
    try { next = E.apply(this.s, action); } catch (e) { this.toast(e.message); return; }
    this.o.onMove?.(action); this.say = null; this.sure = null; this.actedAt = performance.now();
    for (const b of this.root.querySelectorAll('[data-act=skip].sure')) { b.textContent = 'Skip'; b.classList.remove('sure'); }
    const prev = this.s;
    this.sel = null; this.ghost = null; this.asks = false; this.pushFrom = null; this.recap = null; this.recent = new Set();
    const newRegions = next.log.slice(prev.log.length).filter((e) => e.kind === 'region' && e.color === this.viewer);
    if (newRegions.length) { if (calm()) this.toast(`+${newRegions.reduce((a, e) => a + e.medals, 0)} medals!`, 'gold'); } // otherwise the coins tell it (js/moves.js)
    const lines = next.log.slice(prev.log.length).filter((e) => ['smash', 'steal', 'push', 'revive', 'retreat', 'pick', 'jam', 'jammed'].includes(e.kind)); // (what a tower gave you is on the jewel)
    for (const e of lines) if ((e.kind !== 'steal' || calm()) && e.kind !== 'revive' && !(e.kind === 'pick' && this.s.pending?.src === 'pick')) this.toast(describeEvent(e, this.viewer, this.o.names, this.m));
    const passes = this.o.mode === 'local' && next.phase !== 'over' && next.current !== prev.current; if (passes) this.held = prev.current;
    this.setState(next); this.cast = null;
    if (prev.pending?.src === 'draw' && !action.skip) this.beam(prev.pending.node);
    const turnOver = next.phase === 'over' || next.current !== prev.current;
    const finish = () => {
      if (next.phase === 'over') this.endSound();
      if (passes) setTimeout(() => { if (!this.root.isConnected || this.s !== next) return; this.held = null; this.passScreen = true; this.render(); }, this.seenIn(next, prev));
      this.o.onCommit?.(next, this);
    };
    if (!turnOver) return;
    finish();
  }

  // How long a move goes on after its last tap, for the phone to be handed over only then: a shot, the coins, or a look at the cards that came
  seenIn(s, prev) {
    const kinds = s.log.slice(prev.log.length).map((e) => e.kind), has = (...k) => kinds.some((x) => k.includes(x));
    return Math.max(has('steal', 'pick') && !calm() ? BLAST + 500 : has('snipe') && this.m.freeze && !calm() ? Math.max(ICE, LASSO) + 500 : 0, has('revive') && this.m.freeze && !calm() ? comeBack(s, s.log.findLast((e) => e.kind === 'revive'), true).all + 300 : 0, has('draw', 'revive', 'retreat') ? 2000 : 1200, (this.coinsDone || 0) - performance.now() + 500);
  }

  // The opponent drew cards: said as it happens (your own just come into your hand).
  // What to say of this character's ability while the other player's spell (js/abilities.js) lies on you: the next one does nothing
  blocked(t) {
    if (!this.s.players[this.viewer].jam || t === 0 || t === 7) return '';
    return `Blocked by ${esc(abilityName('jam'))}!`;
  }
  drewNote(e) { if (e.color !== this.viewer) this.toast(`${drewHTML(e.n, e.color)}${describeEvent(e, this.viewer, this.o.names).slice(0, -1)}`, 'cards'); }

  toast(msg, cls = '') {
    const el = document.createElement('div');
    el.className = `toast ${cls}`;
    el.innerHTML = msg;
    this.$('.toast-layer').appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  tapNode(nodeId) {
    if (this.flying) return;
    if (this.shown) return this.replay?.end();
    const s = this.s, pd = s.pending;
    if (!this.myTurn) return this.nodeInfo(nodeId);
    if (this.o.guide?.acting() && !this.o.guide.may('node', nodeId)) return;
    const other = this.ghost && this.ghost.node !== nodeId && this.legalFor(E.typeOf(this.ghost.id)).includes(nodeId); // another base: the toy goes there instead
    if ((this.ghost && !other) || this.asks) { this.ghost = null; this.asks = false; this.render(); return; }
    if (this.sel && this.canSelectCards()) {
      if (this.legalFor(E.typeOf(this.sel)).includes(nodeId)) {
        this.ghost = { id: this.sel, node: nodeId };
        sfx('spot');
        return this.render();
      }
      this.sel = null;
      return this.render();
    }
    if (pd?.kind === 'smash' && pd.targets.includes(nodeId)) return this.act({ type: 'choose', node: nodeId });
    if (pd?.kind === 'retreat' && pd.targets.includes(nodeId)) return this.act({ type: 'choose', node: nodeId });
    if (pd?.kind === 'push') {
      if (!this.pushFrom && pd.targets.includes(nodeId)) { this.pushFrom = nodeId; return this.render(); }
      if (this.pushFrom && E.pushDestinations(s, this.pushFrom).includes(nodeId)) return this.act({ type: 'choose', node: this.pushFrom, dest: nodeId });
    }
    this.nodeInfo(nodeId);
  }

  confirmGhost() {
    if (!this.ghost || this.flying) return;
    const { id, node } = this.ghost, go = () => this.act(this.s.pending?.kind === 'extra' ? { type: 'choose', id, node } : { type: 'place', id, node });
    const how = throwCard(this, id); if (!how) return go();
    // the move itself is made as the card turns into the toy, so all that follows from it comes after
    this.flying = true; this.sel = null; this.ghost = null; this.render();
    setTimeout(() => {
      this.flying = false; if (!this.root.isConnected) return;
      const under = this.$(`.bl-dyn .stack[data-node="${node}"] .token`); under?.remove(); this.thrown = { ...how, node, under }; // the toy it lands on stays until it does
      go(); this.thrown = null;
    }, how.ms);
  }

  pickCard(type) {
    const me = this.viewer;
    const avail = E.placeableRack(this.s, me).filter((id) => E.typeOf(id) === type);
    return avail[0] || null;
  }

  // ------------------------------------------------------------ input
  bind() {
    const root = this.root;
    for (const t of ['pointerdown', 'pointerup', 'pointercancel']) root.addEventListener(t, (ev) => { // the jewel goes in under the finger
      this.$('.mount-gem')?.classList.toggle('down', t === 'pointerdown' && !!ev.target.closest?.('.mount-gem, .mount-tick'));
    }, { passive: true });
    root.addEventListener('click', (ev) => {
      const a = ev.target.closest('.mount-tick') ? this.$('.mount-gem') : ev.target.closest('[data-act]'); // (an iPhone's own switch lies unseen over the jewel: it ticks when a finger flips it, the only way there)
      if (a) return this.onAct(a.dataset.act, a);
      if (this.shown && !this.replay?.sealed && ev.target.closest('.board-wrap')) return this.replay?.end();
      const hit = ev.target.closest('.hit[data-node]'); // (the chest itself is .hit for a moment when the jewel is pressed)
      if (hit) return this.tapNode(hit.dataset.node);
      const back = ev.target.closest('.op-rack .card-back');
      if (back && this.myTurn && this.s.pending?.kind === 'snipe' && !this.m.freeze) {
        if (back.classList.contains('locked')) return this.toast('Already pinned.');
        return this.act({ type: 'choose', index: +back.dataset.index });
      }
      if (this.suppressClick || (this.tapDone && ev.detail)) return;
      clearTimeout(this.tapTimer);
      this.chestTap(ev.target);
    });

    // a sideways swipe anywhere on the box slides the hand
    const hand = this.$('.hand'), box = this.$('.chest-box');
    box.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      if (!this.wheeling) this.flicked = Math.round(this.handPos || 0);
      this.wheeling = true; this.slideHand((this.handPos || 0) + (ev.deltaX || ev.deltaY) / 120); this.flick();
      clearTimeout(this.wheelTimer);
      this.wheelTimer = setTimeout(() => { this.wheeling = false; this.slideHand(Math.round(this.handPos)); this.flick(); }, 160);
    }, { passive: false });
    box.addEventListener('pointerdown', (ev) => {
      this.tapDone = false;
      this.swipe = { target: ev.target, x: ev.clientX, y: ev.clientY, id: ev.pointerId, pos: this.handPos || 0 };
    });
    window.addEventListener('pointermove', this._mv = (ev) => {
      const d = this.swipe;
      if (!d || d.id !== ev.pointerId) return;
      const dx = ev.clientX - d.x, dy = ev.clientY - d.y;
      if (d.sliding) {
        ev.preventDefault();
        d.speed = 0.6 * (d.speed || 0) + 0.4 * (ev.clientX - d.lastX) / Math.max(1, ev.timeStamp - d.lastT); // px per ms
        d.lastX = ev.clientX; d.lastT = ev.timeStamp;
        this.slideHand(d.pos - (ev.clientX - d.slideX) / this.handStep);
        return this.flick();
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        const k = Math.round(this.handPos || 0) + 1, one = hand.querySelectorAll('.card')[k]; // a card that is in the open, in no stack
        d.pos = one && !one.classList.contains('selected') ? Math.min(this.handEnd, Math.max(0, k - new DOMMatrix(getComputedStyle(one).transform).m41 / this.handStep)) : this.handPos || 0; // may still be gliding: carry on from what is seen
        this.flicked = Math.round(d.pos);
        d.sliding = true; d.slideX = d.lastX = ev.clientX; d.lastT = ev.timeStamp;
        hand.classList.add('sliding');
      }
    }, { passive: false });
    this._up = (ev) => {
      const d = this.swipe;
      this.endSlide(ev);
      this.swipe = null;
      // browsers can leave out the click of a tap that comes soon after a flick: if none arrives, act on the tap here
      if (ev.type === 'pointerup' && d && !d.sliding && d.id === ev.pointerId && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 10) {
        clearTimeout(this.tapTimer);
        this.tapTimer = setTimeout(() => { this.tapDone = true; if (d.target.isConnected) this.chestTap(d.target); }, 80);
      }
    };
    window.addEventListener('pointerup', this._up);
    window.addEventListener('pointercancel', this._up);
  }

  destroy() {
    window.removeEventListener('pointermove', this._mv);
    window.removeEventListener('pointerup', this._up);
    window.removeEventListener('pointercancel', this._up);
    window.removeEventListener('resize', this._resize);
    window.removeEventListener('pointerdown', this._stir, true); clearTimeout(this.restTimer);
    clearTimeout(this.botTimer);
    clearTimeout(this.tapTimer);
    this.gone = true; clearTimeout(this.warmTimer); clearTimeout(this.countTimer);
    this.stopSprites?.(); this.stopShow?.(); this.stopReplay();
  }

  chestTap(el) {
    if (this.shown) { // a tap ends the replay; once the move has been made it picks up the card as well, with no waiting
      const { sealed, made } = this.replay || {}; if (sealed) return;
      this.replay?.end(); if (!made || !this.myTurn) return;
    }
    const card = el.closest('.hand .card');
    if (card) this.onCardTap(card);
    else if (el.closest('.draw-btn')) this.onDraw();
  }

  // The sound of the cards going from one stack to the other: one for each that has passed since the last. over: ms they take to get there.
  flick(over = 0) {
    const pos = this.handPos || 0, was = this.flicked ?? 0, n = Math.round(pos) - was;
    if (Math.abs(pos - was) < 0.6 || !n) return; // a finger that trembles halfway is not heard
    this.flicked = Math.round(pos); const now = performance.now(), many = Math.abs(n);
    for (let i = 0; i < many; i++) {
      const at = Math.max(now + over * (i + 0.3) / many, (this.flickAt || 0) + 55); this.flickAt = at;
      sfx('flick', { wait: at - now, rate: n > 0 ? 1.04 : 0.94 }); // back onto the pile it comes from is a touch lower
    }
  }

  // Finger lifted after sliding the hand: glide on a little, then settle on a whole card.
  endSlide(ev) {
    const d = this.swipe;
    if (!d?.sliding || d.id !== ev.pointerId) return;
    this.$('.hand').classList.remove('sliding');
    const flick = ev.timeStamp - d.lastT < 80 ? (d.speed || 0) * 180 / this.handStep : 0;
    this.slideHand(Math.round(this.handPos - flick)); this.flick(200);
    this.suppressClick = true;
    setTimeout(() => { this.suppressClick = false; }, 50);
  }

  onCardTap(card) {
    if (this.flying) return;
    if (!this.canSelectCards()) {
      const id = card.dataset.id;
      this.sheet(`<div class="card-detail">${cardHTML(id)}<div><h3>${TROOPS[E.typeOf(id)].name}</h3><p><i>“${TROOPS[E.typeOf(id)].quote}”</i></p><p>${TROOPS[E.typeOf(id)].effect}</p></div></div>`);
      return;
    }
    if (this.o.guide && !this.o.guide.may('card', card.dataset.id)) return;
    if (card.classList.contains('locked')) return this.toast(this.m.freeze ? 'Frozen this turn.' : 'Pinned down this turn.');
    const id = card.dataset.id;
    // tapping a card that is partly out of view slides it in as well
    const i = [...card.parentNode.querySelectorAll('.card')].indexOf(card);
    this.handPos = Math.min(i, Math.max(i - HAND_SHOWN + 1, this.handPos || 0));
    const held = card.parentNode.querySelector('.selected'), pose = held && getComputedStyle(held).transform;
    this.putting?.cancel();
    this.sel = this.sel === id ? null : id;
    this.ghost = null; this.recap = null; this.asks = false;
    sfx('pick');
    this.render();
    if (held && !calm()) this.putDown(held, pose);
  }

  // The card that was held goes back the way it came: up a touch, down into its place, a small bounce.
  putDown(card, pose) {
    const cards = [...card.parentNode.children], now = cards.findIndex((c) => c.classList.contains('selected'));
    const x = (parseFloat(card.style.getPropertyValue('--x')) || 0) + (now < 0 ? 0 : Math.sign(cards.indexOf(card) - now) * 5);
    const at = (y, scale, turn) => `translateX(${x}px) translateY(${y}px) scale(${scale}) rotate(${turn}deg)`;
    this.putting = card.animate([
      { transform: pose, zIndex: 3, easing: 'ease-out' },
      { transform: at(new DOMMatrix(pose).f - 4, 1.13, -4.5), zIndex: 3, offset: 0.24, easing: 'cubic-bezier(.5, 0, .8, .6)' },
      { transform: at(3, 0.97, 1), zIndex: 3, offset: 0.66, easing: 'ease-out' },
      { transform: at(-2, 1.012, 0), zIndex: 3, offset: 0.83, easing: 'ease-in-out' },
      { transform: at(0, 1, 0), zIndex: 3 },
    ], 440);
  }

  onDraw() {
    if (!this.myTurn || this.s.pending || (this.o.guide && !this.o.guide.may('draw'))) return;
    if (!E.canDraw(this.s, this.viewer)) return this.toast(this.s.players[this.viewer].rack.length >= E.RACK_MAX ? 'Your rack is full (8).' : 'Your reserve is empty.');
    this.asks = !this.asks || !!this.sel; this.sel = null; this.ghost = null; this.recap = null; sfx('pick'); this.render();
  }

  // A random ability is shot from its tower first, and what it does comes after (once: a closed sheet opens again without).
  shoot(then) {
    const pd = this.s.pending; if (lookOf(this.m, '', pd?.node) === 'rose' && !this.cast && !calm()) { // the rose blooms first; a tap goes on to its flash
      this.cast = true; this.flying = true; this.render(); const s = this.s, on = bloomRose(this.$('.fx-layer'), { ...roseStand(this, pd.node), then: () => { off(); this.flying = false; if (this.s === s && this.root.isConnected) { this.render(); then(); } } });
      const tap = () => on(), off = () => this.root.removeEventListener('pointerdown', tap, true); setTimeout(() => this.root.addEventListener('pointerdown', tap, true), 350); return setTimeout(off, BLOOM + 400);
    }
    if (pd?.src !== 'mystery' || this.cast || calm()) return then();
    const ms = spell(this, pd.node, pd.kind, this.viewer, null, 230); if (!ms) return then();
    this.cast = true; this.flying = true; this.render(); const s = this.s;
    setTimeout(() => { this.flying = false; if (this.s === s && this.root.isConnected) { this.render(); then(); } }, ms + (pd.kind === 'jam' ? 480 : 400));
  }

  // The ring comes out of the burrow, up close, and down into the jewel's place on the chest: then it can be used.
  fetchRing() {
    const s = this.s, { node } = s.pending, land = () => { this.ringing = this.flying = false; if (this.s !== s || !this.root.isConnected) return; this.ringOf = s; this.render(); };
    if (this.flying) return; if (calm()) return land();
    const foot = [...this.root.querySelectorAll(`.bl-dyn .stack[data-node="${node}"] .team-ring`)].pop()?.getBoundingClientRect(), gem = this.$('.mount-gem').getBoundingClientRect(); if (!foot) return land();
    this.flying = true;
    setTimeout(() => { // (once the jewel has flashed)
      if (this.s !== s || !this.root.isConnected) { this.flying = false; return; }
      this.ringing = true; this.renderPrompt();
      flyRing(this.$('.game'), [foot.x + foot.width / 2, foot.y + foot.height / 2 - foot.width * .35, foot.width * .1], [gem.x + gem.width / 2, gem.y + gem.height / 2, gem.width * .47], () => {
        land(); sfx('coin', { rate: .8 }); buzz(18);
        this.$('.mount-gem span').animate([{ scale: 1 }, { scale: .9, offset: .3 }, { scale: 1.04, offset: .65 }, { scale: 1 }], { duration: 340, easing: 'ease-out' });
      });
    }, 170);
  }

  // The jewel springs back with a flash, and the lid waits for it before it goes down.
  press() {
    sfx('tap', { rate: 0.82 }); buzz(14);
    const chest = this.$('.chest'); chest.classList.remove('hit'); void chest.offsetWidth; chest.classList.add('hit');
    clearTimeout(this.hitTimer); this.hitTimer = setTimeout(() => chest.classList.remove('hit'), 620);
    if (calm()) return;
    // sparks struck off its gold frame: thrown out fast, slowed by the air, pulled down, burnt out; each press its own
    const mount = this.$('.mount'), a = mount.getBoundingClientRect(), b = this.$('.mount-gem').getBoundingClientRect(), R = b.width / 2, cx = b.x - a.x + R, cy = b.y - a.y + R, N = 30, off = Math.random() * 6.3;
    for (let i = 0; i < N; i++) {
      const way = off + (i + Math.random() * 1.1) / N * 2 * Math.PI, burst = Math.random() ** 1.7, v = R * (4 + 11 * burst), life = .26 + .32 * Math.random(), drag = 5.5, fall = R * 15, thick = .7 + Math.random() * .8;
      const x0 = cx + Math.cos(way) * R * .93, y0 = cy + Math.sin(way) * R * .93, frames = [];
      for (let k = 0; k <= 7; k++) {
        const t = life * k / 7, e = Math.exp(-drag * t), go = v * (1 - e) / drag, vx = Math.cos(way) * v * e, vy = Math.sin(way) * v * e + fall * t;
        const long = Math.min(1.8, .25 + Math.hypot(vx, vy) / (R * 6)) * (k ? 1 : .3) * (1 - .4 * k / 7);
        frames.push({ transform: `translate(${(x0 + Math.cos(way) * go).toFixed(1)}px, ${(y0 + Math.sin(way) * go + fall * t * t / 2).toFixed(1)}px) rotate(${(Math.atan2(vy, vx) + Math.PI / 2).toFixed(3)}rad) scale(${(thick * (1 - .35 * k / 7)).toFixed(2)}, ${long.toFixed(2)})`, opacity: k === 7 ? 0 : k > 4 ? .8 : 1 });
      }
      const spark = mount.appendChild(document.createElement('u'));
      spark.animate(frames, { duration: life * 1000, delay: 25 + Math.random() * 45, fill: 'none' }).finished.catch(() => {}).then(() => spark.remove());
    }
  }

  onAct(act, el) {
    if (el?.classList?.contains('mount-gem')) this.press();
    switch (act) {
      case 'confirm': return this.confirmGhost();
      case 'cancel': this.ghost = null; this.asks = false; return this.render();
      case 'guide-next': return this.o.guide.next();
      case 'guide-end': return this.o.guide.end(+el.dataset.i);
      case 'skip': { // An ability given away can't be taken back: Skip asks once, and a second tap on what was there before does not count.
        if (this.o.guide || performance.now() - this.actedAt < 500) return;
        if (this.sure === this.s) return this.act({ type: 'choose', skip: true });
        const s = this.sure = this.s, was = el.textContent; el.textContent = 'Confirm'; el.classList.add('sure'); sfx('tap');
        setTimeout(() => { if (this.sure === s) this.sure = null; if (el.textContent === 'Confirm') el.textContent = was; el.classList.remove('sure'); }, 2500);
        return;
      }
      case 'use': return this.shoot(() => this.act({ type: 'choose', use: true }));
      case 'push-back': this.pushFrom = null; return this.render();
      case 'replay': { const t = lastTurn(this.s); return t && this.playTurn(t, () => { this.wasMine = true; }); } // no second "Your turn!"
      case 'dismiss-recap': this.recap = null; this.recent = new Set(); return this.render();
      case 'do-draw': this.asks = false; return this.act({ type: 'draw' });
      case 'close-sheet': return this.closeSheet();
      case 'ready': { // the move the other one made is seen being made, as in a message game, and then told
        this.passScreen = false; const t = !calm() && lastTurn(this.s); this.showRecapFor(this.s, !!t, !!t);
        return t && t.color !== this.viewer ? this.playTurn(t, null, { wait: 500 }) : this.render();
      }
      case 'react': return this.reacts();
      case 'see-board': {
        this.dismissedOver = true; const layer = this.$('.sheet-layer'), el = layer.querySelector('.overlay'); if (!el || calm()) return this.render();
        layer.classList.add('leaving'); return setTimeout(() => { layer.classList.remove('leaving'); if (el.isConnected) this.render(); }, 190);
      }
      case 'exit': return this.o.onExit?.();
      case 'skip-win': return this.skipWin?.();
      case 'coach-hint': return this.o.coach?.hint(this);
      case 'coach-show': return this.o.coach?.show(this);
      case 'coach-ok': this.say = null; return this.render();
      case 'coach-back': case 'coach-on': sfx('tap'); return this.onSay?.(act);
      case 'review': sfx('tap'); return this.o.onReview?.();
      case 'rematch': return this.o.onRematch?.();
      case 'revive': return this.shoot(() => {
        const ids = this.s.pending.targets;
        this.sheet(`<h3>Revive a Troop</h3><p>Tap the one you want back.</p><div class="stack-list pick">${ids.map((id) => `<div data-act="revive-pick" data-id="${id}">${cardHTML(id)}</div>`).join('')}</div>`);
      });
      case 'pick': return this.shoot(() => {
        const cards = this.s.players[E.other(this.viewer)].rack;
        this.sheet(`<h3>${this.s.pending.src === 'pick' ? 'The Ring' : esc(abilityName('pick'))}</h3><p>Tap 1 of your opponent's Troops to discard it.</p><div class="stack-list pick">${cards.map((id, i) => `<div data-act="pick-card" data-index="${i}">${cardHTML(id)}</div>`).join('')}</div>`);
      });
      case 'ring': return this.fetchRing();
      case 'pick-card': {
        this.closeSheet();
        return this.act({ type: 'choose', index: +el.dataset.index });
      }
      case 'revive-pick': {
        const id = el.dataset.id;
        this.closeSheet();
        return this.act({ type: 'choose', id });
      }
      case 'menu': return this.o.onMenu ? this.o.onMenu(this) : this.o.onExit?.();
    }
  }
}
