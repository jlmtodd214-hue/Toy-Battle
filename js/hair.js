// The tower's lasso (the map Princesses): the golden hair that hangs from its window lifts, throws a loop round one card in the other
// player's hand and pulls it in through the window, then hangs down again. The card comes back out when its owner's next turn is over.
// Pictures and places: tools/render/princess/hair.py.
import { sfx } from './sfx.js';

// On the board (1600 x 1600), for either side: how big the tower is, the tower without its hair, and the hair's middle from window to tip.
const HANGS = {"r":{"k":1.0,"box":[147,898,150,347],"at":[[256.7,895.3],[250.8,908.9],[245.4,922.6],[240.4,936.5],[235.7,950.5],[231.2,964.6],[227.0,978.8],[222.9,993.0],[218.8,1007.2],[214.7,1021.4],[210.6,1035.6],[206.3,1049.7],[201.8,1063.8],[197.0,1077.8],[191.9,1091.6],[187.0,1105.6],[182.9,1119.8],[180.5,1134.3],[180.3,1149.1],[182.2,1163.8],[184.8,1178.3],[186.6,1193.0],[185.1,1207.6],[177.3,1219.9],[165.7,1227.4]]},"b":{"k":0.74,"box":[1164,266,120,262],"at":[[1251.0,266.5],[1246.6,276.6],[1242.6,286.7],[1238.9,297.0],[1235.4,307.4],[1232.1,317.8],[1229.0,328.3],[1225.9,338.8],[1222.9,349.3],[1219.9,359.8],[1216.8,370.3],[1213.7,380.8],[1210.3,391.2],[1206.8,401.5],[1203.0,411.8],[1199.4,422.1],[1196.4,432.6],[1194.5,443.4],[1194.5,454.3],[1195.8,465.2],[1197.7,475.9],[1199.1,486.8],[1198.0,497.6],[1192.2,506.8],[1183.7,512.2]]}};
const LONG = 707, TILE = LONG + 16, EACH = 152, HIGH = 104; // in its picture: the hair laid out straight, and a stretch of it that repeats
const LIFT = 380, THROW = 400, CATCH = 190, PULL = 640, FALL = 620;
export const CAUGHT = LIFT + THROW, TAKEN = CAUGHT + CATCH, INSIDE = TAKEN + PULL, LASSO = INSIDE + FALL; // ms from its start: the loop is round the card, it leaves, it is in the tower, all is still
export const CARD = 54; // the card in the window: its width on the board
export const windowOf = (flip) => { const h = HANGS[flip ? 'b' : 'r'], [x, y] = h.at[0]; return [x - 4 * h.k, y - 20 * h.k, h.k]; };

const src = (n) => `assets/boards/princess2d-${n}.webp`;
let pic = null;
export const hairReady = (flip) => { pic ||= Object.assign(new Image(), { src: src('hair') }); const bald = new Image(); bald.src = src(`bald-${flip ? 'b' : 'r'}`); return Promise.all([pic.decode(), bald.decode()]).catch(() => {}); };

const mix = (a, b, t) => a + (b - a) * t, soft = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const curve = (a, b, c, d, t) => { const u = 1 - t; return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };

