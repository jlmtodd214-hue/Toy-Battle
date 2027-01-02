import './oldrules.js';
import * as E from './engine.js';
import { MAP_LIST, MAPS, SPECIALS } from './maps.js';
import { MODELS, ART } from './models.js';
import { groundReady, renderPreview } from './board.js';
import { hasWin, winReady } from './win.js';
import { TROOPS, cardHTML, cardArtImg, piece, effectIcon, lookSrc, effectText, badgeHTML } from './troops.js';
import * as Looks from './looks.js';
import { GameView } from './game.js';
import { botAction, together } from './bot.js';
import { openReview } from './review.js';
import { openTutorial } from './tutorial.js';
import * as Bug from './bug.js';
import * as Stats from './stats.js';
import * as Learn from './learn.js';
import { record, fillIn } from './record.js';
import { ARMY, COLOURS, setArmies, callArmy } from './army.js';
import { makeCoach, FACE, STRENGTHS } from './coach.js';
import { BLAST, calm, comeBack } from './moves.js';
import * as Trophies from './trophies.js';
import * as Leaders from './leaders.js';
import * as Carry from './carry.js';
import * as Avatar from './avatar.js';
import * as Net from './net.js';
import * as Msg from './msg.js';
import * as Live from './live.js';
import { ICON_SAY, known, brief } from './react.js';
import * as Names from './names.js';
import * as Abil from './abilities.js';
import { icon, modeIcon, SWORDS } from './icons.js';
import { sfx, isMuted, setMuted } from './sfx.js';

const app = document.getElementById('app');

// iOS home-screen apps report a short CSS viewport (100vh / 100dvh); use the real window height.
const setAppHeight = () => {
  let h = window.innerHeight;
  // Installed on iPhone: the app is full screen, but the reported height leaves out the status bar.
  if (navigator.standalone) {
    const portrait = window.matchMedia('(orientation: portrait)').matches;
    const { width, height } = window.screen; // (`screen` alone is this file's own function)
    h = Math.max(h, (portrait ? height : width) || 0);
  }
  document.documentElement.style.setProperty('--app-h', `${h}px`);
  // when that is taller than the reported window, the page itself must not slide up by the difference
  document.documentElement.style.overflow = h > window.innerHeight ? 'hidden' : '';
  window.scrollTo(0, 0);
};
setAppHeight();
window.addEventListener('resize', setAppHeight);
window.addEventListener('orientationchange', () => setTimeout(setAppHeight, 300));
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let view = null; // active GameView
let unsub = []; // firestore listeners
let profile = null;

function cleanup() {
  view?.destroy?.(); view = null; playing = null; setArmies(); Looks.setStage(); queueMicrotask(unfollow);
  if (navigator.standalone) window.scrollTo(0, 0);
  unsub.forEach((u) => { try { u(); } catch { /* ignore */ } });
  unsub = [];
}

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

function toast(msg) {
  document.querySelectorAll('.app-toast').forEach((x) => x.remove()); // one at a time
  const el = document.createElement('div');
  el.className = 'app-toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3000); setTimeout(() => el.remove(), 3250);
}

// a pop-up goes the way it came, and is out of reach at once
const fadeAway = (el) => { el.classList.add('out'); el.inert = true; setTimeout(() => el.remove(), calm() ? 0 : 170); };
const OPEN = '.modal:not(.out)';

// The second tap of a double tap does not count when the first one has already opened another screen: it was not meant for what lies there now.
{
  let last = null, echo = false;
  document.addEventListener('pointerdown', (ev) => {
    echo = !!last && ev.timeStamp - last.t < 300 && last.screen !== app.firstElementChild && Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 30;
    if (echo) ev.stopPropagation();
  }, true);
  document.addEventListener('click', (ev) => {
    if (echo && ev.isTrusted) { echo = false; ev.stopPropagation(); ev.preventDefault(); return; }
    if (ev.isTrusted && ev.detail) last = { t: ev.timeStamp, x: ev.clientX, y: ev.clientY, screen: app.firstElementChild };
  }, true);
}

// A question in the game's own look instead of the phone's grey box. Gives back true/false, or the typed text / null.
function ask({ title, text = '', yes = 'OK', no = 'Cancel', danger = false, input = null, pic = '' }) {
  return new Promise((done) => {
    const el = document.createElement('div');
    el.className = 'modal';
    el.innerHTML = `<form class="panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">${pic ? `<img class="asker" src="${pic}" alt="">` : ''}<h2>${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ''}
      ${input ? `<input name="v" autocomplete="off" autocapitalize="characters" maxlength="${input.max}" placeholder="${esc(input.placeholder)}" aria-label="${esc(title)}">` : ''}
      <div class="row"><button type="button" class="btn ghosty" data-no>${no}</button><button class="btn ${danger ? 'danger' : 'go'}">${yes}</button></div></form>`;
    let over = false; const end = (v) => { if (over) return; over = true; fadeAway(el); done(v); };
    el.addEventListener('click', (ev) => { if (ev.target === el || ev.target.closest('[data-no]')) end(input ? null : false); });
    el.querySelector('form').addEventListener('submit', (ev) => { ev.preventDefault(); end(input ? el.querySelector('input').value.trim() : true); });
    document.body.appendChild(el);
    (el.querySelector('input') || el.querySelector('.btn:last-child')).focus({ preventScroll: true });
  });
}

let passing = null; // the board that stays on top while the menu is made ready behind it (sentAway)
function screen(html, cls = '') {
  cleanup();
  const made = `<div class="screen ${cls}">${html}</div>`;
  if (passing?.isConnected) app.insertAdjacentHTML('afterbegin', made); else app.innerHTML = made;
  return app.firstElementChild;
}

const ICON_LIST = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"><path d="M9.500 5.500H20.500M9.500 12H20.500M9.500 18.500H20.500M3.800 5.500h.01M3.800 12h.01M3.800 18.500h.01"/></svg>';
const CUP = '<img src="assets/ui/trophy.webp" alt="" draggable="false">';
const cups = (n, cls = '') => `<span class="cups ${cls}" role="img" aria-label="${n} trophies">${CUP}${Trophies.show(n)}</span>`;
const backBtn = (to = 'home') => `<button class="icon-btn" data-nav="${to}" aria-label="Back">${icon('back')}</button>`;

