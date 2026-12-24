"""Caribbean Sea's win animation (js/win.js): python3 tools/render/baywin2d.py, from the pictures in baywin/.
bay2d-kraken.webp  7 cells: the tentacle bent by -16 ... 56 degrees. bay2d-grip.webp  the tentacle that holds on. bay2d-cannon.webp
bay2d-<viewer>-turned.webp  the sheet of boats (sea2d.py) with every boat in the OTHER side's colour, in the same places.
bay2d-whirl.webp  swirling foam, bay2d-spout.webp  a splash, bay2d-lurk.webp  the shadow under the water."""
import cv2, numpy as np
OUT = 'assets/boards/bay2d-'; rng = np.random.default_rng(5)
def load(n): i = cv2.imread(f'tools/render/baywin/{n}.webp', -1).astype(np.float32); a = np.clip((i[..., 3] - 60) / 170, 0, 1); return np.dstack([i[..., :3] * a[..., None], a * 255])
def save(n, p, q=84): a = p[..., 3:]; cv2.imwrite(OUT + n + '.webp', np.dstack([p[..., :3] * 255 / np.maximum(a, 1), a]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
# the tentacle, bent along an arc from its foot; bent parts get no thinner
i = load('reach'); CX, FOOT, LEN, K = 520, 1508, 1470, 480 / 1470; cw, ch, ox = 500, 490, 165; yy, xx = np.mgrid[0:ch * 2, 0:cw * 2].astype(np.float32); X, Y = (xx / 2 - ox) / K, (ch - yy / 2) / K; cells = []
for deg in range(-16, 57, 12):
    t = np.radians(deg); sg = np.sign(t); R = LEN / abs(t); th = np.arctan2(Y, R - sg * X); s = th * R; d = sg * (R - np.hypot(R - sg * X, Y)); s = np.where(np.hypot(R - sg * X, Y) < 1, 1e5, s)
    cells.append(cv2.resize(cv2.remap(i, (CX + d).astype(np.float32), (FOOT - s).astype(np.float32), cv2.INTER_CUBIC, borderValue=0), (cw, ch), interpolation=cv2.INTER_AREA))
save('kraken', np.hstack(cells).clip(0, 255)); save('grip', cv2.resize(load('grip')[:1008], (720, 473), interpolation=cv2.INTER_AREA).clip(0, 255)); save('cannon', cv2.resize(load('cannon')[185:900, 110:930], (410, 357), interpolation=cv2.INTER_AREA).clip(0, 255), 88)
# the boats: blue paint turns red by its hue; the red boat far off becomes one of the blue ones, the red one near by its blue twin
sheet = {v: cv2.imread(f'{OUT}{v}-afloat.webp', -1) for v in 'rb'}
def red(p): h = cv2.cvtColor(p[..., :3], cv2.COLOR_BGR2HSV).astype(np.float32); m = (h[..., 0] > 98) & (h[..., 0] < 128) & (h[..., 1] > 105); n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8)); m = m & (st[lab, 4] > 260); m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), .7)[..., None]; g = h[..., 2:]; w = 1 - h[..., 1:2] / 255; c = np.concatenate([g * (.17 + w * .75), g * (.13 + w * .75), g * .92], 2); return np.dstack([(p[..., :3] * (1 - m) + c * m).clip(0, 255), p[..., 3]]).astype(np.uint8)
r, b = sheet['r'].copy(), sheet['b'].copy()
r[0:420, 0:379] = sheet['b'][0:420, 0:379]
for x, y, w, h in ((383, 0, 275, 302), (0, 424, 258, 301)): r[y:y + h, x:x + w] = red(sheet['r'][y:y + h, x:x + w])
b[0:420, 0:379] = sheet['r'][0:420, 0:379]; b[0:387, 383:738] = red(sheet['b'][0:387, 383:738]); b[424:716, 0:268] = cv2.resize(sheet['r'][0:302, 383:658], (268, 292), interpolation=cv2.INTER_AREA)
for v, p in (('r', r), ('b', b)): cv2.imwrite(f'{OUT}{v}-turned.webp', p, [cv2.IMWRITE_WEBP_QUALITY, 88])
# foam that swirls
n = 480; y, x = np.mgrid[0:n, 0:n] / (n / 2) - 1; q = np.hypot(x, y) + 1e-4; th = np.arctan2(y, x) + 1.9 * np.log(q); v = sum(a * np.cos(k * th + p + 1.3 * np.sin(5 * q + p)) for k, a, p in ((3, 1, 0), (5, .8, 1.7), (8, .6, .4), (13, .45, 2.9)))
a = np.clip((v - .35) * 2.2, 0, 1) * np.clip((q - .16) / .2, 0, 1) * np.clip((1 - q) / .3, 0, 1); a = np.maximum(a, .4 * np.exp(-((q - .62) / .2) ** 2)); a = cv2.GaussianBlur(a, (0, 0), 1); save('whirl', np.dstack([np.full((n, n), 255.) * a, 250 * a, 236 * a, a * 255]), 80)
# a splash: a crown of water, scalloped at the top, with drops above it
W, H = 360, 400; back, front, body = [np.zeros((H * 2, W * 2), np.uint8) for _ in range(3)]; dot = lambda m, x, y, r: cv2.circle(m, (int(x * 2), int(y * 2)), max(1, int(r * 2)), 255, -1, cv2.LINE_AA)
for j, (an, L, r0) in enumerate([(-50, 150, 24), (-36, 225, 26), (-21, 200, 27), (-9, 300, 29), (6, 240, 28), (18, 285, 27), (32, 190, 27), (47, 175, 24)]):
    an = np.radians(an * .8); f = (180 + an * 70, 392); L *= .92
    for q in np.linspace(0, 1, 220): x, y = f[0] + np.sin(an) * L * (q + .25 * q * q), f[1] - np.cos(an) * L * (1.35 * q - .35 * q * q); r = r0 * (1.35 - 1.05 * q ** .8) + 9 * np.exp(-((q - 1) / .07) ** 2); dot(back, x, y, r + 5); dot(front, x - 2, y - 2, r * .62)
    for k in range(2): q = 1.16 + .17 * k + rng.uniform(0, .06); x, y, r = f[0] + np.sin(an) * L * q * 1.3 + rng.uniform(-6, 6), max(14, f[1] - np.cos(an) * L * q), 8.5 - 3 * k; dot(back, x, y, r + 3); dot(front, x - 1, y - 1, r * .7)