// layer: what it is drawn on; ground: the box of the whole board; board: its place { a, d, e, f } in the layer; to: the middle of the card, [w, h] its size
export function throwHair(layer, ground, board, flip, to, [w, h]) {
  hairReady(flip); const H = HANGS[flip ? 'b' : 'r'], K = board.a * H.k, rest = H.at.map(([x, y]) => [board.a * x + board.e, board.d * y + board.f]), home = rest[0], tip = rest.at(-1), N = 46;
  const W = layer.clientWidth, T = layer.clientHeight, k = Math.min(2, devicePixelRatio || 1), canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  const bald = document.createElement('div'), g0 = ground.getBoundingClientRect(), l0 = layer.getBoundingClientRect(), [bx0, by0, bw, bh] = H.box; bald.style.cssText = `position:absolute;left:${board.a * bx0 + board.e + l0.x - g0.x}px;top:${board.d * by0 + board.f + l0.y - g0.y}px;width:${bw * board.a}px;height:${bh * board.d}px;background:url(${src(`bald-${flip ? 'b' : 'r'}`)}) 0 0 / 100% 100%;opacity:0`; ground.append(bald);
  canvas.width = W * k; canvas.height = T * k; canvas.className = 'spell'; layer.append(canvas);
  const way = Math.sign(to[0] - home[0]) || 1, up = to[1] < home[1], ready = [home[0] - way * 52 * K, home[1] - (up ? -26 : 96) * K]; // drawn back, then thrown
  const far = Math.hypot(to[0] - home[0], to[1] - home[1]);
  const at = (f) => { const i = f * (rest.length - 1), j = Math.min(rest.length - 2, Math.floor(i)); return [mix(rest[j][0], rest[j + 1][0], i - j), mix(rest[j][1], rest[j + 1][1], i - j)]; };
  const over = [mix(ready[0], to[0], .45) - way * 30 * K, Math.min(ready[1], to[1]) + (up ? .25 : -.1) * Math.abs(to[1] - ready[1])];
  // laid along a line of points, its tip at the end: pieces of the picture, each turned the way it goes
  let now_ = 0;
  const rope = (pts, thick, whole) => {
    const d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const all = d.at(-1), one = K * thick / 2, step = Math.max(2.2, 7 * one), put = (x, y, a, s, n) => { g.save(); g.translate(x, y); g.rotate(a); g.drawImage(pic, s, 0, n, HIGH, -.7, -HIGH / 2 * one, step + 1.4, HIGH * one); g.restore(); };
    g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y + 4 * K) : g.moveTo(x, y + 4 * K))); g.lineWidth = 36 * K * thick; g.strokeStyle = 'rgba(64, 32, 0, .2)'; g.stroke();
    for (let q = 0, i = 0; q < all; q += step) {
      while (i < d.length - 2 && d[i + 1] < q) i++; const f = (q - d[i]) / (d[i + 1] - d[i] || 1), x = mix(pts[i][0], pts[i + 1][0], f), y = mix(pts[i][1], pts[i + 1][1], f), a = Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0]), left = (all - q) / one, n = step / one + 1;
      if (whole) put(x, y, a, Math.min(LONG - n, q / all * LONG), n); // as it hangs
      else put(x, y, a, left < 190 && now_ > INSIDE ? Math.min(LONG - n, LONG - left) : TILE + ((-left % EACH) + EACH) % EACH, n);
    }
  };
  const ring = (x, y, rx, ry, a, from, to_, thick) => { const pts = []; for (let i = 0; i <= 30; i++) { const q = mix(from, to_, i / 30), u = Math.cos(q) * rx, v = Math.sin(q) * ry; pts.push([x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]); } const one = K * thick / 2; for (let i = 0; i < 30; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay); g.save(); g.translate(ax, ay); g.rotate(Math.atan2(by - ay, bx - ax)); g.drawImage(pic, TILE + (i * 9) % (EACH - 12), 0, 10, HIGH, -.8, -HIGH / 2 * one, l + 1.6, HIGH * one); g.restore(); } };
  sfx('lift', { wait: 60 }); sfx('lift', { wait: LIFT - 40, rate: 1.25 }); sfx('flick', { wait: CAUGHT }); sfx('pick', { wait: CAUGHT + 60 }); sfx('push', { wait: TAKEN, soft: .5 }); sfx('deal', { wait: INSIDE - 120 });
  let start = 0;
  const frame = (t) => {
    start ||= t; const now = now_ = t - start;
    if (!canvas.isConnected || now > LASSO + 60) { bald.remove(); return canvas.remove(); }
    requestAnimationFrame(frame); if (!pic.complete || !pic.naturalWidth) return;
    bald.style.opacity = now < LASSO ? 1 : 0; // (the painted hair again, as it was)
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, T);
    let P, free, slack, open = 0; // its tip; how far it is from just hanging; how loose
    if (now < LIFT) { const u = soft(now / LIFT); P = curve(tip, [tip[0] - way * 70 * K, mix(tip[1], ready[1], .35)], [ready[0] - way * 70 * K, mix(tip[1], ready[1], .8)], ready, u); free = u; slack = 1; open = soft((now - LIFT * .35) / (LIFT * .6)); }
    else if (now < CAUGHT) { const v = (now - LIFT) / THROW, u = v * v * (2.2 - 1.2 * v); P = curve(ready, over, [mix(over[0], to[0], .7), mix(over[1], to[1], .6)], to, u); free = 1; slack = 1 - .45 * u; open = 1; }
    else if (now < TAKEN) { P = to; free = 1; slack = .55 * (1 - .55 * soft((now - CAUGHT) / CATCH)); open = 1 - soft((now - CAUGHT) / 130); }
    else if (now < INSIDE) { P = place(now); free = 1; slack = .25; }
    else { const u = (now - INSIDE) / FALL, e = 1 - (1 - u) ** 2.2; P = [mix(home[0], tip[0], e), mix(home[1], tip[1], e)]; free = 1 - soft(u * 1.15); slack = .6 * (1 - u); }
    const size = now < TAKEN ? 1 : shrink(now), sway = now > INSIDE ? Math.sin((now - INSIDE) / 95) * 9 * K * (1 - (now - INSIDE) / FALL) : 0;
    const sag = (Q) => [mix(home[0], Q[0], .62), mix(home[1], Q[1], .62) + (95 * K + far * .2) * slack], C = P, big = now < LIFT ? open : 1, rx = mix(w * .5, w * .78, open) * big, ry = mix(h * .1, w * .46, open) * big;
    if (open > 0) { const q = sag(C), vx = q[0] - C[0], vy = q[1] - C[1], l = Math.hypot(vx / (rx || 1), vy / (ry || 1)) || 1; P = [C[0] + vx / l, C[1] + vy / l]; } // the rope runs into the loop's edge
    const a = [home[0] - 20 * K, home[1] + 46 * K * slack], b = sag(P), pts = [];
    for (let i = 0; i <= N; i++) { const f = i / N, r = at(f), c = curve(home, a, b, P, f); pts.push([mix(r[0], c[0], free) + sway * f * f, mix(r[1], c[1], free)]); }
    const thick = mix(1, flip ? 1.55 : 1.25, free);
    if (now > INSIDE && free > .55) { const n = Math.ceil(pts.length * Math.min(1, (now - INSIDE) / 200)); if (n > 2) rope(pts, thick, true); } else rope(pts, thick, free < .5);
    if (open > 0) { const [ex, ey] = pts[N]; ring(C[0] + ex - P[0], C[1] + ey - P[1], rx, ry, 0, 0, TAU, flip ? .85 : .68); }
    else if (now < INSIDE) { ring(P[0], P[1], w * .53 * size, h * .085 * size, 0, 0, Math.PI, (flip ? .9 : .72) * mix(.55, 1, size)); ring(P[0], P[1] - h * .04 * size, w * .09 * size, h * .1 * size, 0, 0, TAU, (flip ? .6 : .48) * mix(.55, 1, size)); } // drawn tight round the card
  };
  // the card on its way in: where it is and how big, by the time
  const [wx, wy] = windowOf(flip), end = [board.a * wx + board.e, board.d * wy + board.f], small = CARD * K / w, u_ = (now) => { const v = Math.min(1, Math.max(0, (now - TAKEN) / PULL)); return v < .5 ? 2 * v * v : 1 - 2 * (1 - v) ** 2; };
  const place = (now) => { const u = u_(now); return curve(to, [mix(to[0], end[0], .2) + way * 26 * K, mix(to[1], end[1], .3)], [mix(to[0], end[0], .75), mix(to[1], end[1], .7) - 60 * K], end, u); }, shrink = (now) => mix(1, small, u_(now) ** 1.3);
  requestAnimationFrame(frame);
  return Array.from({ length: 25 }, (_, i) => { const now = TAKEN + PULL * i / 24, [x, y] = place(now); return { transform: `translate(${(x - to[0]).toFixed(1)}px, ${(y - to[1]).toFixed(1)}px) rotate(${(Math.sin(i / 24 * Math.PI) * 9 * way).toFixed(1)}deg) scale(${shrink(now).toFixed(3)})` }; });
}
const TAU = 2 * Math.PI;