// --------------------------------------------------------------- home
let updateReady = false, updateBusy = false; // a new version is waiting; one is being fetched
const reloadNew = () => { sessionStorage.setItem('tt.updated', '1'); location.reload(); };
const useUpdate = () => {
  noteUpdate(); if (!updateReady) return;
  if (app.querySelector('.title-art')) return reloadNew();
  const invited = app.querySelector('form[data-link]'); // a friend's game was opened, and nothing filled in yet: open it again in the new version
  if (invited) { history.replaceState(null, '', `./${location.search}#g=${invited.dataset.link}`); reloadNew(); }
};
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#35b14a" stroke="#d6ffc9" stroke-width="1.5"/><path d="M7 12.5l3.4 3.4L17 9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// "Updating…" on the home screen while a new version is fetched, "Updated!" for a moment once it is in use; and the line in Settings
function noteUpdate() {
  const stage = app.querySelector('.hm-stage'), line = app.querySelector('.ver b'), busy = updateBusy || updateReady;
  if (line && busy) line.innerHTML = updateReady ? 'Go back to finish updating' : '<i class="spin"></i>Updating…';
  else if (line?.querySelector('.spin')) line.textContent = 'Will try again later'; // (it could not be fetched)
  if (!stage) return;
  const done = !busy && sessionStorage.getItem('tt.updated');
  stage.querySelector('.hm-new')?.remove();
  if (!busy && !done) return;
  stage.insertAdjacentHTML('beforeend', `<div class="hm-new ${done ? 'done' : ''}" role="status">${done ? `${TICK}Updated!` : '<i class="spin"></i>Updating…'}</div>`);
  if (done) { sessionStorage.removeItem('tt.updated'); const el = stage.lastElementChild; setTimeout(() => el.remove(), 2700); }
}
// falling snow behind the map, for the holidays: the bigger (nearer) a flake, the faster it falls
const snow = () => Array.from({ length: 40 }, (_, i) => {
  const near = ((i * 11) % 40) / 39, r = Math.random, size = 4 + 7 * near ** 1.6, fall = 17 - 8 * near + 2 * r();
  return `<b style="left:${((i + r()) / 40 * 100).toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--o:${(.62 + .33 * near).toFixed(2)};animation-duration:${fall.toFixed(1)}s;animation-delay:-${(r() * fall).toFixed(1)}s"><i style="animation-duration:${(2.8 + 2.4 * r()).toFixed(1)}s;animation-delay:-${(r() * 5).toFixed(1)}s"></i></b>`;
}).join('');
// the version this page runs, asked of the worker that opened it
const running = navigator.serviceWorker && location.protocol !== 'file:' ? new Promise((done) => {
  const ask = (w) => { const ch = new MessageChannel(); ch.port1.onmessage = (e) => done(e.data); w.postMessage('version', [ch.port2]); };
  if (navigator.serviceWorker.controller) ask(navigator.serviceWorker.controller); else navigator.serviceWorker.ready.then((reg) => ask(reg.active));
}) : null;
let lastMode = 'bot'; // the kind of game chosen on the home screen: vs Bot whenever the app is opened or a game is left
// the white speech bubble of Messages, on its green
const BUBBLE = '<svg class="bubble" viewBox="0 0 44 38" aria-hidden="true"><defs><linearGradient id="bubbleFill" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#d9f6d6"/></linearGradient></defs><path d="M22 2C33.6 2 42 9 42 17.6S33.600 33.200 22 33.200c-3.200 0-6.200-.5-8.900-1.500-2.300 2-5.300 3.400-9 3.700 1.700-1.700 2.700-3.800 2.900-6.200C3.900 26.300 2 22.200 2 17.600 2 9 10.400 2 22 2z" fill="url(#bubbleFill)"/></svg>';
const leaveGame = () => { if (past && past === playing) return msgHome('history'); lastMode = 'bot'; home(); };
// A move has gone off to a friend: back to the menu, with a note there that leads to the board. It stays until another game is opened.
const SENT = 'tt.sent', sentNote = () => JSON.parse(sessionStorage.getItem(SENT) || 'null');
const afterSending = (v, g, invite) => setTimeout(() => {
  if (v !== view || v.root.querySelector('.sheet-layer:not(.leaving) :is(.sheet, .overlay)') || document.querySelector(OPEN)) return; // (doing something else by now)
  sessionStorage.setItem(SENT, JSON.stringify({ id: g.id, invite })); sentAway(v);
}, 1300);
// The menu lies ready behind the board, which shrinks away over it and into the note. Nothing of the board is cut: its wooden frame lies
// round it, outside the screen, and comes into view as the board draws back; it closes on the board on the way.
async function sentAway(v) {
  const old = v.root.closest('.screen'); if (calm() || !old || updateReady) return leaveGame();
  old.querySelector('.game')?.classList.add('resting'); old.classList.add('going'); old.inert = true;
  passing = old; try { leaveGame(); } finally { passing = null; }
  const el = app.querySelector('.home'), note = el?.querySelector('.hm-sent'); if (!note) return old.remove();
  const frame = document.createElement('div'); frame.className = 'going-frame'; frame.innerHTML = '<i></i><b></b>'; frame.style.opacity = 0; old.after(frame);
  const n = note.getBoundingClientRect(), W = innerWidth, H = innerHeight, x = n.x + n.width / 2 - W / 2, y = n.y + n.height / 2 - H / 2; el.classList.add('waits');
  const [night, wood] = ['menu-night', 'rim2'].map((n) => { const im = new Image(); im.src = `assets/ui/${n}.webp`; return im; });
  await Promise.race([Promise.all([night, wood, ...el.querySelectorAll('.hm-slide.on img, .level-pick img')].map((im) => im.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 700))]);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // (drawn once, so that nothing is left to do while it moves)
  if (!old.isConnected) return frame.remove(); // (gone on to something else)
  frame.style.opacity = '';
  el.classList.replace('waits', 'came');
  for (const q of [old, frame]) q.animate([{ opacity: 1 }, { offset: .78, opacity: 1 }, { opacity: 0 }], { duration: 720, fill: 'forwards' });
  frame.lastChild.animate([{ transform: `scale(${1 + 24 / (W + 64)}, ${1 + 24 / (H + 64)})` }, { transform: 'none' }], { duration: 300, easing: 'ease-in-out', fill: 'backwards' });
  const [go] = [old, frame].map((q) => q.animate([{ transform: 'none' }, { transform: `translate(${x}px, ${y}px) scale(.09)` }], { duration: 720, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'forwards' }));
  go.onfinish = go.oncancel = () => { old.remove(); frame.remove(); };
}
const sentHTML = () => {
  const n = sentNote(), g = n && Msg.get(n.id); if (!g || (!n.came && (g.state.phase === 'over' || g.state.current === g.myColor))) return '';
  const who = g.names[E.other(g.myColor)], note = (top, low, act) => `<div class="hm-sent live" role="status"><span><b>${top}</b><em>${low}</em></span><button data-nav="sent">${act}</button></div>`;
  if (n.came) return g.state.phase === 'over' ? note('Game over', 'See how it ended', 'Board') : note(`${esc(who)} played!`, 'Your turn', 'Play');
  if (live?.id === g.id && live.here) return note(`<i class="here"></i>${esc(friend(g))}`, 'is playing now', 'Board');
  return `<div class="hm-sent" role="status"><span><b>${n.invite ? 'Game' : 'Move'} sent!</b><em>${who === 'Friend' ? 'Their turn' : `${esc(who)}'s turn`}</em></span><button data-nav="sent" aria-label="See the board">Board</button></div>`;
};
const myTurns = () => Msg.listed().filter((g) => g.state.phase !== 'over' && g.state.current === g.myColor).length;
function gamesHTML() {
  const games = Msg.listed(), on = games.filter((g) => g.state.phase !== 'over' && !Msg.isInvite(g)), turns = myTurns(), asked = games.filter(Msg.isInvite).length;
  const mine = turns ? `${turns} your turn` : on.length ? `${on.length} active` : asked ? `${asked} invite${asked > 1 ? 's' : ''}` : games.length ? 'See history' : 'None yet';
  return `<button class="hm-games" data-nav="msg" aria-label="Your games: ${mine}"><span><b>Games</b><em>${mine}</em></span><i>${ICON_LIST}</i>${turns ? `<b class="hm-badge" aria-hidden="true">${turns}</b>` : ''}</button>`;
}
function home() {
  if (updateReady) return reloadNew();
  let turns = myTurns();
  past = null;
  const online = !!Net.getConfig(), saved = { bot: store.get('tt.bot'), local: store.get('tt.local') }, choices = ['random', ...MAP_LIST.map((m) => m.id)];
  const modes = [['msg', 'Message'], ['bot', 'vs Bot'], ...(online ? [['online', 'Online']] : []), ['local', 'Pass &amp; Play']];
  let mode = modes.some(([m]) => m === lastMode) ? lastMode : 'bot', at = Math.max(0, choices.indexOf(store.get('tt.map') || 'fort2d'));
  const el = screen(`
    <div class="hm-bg" aria-hidden="true">${snow()}</div>
    <header class="topbar"><button class="icon-btn" data-nav="rules" aria-label="How to play">${icon('book')}</button><h1 class="logo title-art">Toybox <span>Tactics</span></h1><button class="icon-btn gear" data-nav="settings" aria-label="Settings">${icon('gear')}</button></header>
    <div class="hm-stage">
      <div class="hm-strip">${choices.map((id, i) => `<div class="hm-slide" data-i="${i}"><div class="hm-model"><img data-src="assets/home/${ART[id] || id}.webp" alt="" draggable="false">${MODELS[id].map(([how, x, y, w, pw, ph], k) => `<img class="${how}" data-src="assets/home/${ART[id] || id}-${k + 1}.webp" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${w}%;aspect-ratio:${pw}/${ph}">`).join('')}</div></div>`).join('')}</div>
      <button class="icon-btn hm-arrow prev" data-step="-1" aria-label="Previous map">${icon('back')}</button><button class="icon-btn hm-arrow next" data-step="1" aria-label="Next map">${icon('back')}</button>
      <button class="hm-cups" data-nav="leaders" aria-label="${Trophies.total()} trophies. See the leaderboard">${face(Leaders.player()?.pic ?? Avatar.FIRST, Leaders.player() ? '' : 'blank')}<span><b>${esc(Leaders.player()?.name || 'Trophies')}</b><em>${Trophies.show(Trophies.total())}</em></span><i>${CUP}</i></button>${sentHTML()}${gamesHTML()}
      <button class="hm-hint" aria-label="See the full list of maps"><span>Swipe or tap to see all maps</span><span>Tap to see all maps</span><span>Swipe between maps</span><i class="hm-dots">${choices.map(() => '<b></b>').join('')}</i></button>
    </div>
    <div class="hm-name"><h2 aria-live="polite"></h2><button class="hm-die" aria-label="Roll the die for a map"><i><img src="assets/ui/die.webp" alt="" draggable="false"></i></button></div>
    <div class="hm-play"></div>
    <nav class="hm-tabs" style="--n:${modes.length}"><div class="hm-glass" aria-hidden="true"></div>${modes.map(([m, name]) => `<button class="hm-tab" data-mode="${m}">${modeIcon(m)}<span>${name}</span>${m === 'msg' && turns ? `<b class="hm-badge" aria-label="${turns} waiting for your move">${turns}</b>` : ''}</button>`).join('')}</nav>`, 'home');
  noteUpdate();
  const strip = el.querySelector('.hm-strip'), slides = [...strip.children], title = el.querySelector('.hm-name h2'), die = el.querySelector('.hm-die');
  const named = () => {
    const m = MAPS[choices[at]];
    title.textContent = m ? m.name : 'Random';
    el.querySelectorAll('.hm-dots b').forEach((b, i) => b.classList.toggle('on', i === at));
    el.querySelector('.prev').disabled = !at; el.querySelector('.next').disabled = at === choices.length - 1;
  };
  // the words under the map: about swiping until someone has swiped twice (once may be by accident), about the list until it has been opened 3 times; then only dots
  let byHand = false;
  const hint = () => { const n = (store.get('tt.swiped') >= 2 ? 1 : 0) + ((store.get('tt.lists') || 0) >= 3 ? 2 : 0); [...el.querySelector('.hm-hint').children].forEach((x, i) => x.classList.toggle('on', i === n)); };
  hint();
  ['pointerdown', 'wheel'].forEach((t) => strip.addEventListener(t, () => { byHand = true; }, { passive: true }));
  // the map in the middle stands in front; those beside it are smaller and fade (the picture moves, never the slide itself:
  // the phone works out where to stop from the slides)
  const step = () => slides[1].offsetLeft - slides[0].offsetLeft;
  const settle = () => {
    const pos = strip.scrollLeft / step(), near = Math.max(0, Math.min(choices.length - 1, Math.round(pos)));
    slides.forEach((sl, i) => {
      const d = Math.max(-1, Math.min(1, i - pos)), far = Math.abs(d), off = Math.abs(i - pos) > 2.5; sl.style.visibility = off ? 'hidden' : ''; sl.classList.toggle('on', i === near); if (off) return;
      sl.querySelectorAll('img[data-src]').forEach((x) => { x.src = x.dataset.src; x.removeAttribute('data-src'); });
      sl.style.opacity = 1 - .45 * far; sl.firstChild.style.transform = `translateX(${-4 * d}%) scale(${1 - .2 * far})`;
    });
    if (near !== at) { at = near; store.set('tt.map', choices[at]); named(); if (byHand) { byHand = false; const n = +store.get('tt.swiped') || 0; if (n < 2) { store.set('tt.swiped', n + 1); hint(); } } }
  };
  const go = (i, smooth = true) => { byHand = false; strip.scrollTo({ left: Math.max(0, Math.min(choices.length - 1, i)) * step(), behavior: smooth && !calm() ? 'smooth' : 'instant' }); };
  // the die: tumbles while the maps race past, and stops on another one. A short way is made longer by swinging back first.
  let rolling = false;
  const roll = async () => {
    if (rolling) return;
    const from = at, to = 1 + (from + Math.floor(Math.random() * (choices.length - (from ? 2 : 1)))) % (choices.length - 1), cube = die.firstChild, pic = cube.firstChild;
    sfx('roll'); if (calm()) { go(to); return; }
    rolling = true; el.classList.add('rolling'); title.setAttribute('aria-live', 'off');
    const d = to - from, way = Math.sign(d), last = choices.length - 1, spare = way > 0 ? from : last - from, back = Math.abs(d) >= 5 ? 0 : Math.min(spare, Math.ceil((7 - Math.abs(d)) / 2)), over = Math.abs(d) + 2 * back >= 5 ? 0 : Math.min(way > 0 ? last - to : to, 2);
    const stops = [from, from - way * back, to + way * over, to].filter((x, i, l) => !i || x !== l[i - 1]), legs = stops.slice(1).map((x, i) => Math.abs(x - stops[i])), all = legs.reduce((a, b) => a + b, 0);
    slides.forEach((sl, i) => { if (i >= Math.min(...stops) - 1 && i <= Math.max(...stops) + 1) sl.querySelectorAll('img[data-src]').forEach((x) => { x.src = x.dataset.src; x.removeAttribute('data-src'); }); });
    const seen = Promise.all(slides.slice(Math.min(...stops), Math.max(...stops) + 1).map((sl) => sl.querySelector('img').decode().catch(() => {}))); let ready = false; seen.then(() => { ready = true; });
    const along = (x) => { let i = 0; while (i < legs.length - 1 && x > legs[i]) x -= legs[i++]; return stops[i] + (stops[i + 1] - stops[i]) * Math.min(1, x / legs[i]); };
    const spin = 4, time = 1500; let begun = performance.now(), going = 0;
    strip.style.scrollSnapType = 'none';
    await new Promise((done) => {
      const tick = (now) => {
        if (!el.isConnected) return done();
        const wait = !going && !ready && now - begun < 900; if (!going && !wait) going = now;
        const t = going ? Math.min(1, (now - going) / time) : 0, e = 1 - (1 - t) ** 2.6; // quick at first, slower and slower
        const turns = (going ? (going - begun) / 420 : (now - begun) / 420), whole = Math.ceil(turns + spin - .001), a = going ? turns + (whole - turns) * e : turns;
        pic.style.transform = `translateX(${-(Math.round(a * 24) % 24) / 24 * 100}%)`;
        cube.style.transform = `translateY(${-Math.abs(Math.sin(t * Math.PI * 3)) * 15 * (1 - t) ** 1.2}px)`;
        const x = all * (1 - (1 - t ** 1.35) ** 3), soft = Math.min(1.1, x, all - x); let pos = 0; // it turns round gently
        for (let k = -4; k <= 4; k++) pos += along(x + soft * k / 4) / 9;
        strip.scrollLeft = pos * step();
        if (t < 1) requestAnimationFrame(tick); else done();
      };
      requestAnimationFrame(tick);
    });
    cube.style.transform = pic.style.transform = ''; title.setAttribute('aria-live', 'polite'); strip.scrollLeft = to * step(); settle(); strip.style.scrollSnapType = ''; el.classList.remove('rolling'); rolling = false;
    if (el.isConnected) { sfx('stop'); title.animate([{ transform: 'none' }, { transform: 'scale(1.14)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' }); }
  };
  // it stays in one place: just right of where the longest name ends (a very long name is written smaller)
  const placeDie = () => {
    const now = title.textContent, room = el.clientWidth / 2 - 66; let most = 0; title.style.fontSize = '';
    choices.forEach((id) => { title.textContent = MAPS[id]?.name || 'Random'; most = Math.max(most, title.offsetWidth / 2); }); title.textContent = now;
    if (most > room) { title.style.fontSize = `${Math.floor(26 * room / most)}px`; most = room; } die.style.left = `calc(50% + ${Math.round(most) + 11}px)`;
  };
  // the kinds of game: a piece of glass that slides to the one chosen, or goes along under your finger
  const bar = el.querySelector('.hm-tabs'), glass = bar.firstChild, tabs = [...bar.querySelectorAll('.hm-tab')], last = modes.length - 1;
  let gx = modes.findIndex(([m]) => m === mode), gv = 0, aim = gx, grab = null, big = 1, running = 0, then = 0, dragged = false;
  const lay = () => {
    const fast = Math.min(.16, Math.abs(gv) * .022);
    glass.style.transform = `translateX(${gx * 100}%) scale(${big + fast}, ${big - fast * .7})`;
    tabs.forEach((t, i) => t.style.setProperty('--near', Math.max(0, 1 - Math.abs(i - gx)).toFixed(3)));
  };
  const slide = (now) => { // a spring; the glass swells while it is held
    let left = Math.min(.05, (now - then) / 1000); then = now;
    for (; left > 0; left -= .008) { const h = Math.min(.008, left); gv += ((aim - gx) * (grab ? 900 : 260) - gv * (grab ? 55 : 23)) * h; gx += gv * h; big += ((grab ? 1.07 : 1) - big) * h * 16; }
    const still = !grab && Math.abs(aim - gx) < .002 && Math.abs(gv) < .02 && Math.abs(big - 1) < .002; if (still) { gx = aim; gv = 0; big = 1; }
    lay(); running = still || !bar.isConnected ? 0 : requestAnimationFrame(slide);
  };
  const glide = () => { if (calm()) { gx = aim; gv = 0; big = 1; lay(); } else if (!running) { then = performance.now(); running = requestAnimationFrame(slide); } };
  // there is less room for the map over the bots: it grows or shrinks there with what stands around it, and does not jump
  const around = [...el.querySelectorAll('.hm-hint, .hm-name')], mid = (x) => { const r = x.getBoundingClientRect(); return r.y + r.height / 2; };
  const places = () => (calm() ? null : { y: mid(slides[at]), w: slides[at].offsetWidth, step: step(), at: around.map(mid), arrow: mid(el.querySelector('.hm-arrow')) });
  const ease = (was) => {
    if (!was) return; const o = { duration: 260, easing: 'cubic-bezier(.3, .7, .3, 1)' }, k = was.w / slides[at].offsetWidth, d = was.y - mid(slides[at]), wide = was.step - step();
    el.querySelector('.hm-play').animate([{ opacity: .5, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
    if (Math.abs(k - 1) < .004 && Math.abs(d) < 1) return;
    slides.forEach((sl, i) => { if (Math.abs(i - at) < 3) sl.firstChild.animate([{ translate: `${(i - at) * wide}px ${d}px`, scale: k }, { translate: '0px 0px', scale: 1 }], o); });
    around.forEach((x, i) => x.animate([{ translate: `0 ${was.at[i] - mid(x)}px` }, { translate: '0 0' }], o));
    el.querySelectorAll('.hm-arrow').forEach((x) => x.animate([{ transform: `translateY(${was.arrow - mid(x)}px)`, composite: 'add' }, { transform: 'none', composite: 'add' }], o));
  };
  const choose = (i) => { aim = i; if (modes[i][0] !== mode) { sfx('tap'); mode = lastMode = modes[i][0]; const was = places(); draw(); ease(was); } glide(); };
  bar.addEventListener('pointerdown', (ev) => { dragged = false; grab = { id: ev.pointerId, x: ev.clientX, on: false }; });
  bar.addEventListener('pointermove', (ev) => {
    if (grab?.id !== ev.pointerId) return;
    if (!grab.on && Math.abs(ev.clientX - grab.x) < 7) return;
    if (!grab.on) { grab.on = dragged = true; bar.setPointerCapture(ev.pointerId); }
    const box = bar.getBoundingClientRect(); aim = Math.max(-.06, Math.min(last + .06, (ev.clientX - box.x - 7) / (box.width - 14) * modes.length - .5)); glide();
  });
  const drop = (ev) => { if (grab?.id !== ev.pointerId) return; const { on } = grab; grab = null; if (on) choose(Math.max(0, Math.min(last, Math.round(aim)))); };
  bar.addEventListener('pointerup', drop); bar.addEventListener('pointercancel', drop);
  const draw = () => {
    el.querySelectorAll('.hm-tab').forEach((t) => { const on = t.dataset.mode === mode; t.classList.toggle('on', on); t.setAttribute('aria-pressed', on); });
    const open = saved[mode] && saved[mode].state.phase !== 'over';
    el.querySelector('.hm-play').innerHTML = `
      <div class="hm-opt">${mode === 'bot' ? levelHTML() : mode === 'msg' ? (turns ? `<button class="btn small" data-nav="msg">Your move in ${turns} game${turns > 1 ? 's' : ''}</button>` : 'Take turns with a friend over iMessage') : mode === 'local' ? 'Two players on one phone' : 'Play live with a code'}</div>
      <div class="pair"><button class="btn go big war${mode === 'msg' ? ' msgs' : ''}" data-act="start">${mode === 'msg' ? `${BUBBLE}Send Challenge` : mode === 'online' ? 'Go Online' : `${SWORDS}Battle!`}</button>
        ${mode === 'bot' ? `<button class="btn big coach" data-act="coach"><img src="assets/cards/coach.webp" alt="" draggable="false"><span>Coach</span></button>` : ''}
        ${open ? `<button class="btn big resume" data-nav="${mode}-resume">${icon('play')}<span>Resume</span></button>` : ''}</div>`;
  };
  named(); draw(); lay(); go(at, false); settle();
  if (live) live.keep = false;
  if (el.querySelector('.hm-sent')) followGame(live?.id === sentNote().id ? live.g : Msg.get(sentNote().id)); // the friend's move can come in here too
  el.addEventListener('news', () => {
    turns = myTurns(); el.querySelector('.hm-games').outerHTML = gamesHTML(); el.querySelector('.hm-cups em').innerHTML = Trophies.show(Trophies.total()); if (mode === 'msg') draw();
    const tab = el.querySelector('[data-mode=msg]'); tab.querySelector('.hm-badge')?.remove(); if (turns) tab.insertAdjacentHTML('beforeend', `<b class="hm-badge" aria-label="${turns} waiting for your move">${turns}</b>`);
  });
  catchUpAll();
  // should a swipe ever come to rest beside a map's middle, it glides the rest of the way
  let held = false, rest = 0;
  const centre = () => { clearTimeout(rest); if (!held) rest = setTimeout(() => { if (strip.isConnected && !held && Math.abs(strip.scrollLeft - at * step()) > 1.5) go(at); }, 160); };
  ['touchstart', 'touchend', 'touchcancel'].forEach((t) => strip.addEventListener(t, (ev) => { held = ev.touches.length > 0; centre(); }, { passive: true }));
  strip.addEventListener('scroll', () => { settle(); centre(); }, { passive: true });
  const fit = new ResizeObserver(() => { if (rolling) return; const keep = at; go(keep, false); settle(); placeDie(); }); fit.observe(strip); document.fonts?.ready.then(() => { if (el.isConnected) placeDie(); }); unsub.push(() => fit.disconnect());
  el.addEventListener('click', (ev) => {
    const hit = (sel) => ev.target.closest(sel), tab = hit('.hm-tab'), arrow = hit('.hm-arrow'), slide = hit('.hm-slide') || (hit('.hm-hint') && slides[at]);
    if (hit('.hm-die')) { roll(); return; } if (rolling && !tab) return;
    if (tab) { if (!dragged || !ev.detail) choose(tabs.indexOf(tab)); dragged = false; } else if (arrow) { sfx('tap'); go(at + +arrow.dataset.step); } else if (slide && +slide.dataset.i !== at) go(+slide.dataset.i);
    else if (slide) { sfx('tap'); store.set('tt.lists', Math.min(3, (store.get('tt.lists') || 0) + 1)); hint(); mapPicker('Choose a map', (id) => { store.set('tt.map', id); home(); }, { keepRandom: true, now: choices[at] }); } else if (hit('.level-pick button')) setLevel(ev);
    else if (hit('[data-act=start], [data-act=coach]')) {
      sfx('tap'); if (mode === 'online') { lobby(); return; }
      const id = choices[at] === 'random' ? anyMap() : choices[at];
      if (mode === 'bot') setupBot(id, hit('[data-act=coach]') ? 'coach' : botLevel()); else if (mode === 'local') setupLocal(id); else newMsgGame(id, 'home');
    }
  });
}

// GitHub key form, shared by the screens that save for everyone.
function keyHTML() {
  const hasKey = !!Names.getKey();
  return `
      <h3>GitHub access key</h3>
      ${hasKey ? `<p>Saved on this device. <button class="btn ghosty small" data-act="forget-key">Remove key</button></p>` : `
      <p class="note">Saving uses your GitHub account, so only you can make changes. Make a key once:</p>
      <ol class="note">
        <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com → new fine-grained token</a>.</li>
        <li>Name it anything, and pick an expiration.</li>
        <li>Repository access: <b>Only select repositories</b> → <b>Toy-Battle</b>.</li>
        <li>Permissions → Repository permissions → <b>Contents: Read and write</b>.</li>
        <li>Generate, copy the key, and paste it here. It stays on this device only.</li>
      </ol>
      <label>Access key<input name="key" type="password" autocomplete="off" placeholder="github_pat_…"></label>`}
`;
}

// --------------------------------------------------------------- board names (shared for everyone)
function boardNames(back) {
  const el = screen(`
    <header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h2>Board names</h2></header>
    <div class="form names-form">
      <p class="note">Rename any board. When you save, the new names show up for everyone who uses the site, usually within a minute. Leave a box empty to go back to the original name.</p>
      ${MAP_LIST.map((m) => `<label>${esc(Names.DEFAULT_NAMES[m.key])}<input name="${m.key}" maxlength="28" value="${m.name === Names.DEFAULT_NAMES[m.key] ? '' : esc(m.name)}" placeholder="${esc(Names.DEFAULT_NAMES[m.key])}"></label>`).join('')}
      </div><div class="form names-form">${keyHTML()}
      <div class="err"></div>
      <button class="btn go" data-act="save-names">Save for everyone</button>
    </div>`, 'names');
  el.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-act]')?.dataset.act;
    if (a === 'back') { sfx('tap'); back(); }
    if (a === 'forget-key') { Names.setKey(''); boardNames(back); }
    if (a === 'save-names') {
      const btn = ev.target.closest('button'), err = el.querySelector('.err');
      const keyIn = el.querySelector('[name=key]');
      if (keyIn) { if (!keyIn.value.trim()) { err.textContent = 'Paste your GitHub access key first.'; return; } Names.setKey(keyIn.value); }
      const names = Object.fromEntries(MAP_LIST.map((m) => [m.key, el.querySelector(`[name="${m.key}"]`).value]));
      btn.disabled = true; btn.textContent = 'Saving…'; err.textContent = '';
      try {
        await Names.publishNames(names);
        toast('Saved! Everyone will see the new names in about a minute.');
        back();
      } catch (e) {
        if (keyIn && /access key/.test(e.message)) Names.setKey('');
        err.textContent = e.message; btn.disabled = false; btn.textContent = 'Save for everyone';
      }
    }
  });
}

// --------------------------------------------------------------- map picker
// Bot strength, remembered on this device; each has a character of the game for its face (the number is the troop's).
const BOTS = { coach: ['Coach', FACE], easy: ['Easy', 0], medium: ['Medium', 1], hard: ['Hard', 3], expert: ['Expert', 5], master: ['Master', 7] };
const levelOf = (l) => (l === 'normal' ? 'hard' : BOTS[l] ? l : 'expert'); // (Hard was called Normal once)
const botLevel = () => { try { const l = levelOf(localStorage.getItem('tt.botlevel')); return l === 'coach' ? 'expert' : l; } catch { return 'expert'; } }; // (the Coach has a button of its own, and was one of these once)

// They are character cards like those in your hand, with the level for a name: [colour of the toy, its card's place among level-cards.webp (none: a hand card's own), wear].
const LEVEL_CARD = { easy: ['red', 0], medium: ['blue', null, 1], hard: ['red', null, 3], expert: ['purple', 1], master: ['red', 2] };
const levelHTML = () => `<div class="level-pick" role="radiogroup" aria-label="Bot strength">${Object.entries(BOTS).filter(([l]) => LEVEL_CARD[l]).map(([l, [n, t]]) => {
  const on = botLevel() === l, [team, k, v = 0] = LEVEL_CARD[l], art = team === 'purple' ? cardArtImg(t, 'blue').replace('-blue-', '-purple-') : cardArtImg(t, team);
  return `<button type="button" role="radio" aria-checked="${on}" aria-label="${n}" data-l="${l}"><div class="card ${team === 'blue' ? 'blue' : 'red'} has-img ${k === null ? '' : 'lv'}" style="--v:${v};--k:${k ?? 0}">${piece()}${piece('front')}${piece('wear')}
    <div class="card-art">${art}</div><div class="card-name">${n}</div></div></button>`;
}).join('')}</div>`;
const setLevel = (ev) => {
  const lv = ev.target.closest('.level-pick button'); if (!lv) return false;
  try { localStorage.setItem('tt.botlevel', lv.dataset.l); } catch { /* storage unavailable */ }
  callArmy(ARMY[lv.dataset.l]);
  if (lv.getAttribute('aria-checked') === 'true') return true;
  lv.parentElement.querySelectorAll('button').forEach((b) => { b.setAttribute('aria-checked', b === lv); b.classList.toggle('picked', b === lv); }); sfx('pick'); return true; // (.picked: it springs up only when tapped)
};

// The player's own colour, remembered on this device: the same toy on every card, picked up like the bots' above. One that the
// other player (or the bot) has is grey and cannot be picked; whoever's favourite that is gets another for this game.
const CARD_OF = { red: ['red'], blue: ['blue'], green: ['red', 0], purple: ['red', 1], gold: ['red', 2], brown: ['red', 3] };
const colourFor = (taken = [], want = store.get('tt.colour')) => [want, 'red', 'blue', 'green'].find((c) => COLOURS[c] && !taken.includes(c));
const colourHTML = (taken = [], now = colourFor(taken), label = 'Your color') => `<div class="colour-pick level-pick" role="radiogroup" aria-label="${label}">${Object.keys(CARD_OF).map((c) => {
  const [team, k = null] = CARD_OF[c], no = taken.includes(c), art = cardArtImg(5, c === 'red' ? 'red' : 'blue').replace(/src="[^"]*"/, `src="${COLOURS[c].pics || !['red', 'blue'].includes(c) ? `assets/armies/${COLOURS[c].pics || c}/cards/robot4-blue-toon2.webp` : `assets/cards/robot4-${c}-toon2.webp`}"`);
  return `<button type="button" role="radio" aria-checked="${c === now}" aria-label="${COLOURS[c].name}${no ? ', taken' : ''}" data-colour="${c}" ${no ? 'disabled' : ''}><div class="card ${team} has-img ${k === null ? '' : 'lv'}" style="--v:${Object.keys(CARD_OF).indexOf(c)};--k:${k ?? 0}">${piece()}${piece('front')}${piece('wear')}
    <div class="card-art">${art}</div><div class="card-name">${COLOURS[c].name}</div></div></button>`;
}).join('')}</div>`;
// `keep`: also the favourite from now on
const setColour = (ev, keep = true) => {
  const b = ev.target.closest('[data-colour]'); if (!b) return null;
  if (keep) { store.set('tt.colour', b.dataset.colour); callArmy(b.dataset.colour, true); }
  if (b.getAttribute('aria-checked') !== 'true') { b.parentElement.querySelectorAll('button').forEach((x) => { x.setAttribute('aria-checked', x === b); x.classList.toggle('picked', x === b); }); sfx('pick'); }
  return b.dataset.colour;
};
// Which side each colour plays: red is Red's and blue is Blue's, and any other takes what is left.
const sideOf = (mine, theirs = null) => (mine === 'red' || theirs === 'blue' ? 'red' : mine === 'blue' || theirs === 'red' ? 'blue' : Math.random() < 0.5 ? 'red' : 'blue');

const anyMap = () => MAP_LIST[Math.floor(Math.random() * MAP_LIST.length)].id;
const RANDOM_PIC = `${MAP_LIST.slice(0, 4).map((m) => renderPreview(m)).join('')}<div class="dice"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="6" width="52" height="52" rx="13" fill="#d8232c" stroke="#2a0f02" stroke-width="3"/><rect x="10" y="9" width="44" height="42" rx="10" fill="#f0474d"/><g fill="#fff6e0"><circle cx="20" cy="20" r="5"/><circle cx="44" cy="20" r="5"/><circle cx="32" cy="31" r="5"/><circle cx="20" cy="42" r="5"/><circle cx="44" cy="42" r="5"/></g></svg></div>`;

// keepRandom: hand 'random' on instead of drawing a map now. now: the map chosen so far
function mapPicker(title, onPick, { allowRandom = true, back = 'home', levelPick = false, colourPick = null, keepRandom = false, now = null } = {}) {
  const reopen = () => mapPicker(title, onPick, { allowRandom, back, levelPick, colourPick, keepRandom, now });
  const el = screen(`
    <header class="topbar">${backBtn(back)}<h2>${title}</h2><button class="icon-btn gear" data-act="board-names" aria-label="Board names">${icon('pencil')}</button></header>
    ${levelPick ? levelHTML() : ''}${colourPick ? colourHTML([], colourPick) : ''}
    <div class="map-grid">
      ${allowRandom ? `<button class="map-card random" data-map="random"><div class="mp-prev">${RANDOM_PIC}</div><div class="mp-name">Random</div><div class="mp-blurb">Surprise me</div></button>` : ''}
      ${MAP_LIST.map((m) => `<button class="map-card" data-map="${m.id}"><div class="mp-prev">${renderPreview(m)}</div>
        <div class="mp-name">${esc(m.name)}</div><div class="mp-blurb">${m.blurb}</div><div class="mp-obj"><i class="medal-ico"></i>${m.objective} to win</div></button>`).join('')}
    </div>`, 'maps');
  const cur = el.querySelector(`[data-map="${now}"]`); if (cur) { cur.classList.add('now'); cur.scrollIntoView({ block: 'center' }); }
  el.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-act=board-names]')) { sfx('tap'); boardNames(reopen); return; }
    if (setLevel(ev) || setColour(ev)) return;
    const b = ev.target.closest('[data-map]');
    if (!b) return;
    let id = b.dataset.map;
    if (id === 'random' && !keepRandom) id = anyMap();
    sfx('tap');
    onPick(id);
  });
}

