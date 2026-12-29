// Sound effects: short recordings in one file (tools/sounds.py makes it).
import { MARK, WHERE } from './sounds.js';
let ctx = null, out = null, all = null, first = 0, turn = {}, muted = false;
try { muted = localStorage.getItem('tt.muted') === '1'; } catch { /* ignore */ }
export const isMuted = () => muted;
export function setMuted(v) { muted = v; try { localStorage.setItem('tt.muted', v ? '1' : '0'); } catch { /* ignore */ } }

// The phone lets a page make sound only once it has been touched, and stops it when you have been in another app.
const file = fetch('assets/sounds4.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((data) => new Promise((done, no) => { // made ready at once, so the first touch is heard too
  new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100).decodeAudioData(data, done, no);
})).then((b) => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.2) i++; first = i / b.sampleRate - MARK; all = b; }).catch(() => {});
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

// A buzz of so many ms, on phones that let a page do that (Android; an iPhone only ticks when a finger flips a switch: .mount-tick).
export function buzz(ms, wait = 0) {
  if (!navigator.vibrate) return;
  const go = () => { try { navigator.vibrate(ms); } catch { /* not allowed */ } };
  if (wait) setTimeout(go, wait); else go();
}
