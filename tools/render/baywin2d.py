"""Caribbean Sea's win animation (js/win.js, js/kraken.js): python3 tools/render/baywin2d.py, from the pictures in baywin/.
bay2d-arm-<name>.webp  the four tentacles, which kraken.js bends along the middle lines it holds. bay2d-gun-<near|far>.webp  the cannon
from behind / from the front. bay2d-<viewer>-turned.webp  the sheet of boats (sea2d.py) with every boat in the OTHER side's colour, in
the same places. bay2d-splash.webp  5 cells: a splash that breaks up. bay2d-foam.webp  a ring of foam. bay2d-lurk.webp  the shadow under the water."""
import cv2, numpy as np
OUT = 'assets/boards/bay2d-'; rng = np.random.default_rng(5)
def load(n): i = cv2.imread(f'tools/render/baywin/{n}.webp', -1).astype(np.float32); a = np.clip((i[..., 3] - 60) / 170, 0, 1); return np.dstack([i[..., :3] * a[..., None], a * 255])
def save(n, p, q=84): a = p[..., 3:]; cv2.imwrite(OUT + n + '.webp', np.dstack([p[..., :3] * 255 / np.maximum(a, 1), a]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
for n in ('reach', 'whip', 'back', 'coil'): save(f'arm-{n}', cv2.resize(load(n), (512, 768), interpolation=cv2.INTER_AREA).clip(0, 255), 86)
save('gun-far', cv2.resize(load('cannon-front')[176:904, 144:852], (360, 370), interpolation=cv2.INTER_AREA).clip(0, 255), 88); save('gun-near', cv2.resize(load('cannon-behind')[130:950, 125:845], (360, 410), interpolation=cv2.INTER_AREA).clip(0, 255), 88)
# the boats: blue paint turns red by its hue; the red boat far off becomes one of the blue ones, the red one near by its blue twin
sheet = {v: cv2.imread(f'{OUT}{v}-afloat.webp', -1) for v in 'rb'}
def red(p): h = cv2.cvtColor(p[..., :3], cv2.COLOR_BGR2HSV).astype(np.float32); m = (h[..., 0] > 98) & (h[..., 0] < 128) & (h[..., 1] > 105); n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8)); m = m & (st[lab, 4] > 260); m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), .7)[..., None]; g = h[..., 2:]; w = 1 - h[..., 1:2] / 255; c = np.concatenate([g * (.17 + w * .75), g * (.13 + w * .75), g * .92], 2); return np.dstack([(p[..., :3] * (1 - m) + c * m).clip(0, 255), p[..., 3]]).astype(np.uint8)
r, b = sheet['r'].copy(), sheet['b'].copy()
r[0:420, 0:379] = sheet['b'][0:420, 0:379]
for x, y, w, h in ((383, 0, 275, 302), (0, 424, 258, 301)): r[y:y + h, x:x + w] = red(sheet['r'][y:y + h, x:x + w])
b[0:420, 0:379] = sheet['r'][0:420, 0:379]; b[0:387, 383:738] = red(sheet['b'][0:387, 383:738]); b[424:716, 0:268] = cv2.resize(sheet['r'][0:302, 383:658], (268, 292), interpolation=cv2.INTER_AREA)
for v, p in (('r', r), ('b', b)): cv2.imwrite(f'{OUT}{v}-turned.webp', p, [cv2.IMWRITE_WEBP_QUALITY, 88])
# the splash breaks up: holes open where soft noise is low, first in the thin parts
i = cv2.resize(load('splash')[90:1075, 30:840], (330, 401), interpolation=cv2.INTER_AREA); m = np.zeros((401, 330), np.float32)
for sc, w in ((26, .5), (11, .32), (5, .18)): g = cv2.GaussianBlur(rng.standard_normal((401, 330)).astype(np.float32), (0, 0), sc); m += w * (g - g.min()) / (g.max() - g.min())
m = (m - m.min()) / (m.max() - m.min()); save('splash', np.hstack([i * (np.clip((m - t) / .05, 0, 1) if t else np.ones_like(m))[..., None] for t in (0, .3, .42, .53, .64)]).clip(0, 255), 84)
save('foam', cv2.resize(load('foam')[90:775, 60:1090], (480, 320), interpolation=cv2.INTER_AREA).clip(0, 255), 84)
# the shadow: a body and waving arms
m = np.zeros((400, 640), np.uint8); cv2.ellipse(m, (320, 200), (120, 74), 0, 0, 360, 255, -1)
for j in range(9):
    an = j / 9 * 6.283 + .2
    for s in np.linspace(0, 1, 60): rr = 70 + 215 * s; w = an + .55 * np.sin(s * 5 + j); cv2.circle(m, (int(320 + np.cos(w) * rr), int(200 + np.sin(w) * rr * .62)), int(26 * (1 - s) + 4), 255, -1)
a = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 7); save('lurk', np.dstack([74 * a, 38 * a, 8 * a, a * 235]), 78)