// --------------------------------------------------------------- offline games
const BOT_FACE = (level) => { if (level === 'coach') return Avatar.COACH; const tone = Avatar.TONES.indexOf(ARMY[level]); return Avatar.pack({ toy: BOTS[level][1], tone, ground: { easy: 2, medium: 1, hard: 0, expert: 3, master: 4 }[level] }); };
// The bot is chosen; now your own colour, without the bot's.
function setupBot(mapId, level = botLevel()) {
  callArmy(ARMY[level]); callArmy(colourFor([ARMY[level]]), true); const p = Leaders.player();
  const el = screen(`
    <header class="topbar">${backBtn('home')}<h2>${esc(MAPS[mapId].name)}</h2></header>
    <form class="form">
      ${level !== 'coach' ? `<div class="versus"><button type="button" data-act="player" aria-label="${p ? `${esc(p.name)}: change your player` : 'Make your player'}">${face(p?.pic ?? Avatar.FIRST, p ? '' : 'blank')}<span>${p ? esc(p.name) : 'Make your player'}</span></button><b>VS</b><div>${face(BOT_FACE(level))}<span>${BOTS[level][0]} Bot</span></div></div>` : '<h3>You vs the Coach</h3>'}
      <div class="mine"><b>Your army</b>${colourHTML([ARMY[level]])}</div>
      <button class="btn go big war" data-act="fight">${SWORDS}Battle!</button>
    </form>`);
  el.addEventListener('click', (ev) => { if (ev.target.closest('[data-act=player]')) { sfx('tap'); playerScreen(() => setupBot(mapId, level)); } else setColour(ev); });
  el.querySelector('form').addEventListener('submit', (ev) => { ev.preventDefault(); sfx('tap'); startBot(mapId, level); });
}

const saveBot = (g) => { Learn.keepBot(g); store.set('tt.bot', g); }; // (no trophies: those are for games with friends)

function startBot(mapId, level = botLevel()) {
  const mine = colourFor([ARMY[level]]), human = sideOf(mine, ARMY[level]);
  const state = E.newGame({ mapId });
  const names = { [human]: 'You', [E.other(human)]: level === 'coach' ? 'Coach' : `${BOTS[level][0]} Bot` };
  const g = { state, names, human, level, colours: { [human]: mine, [E.other(human)]: ARMY[level] }, start: state, acts: [] }; // (the first deal and every move: enough to play it all again, see js/review.js)
  callArmy(ARMY[level]); callArmy(mine, true);
  if (level === 'coach') g.strength = STRENGTHS.includes(store.get('tt.coach')) ? store.get('tt.coach') : 'easy'; // (it plays harder after you win, easier after you lose)
  saveBot(g);
  playBot(g);
}

function playBot(g) {
  sessionStorage.removeItem(SENT);
  const mine = Leaders.player(); g.names[g.human] = mine?.name || 'You';
  cleanup(); const save = () => saveBot(g), coach = g.level === 'coach' ? makeCoach(g, { ask: (i, msg) => askCrew(i, msg), save }) : null;
  app.innerHTML = '<div class="screen game-screen"></div>';
  let turn = []; // what you have done this turn; kept with the game once the turn is over
  view = new GameView(app.firstElementChild, {
    state: g.state, names: g.names, mode: 'bot', level: g.level, avatars: { [g.human]: mine?.pic, [E.other(g.human)]: BOT_FACE(levelOf(g.level)) }, coach, note: coach && (() => { const word = coach.end(); store.set('tt.coach', g.next); return word; }), face: g.face = BOTS[levelOf(g.level)][1], colours: g.colours || { [E.other(g.human)]: ARMY[levelOf(g.level)] }, myColor: g.human, onMove: (a) => turn.push(a),
    get onReview() { return g.acts?.length ? () => { cleanup(); app.innerHTML = '<div class="screen game-screen"></div>'; try { view = openReview(app.firstElementChild, g, { save, close: () => playBot(g) }); } catch { delete g.acts; save(); playBot(g); } } : null; }, // (asked at the end: a new game has no moves yet)
    onCommit: (s, v) => {
      const was = g.state, mine = turn; g.state = s; g.moved = true; g.acts?.push(...turn); turn = []; save();
      if (coach && s.phase !== 'over') coach.after(v, was, mine).then((on) => { if (on && v === view) runBot(v, g); }); else runBot(v, g);
    },
    onExit: leaveGame,
    onMenu: (v) => gameMenu(v, { resign: () => { g.state = forfeit(v.s, g.human); saveBot(g); v.setState(g.state); } }),
    onRematch: () => mapPicker('Rematch: choose a map', (id) => setupBot(id, g.level === 'coach' ? 'coach' : botLevel()), { levelPick: g.level !== 'coach' }),
  });
  view.coach = coach;
  if (coach && g.acts.length === 0) { coach.hello(view); setTimeout(() => { if (view?.coach === coach) runBot(view, g); }, g.state.current === g.human ? 0 : 4600); return; }
  if (coach && g.state.phase !== 'over' && g.state.current === g.human) coach.before(view);
  runBot(view, g);
}

// Master thinks in up to three workers at once, and they put together what they found.
let crew = null;
const hire = () => {
  try { crew ||= Array.from({ length: Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 3) - 1)) }, () => new Worker(new URL('./bot-worker.js', import.meta.url), { type: 'module' })); } catch { crew = []; }
  return crew;
};
function askCrew(i, msg) {
  const l = hire(), w = l[i % l.length], id = ++botAsk; if (!w) return Promise.resolve(null);
  return new Promise((done) => {
    const end = (l) => { clearTimeout(late); w.removeEventListener('message', got); w.removeEventListener('error', fail); done(l); };
    const got = ({ data }) => { if (data.id === id) end(data.look); }, fail = () => end(null), late = setTimeout(fail, 6000);
    w.addEventListener('message', got); w.addEventListener('error', fail); w.postMessage({ ...msg, id });
  });
}
function thinkHard(s) {
  return Promise.all(hire().map((_, i) => askCrew(i, { state: s, level: 'master' }))).then((looks) => { const l = looks.filter(Boolean); return l.length ? together(s, l) : null; });
}

// Ask the bot for a move. It thinks in a worker so the screen keeps moving; without one it thinks here.
let botWorker, botAsk = 0;
const botWaiting = new Map();
function think(s, level) {
  if (level === 'master') return thinkHard(s).then((a) => a || think(s, 'expert'));
  if (botWorker === undefined) {
    try {
      botWorker = new Worker(new URL('./bot-worker.js', import.meta.url), { type: 'module' });
      const settle = (id, action) => { botWaiting.get(id)?.(action); botWaiting.delete(id); };
      botWorker.onmessage = ({ data }) => settle(data.id, data.action);
      botWorker.onerror = () => { botWorker = null; for (const id of [...botWaiting.keys()]) settle(id, null); };
    } catch { botWorker = null; }
  }
  if (!botWorker) return Promise.resolve(botAction(s, level));
  return new Promise((done) => {
    const id = ++botAsk;
    botWaiting.set(id, done);
    setTimeout(() => { if (botWaiting.delete(id)) done(null); }, 5000); // never leave the game waiting
    botWorker.postMessage({ id, state: s, level });
  }).then((a) => a || botAction(s, level));
}

const backIn = (s, turn, seen) => { const e = !calm() && MAPS[s.mapId]?.freeze && s.log.findLast((x) => x.kind === 'revive' && x.turn === turn); return e ? comeBack(s, e, seen).all : 0; }; // (Princesses: the carpet, the rose)
const blastedIn = (s, turn) => !calm() && s.log.some((e) => (['steal', 'pick'].includes(e.kind) || (e.kind === 'snipe' && MAPS[s.mapId]?.freeze)) && e.turn === turn);
function runBot(v, g) {
  // the bot starts thinking right away; the pause only keeps its moves easy to follow
  const later = (ms) => {
    const s = v.s, move = think(s, g.strength || g.level);
    v.botTimer = setTimeout(async () => { const a = await move; if (v.s === s) step(a); }, ms);
  };
  const step = (action, flown) => { // flown: its card has come to the base
    if (v !== view) return;
    const s = v.s;
    if (s.phase === 'over' || s.current === g.human) return;
    const next = E.apply(s, action);
    if (!flown && v.foePlays(next.log.slice(s.log.length), s, () => { if (v === view && v.s === s) step(action, true); })) return;
    v.hush = next.current === g.human; // its message and Replay wait until all of the move has been seen
    const done = next.log.slice(s.log.length), drew = done.filter((e) => e.kind === 'draw'), land = done.some((e) => e.kind === 'place') && !calm() ? 700 : 0; // (after its toy is down)
    v.noting = drew.length > 0 && next.current === g.human && !calm(); v.setState(next);
    if (drew.length) setTimeout(() => { if (v === view && !v.shown) drew.forEach((e) => v.drewNote(e)); }, land);
    g.state = next; g.acts?.push(action); saveBot(g);
    if (next.phase === 'over' || next.current === g.human) {
      if (next.phase === 'over') v.endSound();
      // told once it has been seen, and not over a card you have already picked up
      const tell = () => { v.noting = false; if (v !== view || v.s !== next) return; v.hush = false; if (!v.sel && !v.asks && !v.shown) v.showRecapFor(next); if (v.coach) v.coach.before(v); v.render(); };
      if (calm() || next.phase === 'over') return tell();
      setTimeout(tell, backIn(next, next.turn - 1, false) ? backIn(next, next.turn - 1, false) : blastedIn(next, next.turn - 1) ? BLAST : drew.length ? land + 1200 : 850);
      return;
    }
    later(drew.length ? land + 1200 : 750);
  };
  clearTimeout(v.botTimer);
  // the coach leaves a second or two more to read what it said about your move, when it said something
  const read = v.coach && g.acts.length && v.say ? Math.min(2000, 700 + 10 * v.say.text.length) : 0;
  if (v.s.current !== g.human && v.s.phase !== 'over') later(Math.max(backIn(v.s, v.s.turn - 1, true) ? backIn(v.s, v.s.turn - 1, true) + 150 : blastedIn(v.s, v.s.turn - 1) ? BLAST + 150 : 900, (v.coinsDone || 0) - performance.now()) + read);
}

