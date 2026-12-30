// Reactions in message games: one of the toys, in its player's colour, with a few words in a bubble. They go straight to the friend
// when both have the game open (js/live.js), and otherwise in the link of your move (js/link.js): one picked before the move is about
// theirs, and is seen before it; one picked after it is seen after it.
import { cardArtSrc, troopArt } from './troops.js';
import { slot } from './looks.js';
import { dressed } from './army.js';
import { sfx, buzz } from './sfx.js';

// These numbers are part of links already sent: only ever add to the end.
const SAY = [[6, 'Good luck!', 'hop'], [3, 'Nice move!', 'punch'], [1, 'Ha ha ha!', 'laugh'], [4, 'Oops!', 'shrug'], [5, 'Thinking…', 'think'], [0, 'Oh, quack!', 'shake'], [7, 'Rawr!', 'roar'], [3, 'Good game!', 'bow'], [2, 'Play your move!', 'order']];
export const known = (k) => Number.isInteger(k) && k >= 0 && k < SAY.length;
export const words = (k) => SAY[k][1];
export const ICON_SAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.200c5.300 0 9.300 3.300 9.300 7.600s-4 7.600-9.300 7.600c-.9 0-1.800-.1-2.600-.3L4.600 21.200l.9-4.700C3.700 15.100 2.700 13.100 2.700 10.800 2.700 6.500 6.700 3.200 12 3.200Z" fill="currentColor"/><g fill="#ffe07a"><circle cx="7.900" cy="10.900" r="1.500"/><circle cx="12" cy="10.900" r="1.500"/><circle cx="16.100" cy="10.900" r="1.500"/></g></svg>';

const pic = (t, side) => { if (slot(t).look === 'commando') return `<img class="whole" src="${dressed(`assets/troops/capn2-${side}.webp`)}" alt="" draggable="false">`; // (Cap'n's card picture has no boots)
  const src = cardArtSrc(t, side); return src ? `<img src="${src}" alt="" draggable="false">` : troopArt(t, side); };
const QUIET = 'tt.quiet', quiet = () => { try { return !!localStorage.getItem(QUIET); } catch { return false; } };
export const heard = (k) => known(k) && !quiet();
const hush = (on) => { try { if (on) localStorage.setItem(QUIET, '1'); else localStorage.removeItem(QUIET); } catch { /* blocked */ } };

// The toys to choose from, over your chest. A second tap on the button, or one anywhere else, puts them away.
export function openTray(game, side, who, pick) {
  if (closeTray(game)) return;
  const el = document.createElement('div'); el.className = 're-tray';
  const mute = () => `<button class="re-mute" data-k="mute" aria-pressed="${quiet()}">${quiet() ? `${who}'s reactions are off` : `Turn off ${who}'s reactions`}</button>`;
  el.innerHTML = `<div class="re-bg"></div><div class="re-box" role="group" aria-label="Reactions"><div class="re-grid">${SAY.map(([t, words], k) => `<button data-k="${k}">${pic(t, side)}<b>${words}</b></button>`).join('')}</div>${mute()}</div>`;
  el.addEventListener('click', (ev) => {
    ev.stopPropagation(); const k = ev.target.closest('[data-k]')?.dataset.k;
    if (k === 'mute') { hush(!quiet()); sfx('tap'); ev.target.closest('.re-mute').outerHTML = mute(); return; }
    if (k !== undefined || !ev.target.closest('.re-box')) closeTray(game);
    if (k !== undefined) { buzz(10); pick(+k); }
  });
  game.append(el); sfx('pick');
}
export function closeTray(game) {
  const el = game.querySelector('.re-tray:not(.off)'); if (!el) return false;
  el.classList.add('off'); setTimeout(() => el.remove(), 180); return true;
}

// The toy comes up with its words: yours above your chest, the friend's under their name. Taps go through it.
export function react(game, k, side, mine) {
  if (mine ? !known(k) : !heard(k)) return;
  const [t, words, act] = SAY[k], el = document.createElement('div'), at = mine ? 'mine' : 'theirs';
  el.className = `re-toy ${at} ${act}`; el.setAttribute('role', 'status'); el.innerHTML = `<div>${pic(t, side)}</div><b>${words}</b>`;
  const show = () => {
    if (!game.isConnected) return;
    if (mine) el.style.bottom = `${game.getBoundingClientRect().bottom - (game.querySelector('.sheet') || game.querySelector('.prompt .msg') || game.querySelector('.chest')).getBoundingClientRect().top - 2}px`; // (it stands on what is there)
    game.querySelector(`.re-toy.${at}`)?.remove(); game.append(el); sfx('spot');
    el.addEventListener('animationend', (ev) => { if (ev.target === el && ev.animationName === 're-out') el.remove(); });
  };
  const im = el.querySelector('img'); if (im) im.decode().catch(() => {}).then(show); else show();
}
