// Reactions in message games: one of the toys, in its player's colour, with a few words in a bubble. They go straight to the friend
// when both have the game open (js/live.js), and otherwise in the link of your move (js/link.js): one picked before the move is about
// theirs, and is seen before it; one picked after it is seen after it.
import { faceArtSrc, troopArt } from './troops.js';
import { usual } from './looks.js';
import { dressed } from './army.js';
import { sfx, buzz } from './sfx.js';

// These numbers are part of links already sent: only ever add to the end.
const SAY = [[6, 'Good luck!', 'hop'], [3, 'Nice move!', 'punch'], [1, 'Ha ha ha!', 'laugh'], [4, 'Oops!', 'shrug'], [5, 'Thinking…', 'think'], [0, 'Oh, quack!', 'shake'], [7, 'Rawr!', 'roar'], [3, 'Good game!', 'bow'], [2, 'Play your move!', 'order'],
  [6, 'Wow!', 'hop'], [3, 'Bring it on!', 'punch'], [1, 'Yikes!', 'shake'], [4, 'Arrr!', 'roar'], [5, 'Just as planned', 'think'], [0, 'Lucky duck!', 'laugh'], [6, 'So close!', 'shrug'], [7, 'Be right back!', 'bow'], [2, 'Rematch?', 'order']], PAGE = 9;
const SHOWN = SAY.map((_, k) => ({ 6: 16, 16: 6 })[k] ?? k); // the order they are shown in, which may change
// A reaction is one of these numbers, or words its player typed themselves: at most 30 letters, and 40 bytes, for the link's sake.
const LONG = 30, BYTES = 40;
export function tidy(text) {
  let s = [...String(text).replace(/[\p{Cc}\p{Zl}\p{Zp}\p{Cs}]/gu, ' ').replace(/ +/g, ' ')].slice(0, LONG);
  while (new TextEncoder().encode(s.join('')).length > BYTES) s.pop();
  return s.join('');
}
export const known = (k) => (typeof k === 'string' ? !!k.trim() && tidy(k) === k : Number.isInteger(k) && k >= 0 && k < SAY.length);
export const words = (k) => (typeof k === 'string' ? k : SAY[k][1]);
export const brief = (k) => { const w = [...words(k)]; return w.length > 16 ? `${w.slice(0, 14).join('').trim()}…` : w.join(''); }; // (for a button)
export const ICON_SAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.200c5.300 0 9.300 3.300 9.300 7.600s-4 7.600-9.300 7.600c-.9 0-1.800-.1-2.600-.3L4.600 21.200l.9-4.700C3.700 15.100 2.700 13.100 2.700 10.800 2.700 6.500 6.700 3.200 12 3.200Z" fill="currentColor"/><g fill="#ffe07a"><circle cx="7.900" cy="10.900" r="1.500"/><circle cx="12" cy="10.900" r="1.500"/><circle cx="16.100" cy="10.900" r="1.500"/></g></svg>';

const pic = (t, side) => { if (usual(t).look === 'commando') return `<img class="whole" src="${dressed(`assets/troops/capn2-${side}.webp`)}" alt="" draggable="false">`; // (Cap'n's card picture has no boots)
  const src = faceArtSrc(t, side); return src ? `<img src="${src}" alt="" draggable="false">` : troopArt(t, side); };