function forfeit(s, loser) {
  const n = JSON.parse(JSON.stringify(s));
  n.phase = 'over'; n.winner = E.other(loser); n.reason = 'resign'; n.pending = null;
  return n;
}

function setupLocal(mapId) {
  const last = store.get('tt.pair') || { names: [Leaders.player()?.name || 'Player 1', 'Player 2'], colours: [colourFor(), colourFor([colourFor()], 'blue')] };
  const el = screen(`
    <header class="topbar">${backBtn('home')}<h2>Pass &amp; Play</h2></header>
    <form class="form">
      ${[0, 1].map((i) => `<label>Player ${i + 1}<input name="p${i}" value="${esc(last.names[i])}" maxlength="16"></label><div class="mine">${colourHTML([last.colours[1 - i]], last.colours[i], `Player ${i + 1}'s color`)}</div>`).join('')}
      <button class="btn go big">Start</button>
    </form>`);
  const rows = [...el.querySelectorAll('.mine')];
  el.addEventListener('click', (ev) => { // each takes its colour from the other's cards
    const i = rows.findIndex((r) => r.contains(ev.target)), c = i >= 0 && setColour(ev, false); if (!c) return;
    last.colours[i] = c; rows[1 - i].innerHTML = colourHTML([c], last.colours[1 - i], `Player ${2 - i}'s color`); callArmy(c, !i);
  });
  el.querySelector('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const f = new FormData(ev.target);
    last.names = [0, 1].map((i) => f.get(`p${i}`).trim() || `Player ${i + 1}`); store.set('tt.pair', last);
    const s = sideOf(...last.colours), g = { state: E.newGame({ mapId }), names: { [s]: last.names[0], [E.other(s)]: last.names[1] }, colours: { [s]: last.colours[0], [E.other(s)]: last.colours[1] } };
    store.set('tt.local', g);
    playLocal(g, true);
  });
}

function playLocal(g, fresh = false) {
  sessionStorage.removeItem(SENT);
  cleanup();
  app.innerHTML = '<div class="screen game-screen"></div>';
  view = new GameView(app.firstElementChild, {
    state: g.state, names: g.names, colours: g.colours, mode: 'local',
    onCommit: (s) => { g.state = s; store.set('tt.local', g); },
    onExit: leaveGame,
    onMenu: (v, me = v.viewer) => gameMenu(v, { resign: () => { g.state = forfeit(v.s, me); v.held = null; v.passScreen = false; store.set('tt.local', g); v.setState(g.state); } }),
    onRematch: () => mapPicker('Rematch: choose a map', (id) => { const n = { state: E.newGame({ mapId: id }), names: g.names, colours: g.colours }; store.set('tt.local', n); playLocal(n, true); }),
  });
  if (g.state.phase !== 'over') { view.passScreen = true; view.render(); }
  void fresh;
}

// --------------------------------------------------------------- bug reports (js/bug.js)
async function reportBug(v = null) { // v: the game on the screen, whose state goes along
  const s = v?.s, stood = s && { v: 1, id: 'bugreport', names: v.o.names, myColor: v.viewer, colours: v.o.colours, state: s };
  const el = document.createElement('div'); el.className = 'modal bug'; let pic = '';
  el.innerHTML = `<form class="panel" role="dialog" aria-modal="true" aria-label="Report a bug"><button type="button" class="bug-x" data-no aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg></button>
    <h2>Report a bug</h2><textarea name="text" rows="4" maxlength="1000" placeholder="What happened?" aria-label="What happened?" required></textarea>
    <label class="bug-pic"><input type="file" accept="image/*" aria-label="Add a screenshot"><span>${icon('link')}Add a screenshot</span><img alt="Your screenshot" hidden></label>
    <p class="note">Your name, phone type${s ? ', this game' : ''} and a list of your games are sent too, to help find the bug.</p>
    <div class="err" role="alert"></div><button class="btn go big">Send</button></form>`;
  const end = () => fadeAway(el), say = (m) => { el.querySelector('.err').textContent = m; }, img = el.querySelector('img'), word = el.querySelector('.bug-pic span');
  el.addEventListener('click', (ev) => { ev.stopPropagation(); if (ev.target.closest('[data-no]')) { sfx('tap'); end(); } });
  el.querySelector('[type=file]').addEventListener('change', async (ev) => {
    const file = ev.target.files[0]; if (!file) return; say('');
    try { pic = await Bug.shrink(file); img.src = pic; img.hidden = false; word.textContent = 'Change screenshot'; } catch { pic = ''; img.hidden = true; say('That picture could not be added.'); }
  });
  el.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault(); const text = el.querySelector('textarea').value.trim(); if (!text) return say('Say what happened first.');
    const btn = el.querySelector('.go'); btn.disabled = true; btn.innerHTML = '<i class="spin"></i>'; sfx('tap');
    const old = (g) => Math.round((Date.now() - (g.moved ?? g.updated)) / 36e5), ver = await Promise.race([running, new Promise((r) => setTimeout(r, 800))]).catch(() => null);
    const games = Object.values(Msg.all()).sort((a, b) => b.updated - a.updated).map((g) => `${g.id.slice(0, 5)} ${g.state.mapId} ${g.state.phase === 'over' ? `over:${g.state.reason}` : g.state.current === g.myColor ? 'mine' : 'theirs'} turn ${g.state.turn} ${old(g)}h${g.shelved ? ' shelved' : ''}${g.finished ? ' finished' : ''}${Msg.isInvite(g) ? ' invite' : ''}`).join('\n');
    const where = s ? `${{ msg: 'Message game', bot: `vs Bot${v.o.level ? ` (${v.o.level})` : ''}`, local: 'Pass & Play' }[v.o.mode] || v.o.mode} on ${MAPS[s.mapId].name}, turn ${s.turn}` : 'Settings';
    try {
      const there = await Bug.send({ text, who: Leaders.player()?.name || '', v: ver?.replace(/^tt-/, ''), where, game: stood ? await Msg.codeFor(stood).catch(() => '') : '', games, shot: pic });
      end(); toast(there ? 'Thanks! Your report was sent.' : "Saved. It will send by itself when you're online.");
    } catch { btn.disabled = false; btn.textContent = 'Send'; say('It could not be sent. Please try again.'); }
  });
  document.body.appendChild(el);
}
// The owner's page: every report, newest first
async function bugList(back) {
  const el = screen(`<header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h2>Bug reports</h2></header><div class="bugs"><div class="lb-wait"><div class="spinner"></div></div></div>`), box = el.querySelector('.bugs'); let all = [];
  const row = (r) => `<div class="bug-row" data-id="${esc(r.id)}"><b>${esc(r.who || 'No name')}<small>${ago(r.at)}, ${new Date(r.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · ${esc(r.v || 'version unknown')}</small></b><p>${esc(r.text)}</p><small>${esc(r.where)}</small><div class="bug-shot" hidden></div>
    <div class="bug-do"><button class="btn small" data-act="copy">${icon('link')}Copy</button><button class="btn small" data-act="shot">Screenshot</button><button class="btn small ghosty" data-act="del">Delete</button></div></div>`;
  const show = () => { box.innerHTML = all.length ? all.map(row).join('') : '<p class="note">No bug reports. Nice!</p>'; };
  el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act, card = b.closest('.bug-row'), r = all.find((x) => x.id === card?.dataset.id); sfx('tap');
    if (a === 'back') return back(); if (a === 'again') return bugList(back);
    if (a === 'copy') { const t = `Bug report from ${r.who || 'a player'} (${r.at}, ${r.v})\n${r.text}\n\nWhere: ${r.where}\nPhone: ${r.phone}\nErrors: ${r.errors || 'none'}\nGame: ${r.game || 'none'}\nTheir games:\n${r.games || 'none'}`; try { await navigator.clipboard.writeText(t); toast('Copied. Paste it to Claude.'); } catch { prompt('Copy this report:', t); } }
    if (a === 'shot') { const to = card.querySelector('.bug-shot'); if (!to.hidden) { to.hidden = true; return; } to.hidden = false; to.innerHTML = '<div class="spinner"></div>'; const src = await Bug.shot(r.id).catch(() => null); to.innerHTML = src ? `<img src="${src}" alt="Screenshot">` : `<p class="note">${src === '' ? 'No screenshot with this one.' : 'It could not be loaded.'}</p>`; }
    if (a === 'del' && await ask({ title: 'Delete this report?', yes: 'Delete', danger: true })) { try { await Bug.remove(r.id); all = all.filter((x) => x !== r); show(); } catch { toast('It could not be deleted.'); } }
  });
  try { all = await Bug.list(); if (el.isConnected) show(); } catch { if (el.isConnected) box.innerHTML = '<p class="note">The reports could not be loaded.</p><button class="btn go big" data-act="again">Try again</button>'; }
}

