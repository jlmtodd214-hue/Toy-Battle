// The Golden Palace's magic carpet (the map Princesses): it comes out of the palace, picks the chosen card up from the discards, lets it
// slip into its owner's hand and flies off the screen. Its picture is the player's: tools/render/princess/carpet.py.
import { sfx } from './sfx.js';

const OUT = 420, OVER = 700, SCOOP = 260, BRING = 720, DROP = 240, AWAY = 640;
const THERE = OUT + OVER, LIFTED = THERE + SCOOP, HOME = LIFTED + BRING;
export const LANDED = HOME + DROP, CARPET = LANDED + AWAY - 200; // ms from its start: the card lies in the hand; the carpet is gone
const src = 'assets/boards/princess2d-carpet.webp', W = 480, H = 291;
let pic = null, lit = null;
const tone = (ink) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(pic, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = ink; g.fillRect(0, 0, W, H); return c; };
export const carpetReady = () => { if (!pic) { pic = new Image(); pic.src = src; } return pic.decode().then(() => { lit ||= [tone('#fff3c0'), tone('#12063a')]; }).catch(() => {}); };

const mix = (a, b, t) => a + (b - a) * t, clamp = (v) => Math.min(1, Math.max(0, v)), soft = (t) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const bend = (a, b, c, d, t) => { const u = 1 - t; return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };

