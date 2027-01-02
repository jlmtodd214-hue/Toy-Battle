// Sound effects: short recordings in one file (tools/sounds.py makes it).
import { MARK, WHERE } from './sounds.js';
import { WHERE as WINS } from './win-sounds.js';
let ctx = null, out = null, all = null, first = 0, turn = {}, muted = false;
try { muted = localStorage.getItem('tt.muted') === '1'; } catch { /* ignore */ }
export const isMuted = () => muted;
export function setMuted(v) { muted = v; if (v) hush(); try { localStorage.setItem('tt.muted', v ? '1' : '0'); } catch { /* ignore */ } }

// The phone lets a page make sound only once it has been touched, and stops it when you have been in another app.
const load = (url) => fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((data) => new Promise((done, no) => { // made ready at once, so the first touch is heard too
  new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100).decodeAudioData(data, done, no);
})).then((b) => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.2) i++; return [b, i / b.sampleRate - MARK]; }); // and where its front is
const file = load('assets/sounds7.mp3').then(([b, t]) => { all = b; first = t; }).catch(() => {});
function wake() {
  try {
    if (!ctx) {
      if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // your music plays on, and the silent switch counts
      ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { /* audio unavailable */ }
}
for (const t of ['touchend', 'click', 'keydown']) addEventListener(t, wake, { capture: true, passive: true });

// `wait`: ms from now. `rate`: 2 is an octave higher. `soft`: 1 is as loud as it is.
export function sfx(name, { wait = 0, rate = 1, soft = 1 } = {}) {
  if (muted || !WHERE[name] || !ctx) return;
  const asked = performance.now();
  const play = () => {
    const late = performance.now() - asked - wait; if (muted || !all || late > 250) return; // rather none than one that comes too late
    const takes = WHERE[name], [at, long] = takes[(turn[name] = (turn[name] ?? -1) + 1) % takes.length];
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = all; s.playbackRate.value = rate; g.gain.value = soft;
    s.connect(g).connect(out); s.start(ctx.currentTime + Math.max(0, -late) / 1000, first + at, long);
  };
  try { if (ctx.state === 'running' && all) play(); else Promise.all([ctx.resume(), file]).then(play).catch(() => {}); } catch { /* audio unavailable */ }
}

// The sounds of a board's win animation: a file of their own (tools/winsounds.py), fetched once the game may end.
const wins = {}; let hush = () => {};
export const winSound = (map) => WINS[map] && (wins[map] ||= load(`assets/win/${map}.mp3`).then((w) => { wins[map].w = w; }).catch(() => { delete wins[map]; }));
// `cues`: [part, ms into the show, how long (or all of it)] ...; `jingle`: when the result's own sound comes, and the rest makes room for it. Returns what stops it.
export function playWinSound(map, cues, jingle) {
  const from = performance.now(), on = []; let over = false, g = null;
  const stop = () => { if (over) return; over = true; if (g) { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.05); on.forEach((s) => s.stop(t + 0.3)); } };
  const play = () => {
    if (over || muted || !wins[map]?.w) return;
    const [b, front] = wins[map].w, zero = ctx.currentTime - (performance.now() - from) / 1000, duck = zero + jingle / 1000; g = ctx.createGain(); g.connect(out);
    g.gain.value = 1; if (duck > ctx.currentTime) { g.gain.setValueAtTime(1, duck + 0.18); g.gain.linearRampToValueAtTime(0.5, duck + 0.4); g.gain.setValueAtTime(0.5, duck + 1.7); g.gain.linearRampToValueAtTime(1, duck + 2.3); }
    for (const [part, at, ms] of cues) {
      const [start, long] = WINS[map][part], t = zero + at / 1000, late = Math.max(0, ctx.currentTime - t), len = Math.min(long, ms ? ms / 1000 : long) - late; if (len <= 0) continue; // the rest of what is under way already
      const s = ctx.createBufferSource(), v = ctx.createGain(); s.buffer = b; s.connect(v).connect(g); if (len < long - late) { v.gain.setValueAtTime(1, t + late + Math.max(0, len - 0.35)); v.gain.linearRampToValueAtTime(0, t + late + len); }
      s.start(t + late, front + start + late, len); on.push(s);
    }
  };
  hush = stop;
  try { if (ctx?.state === 'running') play(); else ctx?.resume().then(play).catch(() => {}); } catch { /* audio unavailable */ }
  return stop;
}

// A buzz of so many ms, on phones that let a page do that (Android; an iPhone only ticks when a finger flips a switch: .mount-tick).
export function buzz(ms, wait = 0) {
  if (!navigator.vibrate) return;
  const go = () => { try { navigator.vibrate(ms); } catch { /* not allowed */ } };
  if (wait) setTimeout(go, wait); else go();
}