// For the owner: the games with friends and with bots saved so far (js/learn.js), to hand on in one file
async function playList(back) {
  const el = screen(`<header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h2>Saved games</h2></header><div class="bugs"><div class="lb-wait"><div class="spinner"></div></div></div>`), box = el.querySelector('.bugs'); let file;
  el.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-act]')?.dataset.act; if (!a) return; sfx('tap');
    if (a === 'back') back(); else if (a === 'again') playList(back);
    else if (a === 'file') {
      if (navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError' || e.name === 'InvalidStateError') return; }
      const l = document.createElement('a'), url = URL.createObjectURL(file); l.href = url; l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
  });
  try {
    const all = await Learn.saved(), maps = {}, bots = all.filter((p) => JSON.parse(p.game).b).length; for (const { map } of all) maps[map] = (maps[map] || 0) + 1; if (!el.isConnected) return;
    if (!all.length) { box.innerHTML = '<p class="note">No games saved yet. They show up here as games finish.</p>'; return; }
    file = new File([all.map((p) => JSON.stringify({ at: p.at, ...JSON.parse(p.game) })).join('\n')], 'toybox-games.txt', { type: 'text/plain' });
    box.innerHTML = `<div class="bug-row plays"><h3>${all.length} game${all.length === 1 ? '' : 's'}</h3><div><span>With friends</span><b>${all.length - bots}</b></div><div><span>With bots</span><b>${bots}</b></div></div><div class="bug-row plays"><h3>Boards</h3>${Object.entries(maps).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<div><span>${esc(MAPS[m]?.name || m)}</span><b>${n}</b></div>`).join('')}</div>
      <button class="btn go big" data-act="file">Share the file</button><p class="note">Save it, then add it to your chat with Claude.</p>`;
  } catch { if (el.isConnected) box.innerHTML = '<p class="note">The games could not be loaded.</p><button class="btn go big" data-act="again">Try again</button>'; }
}

function gameMenu(v, { resign, send = null }) {
  v.sheet(`<h3>Menu</h3>
    <div class="menu">
      ${send ? `<button class="btn go msgs" data-act="resend">${BUBBLE}Send move link again</button>` : ''}
      <button class="btn tile" data-act="rules-sheet">${icon('book')}Rules</button>
      <button class="btn tile" data-act="toggle-sound">${isMuted() ? `${icon('mute')}Sound off` : `${icon('sound')}Sound on`}</button>
      <button class="btn tile" data-act="exit">${icon('home')}Home</button>
      ${v.s.phase !== 'over' ? `<button class="btn danger tile" data-act="resign">${icon('flag')}Resign</button>` : ''}
      <button class="btn bug-btn" data-act="bug">${icon('bug')}Report a bug</button>
    </div>`);
  const layer = v.root.querySelector('.sheet-layer');
  layer.onclick = (ev) => {
    const a = ev.target.closest('[data-act]')?.dataset.act;
    if (a === 'toggle-sound') { setMuted(!isMuted()); gameMenu(v, { resign, send }); ev.stopPropagation(); }
    if (a === 'resend') { ev.stopPropagation(); send(); }
    if (a === 'resign') {
      ev.stopPropagation();
      ask({ title: 'Resign this game?', text: 'Your opponent wins.', yes: 'Resign', no: 'Keep playing', danger: true }).then((yes) => { if (yes && v === view) { layer.innerHTML = ''; resign(); } });
    }
    if (a === 'bug') { ev.stopPropagation(); reportBug(v); }
    if (a === 'rules-sheet') { v.sheet(rulesHTML(MAPS[v.s.mapId])); ev.stopPropagation(); }
  };
}

// --------------------------------------------------------------- play by message (links in iMessage)
function myName() { return store.get('tt.myname') || ''; }

let past = null; // the finished game opened from History: leaving it leads back there
const ago = (t) => { const day = (x) => new Date(x).setHours(0, 0, 0, 0), d = Math.round((day(Date.now()) - day(t)) / 864e5); return d <= 0 ? 'Today' : d === 1 ? 'Yesterday' : new Date(t).toLocaleDateString('en-US', { weekday: 'long' }); };
// Your message games: those still going on, and those that ended in the last week
function msgHome(tab = 'active') {
  past = null;
  let now, invites, done;
  const read = () => { const games = Msg.listed(), on = games.filter((g) => g.state.phase !== 'over'); now = on.filter((g) => !Msg.isInvite(g)); invites = on.filter(Msg.isInvite); done = games.filter((g) => g.state.phase === 'over').sort((a, b) => b.ended - a.ended); };
  read();
  const mine = (g) => g.state.current === g.myColor, other = (g) => g.names[E.other(g.myColor)], pic = (g) => { const a = g.av?.[E.other(g.myColor)]; return a != null ? face(a) : ''; };
  const active = (g) => `<div class="game-item ${mine(g) ? 'hot' : ''}"><div class="gi-map">${renderPreview(MAPS[g.state.mapId])}</div>
        <div class="gi-main"><div class="gi-title">${pic(g)}<span>vs ${esc(other(g))}</span></div><div class="gi-sub">${esc(MAPS[g.state.mapId].name)} · ${mine(g) ? '<b>Your turn!</b>' : `Waiting for ${esc(other(g))}`}</div></div>
        <div class="gi-btns"><button class="btn small ${mine(g) ? 'go' : ''}" data-act="open" data-id="${g.id}">${mine(g) ? 'Play' : 'View'}</button>
        <button class="btn small ghosty" data-act="del" data-id="${g.id}">Remove</button></div></div>`;
  const unsent = (g) => g.moved && !g.sent, invite = (g) => `<div class="gh-row gi-invite">${`<div class="gi-map">${renderPreview(MAPS[g.state.mapId])}</div>`}<div class="gi-main"><div class="gi-title"><span>${g.to ? `Invite to ${esc(g.to)}` : 'Invite'}</span></div><div class="gi-sub">${esc(MAPS[g.state.mapId].name)} · ${unsent(g) ? 'Not sent yet' : ago(g.moved ?? g.updated)}</div></div>
        <button class="btn small ${unsent(g) ? 'go' : ''}" data-act="open" data-id="${g.id}">${unsent(g) ? 'Send' : 'View'}</button><button class="gi-x" data-act="drop" data-id="${g.id}" aria-label="Remove"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg></button></div>`;
  const ended = (g) => { const won = g.state.winner === g.myColor, d = g.gain?.d; return `<div class="gh-row ${won ? 'won' : ''}">${pic(g) || face(Avatar.FIRST, 'blank')}<div class="gi-main"><div class="gi-title"><span>${esc(other(g))}</span></div><div class="gi-sub">${esc(MAPS[g.state.mapId].name)} · ${ago(g.ended ?? g.updated)}</div></div>
        <div class="gh-end"><b>${won ? 'Won' : 'Lost'}</b>${d != null ? `<span class="cups" aria-label="${d < 0 ? 'minus' : 'plus'} ${Math.abs(d)} trophies">${d < 0 ? '−' : '+'}${Math.abs(d)}${CUP}</span>` : ''}</div><button class="btn small" data-act="open" data-id="${g.id}">View</button></div>`; };
  const el = screen(`
    <header class="topbar">${backBtn('home')}<h2>Your Games</h2></header>
    <div class="gm-tabs" role="tablist">${[['active', 'Active', now.filter(mine).length], ['history', 'History', 0]].map(([k, name, n]) => `<button role="tab" data-tab="${k}">${name}${n ? `<b class="hm-badge" aria-label="${n} waiting for your move">${n}</b>` : ''}</button>`).join('')}</div>
    <div class="game-list"></div>`, 'lobby'), list = el.querySelector('.game-list');
  const show = () => {
    el.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab)); list.classList.toggle('past', tab === 'history');
    list.innerHTML = tab === 'active' ? `${[...now.filter(mine), ...now.filter((g) => !mine(g))].map(active).join('') || '<p class="note">No games going on. Start one and send it to a friend.</p>'}<button class="btn go big" data-act="new">${icon('chat')}New game</button>${invites.length ? `<div class="gi-head"><h3>Not answered yet</h3>${invites.length > 1 ? '<button data-act="drop-all">Remove all</button>' : ''}</div>${invites.map(invite).join('')}` : ''}`
      : done.length ? `${done.map(ended).join('')}<p class="note">Games stay here for a week after they end.</p>` : '<p class="note">No finished games from the last week. They show up here once they end.</p>';
  };
  show(); catchUpAll();
  list.addEventListener('news', () => { read(); show(); const t = el.querySelector('[data-tab=active]'), n = now.filter(mine).length; t.innerHTML = `Active${n ? `<b class="hm-badge" aria-label="${n} waiting for your move">${n}</b>` : ''}`; });
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act], [data-tab]'); if (!b) return;
    const { act, id } = b.dataset;
    if (b.dataset.tab) { if (b.dataset.tab !== tab) { sfx('tap'); ({ tab } = b.dataset); show(); scrollTo(0, 0); } return; }
    if (act === 'new') mapPicker('Choose a map', (m) => newMsgGame(m), { back: 'msg' });
    if (act === 'open') { const g = Msg.get(id); sfx('tap'); past = tab === 'history' ? id : null; playMsg(g, Msg.isInvite(g) && unsent(g) ? { invite: g.state.turn === 1, send: true } : {}); }
    if (act === 'drop') { sfx('tap'); Msg.remove(id); read(); show(); }
    if (act === 'drop-all') ask({ title: 'Remove all invites?', text: 'If someone answers one later, that game still opens from their message.', yes: 'Remove', danger: true }).then((yes) => { if (yes) { for (const g of invites) Msg.remove(g.id); read(); show(); } });
    if (act === 'del') ask({ title: 'Remove this game?', text: 'It will be gone from this phone.', yes: 'Remove', danger: true }).then((yes) => { if (yes) { Msg.remove(id); msgHome(); } });
  });
}

// --------------------------------------------------------------- a message game, live (js/live.js)
// While a message game is on the screen, or the note about its last move on the menu, this phone follows it: the friend's moves come
// in by themselves, and yours go straight to them as long as they have it open too. Otherwise you send the link, as ever.
let live = null, playing = null; // live: { id, g, line, here, met, there: how far the game in the database is, straight: the move that went without a link }; playing: the message game on the screen
const reached = (g) => Msg.progress(g.state);
const friend = (g) => { const n = g.names[E.other(g.myColor)]; return n === 'Friend' ? 'Your friend' : n; };
function unfollow() { if (live && live.id !== playing && live.id !== sentNote()?.id && !live.keep) { live.line.stop(); clearTimeout(live.timer); live = null; } }
function followGame(g) {
  if (live?.id === g.id) { live.g = g; live.keep = false; return; }
  if (live) { live.line.stop(); clearTimeout(live.timer); }
  const l = live = { id: g.id, g, here: false, there: -1, straight: -1 }, on = (f) => (...a) => { if (live === l) f(l, ...a); };
  l.line = Live.follow(g.id, g.myColor, { move: on(liveMove), here: on(liveHere), next: on(liveNext), say: on(liveSay) });
}
// The friend's last move, or the end of the game, may never have come in a message. The games in the database are looked through when the
// menu or the list of games opens: what is further there comes in here, and what is further here goes there, for the friend's phone.
let looked = 0;
async function catchUpAll() {
  if (Date.now() - looked < 60000 || navigator.onLine === false) return; looked = Date.now();
  const busy = (id) => id === playing || id === live?.id, todo = Object.values(Msg.all()).filter((g) => !busy(g.id) && !(g.told === reached(g) && g.state.phase === 'over')).sort((a, b) => b.updated - a.updated).slice(0, 40);
  let news = false, lost = 0;
  const one = async (id) => {
    let m; try { m = await Live.peek(id); } catch { lost++; return; }
    let g = Msg.get(id); if (!g || busy(id)) return;
    if (g.state.reason === 'told' && !(m?.p % 2)) return;
    if (!m || m.p < reached(g)) { const p = reached(g); if (!Msg.isInvite(g) && await Live.leave(id, await Msg.codeFor(g), p)) Msg.mark(id, 'told', p); return; }
    if (g.state.phase === 'over' && g.state.reason !== 'told') return Msg.mark(id, 'told', reached(g));
    if (m.p === reached(g) && !Msg.isInvite(g) && g.state.reason !== 'told') return;
    let env; try { env = await Msg.decodeLink(m.c); } catch { return; }
    g = Msg.get(id); if (!g || busy(id) || env.id !== id) return;
    const s = env.s, fresh = Msg.progress(s) > reached(g) || (g.state.reason === 'told' && s.phase === 'over'); if (!fresh && env.n[E.other(g.myColor)] === 'Friend') return;
    if (fresh) g.unseen = { celebrate: s.phase === 'over', arrive: true, said: env.r || null };
    takeIn(g, env, fresh ? s : g.state, fresh); news = true;
  };
  while (todo.length && lost < 3) await Promise.all(todo.splice(0, 5).map((g) => one(g.id)));
  if (lost >= 3) looked = 0;
  if (news) gamesNews();
}
function gamesNews() {
  (app.querySelector('.home') || app.querySelector('.game-list'))?.dispatchEvent(new Event('news'));
}
// Puts this phone's copy of the game in the database: true once it is there
async function putLive(g) {
  const l = live; if (l?.id !== g.id || g.state.reason === 'told') return false; // (told: only known to be over, not how)
  const p = reached(g), done = await l.line.put(await Msg.codeFor(g), p); if (done) l.there = Math.max(l.there, p);
  if (done && l === live && l.here && view && playing === g.id && l.there >= reached(g)) { hideSend(); l.straight = p; } // (it was slow to go, and they were asked to send it)
  return done;
}
// Your reaction: straight to them when they are here. Else it goes in a link: with the move you have made and not sent yet, to be seen
// after it; or with your next one, to be seen before it, as it is about theirs. g.react: { r: [before, after], next: kept for the next move }
async function sayTo(g, k) {
  const l = live?.id === g.id ? live : null;
  if (l?.here && await l.line.say(k)) return;
  const p = reached(g), { r = [null, null], next } = g.react || {};
  if (g.made === p && g.sent !== p && !(l && l.straight === p)) {
    g.react = { r: [r[0], k], next }; Msg.save(g); putLive(g); const b = view?.root.querySelector('.sheet .react-btn');
    if (b) b.innerHTML = `${ICON_SAY}“${esc(brief(k))}” goes with it`; else toast('It goes with your move when you send it.');
  } else if (g.state.phase === 'over') toast(`${friend(g)} only sees it while they're here.`);
  else { g.react = g.state.current === g.myColor ? { r: [k, null] } : { ...g.react, next: k }; Msg.save(g); toast(`${friend(g)} will see it just before your next move.`); }
}
function liveSay(l, k) { if (view && playing === l.id && known(k)) view.reacted(k); }
async function liveMove(l, code, p) {
  if (code === null) { putLive(l.g); return; }
  let env; try { env = await Msg.decodeLink(code); } catch { return; }
  const { g } = l, s = env.s, op = E.other(g.myColor), me = g.myColor; if (live !== l || env.id !== g.id) return;
  l.there = p;
  const over = s.phase === 'over' && g.state.phase !== 'over', fresh = over || (g.state.phase !== 'over' && Msg.progress(s) > reached(g));
  if (!fresh && Msg.progress(s) < reached(g)) { putLive(g); return; }
  const was = JSON.stringify([g.names, g.av, g.colours]), colours = JSON.stringify(g.colours?.[op]);
  takeIn(g, env, fresh ? s : g.state, fresh);
  // the friend has not got your name, avatar or colour yet (you have just joined): theirs come in, yours go out
  const lacks = env.n[me] !== g.names[me] || (g.colours?.[me] && env.c?.[me] !== g.colours[me]) || (g.av?.[me] != null && env.a?.[me] !== g.av[me]) || (g.tr?.[me] && !env.t?.[me]); if (lacks) putLive(g);
  const came = { celebrate: over, arrive: fresh, said: fresh ? env.r : null };
  if (view && playing === g.id) {
    if (fresh || view.root.querySelector('.sheet-layer.sending') && l.here) hideSend();
    if (JSON.stringify(g.colours?.[op]) !== colours) return playMsg(g, came); // their army's colour is known now: the board is dressed again
    Object.assign(view.o, { names: g.names, avatars: g.av, colours: g.colours });
    if (fresh) { clearTimeout(view.sendTimer); [view.first, view.said] = env.r || [null, null]; view.comes(s); } else if (JSON.stringify([g.names, g.av, g.colours]) !== was) view.render();
  } else if (sentNote()?.id === g.id) { if (fresh) sessionStorage.setItem(SENT, JSON.stringify({ ...sentNote(), came })); showNote(); if (fresh) sfx('turn'); }
}
const hideSend = () => { if (view.root.querySelector('.sheet-layer.sending')) view.closeSheet(); };
function showNote() { const el = app.querySelector('.hm-sent'), html = sentHTML(); if (!el || !html) return; const t = document.createElement('template'); t.innerHTML = html; const to = t.content.firstChild; el.className = to.className; if (el.innerHTML !== to.innerHTML) el.innerHTML = to.innerHTML; } // (in place: it does not come in again)
function liveHere(l, yes) {
  const { g } = l; if (l.here && !yes) l.left = Date.now(); l.here = yes; clearTimeout(l.timer);
  if (!(view && playing === g.id)) return showNote();
  view.render();
  if (!yes) return waitFor(l, 10000);
  if (!l.met) { l.met = true; if (g.state.phase !== 'over') toast(`${friend(g)} is here! You're playing live.`); }
  if (l.there >= reached(g)) { hideSend(); l.straight = reached(g); }
}
// Your last move went to them live, but they have left: after a moment, offer to send it in Messages, so that they hear of it.
function waitFor(l, ms) {
  clearTimeout(l.timer);
  l.timer = setTimeout(() => { const { g } = l; if (live === l && !l.here && view && playing === g.id && g.state.phase !== 'over' && g.state.current !== g.myColor && l.straight === reached(g) && !view.root.querySelector('.sheet') && !document.querySelector(OPEN)) sendSheet(view, g, false, true); }, ms);
}
// A move is done and seen: it has gone to the friend if they are here; if not, ask for it to be sent.
async function deliver(v, g, sent) {
  const l = live?.id === g.id ? live : null, p = reached(g);
  if (l?.here && await Promise.race([sent, new Promise((r) => setTimeout(r, 5000))]) && l === live && l.here) { l.straight = p; return; }
  if (v === view && reached(g) === p) sendSheet(v, g);
}
// Another game on the same line: the friend is asked on their screen, with no new link.
async function liveRematch(old, mapId) {
  const l = live?.id === old.id ? live : null, together = l && !l.refused && (l.here || Date.now() - l.left < 5000); // (just left: perhaps for a rematch of their own)
  if (l?.asked && !l.refused) return joinNext(old, l.asked);
  if (!together) { const g = createMsgGame(mapId, old.names[old.myColor]), to = old.names[E.other(old.myColor)]; if (to !== 'Friend') { g.to = to; Msg.save(g); } return g; }
  const g = createMsgGame(mapId, old.names[old.myColor], old.names[E.other(old.myColor)], old.av?.[E.other(old.myColor)], old.colours?.[E.other(old.myColor)]);
  live.straight = reached(g); live.met = true; waitFor(live, 20000); toast(`Asking ${friend(old)} for a rematch…`);
  const theirs = await Live.rematch(old.id, await Msg.codeFor(g)); if (theirs && playing === g.id) { Msg.remove(g.id); joinNext(old, theirs); } // (both asked at once: the first one counts)
}
function liveNext(l, code) {
  const { g } = l, about = () => live === l && (l.keep || (view && playing === g.id)); if (!about() || g.state.phase !== 'over') return; // (keep: they are choosing a map for a rematch themselves)
  Msg.decodeLink(code).then(async (env) => {
    if (Msg.get(env.id)) return; // (answered before)
    l.asked = code; await view?.winDone; if (!about()) return;
    if (await ask({ title: 'Rematch?', text: `${friend(g)} wants to play again on ${MAPS[env.s.mapId].name}.`, yes: 'Play', no: 'Not now' })) { if (live === l) joinNext(g, code); } else l.refused = true;
  }).catch(() => {});
}
async function joinNext(old, code) {
  const env = await Msg.decodeLink(code), myColor = E.other(env.f), theirs = env.c?.[env.f] || env.f, mine = old.colours?.[old.myColor];
  const g = { id: env.id, myColor, names: { ...env.n, [myColor]: old.names[old.myColor] }, state: env.s, colours: { [env.f]: theirs, [myColor]: env.c?.[myColor] || (mine && mine !== theirs ? mine : colourFor([theirs])) } };
  record(g, null, g.state); fillIn(g, env.h); if (env.q) g.quiet = true; Msg.wear(g, null, env.a); Trophies.join(g, env.t); Msg.save(g); playMsg(g); if (live) live.met = true;
}

function newMsgGame(mapId, back = 'msg') {
  const el = screen(`
    <header class="topbar">${backBtn(back)}<h2>${esc(MAPS[mapId].name)}</h2></header>
    <form class="form">
      ${playerHTML()}
      <div class="mine"><b>Your army</b>${colourHTML()}</div>
      <p class="note">Who goes first is picked at random. If your friend goes first, you'll send the invite right away.</p>
      <button class="btn go big">Start game</button>
    </form>`), read = playerForm(el);
  el.querySelector('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const p = read(); savePlayer(p);
    createMsgGame(mapId, p.name);
  });
  el.addEventListener('click', setColour);
}

function createMsgGame(mapId, name, known = null, pic = null, theirs = null) { // the friend's name, avatar and army, when they are right there for a rematch
  const mine = colourFor(), myColor = sideOf(mine); callArmy(mine, true);
  const g = { id: Msg.newId(), myColor, colours: { [myColor]: mine }, names: { [myColor]: name, [E.other(myColor)]: known || 'Friend' }, tr: { [myColor]: Trophies.stamp() }, state: E.newGame({ mapId }) };
  if (pic != null) g.av = { [E.other(myColor)]: pic };
  if (theirs && theirs !== mine) g.colours[E.other(myColor)] = theirs;
  if (g.state.current !== myColor) g.made = reached(g); record(g, null, g.state);
  Msg.save(g);
  playMsg(g, { invite: !known && g.state.current !== myColor });
  return g;
}

function playMsg(g, { invite = false, send = invite, celebrate = false, arrive = false, said = null } = {}) {
  if (g.unseen) { if (!arrive) ({ celebrate, arrive, said } = g.unseen); delete g.unseen; } // (it came in by itself, and is seen now for the first time)
  cleanup(); sessionStorage.removeItem(SENT); Msg.wear(g, Leaders.player()); Msg.save(g); playing = g.id;
  app.innerHTML = '<div class="screen game-screen"></div>';
  view = new GameView(app.firstElementChild, {
    state: g.state, names: g.names, colours: g.colours, avatars: g.av, mode: 'msg', myColor: g.myColor, celebrate, arrive, onReact: (k) => sayTo(g, k), here: () => live?.id === g.id && live.here, tally: () => Msg.tally(g), trophies: () => g.tr?.[E.other(g.myColor)]?.[0], gain: () => g.gain,
    onCommit: (s, v) => {
      record(g, g.state, s); g.state = s; g.made = reached(g); Msg.save(g); const sent = putLive(g);
      if (s.phase === 'over') { v.afterResult(() => { if (v === view) deliver(v, g, sent); }); return; }
      clearTimeout(v.sendTimer);
      v.sendTimer = setTimeout(() => { if (v === view) deliver(v, g, sent); }, backIn(s, s.turn - 1, true) ? backIn(s, s.turn - 1, true) + 250 : blastedIn(s, s.turn - 1) ? BLAST + 250 : s.log.some((e) => ['region', 'draw'].includes(e.kind) && e.turn === s.turn - 1) ? 1400 : 600); // just long enough to see the toy land (or the coins, a card blasted, the cards drawn)
    },
    onExit: leaveGame,
    onMenu: (v) => gameMenu(v, {
      resign: () => { const end = forfeit(v.s, g.myColor); record(g, g.state, end); g.state = end; g.made = reached(g); Msg.save(g); v.setState(g.state); deliver(v, g, putLive(g)); },
      send: g.state.reason !== 'told' && (g.state.current !== g.myColor || g.state.phase === 'over') ? () => sendSheet(v, g) : null,
    }),
    get onReview() { return g.acts?.length ? () => { // (the friend can still be there meanwhile, and ask for a rematch)
      if (live?.id === g.id) live.keep = true; cleanup(); playing = g.id; app.innerHTML = '<div class="screen game-screen"></div>';
      try { view = openReview(app.firstElementChild, { ...g, human: g.myColor, friend: friend(g) }, { save: (list) => { g.review = list; Msg.save(g); }, close: () => playMsg(g) }); } catch { delete g.acts; Msg.save(g); playMsg(g); } // (from before the rules of its board changed)
    } : null; },
    onRematch: () => { if (live?.id === g.id) live.keep = true; mapPicker('Rematch: choose a map', (id) => liveRematch(g, id), { back: 'msg', colourPick: colourFor() }); },
  });
  if (said) view.reacted(said[1], said[0]);
  followGame(g);
  if (send) sendSheet(view, g, invite);
  else if (g.state.phase !== 'over' && g.state.current !== g.myColor) { const v = view; setTimeout(() => { if (v === view && !live?.here && live?.straight < 0 && g.state.current !== g.myColor && !v.root.querySelector('.sheet')) toast(`Waiting for ${g.names[E.other(g.myColor)]} to send their move back.`); }, 2000); } // (unless they turn out to be there)
}