// layer: what it is drawn on. from: the palace's gate; pile: where the card lies, [x, y, width, turn]; to: where it goes, [x, y, width].
// card: the card itself, its middle at `pile`, as large as it gets (so that it stays sharp). size: how wide the carpet is in full flight. below: it lands in the hand at the foot.
export function flyCarpet(layer, { from, pile, to, card, size, below, done }) {
  carpetReady(); const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), A = layer.clientWidth, B = layer.clientHeight, k = Math.min(2, devicePixelRatio || 1);
  canvas.width = A * k; canvas.height = B * k; canvas.className = 'spell'; layer.append(canvas, card);
  const edge = size * .42, at = (x, y) => [Math.min(A - edge, Math.max(edge, x)), y], big = Math.max(pile[2], to[2] * (below ? .62 : 1)), tall = (w) => w * 1.335;
  const P0 = from, P1 = at(pile[0], pile[1] + tall(pile[2]) * .5), P2 = at(to[0], below ? to[1] - tall(to[2]) * .62 : to[1] + tall(to[2]) * .9), out = P2[0] > A / 2 && !below ? 1 : P1[0] < A / 2 ? 1 : -1, P3 = [out > 0 ? A + size : -size, P2[1] - B * (below ? .2 : -.1)];
  const way = Math.sign(P1[0] - P0[0]) || 1, gone = []; let start = 0, last = null, lean = 0, dir = way, spark = 0;
  const where = (t) => {
    if (t < THERE) { const u = t / THERE, e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2; return bend(P0, [P0[0] + way * size * .1, P0[1] - size * .75], [P1[0] - way * size * 1.1, P1[1] - size * .7], [P1[0], P1[1]], e); }
    if (t < LIFTED) return [P1[0], P1[1] + Math.sin((t - THERE) / SCOOP * Math.PI) * 5];
    if (t < HOME) { const u = (t - LIFTED) / BRING, e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2, d = Math.hypot(P2[0] - P1[0], P2[1] - P1[1]); return bend(P1, [mix(P1[0], P2[0], .15), P1[1] - (below ? .25 : -.1) * d - size * .3], [mix(P1[0], P2[0], .7), P2[1] + (below ? -size * .5 : size * .3)], P2, e); }
    if (t < LANDED) return [P2[0], P2[1] - Math.sin((t - HOME) / DROP * Math.PI) * 4];
    const u = clamp((t - LANDED) / AWAY); return bend(P2, [P2[0] + out * size * .15, P2[1] - 6], [mix(P2[0], P3[0], .5), mix(P2[1], P3[1], .5)], P3, u * u * (1.6 - .6 * u));
  };
  const cloth = (x, y, s, t, tilt) => { // the picture in upright strips, each where the wave that runs through it lifts it
    const w = size * s, h = w * H / W * .66, n = Math.max(24, Math.round(w / 2.2)), one = W / n, wave = (u) => { const f = dir > 0 ? 1 - u : u; return Math.sin(f * 6.4 - t / 105) * (.03 + .075 * f) * w; };
    const strip = (img, i, dy, al) => { const u = (i + .5) / n, yy = wave(u), hh = h * (1 + .1 * Math.cos(u * 6.4 - t / 190)); g.globalAlpha = al; g.drawImage(img, i * one, 0, Math.min(one + 1, W - i * one), H, (i / n - .5) * w, yy - hh / 2 + dy, w / n + .7, hh); };
    g.save(); g.translate(x, y); g.rotate(tilt); g.transform(1, 0, -.22 * dir, 1, 0, 0);
    for (let i = 0; i < n; i++) strip(lit[1], i, 3.2 * s, .85); // (its edge: it has some thickness)
    for (let i = 0; i < n; i++) { strip(pic, i, 0, 1); const u = (i + .5) / n, sl = (wave(u + .02) - wave(u - .02)) / (.04 * w) * dir; if (Math.abs(sl) > .04) strip(lit[sl > 0 ? 0 : 1], i, 0, Math.min(.34, Math.abs(sl) * .5)); }
    g.restore(); g.globalAlpha = 1; return wave(.5);
  };
  sfx('lift', { wait: 40, rate: .9 }); sfx('push', { wait: OUT * .6, soft: .5 }); sfx('pick', { wait: THERE + 90 }); sfx('push', { wait: LIFTED + 40, soft: .5 }); sfx('lift', { wait: LANDED, rate: 1.2 });
  const end = () => { canvas.remove(); card.remove(); done?.(); };
  card.style.transform = `rotate(${pile[3] || 0}deg) scale(${pile[2] / card.offsetWidth})`;
  const frame = (T) => {
    start ||= T; const t = T - start; if (!canvas.isConnected) { card.remove(); return; } if (t > LANDED + AWAY) return end();
    requestAnimationFrame(frame); if (!lit) return;
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, A, B);
    const [x, y] = where(t), vx = last ? (x - last[0]) / Math.max(1, t - last[2]) : 0, vy = last ? (y - last[1]) / Math.max(1, t - last[2]) : 0; last = [x, y, t];
    lean = mix(lean, Math.max(-.3, Math.min(.3, Math.atan2(vy, Math.abs(vx) + .5) * .42 * (Math.sign(vx) || 1))), .16); if (Math.abs(vx) > .08) dir = mix(dir, Math.sign(vx), .12);
    const s = t < THERE ? mix(.16, 1, soft(t / (OUT * 1.5))) : 1, high = t < THERE ? soft(t / OUT) : 1;
    g.globalAlpha = .26 * high; g.fillStyle = '#10061f'; g.beginPath(); g.ellipse(x + 5, y + size * .3 * s, size * .36 * s, size * .1 * s, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    while (spark < t / 38 && t < LANDED + AWAY * .7) { spark++; const q = (n) => { const v = Math.sin(spark * n) * 9973; return v - Math.floor(v); }; gone.push([x + (q(3.1) - .5) * size * .8 * s, y + (q(7.7) - .2) * size * .3 * s, t, 1.1 + q(5.3) * 1.5]); }
    for (const [a, b, t0, r] of gone) { const u = (t - t0) / 620; if (u >= 1) continue; const z = r * 2.6 * Math.sin(Math.min(1, u * 1.4 + .15) * Math.PI); if (z <= 0) continue; g.globalAlpha = 1 - u; g.fillStyle = '#ffe58a'; g.beginPath(); for (let i = 0; i < 8; i++) { const c = i * Math.PI / 4, d = i % 2 ? z * .32 : z; g.lineTo(a + Math.cos(c) * d, b + u * 14 + Math.sin(c) * d); } g.fill(); }
    g.globalAlpha = clamp(t / 90); const bob = cloth(x, y, s, t, lean);
    // the card: on the pile, then standing on the carpet, then into the hand
    const cw = pile[2], ride = (w) => [x, y + bob - tall(w) * .42]; let X = pile[0], Y = pile[1], w = cw, turn = pile[3] || 0;
    if (t >= THERE - 60 && t < HOME) { const u = soft((t - THERE + 60) / (SCOOP + 40)), grow = mix(cw, big, soft((t - THERE) / (SCOOP + 260))), [rx, ry] = ride(grow); X = mix(pile[0], rx, u); Y = mix(pile[1], ry, u) - Math.sin(u * Math.PI) * 20; w = grow; turn = mix(turn, lean * 50, u); }
    else if (t >= HOME) { const u = clamp((t - HOME) / DROP), [rx, ry] = ride(big); X = mix(rx, to[0], soft(u)); Y = mix(ry, to[1], u * u) - Math.sin(u * Math.PI) * (below ? 16 : -4); w = mix(big, to[2], soft(u)); turn = lean * 50 * (1 - u); }
    if (t >= LANDED) card.style.opacity = 0; else card.style.transform = `translate(${(X - pile[0]).toFixed(1)}px, ${(Y - pile[1]).toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${(w / card.offsetWidth).toFixed(3)})`;
  };
  requestAnimationFrame(frame);
}