cv2.ellipse(back, (W, H * 2 - 24), (214, 62), 0, 0, 360, 255, -1); cv2.ellipse(front, (W, H * 2 - 22), (186, 42), 0, 0, 360, 255, -1)
B, F = [cv2.resize(cv2.GaussianBlur(m, (0, 0), s), (W, H), interpolation=cv2.INTER_AREA).astype(np.float32)[..., None] / 255 for m, s in ((back, 1.2), (front, 5))]; B *= np.clip((H - np.mgrid[0:H, 0:W][0]) / 26, 0, 1)[..., None]
save('spout', np.dstack([(np.float32([250, 206, 120]) * (1 - F) + 255 * F) * B, B * 255 * .92]), 84)
# the shadow: a body and waving arms
m = np.zeros((400, 640), np.uint8); cv2.ellipse(m, (320, 200), (120, 74), 0, 0, 360, 255, -1)
for j in range(9):
    an = j / 9 * 6.283 + .2
    for s in np.linspace(0, 1, 60): rr = 70 + 215 * s; w = an + .55 * np.sin(s * 5 + j); cv2.circle(m, (int(320 + np.cos(w) * rr), int(200 + np.sin(w) * rr * .62)), int(26 * (1 - s) + 4), 255, -1)
a = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 7); save('lurk', np.dstack([74 * a, 38 * a, 8 * a, a * 235]), 78)