function sendSheet(v, g, invite = false, away = false) { // away: they had it live, and have left since
  // (A new version that has arrived meanwhile waits until the menu: opening the page anew here could leave it blank, with the move not sent.)
  const opp = g.names[E.other(g.myColor)], s = g.state;
  const over = s.phase === 'over';
  const title = away ? `${esc(friend(g))} stepped away` : invite ? `Send the invite` : over ? 'Send the result' : 'Send your move';
  const desc = away ? 'They will see your move when they come back. You can also send it in Messages, so they get a notification.' : invite ? `${esc(opp === 'Friend' ? 'Your friend' : opp)} goes first. Send them the game in Messages.`
    : over ? 'Let your friend see how it ended.' : `Send it to ${esc(opp)} in Messages. They tap the link to play their turn.`;
  v.sheet(`<h3>${title}</h3><p>${desc}</p>
    <button class="btn go big msgs" data-act="msg-send">${BUBBLE}Send in Messages</button>
    <button class="btn" data-act="msg-copy">${icon('link')}Copy link</button>${g.made === reached(g) && g.sent !== reached(g) && !(live?.id === g.id && live.straight === reached(g)) ? `<button class="btn small react-btn" data-act="react">${ICON_SAY}${g.react?.r?.[1] != null ? `“${esc(brief(g.react.r[1]))}” goes with it` : 'Add a reaction'}</button>` : ''}`);
  const gone = () => { g.sent = reached(g); Msg.save(g); layer.querySelector('.react-btn')?.remove(); };
  const layer = v.root.querySelector('.sheet-layer');
  layer.classList.add('sending');
  layer.onclick = async (ev) => {
    const a = ev.target.closest('[data-act]')?.dataset.act;
    if (a !== 'msg-send' && a !== 'msg-copy') return;
    ev.stopPropagation();
    const url = await Msg.linkFor(g, g.myColor, over ? 'end.html' : opp === 'Friend' ? 'new.html' : 'turn.html'); // (still 'Friend' = they have not answered yet)
    // Only the link: Messages turns any words sent with it into a second bubble, and its preview says what it is.
    if (a === 'msg-send' && navigator.share) {
      let sent = true; try { await navigator.share({ url }); } catch (e) { if (e.name === 'AbortError' || e.name === 'InvalidStateError') return; sent = false; } // (cancelled, or open already; anything else: the phone would not, so the link is copied instead)
      if (sent) {
        gone();
        v.closeSheet(); if (!over) afterSending(v, g, invite); // (after the last move you stay with the result, and Rematch)
        return;
      }
    }
    try { await navigator.clipboard.writeText(url); gone(); toast('Link copied. Paste it into Messages.'); } catch { prompt('Copy this link and send it:', url); }
  };
}

// Part of the link went missing on its way here, and the game with it.
function cutLink() {
  screen(`
    <header class="topbar">${backBtn('home')}<h2>Link cut off</h2></header>
    <div class="form">
      <h3>Part of this link is missing</h3>
      <p>It got cut off on its way to you, so this move can't be opened. Your games are safe.</p>
      <p>Ask your friend to open your game, tap the menu button at the top left, then <b>Send move link again</b>.</p>
      <button class="btn go big" data-nav="msg">${icon('chat')}My message games</button>
    </div>`);
}

// What a link, or a live move, says about a game this phone has already: `s` its state from now on, and the friend's name, colour and avatar
function takeIn(g, env, s, arrive) {
  const before = g.names; record(g, g.state, s); g.state = s; fillIn(g, env.h);
  if (env.q) g.quiet = true;
  g.names = { ...env.n, [g.myColor]: before[g.myColor] };
  if (g.names[E.other(g.myColor)] === 'Friend') g.names[E.other(g.myColor)] = before[E.other(g.myColor)];
  if (arrive && g.react) { if (known(g.react.next)) g.react = { r: [g.react.next, null] }; else delete g.react; } // (they have had the others)
  if (arrive) Msg.renamed(g, before); // (a link opened again may still have an older name)
  if (env.c) { const op = E.other(g.myColor); g.colours = { ...env.c, [g.myColor]: g.colours?.[g.myColor] ?? env.c[g.myColor], [op]: env.c[op] ?? g.colours?.[op] ?? null }; }
  Msg.wear(g, null, env.a); Trophies.join(g, env.t); Msg.save(g); Msg.catchUp(g, env.w);
}

async function openFromLink(code) {
  history.replaceState(null, '', './' + location.search);
  let env;
  try { env = await Msg.decodeLink(code); } catch { return cutLink(); }
  const s = env.s, local = Msg.get(env.id);
  if (local) {
    if (Msg.progress(s) < Msg.progress(local.state)) { toast("That's an older move. Opening the latest one."); return playMsg(local); }
    const celebrate = s.phase === 'over' && local.state.phase !== 'over', arrive = Msg.progress(s) > Msg.progress(local.state); // only the first time it is opened
    takeIn(local, env, s, arrive);
    const play = () => playMsg(local, { celebrate, arrive, said: arrive ? env.r : null });
    if (!arrive || s.phase === 'over' || local.asked || Leaders.player()) return play();
    local.asked = true; Msg.save(local); // no player yet (from before there were any): make one now, asked once in each game
    return firstPlayer(`${local.names[E.other(local.myColor)]} played their move!`, env.a?.[env.f], play);
  }
  // First time this phone sees the game: ask who is playing here.
  const mover = s.phase === 'over' ? E.other(env.f) : s.current;
  const map = MAPS[s.mapId]; // the board is fetched while they read this, and then what its ending needs
  groundReady(map, mover === 'blue').then(() => { if (s.phase === 'over' && hasWin(map)) winReady(map); });
  const needName = !env.n[mover] || env.n[mover] === 'Friend' || (env.c && !env.c[mover] && s.turn <= 2); // (or a rematch asked for live, that they answer from its link)
  const theirs = env.c?.[env.f] || env.f, choose = needName && s.phase !== 'over', fresh = choose && !Leaders.player() && !store.get(LEARNT); callArmy(theirs);
  const el = screen(`
    <header class="topbar">${backBtn('home')}<h2>${esc(MAPS[s.mapId].name)}</h2></header>
    <form class="form">
      <h3 class="from">${env.a?.[env.f] != null ? face(env.a[env.f]) : ''}<span>${esc(env.n[env.f])} sent you a game!</span></h3>
      <p>${s.phase === 'over' ? 'This game is over.' : `It's ${needName ? 'your' : esc(env.n[mover]) + "'s"} move.`}</p>
      ${needName ? playerHTML() : ''}
      ${choose ? `<div class="mine"><b>Your army</b>${colourHTML([theirs])}</div>` : ''}
      <button class="btn go big" name="who" value="play">${s.phase === 'over' ? 'See the result' : needName ? 'Play my move' : `Play as ${esc(env.n[mover])}`}</button>
      <button class="btn ghosty" name="who" value="watch" formnovalidate>I sent this, just show me the board</button>
    </form>`), read = needName && playerForm(el);
  el.querySelector('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const watch = ev.submitter?.value === 'watch';
    const myColor = watch ? env.f : mover;
    const names = { ...env.n };
    if (!watch && needName) {
      const p = read(); names[mover] = p.name; savePlayer(p);
    }
    const colours = env.c && { ...env.c }; // (a link from an older version of the game has none)
    const g = { id: env.id, myColor, names, state: s, colours: choose && !watch ? { [env.f]: env.f, ...colours, [mover]: colourFor([theirs]) } : colours };
    record(g, null, s); fillIn(g, env.h); if (env.q) g.quiet = true; Msg.wear(g, null, env.a); Trophies.join(g, env.t); Msg.save(g); Msg.catchUp(g, env.w);
    const play = () => playMsg(g, { celebrate: s.phase === 'over' && !watch, arrive: !watch, said: watch ? null : env.r });
    if (!fresh || watch) return play();
    ask({ pic: FACE, title: 'First time playing?', text: 'I can teach you in about 2 minutes. Then you play your move.', yes: 'Teach me', no: 'I know how' }).then((yes) => (yes ? tutorial(play) : play()));
  });
  if (choose) el.addEventListener('click', setColour);
  const form = el.querySelector('form'), used = () => { delete form.dataset.link; };
  form.dataset.link = code; for (const kind of ['input', 'click', 'focusin']) form.addEventListener(kind, used);
  useUpdate();
}

function firstPlayer(news, pic, next) {
  const el = screen(`<header class="topbar">${backBtn('home')}<h2>Make your player</h2></header>
    <form class="form"><h3 class="from">${pic != null ? face(pic) : ''}<span>${esc(news)}</span></h3><p>First, make your player. It's the same one in all your games.</p>
      ${playerHTML(true)}<button class="btn go big">Play my move</button><button type="button" class="btn ghosty" data-act="later">Not now</button></form>`), read = playerForm(el);
  el.querySelector('[data-act=later]').addEventListener('click', () => { sfx('tap'); next(); });
  el.querySelector('form').addEventListener('submit', (ev) => { ev.preventDefault(); sfx('tap'); savePlayer(read()); next(); });
}

// --------------------------------------------------------------- your player: a name and an avatar, the same everywhere
// `open`: with the choices for the avatar in view; otherwise they are behind the avatar itself. To go inside a form.
function playerHTML(open = !Leaders.player(), join = false) {
  const p = Leaders.player(), pic = p?.pic ?? Avatar.pack({ toy: 6, tone: 1, ground: 4 }), a = Avatar.unpack(pic);
  const dots = (name, what, list, on) => `<div class="me-line"><b>${what}</b><div class="dots" role="radiogroup" aria-label="${what}">${list.map(([n, bg], i) => `<label><input type="radio" name="${name}" value="${i}" ${i === on ? 'checked' : ''} aria-label="${n}"><i style="background:${bg}"></i></label>`).join('')}</div></div>`;
  return `<div class="me ${open ? 'open' : ''}"><div class="me-top"><button type="button" class="me-pic" aria-label="Change your character" aria-expanded="${open}">${face(pic)}<i>${icon('pencil')}</i></button>
      <label>Your name<input name="name" maxlength="16" autocomplete="nickname" value="${esc(p?.name || myName())}" required></label></div>
    <div class="me-more"><div><div class="faces" role="radiogroup" aria-label="Your character">${[0, 1, 2, 3, 4, 5, 6, 7].map((t) => `<label><input type="radio" name="toy" value="${t}" ${t === a.toy ? 'checked' : ''} aria-label="${esc(TROOPS[t].name)}">${face(Avatar.pack({ ...a, toy: t }))}</label>`).join('')}</div>
      ${dots('tone', 'Character color', Avatar.TONES.map((c) => [COLOURS[c].name, COLOURS[c].main]), a.tone)}
      ${dots('ground', 'Background', Avatar.GROUNDS.map(([n], i) => [n, Avatar.paint(i)]), a.ground)}
      <label class="toggle"><span>Show me on the leaderboard<small>Everyone who plays can see your name there</small></span><input type="checkbox" role="switch" name="on" ${p?.on === false && !join ? '' : 'checked'}></label></div></div></div>`;
}
// brings it to life in a form, and gives back a way to read it: { name, pic, on }
function playerForm(form) {
  const el = form.querySelector('.me'), pick = (n) => +el.querySelector(`[name=${n}]:checked`).value;
  const pic = (toy = pick('toy')) => Avatar.pack({ toy, tone: pick('tone'), ground: pick('ground') });
  const show = () => {
    el.querySelector('.me-pic .face').outerHTML = face(pic());
    el.querySelectorAll('.faces label').forEach((l, t) => { const f = l.lastElementChild; f.style.background = Avatar.paint(pick('ground')); const src = Avatar.art(pic(t)); if (f.firstChild.getAttribute('src') !== src) f.firstChild.src = src; });
    el.classList.toggle('plain', pick('toy') === 7); // (Roxy only comes in green)
  };
  el.addEventListener('change', (ev) => { if (ev.target.type === 'radio') { sfx('pick'); show(); } });
  el.querySelector('.me-pic').addEventListener('click', (ev) => { sfx('tap'); ev.currentTarget.setAttribute('aria-expanded', el.classList.toggle('open')); });
  show();
  return () => ({ name: el.querySelector('[name=name]').value.trim().replace(/\s+/g, ' ') || 'Player', pic: pic(), on: el.querySelector('[name=on]').checked });
}
// keep it, and tell the leaderboard in the background
function savePlayer(p) { store.set('tt.myname', p.name); return Leaders.save(p).catch(() => {}); }

function playerScreen(back = home, title = Leaders.player() ? 'Your player' : 'Make your player') {
  const el = screen(`<header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h2>${title}</h2></header>
    <form class="form">${playerHTML(true, back === leaders)}<button class="btn go big">Save</button></form>`), read = playerForm(el);
  el.querySelector('[data-act=back]').addEventListener('click', () => { sfx('tap'); back(); });
  el.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault(); sfx('tap');
    const btn = el.querySelector('.go'); btn.disabled = true; btn.innerHTML = '<i class="spin"></i>';
    await Promise.race([savePlayer(read()), new Promise((r) => setTimeout(r, back === leaders ? 8000 : 0))]);
    if (el.isConnected) back();
  });
}

// Move your player to another phone, with a private link
function moveScreen(back) {
  const p = Leaders.player();
  const el = screen(`<header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h2>Move your player</h2></header>
    ${p ? `<div class="form"><h3 class="from">${face(p.pic)}<span>${esc(p.name)}</span>${cups(Trophies.total())}</h3>
      <p>Get a private link and send it to yourself. Then open it on your other phone.</p>
      <button class="btn go big" data-act="send" disabled><i class="spin"></i></button>
      <button class="btn" data-act="copy" disabled>${icon('link')}Copy link</button>
      <p class="note">Only send it to yourself. Anyone who opens it can play as you.</p><div class="err" role="status"></div></div>` : ''}
    <form class="form"><h3>Got a link?</h3><p>Tap it on this phone, or paste it here. In the Home Screen app you need to paste it.</p>
      <input name="link" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste your link" aria-label="Your private link" required>
      <button class="btn ${p ? '' : 'go big'}">Bring my player here</button><div class="err" role="alert"></div></form>`);
  let url = null;
  const get = async () => { // made ahead: the phone only opens its share sheet right after a tap
    const send = el.querySelector('[data-act=send]'), copy = el.querySelector('[data-act=copy]'), err = el.querySelector('.err');
    send.disabled = true; send.innerHTML = '<i class="spin"></i>'; err.textContent = '';
    url = await Carry.make().catch(() => null);
    send.disabled = false; copy.disabled = !url; send.innerHTML = url ? `${icon('chat')}Send to myself` : 'Try again';
    if (!url) err.textContent = 'You need to be online to get your link.';
  };
  if (p) get();
  el.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-act]')?.dataset.act; if (!a) return;
    sfx('tap');
    if (a === 'back') return back();
    if (!url) return get();
    if (a === 'send' && navigator.share) { try { await navigator.share({ url }); } catch { /* cancelled */ } return; }
    try { await navigator.clipboard.writeText(url); toast('Link copied. Send it only to yourself.'); } catch { prompt('Copy this link:', url); }
  });
  el.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault(); sfx('tap');
    if (await bringPlayer(ev.target.link.value) === false) ev.target.querySelector('.err').textContent = "That's not a player link, or part of it is missing.";
  });
}
async function bringPlayer(text) {
  const fromLink = Carry.isMove(location.hash); if (fromLink) history.replaceState(null, '', './' + location.search);
  const m = await Carry.read(text), had = Leaders.player();
  if (!m) { if (fromLink) { home(); toast('Part of that link is missing. Copy it again on your other phone.'); } return false; }
  const other = had && had.name !== m.name ? `${esc(had.name)}, the player on this phone now, will be replaced.` : had || Trophies.count().g ? 'The player and trophies on this phone now will be replaced.' : '';
  const el = screen(`<header class="topbar">${backBtn('home')}<h2>Move your player</h2></header>
    <div class="form carry">${face(m.pic)}<h3>${esc(m.name)}</h3>${cups(m.n)}
      <p>Is this you? Bring your player to this phone, with your trophies and games won.</p>${other ? `<p class="note">${other}</p>` : ''}
      <button class="btn go big" data-act="take">Yes, play as ${esc(m.name)}</button><button class="btn ghosty" data-nav="home">Not now</button><div class="err" role="alert"></div></div>`);
  el.querySelector('[data-act=take]').addEventListener('click', async (ev) => {
    const btn = ev.currentTarget, was = btn.innerHTML; sfx('tap'); btn.disabled = true; btn.innerHTML = '<i class="spin"></i>';
    try { await Carry.take(m); } catch { btn.disabled = false; btn.innerHTML = was; el.querySelector('.err').textContent = 'No connection. Please try again.'; return; }
    home(); toast(`Welcome back, ${m.name}!`);
  });
}

// --------------------------------------------------------------- leaderboard
const { face } = Avatar;
const CHEVRON = '<svg class="lb-go" viewBox="0 0 9 16" aria-hidden="true"><path d="M1.500 1.500L7.500 8L1.500 14.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`, METAL = ['', 'gold', 'silver', 'bronze'];
async function leaders() {
  const el = screen(`<header class="topbar">${backBtn('home')}<h2>Leaderboard</h2></header><div class="lb"><div class="lb-wait"><div class="spinner"></div></div></div>`, 'leaders'), box = el.querySelector('.lb');
  let got;
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]'), a = b?.dataset.act;
    if (a) sfx('tap');
    if (a === 'join') playerScreen(leaders, Leaders.me() ? 'Your player' : 'Join the leaderboard'); else if (a === 'again') leaders();
    else if (a === 'who') playerCard(b.dataset.i === 'me' ? got.mine : got.rows[b.dataset.i]);
  });
  try { got = await Leaders.load(); } catch (e) { console.warn('leaderboard', e); }
  if (!el.isConnected) return;
  const line = (r, i) => `<button class="lb-row ${METAL[r.rank] || ''} ${r.me ? 'me' : ''}" data-act="who" data-i="${i}"><b class="lb-rank">${r.rank}</b>${face(r.pic)}<span class="lb-name">${r.me ? 'You' : esc(r.name)}</span>${cups(r.n)}${CHEVRON}</button>`;
  if (!got) { box.innerHTML = '<div class="lb-wait"><p>The leaderboard didn\'t load. Check your connection.</p><button class="btn" data-act="again">Try again</button></div>'; return; }
  box.innerHTML = `${got.rows.map(line).join('') || '<div class="lb-wait"><p>No one is here yet. Be the first!</p></div>'}
    ${Leaders.me() ? (got.mine ? `<div class="lb-foot">${line(got.mine, 'me')}</div>` : '') : '<div class="lb-foot"><button class="btn go big" data-act="join">Join the leaderboard</button></div>'}`;
}
// Someone on the leaderboard, up close: what they have done in games with friends (js/stats.js), and against you
function playerCard(r) {
  const s = Stats.read(r.me ? Stats.write(Trophies.stats()) : r.s), vs = r.me ? null : Msg.against(r.name), el = document.createElement('div'), map = s && MAPS[s.map];
  const box = (v, what) => `<div><b>${v}</b><small>${what}</small></div>`, games = Math.max(r.g, s?.c || 0), one = games === 1 ? 'Game' : 'Games';
  el.className = 'modal who';
  el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-label="${esc(r.name)}"><button class="bug-x" data-no aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/></svg></button>
    <div class="who-pic">${Avatar.full(r.pic)}</div><h2>${esc(r.name)}</h2>
    <div class="who-at"><span class="${METAL[r.rank] || ''}">${nth(r.rank)} place</span>${cups(r.n)}</div>
    ${s?.c ? `<div class="who-st">${box(s.w, s.w === 1 ? 'Win' : 'Wins')}${box(games, one)}${box(`${Math.round(100 * s.w / s.c)}%`, 'Won')}${box(Trophies.show(Math.max(s.best, r.n)), 'Most trophies')}${box(s.run, 'Win streak')}${box(s.top, 'Best streak')}</div>
      ${s.toy !== null || map ? `<div class="who-fav">${s.toy !== null ? `<div><img class="toy" src="${Avatar.art(Avatar.pack({ toy: s.toy, tone: Avatar.unpack(r.pic).tone, ground: 0 }))}" alt=""><span><small>Favorite Troop</small><b>${esc(Looks.usual(s.toy).name)}</b></span></div>` : ''}${map ? `<div><img src="assets/home/${ART[s.map] || s.map}.webp" alt=""><span><small>Favorite map</small><b>${esc(map.name)}</b></span></div>` : ''}</div>` : ''}`
      : `<p>${!games ? 'No games with friends yet.' : `${games} ${one.toLowerCase()} with friends.${r.me ? '' : ' The rest shows once they play on the newest version.'}`}</p>`}
    ${vs ? `<div class="who-vs"><b>${vs.me}</b><small>You against ${esc(r.name)}</small><b>${vs.them}</b></div>` : ''}
    ${r.me ? `<button class="btn" data-act="edit">${icon('pencil')}Edit your player</button>` : ''}</div>`;
  el.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-act=edit]')) { sfx('tap'); el.remove(); playerScreen(leaders, 'Your player'); } else if (ev.target === el || ev.target.closest('[data-no]')) { sfx('tap'); fadeAway(el); }
  });
  document.body.appendChild(el);
}

// --------------------------------------------------------------- online
async function ensureOnline() {
  if (!Net.getConfig()) { settings(true); return false; }
  const el = screen('<div class="center"><div class="spinner"></div><p>Connecting…</p></div>');
  try {
    await Net.connect();
    profile = await Net.getProfile();
  } catch (e) {
    el.innerHTML = `<div class="center"><p>Couldn't connect: ${esc(e.message)}</p><button class="btn" data-nav="home">Back</button></div>`;
    return false;
  }
  if (!profile) { nameScreen(); return false; }
  return true;
}