// The toys to choose from, over your chest. A second tap on the button, or one anywhere else, puts them away.
export function openTray(game, side, toy, pick) {
  if (closeTray(game)) return;
  const el = document.createElement('div'); el.className = 're-tray';
  const pages = Array.from({ length: Math.ceil(SAY.length / PAGE) }, (_, i) => i);
  el.innerHTML = `<div class="re-bg"></div><div class="re-box" role="group" aria-label="Reactions"><div class="re-pages">${pages.map((p) => `<div class="re-grid">${SHOWN.slice(p * PAGE, p * PAGE + PAGE).map((k) => `<button data-k="${k}">${pic(SAY[k][0], side)}<b>${words(k)}</b></button>`).join('')}</div>`).join('')}</div>
    <div class="re-dots">${pages.map((p) => `<button data-page="${p}" aria-label="Page ${p + 1} of ${pages.length}"${p ? '' : ' class="on"'}></button>`).join('')}</div><button class="re-own" data-own><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.500L16.200 4.300a2 2 0 0 1 2.800 0l.7.7a2 2 0 0 1 0 2.800L8.500 19z" fill="currentColor"/></svg>Type your own…</button></div>`;
  const strip = el.querySelector('.re-pages'), dots = [...el.querySelectorAll('.re-dots button')]; // swiped sideways; a dot goes to its page
  strip.addEventListener('scroll', () => { const at = Math.round(strip.scrollLeft / strip.clientWidth); dots.forEach((d, i) => d.classList.toggle('on', i === at)); }, { passive: true });
  el.addEventListener('click', (ev) => {
    ev.stopPropagation(); const k = ev.target.closest('[data-k]')?.dataset.k;
    const dot = ev.target.closest('[data-page]'); if (dot) { strip.scrollTo({ left: dot.dataset.page * strip.clientWidth, behavior: 'smooth' }); return; }
    if (ev.target.closest('[data-own]')) { sfx('tap'); compose(game, el, side, toy, pick); return; }
    if (k !== undefined || !ev.target.closest('.re-box')) closeTray(game);
    if (k !== undefined) { buzz(10); pick(+k); }
  });
  game.append(el); sfx('pick');
}
// Your own words: the toy of your avatar, with its bubble to write in, just above the phone's keyboard.
function compose(game, el, side, toy, pick) {
  const box = el.querySelector('.re-box'), view = window.visualViewport; el.classList.add('typing');
  box.innerHTML = `<form class="re-type"><div>${pic(toy, side)}</div><input name="say" autocomplete="off" enterkeyhint="send" maxlength="${LONG}" placeholder="Say something…" aria-label="Your own reaction"><button class="btn go" disabled>Send</button></form>`;
  const input = box.querySelector('input'), send = box.querySelector('.btn'); let whole = true;
  const place = () => { if (view) box.style.bottom = `${Math.max(10, game.getBoundingClientRect().bottom - view.offsetTop - view.height + 10)}px`; };
  const trim = () => { const s = tidy(input.value); if (whole && s !== input.value) input.value = s; send.disabled = !s.trim(); };
  input.addEventListener('compositionstart', () => { whole = false; }); input.addEventListener('compositionend', () => { whole = true; trim(); }); // (a letter still being put together is left alone)
  input.addEventListener('input', trim);
  box.firstChild.addEventListener('submit', (ev) => { ev.preventDefault(); const s = tidy(input.value).trim(); if (!s) return; closeTray(game); buzz(10); pick(s); });
  view?.addEventListener('resize', place); view?.addEventListener('scroll', place);
  el.done = () => { view?.removeEventListener('resize', place); view?.removeEventListener('scroll', place); input.blur(); };
  input.focus({ preventScroll: true }); place(); // (at once, in the tap itself: else an iPhone does not open its keyboard)
}
export function closeTray(game) {
  const el = game.querySelector('.re-tray:not(.off)'); if (!el) return false; el.done?.();
  el.classList.add('off'); setTimeout(() => el.remove(), 180); return true;
}

// The toy comes up with its words: yours above your chest, the friend's under their name. Taps go through it.
export function react(game, k, side, mine, toy) { // toy: of their avatar, for words of their own
  if (!known(k)) return;
  const own = typeof k === 'string', [t, , act] = own ? [toy, , 'hop'] : SAY[k], el = document.createElement('div'), at = mine ? 'mine' : 'theirs';
  el.className = `re-toy ${at} ${act} ${own ? 'own' : ''}`; el.setAttribute('role', 'status'); el.innerHTML = `<div>${pic(t, side)}</div><b></b>`; el.lastChild.textContent = words(k);
  const show = () => {
    if (!game.isConnected) return;
    if (mine) el.style.bottom = `${game.getBoundingClientRect().bottom - (game.querySelector('.sheet') || game.querySelector('.prompt .msg') || game.querySelector('.chest')).getBoundingClientRect().top - 2}px`; // (it stands on what is there)
    game.querySelector(`.re-toy.${at}`)?.remove(); game.append(el); sfx('spot');
    el.addEventListener('animationend', (ev) => { if (ev.target === el && ev.animationName === 're-out') el.remove(); });
  };
  const im = el.querySelector('img'); if (im) im.decode().catch(() => {}).then(show); else show();
}