function nameScreen(after = lobby) {
  const el = screen(`
    <header class="topbar">${backBtn('home')}<h2>Pick a player name</h2></header>
    <form class="form"><p>Friends will find and challenge you by this name.</p>
      <label>Name<input name="name" maxlength="16" autocomplete="nickname" value="${esc(profile?.name || '')}" required></label>
      <div class="err"></div><button class="btn go big">Save</button></form>`);
  el.querySelector('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = new FormData(ev.target).get('name');
    try { await Net.claimName(name); profile = await Net.getProfile(); after(); } catch (e) { el.querySelector('.err').textContent = e.message; }
  });
}

async function lobby() {
  if (!(await ensureOnline())) return;
  const pendingJoin = sessionStorage.getItem('tt.join');
  if (pendingJoin) {
    sessionStorage.removeItem('tt.join');
    try { await Net.joinByCode(pendingJoin, profile.name); toast('Joined game!'); } catch (e) { toast(e.message); }
  }
  const el = screen(`
    <header class="topbar">${backBtn('home')}<h2>Online</h2><button class="chip" data-act="rename">${icon('person')}${esc(profile.name)}</button></header>
    <div class="lobby-actions">
      <button class="btn go big" data-act="quick">${icon('bolt')}Quick match</button>
      <div class="row"><button class="btn" data-act="new">${icon('mail')}Challenge friend</button><button class="btn" data-act="code">${icon('key')}Join with code</button></div>
    </div>
    <h3 class="section">Your games</h3>
    <div class="game-list"><div class="center"><div class="spinner"></div></div></div>`, 'lobby');
  const list = el.querySelector('.game-list');
  let games = [];
  const me = Net.uid();
  const off = await Net.watchMyGames((gs, err) => {
    if (err) { list.innerHTML = `<p class="note">${esc(err.message)}</p>`; return; }
    games = gs;
    if (!gs.length) { list.innerHTML = '<p class="note">No games yet. Start a quick match or challenge a friend by name.</p>'; return; }
    list.innerHTML = gs.map((g) => {
      const map = MAPS[g.mapId];
      const myColor = g.players ? (g.players.red.uid === me ? 'red' : 'blue') : null;
      const opp = g.players ? g.players[E.other(myColor)].name : g.hostUid === me ? (g.invitedName || 'anyone') : g.hostName;
      let status = '', btns = '', cls = '';
      if (g.status === 'waiting' && g.hostUid === me) {
        status = g.invitedName ? `Waiting for ${esc(g.invitedName)} to accept` : `Waiting for opponent · code <b>${g.code}</b>`;
        btns = `${g.invitedName ? '' : `<button class="btn small" data-act="share" data-id="${g.id}">Share</button>`}<button class="btn small ghosty" data-act="remove" data-id="${g.id}">Cancel</button>`;
      } else if (g.status === 'waiting') {
        status = `${esc(g.hostName)} challenged you!`; cls = 'hot';
        btns = `<button class="btn small go" data-act="accept" data-id="${g.id}">Accept</button><button class="btn small ghosty" data-act="remove" data-id="${g.id}">Decline</button>`;
      } else if (g.status === 'active') {
        const mine = g.turnUid === me;
        status = mine ? '<b>Your turn!</b>' : 'Their turn'; cls = mine ? 'hot' : '';
        btns = `<button class="btn small ${mine ? 'go' : ''}" data-act="open" data-id="${g.id}">${mine ? 'Play' : 'View'}</button>`;
      } else {
        status = g.winnerUid === me ? '<b>You won!</b>' : 'You lost';
        btns = `<button class="btn small" data-act="open" data-id="${g.id}">View</button><button class="btn small ghosty" data-act="remove" data-id="${g.id}">Hide</button>`;
      }
      return `<div class="game-item ${cls}"><div class="gi-map">${renderPreview(map)}</div><div class="gi-main"><div class="gi-title">vs ${esc(opp)}</div>
        <div class="gi-sub">${esc(map.name)} · ${status}</div></div><div class="gi-btns">${btns}</div></div>`;
    }).join('');
  });
  unsub.push(off);

  el.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const g = games.find((x) => x.id === b.dataset.id);
    try {
      switch (b.dataset.act) {
        case 'rename': return nameScreen();
        case 'quick': {
          b.disabled = true;
          const r = await Net.quickMatch(profile.name);
          if (r.waiting) toast('Waiting for an opponent — the game will appear in your list when someone joins.');
          else openOnline(r.id);
          b.disabled = false;
          return;
        }
        case 'new': return newOnline();
        case 'code': {
          const code = await ask({ title: 'Join with code', text: 'Type the 5-letter game code.', yes: 'Join', input: { max: 5, placeholder: 'ABCDE' } });
          if (code) { const id = await Net.joinByCode(code, profile.name); openOnline(id); }
          return;
        }
        case 'share': return share(g);
        case 'accept': await Net.joinGame(g.id, profile.name); return openOnline(g.id);
        case 'remove': return Net.removeGame(g);
        case 'open': return openOnline(g.id);
      }
    } catch (e) { toast(e.message); b.disabled = false; }
  });
}

function share(g) {
  const url = `${location.origin}${location.pathname}?join=${g.code}`;
  const text = `Battle me in Toybox Tactics! Code: ${g.code}`;
  if (navigator.share) navigator.share({ title: 'Toybox Tactics', text, url }).catch(() => {});
  else { navigator.clipboard?.writeText(`${text} ${url}`); toast('Invite link copied!'); }
}

function newOnline() {
  mapPicker('Choose a map', (mapId) => {
    const el = screen(`
      <header class="topbar">${backBtn('online')}<h2>${esc(MAPS[mapId].name)}</h2></header>
      <form class="form">
        <label>Challenge a friend by player name<input name="invite" maxlength="16" placeholder="Their player name"></label>
        <button class="btn go big" name="mode" value="invite">Send challenge</button>
        <div class="or">or</div>
        <button class="btn big" name="mode" value="code" formnovalidate>Create invite link / code</button>
        <div class="err"></div>
      </form>`);
    el.querySelector('form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const mode = ev.submitter?.value;
      const invite = new FormData(ev.target).get('invite').trim();
      try {
        if (mode === 'invite') {
          if (!invite) throw new Error('Type their player name.');
          await Net.createGame({ mapId, myName: profile.name, invite });
          toast(`Challenge sent to ${invite}!`);
        } else {
          const g = await Net.createGame({ mapId, myName: profile.name });
          share(g);
        }
        lobby();
      } catch (e) { el.querySelector('.err').textContent = e.message; }
    });
  }, { back: 'online' });
}

async function openOnline(id) {
  cleanup();
  app.innerHTML = '<div class="screen game-screen"><div class="center"><div class="spinner"></div></div></div>';
  const holder = app.firstElementChild;
  let game = null;
  const me = Net.uid();
  const off = await Net.watchGame(id, (g, err) => {
    if (err || !g) { toast(err?.message || 'Game not found'); return lobby(); }
    game = g;
    if (g.status === 'waiting') {
      holder.innerHTML = `<div class="center wait"><div class="spinner"></div><h2>Waiting for opponent…</h2><p>Code: <b class="code">${g.code}</b></p>
        <button class="btn go" data-act="share">Share invite</button><button class="btn ghosty" data-nav="online">Back</button></div>`;
      holder.querySelector('[data-act="share"]').onclick = () => share(g);
      return;
    }
    const state = JSON.parse(g.stateJson);
    const myColor = g.players.red.uid === me ? 'red' : 'blue';
    if (!view) {
      holder.innerHTML = '';
      view = new GameView(holder, {
        state, mode: 'online', myColor,
        names: { red: g.players.red.name, blue: g.players.blue.name },
        onCommit: async (s, v) => {
          try { await Net.submitTurn(game, s); } catch (e) { toast(e.message); v.setState(JSON.parse(game.stateJson), { animate: false }); }
        },
        onExit: leaveGame,
        onMenu: (v) => gameMenu(v, { resign: () => Net.resign(game).catch((e) => toast(e.message)) }),
      });
    } else {
      // Server still shows the start of my own turn: keep my local, possibly mid-turn, state.
      const myUnchangedTurn = state.phase !== 'over' && state.current === myColor && state.turn === view.s.turn;
      if (!myUnchangedTurn) view.receive(state);
    }
  });
  unsub.push(off);
}

// --------------------------------------------------------------- settings & rules
function settings(fromOnline = false) {
  const cfg = Net.getConfig();
  const el = screen(`
    <header class="topbar">${backBtn('home')}<h2>Settings</h2></header>
    <div class="form">
      <button class="btn" data-act="player">${Leaders.player() ? face(Leaders.player().pic) : icon('person')}${Leaders.player() ? 'Edit your player' : 'Make your player'}</button>
      <button class="btn" data-act="carry">${icon('link')}Move your player</button>
      <button class="btn" data-act="cast">${icon('bear')}Edit characters</button>
      <button class="btn" data-act="abilities">${icon('spark')}Name tower abilities</button>
      <label class="toggle">${icon('sound')}<span>Sound effects</span><input type="checkbox" role="switch" name="mute" ${isMuted() ? '' : 'checked'}></label>
      <label class="toggle">${icon('book')}<span>Help the Coach learn<small>Saves your finished games with friends and bots, without names, so the bots and the Coach can get better.</small></span><input type="checkbox" role="switch" name="learn" ${Msg.quiet() ? '' : 'checked'}></label>
      <button class="btn" data-act="bug">${icon('bug')}Report a bug</button>
      ${Bug.isOwner() ? `<button class="btn" data-act="bugs">${icon('bug')}Bug reports</button><button class="btn" data-act="plays">${icon('book')}Saved games</button>` : ''}
      <div class="ver" hidden><span></span><b role="status"></b></div>
    </div>
    <div class="form">
      <h3>Online play (Firebase)</h3>
      ${fromOnline ? '<p class="note">Online play needs a free Firebase project. See the README for the 5-minute setup, then paste the web config below.</p>' : ''}
      <p>Status: ${cfg ? `<b>configured</b> (project <code>${esc(cfg.projectId)}</code>)` : '<b>not configured</b>'}</p>
      <label>Paste Firebase web config<textarea name="cfg" rows="7" placeholder="const firebaseConfig = { apiKey: ..., projectId: ... }"></textarea></label>
      <div class="err"></div>
      <button class="btn go" data-act="save">Save config</button>
      ${cfg && !localStorage.getItem('tt.firebase') ? '' : cfg ? '<button class="btn ghosty" data-act="clear">Remove saved config</button>' : ''}
    </div>
    <div class="form">
      <h3>Credits</h3>
      <p class="note credits">Christmas trees on Winter Wonderland: <a href="https://sketchfab.com/3d-models/christmas-tree-037e1ac7f30543d1b0f2635b1d1e2e1a" target="_blank" rel="noopener">"Christmas Tree"</a> by
        <a href="https://sketchfab.com/whitewashstudio" target="_blank" rel="noopener">Marc Sawyer</a>, licensed
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> (simplified for the game).<br>
        Lit Christmas trees on Winter Wonderland: <a href="https://sketchfab.com/3d-models/25k-followers-christmas-special-1fd1cdc4c2d94ecfa8d80a25f1818e8c" target="_blank" rel="noopener">"2.5k Followers Christmas Special"</a> by
        <a href="https://sketchfab.com/jeandiz" target="_blank" rel="noopener">Mateusz Woliński</a>, licensed
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> (simplified for the game).<br>
        Sleigh on Winter Wonderland: <a href="https://sketchfab.com/3d-models/santa-clauss-sleigh-00dfee50afad4153880d3a04d9a040aa" target="_blank" rel="noopener">"Santa Claus's Sleigh"</a> by
        <a href="https://sketchfab.com/unleasharun" target="_blank" rel="noopener">unleasharun</a>, licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> (simplified for the game).<br>
        Star's 3D figure: <a href="https://sketchfab.com/3d-models/cartoon-horse-with-animations-1210663c398745cb9898e7d66fa51500" target="_blank" rel="noopener">"Cartoon Horse with animations"</a> by
        <a href="https://sketchfab.com/jungle_jim" target="_blank" rel="noopener">Jungle Jim</a>, licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> (recoloured, horn added).<br>
        Reindeer on Winter Wonderland: <a href="https://sketchfab.com/3d-models/reindeer-3d-c98bb7b411274b4887bb6d12b4a657f2" target="_blank" rel="noopener">"Reindeer 3D"</a> by
        <a href="https://sketchfab.com/sararoujihi" target="_blank" rel="noopener">soufiane oujihi</a>, licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.<br>
        Other scenery: free CC0 models by Kenney, Quaternius, Kay Lousberg and Asset Quest. Sounds: free CC0 recordings by Kenney, rubberduck and starninjas.</p>
    </div>`);
  running?.then(async (v) => { // the version in use, and whether there is a newer one
    if (!v) return;
    const row = el.querySelector('.ver'), say = row.lastElementChild, reg = await navigator.serviceWorker.getRegistration();
    row.firstElementChild.textContent = `Version ${v.replace(/\D+/, '')}`; say.textContent = 'Checking…'; row.hidden = false; noteUpdate();
    const ok = await reg.update().then(() => true, () => false);
    if (!updateBusy && !updateReady) say.innerHTML = ok ? `${TICK}Up to date` : 'No connection to check';
  });
  el.querySelector('[name=learn]').onchange = (e) => { Msg.setQuiet(!e.target.checked); Learn.gather(); };
  el.querySelector('[name=mute]').onchange = (e) => setMuted(!e.target.checked);
  el.addEventListener('click', (ev) => {
    const a = ev.target.closest('[data-act]')?.dataset.act;
    if (a === 'player') { sfx('tap'); playerScreen(() => settings(fromOnline)); return; }
    if (a === 'bug') { sfx('tap'); reportBug(); return; }
    if (a === 'bugs') { sfx('tap'); bugList(() => settings(fromOnline)); return; }
    if (a === 'plays') { sfx('tap'); playList(() => settings(fromOnline)); return; }
    if (a === 'carry') { sfx('tap'); moveScreen(() => settings(fromOnline)); return; }
    if (a === 'cast') { sfx('tap'); castEditor(() => settings(fromOnline)); return; }
    if (a === 'abilities') { sfx('tap'); abilityEditor(() => settings(fromOnline)); return; }
    if (a === 'save') {
      try { Net.saveConfig(Net.parseConfig(el.querySelector('textarea').value)); toast('Saved! Reloading…'); setTimeout(() => location.reload(), 600); } catch (e) { el.querySelector('.err').textContent = e.message; }
    }
    if (a === 'clear') { localStorage.removeItem('tt.firebase'); location.reload(); }
  });
}

// --------------------------------------------------------------- tower ability names (shared for everyone)
function abilityEditor(back) {
  const cur = Abil.current();
  const el = screen(`
    <header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h2>Tower abilities</h2></header>
    <div class="form names-form">
      <p class="note">On the ${esc(MAPS.stadium.name)} map, landing on a tower gives you 1 of these 3 abilities at random. Name them however you like. When you save, everyone sees the new names, usually within a minute. Leave a box empty for the original name.</p>
      ${Abil.KEYS.map((k) => `<label>${esc(Abil.DEFAULTS[k])}<small class="note">${esc(Abil.TEXT[k])}</small><input name="${k}" maxlength="${Abil.MAX}" value="${cur[k] === Abil.DEFAULTS[k] ? '' : esc(cur[k])}" placeholder="${esc(Abil.DEFAULTS[k])}"></label>`).join('')}
      </div><div class="form names-form">${keyHTML()}
      <div class="err"></div>
      <button class="btn go" data-act="save-abil">Save for everyone</button>
    </div>`, 'names');
  el.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-act]')?.dataset.act;
    if (a === 'back') { sfx('tap'); back(); }
    if (a === 'forget-key') { Names.setKey(''); abilityEditor(back); }
    if (a === 'save-abil') {
      const btn = ev.target.closest('button'), err = el.querySelector('.err');
      const keyIn = el.querySelector('[name=key]');
      if (keyIn) { if (!keyIn.value.trim()) { err.textContent = 'Paste your GitHub access key first.'; return; } Names.setKey(keyIn.value); }
      const vals = Object.fromEntries(Abil.KEYS.map((k) => [k, el.querySelector(`[name="${k}"]`).value]));
      btn.disabled = true; btn.textContent = 'Saving…'; err.textContent = '';
      try {
        await Abil.publishAbilities(vals);
        toast('Saved! Everyone will see the new names in about a minute.');
        back();
      } catch (e) {
        if (keyIn && /access key/.test(e.message)) Names.setKey('');
        err.textContent = e.message; btn.disabled = false; btn.textContent = 'Save for everyone';
      }
    }
  });
}

// --------------------------------------------------------------- character editor (shared for everyone)
function castEditor(back, draft = null) {
  draft ??= Looks.legacyDraft() || Looks.current();
  const reopen = () => castEditor(back, draft);
  const badge = (t) => badgeHTML(t);
  const el = screen(`
    <header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h2>Characters</h2></header>
    <div class="form cast-form names-form">
      <p class="note">Pick which toy plays each character and give it a name. Strength and power stay the same. When you save, everyone who plays sees the new characters, usually within a minute.</p>
      ${[0, 1, 2, 3, 4, 5, 6, 7].map((t) => { const sl = Looks.slot(t, draft); return `
      <div class="cast-row" data-t="${t}">
        <button class="cast-art" data-act="pick" aria-label="Change toy"><img src="${lookSrc(sl.look, 'red')}" alt=""><span class="cast-badge">${badge(t)}</span><span class="cast-edit">Change</span></button>
        <div class="cast-info">
          <input name="n${t}" maxlength="${Looks.MAX_NAME}" value="${esc(sl.name)}" placeholder="${esc(Looks.LOOKS[sl.look].name)}" aria-label="Name">
          <div class="cast-fx">${t === 7 ? '' : effectIcon(t)}<span>${esc(effectText(t, sl.name))}</span></div>
        </div>
      </div>`; }).join('')}
      <button class="btn ghosty" data-act="reset">Reset all to original</button>
      </div><div class="form names-form">${keyHTML()}
      <div class="err"></div>
      <button class="btn go" data-act="save-cast">Save for everyone</button>
    </div>`, 'cast');
  const syncNames = () => { for (let t = 0; t < 8; t++) { const i = el.querySelector(`[name=n${t}]`); Looks.setSlot(draft, t, Looks.slot(t, draft).look, i.value); } };
  el.addEventListener('input', (ev) => {
    const m = ev.target.name?.match(/^n(\d)$/); if (!m) return;
    const t = +m[1], name = ev.target.value.trim() || Looks.LOOKS[Looks.slot(t, draft).look].name;
    ev.target.closest('.cast-row').querySelector('.cast-fx span').textContent = effectText(t, name);
  });
  el.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-act]')?.dataset.act;
    if (a === 'back') { sfx('tap'); back(); }
    if (a === 'forget-key') { syncNames(); Names.setKey(''); reopen(); }
    if (a === 'reset') ask({ title: 'Reset all characters?', text: 'Every character goes back to its original toy and name.', yes: 'Reset', danger: true }).then((yes) => { if (yes) castEditor(back, {}); });
    if (a === 'pick') { syncNames(); sfx('tap'); lookPicker(+ev.target.closest('.cast-row').dataset.t, draft, reopen); }
    if (a === 'save-cast') {
      syncNames();
      const btn = ev.target.closest('button'), err = el.querySelector('.err');
      const keyIn = el.querySelector('[name=key]');
      if (keyIn) { if (!keyIn.value.trim()) { err.textContent = 'Paste your GitHub access key first.'; return; } Names.setKey(keyIn.value); }
      btn.disabled = true; btn.textContent = 'Saving…'; err.textContent = '';
      try {
        const out = Looks.clean(draft);
        await Names.publishFile(Looks.FILE, out, 'Update characters');
        Looks.applyCast(out); Looks.clearLegacy();
        toast('Saved! Everyone will see the new characters in about a minute.');
        back();
      } catch (e) {
        if (keyIn && /access key/.test(e.message)) Names.setKey('');
        err.textContent = e.message; btn.disabled = false; btn.textContent = 'Save for everyone';
      }
    }
  });
}

function lookPicker(t, draft, back) {
  const cur = Looks.slot(t, draft);
  const el = screen(`
    <header class="topbar"><button class="icon-btn" data-act="back" aria-label="Back">${icon('back')}</button><h2>${badgeHTML(t)} · ${esc(cur.name)}</h2></header>
    <p class="note pick-note">Choose a toy for this character.</p>
    <div class="look-grid">${Object.entries(Looks.LOOKS).filter(([, l]) => !l.plain).map(([k, l]) => `
      <button class="look ${k === cur.look ? 'on' : ''}" data-look="${k}"><img src="${lookSrc(k, 'red')}" alt="" loading="lazy"><b>${esc(l.name)}</b><small>${esc(l.title)}</small></button>`).join('')}
    </div>`, 'looks');
  el.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-act=back]')) { sfx('tap'); back(); return; }
    const k = ev.target.closest('[data-look]')?.dataset.look; if (!k) return;
    sfx('tap');
    // keep a custom name the player typed; otherwise take the new toy's own name
    const custom = cur.name !== Looks.LOOKS[cur.look].name;
    Looks.setSlot(draft, t, k, custom ? cur.name : '');
    back();
  });
}

function rulesHTML(map = null) {
  return `
  <div class="rules">
    ${map ? `<div class="rule-map"><h3>${esc(map.name)}</h3><p>${map.blurb} Medal objective: <b>${map.objective}</b>.</p></div>` : ''}
    <h3>Goal</h3>
    <p>Win instantly by <b>placing a Troop on the enemy H.Q.</b> or by <b>reaching the map's medal objective</b>. If a player can neither draw nor place on their turn, the game ends: most medals wins, and a tie goes against the player who couldn't act.</p>
    <h3>Trophies</h3>
    <p>Everyone starts with 1,000. Win to earn more, lose and some go. Beating someone with more trophies than you earns more. Your first 10 games count double. Only games with friends by message count: games against bots, with the Coach or on one phone never change your trophies.</p>
    <p>Tap your trophies on the main menu to see the leaderboard. Your name and character there are the same in every game; change them in Settings.</p>
    <h3>Setup</h3>
    <p>Each player has 24 Troops (3 copies of strengths 1–7 and the ★ joker). 4 random Troops are removed unseen. The first player starts with 3 Troops on their rack, the other with 4.</p>
    <h3>Your turn: do ONE</h3>
    <ul><li><b>Draw 2</b> Troops from your reserve (rack max 8; draw 1 if only 1 fits or is left).</li>
    <li><b>Place 1 Troop.</b> Its effect always goes first, then the special base's.</li></ul>
    <h3>Where can I place?</h3>
    <ul><li>An empty base, a base with your own Troop on top, or a base whose top enemy Troop is <b>strictly weaker</b>. Place on top: only the top Troop occupies the base.</li>
    <li>The enemy H.Q. (never your own). The H.Q. is <b>not</b> a base.</li>
    <li>The slot must be <b>connected</b> to your H.Q. by paths passing only through bases you occupy. Empty or enemy bases cut the line.</li></ul>
    <h3>Regions & medals</h3>
    <p>A region is a closed zone surrounded by paths and bases. The moment you occupy <b>all bases</b> around it, you take its medals for good (even if you lose control later). Already-taken regions give nothing.</p>
    <h3>Troops</h3>
    <div class="troop-list">${[0, 1, 2, 3, 4, 5, 6, 7].map((t) => `<div class="troop-row">${cardHTML('r' + t + 'a')}<div><b>${TROOPS[t].name}</b> · ${TROOPS[t].title}<br><i>“${TROOPS[t].quote}”</i><br>${TROOPS[t].effect}</div></div>`).join('')}</div>
    <h3>Special bases</h3>
    <p class="note">You may only interact with visible (top) Troops. If a special base would put you over 8 Troops on your rack, you can't apply it.</p>
    <ul>${Object.values(SPECIALS).map((sp) => `<li><b>${sp.name}:</b> ${sp.text}</li>`).join('')}
    <li><b>Viewing Tower</b> (${esc(MAPS.stadium.name)}): works like a Lookout Post.</li>
    <li><b>Bathtub Bay:</b> no special bases, but Blue has two H.Q. and Red has one. Capturing any enemy H.Q. wins.</li></ul>
  </div>`;
}

// The Coach's lesson (js/tutorial.js). then: a new player's friend is waiting for their first move, and that comes after it.
const LEARNT = 'tt.learnt';
function tutorial(then = null) {
  sessionStorage.removeItem(SENT); cleanup(); app.innerHTML = '<div class="screen game-screen"></div>';
  const mine = colourFor([ARMY.coach]), me = Leaders.player(), leave = then || rules; callArmy(ARMY.coach); callArmy(mine, true);
  view = openTutorial(app.firstElementChild, {
    names: { red: me?.name || 'You', blue: 'Coach' }, colours: { red: mine, blue: ARMY.coach }, avatars: { red: me?.pic, blue: BOT_FACE('coach') }, face: BOTS.coach[1],
    onDone: () => store.set(LEARNT, true), onLeave: leave,
    onMenu: (v) => {
      v.sheet(`<h3>Tutorial</h3><div class="menu"><button class="btn tile" data-act="toggle-sound">${isMuted() ? `${icon('mute')}Sound off` : `${icon('sound')}Sound on`}</button>
        <button class="btn tile" data-act="exit">${then ? `${icon('play')}Skip to my game` : `${icon('home')}Leave the tutorial`}</button></div>`);
      v.root.querySelector('.sheet-layer').onclick = (ev) => { if (ev.target.closest('[data-act=toggle-sound]')) { setMuted(!isMuted()); v.o.onMenu(v); ev.stopPropagation(); } };
    },
    done: then ? [['Play my move', then, 'go big']] : [['Play against Coach', () => mapPicker('Choose a map', (id) => setupBot(id, 'coach')), 'go big'], ['Main menu', home, 'ghosty']],
  });
}

function rules() {
  screen(`<header class="topbar">${backBtn('home')}<h2>How to play</h2></header>
    <button class="learn" data-nav="learn"><img src="${FACE}" alt=""><span><b>${store.get(LEARNT) ? 'Play the tutorial again' : 'Learn with Coach'}</b><small>A quick game that teaches you to play</small></span><i>${icon('play')}</i></button>${rulesHTML()}`, 'rules-screen');
}

// --------------------------------------------------------------- navigation
app.addEventListener('click', (ev) => {
  const n = ev.target.closest('[data-nav]');
  if (!n) return;
  ev.preventDefault();
  sfx('tap');
  const to = n.dataset.nav;
  if (to === 'home') home();
  else if (to === 'online') lobby();
  else if (to === 'msg') msgHome();
  else if (to === 'sent') { const n = sentNote(); playMsg(Msg.get(n.id), n.came || {}); }
  else if (to === 'bot-resume') playBot(store.get('tt.bot'));
  else if (to === 'local-resume') playLocal(store.get('tt.local'));
  else if (to === 'leaders') leaders();
  else if (to === 'rules') rules();
  else if (to === 'learn') tutorial();
  else if (to === 'settings') settings();
});

// Every link from Messages opens in a tab of its own, so an older tab can be left behind with a game as it was. Seen again, it catches up.
function freshen() {
  if (document.hidden) return;
  if (view instanceof GameView && view.o.mode === 'msg' && playing) { const g = Msg.get(playing); if (g && reached(g) > Msg.progress(view.s)) playMsg(g); return; }
  const n = sentNote(), g = n && Msg.get(n.id);
  if (g && !n.came && (g.state.phase === 'over' || g.state.current === g.myColor)) { sessionStorage.setItem(SENT, JSON.stringify({ ...n, came: {} })); showNote(); }
  if (app.querySelector('.home, .game-list')) { gamesNews(); catchUpAll(); }
}
document.addEventListener('visibilitychange', freshen); addEventListener('pageshow', (ev) => { if (ev.persisted) freshen(); });
addEventListener('storage', (ev) => { if (ev.key === 'tt.msg.games') freshen(); });

setTimeout(Learn.gather, 4000); // (finished games not sent yet)
Leaders.sync().catch(() => {}); // anything that could not be sent before
// Game links: #g=... (play by message) and ?join=CODE (online invites)
await Promise.race([Promise.all([Names.loadNames(), Looks.loadCast(), Abil.loadAbilities()]), new Promise((r) => setTimeout(r, 2500))]);
const params = new URLSearchParams(location.search);
Leaders.onMoved(() => { if (app.querySelector('.hm-stage')) home(); });
window.addEventListener('hashchange', () => { if (Carry.isMove(location.hash)) return bringPlayer(location.hash); const c = Msg.readHash(); if (c !== null) openFromLink(c); });
// (set by versions up to 465, which opened the page anew before sending)
const resend = JSON.parse(sessionStorage.getItem('tt.resend') || 'null'), resendGame = resend && Msg.get(resend.id);
sessionStorage.removeItem('tt.resend');
if (resendGame) {
  playMsg(resendGame, { invite: resend.invite, send: true });
} else if (Carry.isMove(location.hash)) {
  bringPlayer(location.hash);
} else if (Msg.readHash() !== null) {
  openFromLink(Msg.readHash());
} else if (params.get('join')) {
  sessionStorage.setItem('tt.join', params.get('join'));
  history.replaceState(null, '', location.pathname);
  lobby();
} else {
  home();
}

setTimeout(Bug.retry, 4000);
setTimeout(() => { for (const f of ['chest-top', 'chest-mid', 'chest-box2', 'hud-rim', 'carved', 'menu-wood']) new Image().src = `assets/ui/${f}.webp`; for (const [, src] of colourHTML().matchAll(/src="([^"]+)"/g)) new Image().src = src; }, 300); // the chest and the pop-ups stand there whole the first time they are seen
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // The app opens from its saved copy. When a new version has been fetched, switch to it as soon as no game is open.
  const updating = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) { updateReady = true; updateBusy = false; useUpdate(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    const coming = () => {
      const w = reg.installing; if (!w || !updating) return;
      updateBusy = true; noteUpdate();
      w.addEventListener('statechange', () => { if (w.state === 'redundant' && !updateReady) { updateBusy = false; noteUpdate(); } }); // it could not all be fetched: next time
    };
    reg.addEventListener('updatefound', coming); coming();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}
