"""The living sea on Caribbean Sea's 2D board: python3 tools/render/sea2d.py
From the finished boards (x 0..1600, y -480..1960) it makes bay2d-{r,b}-over.webp (islands, bridges, boats, foam and
shadows, with the open water cut out), bay2d-{r,b}-lap{1,2}.webp (the little waves that run outward from every shore)
and bay2d-web.webp (the net of sunlight on the water; repeats every 800 units both ways), and prints the water's colours."""
import cv2, numpy as np
from scipy.spatial import cKDTree
from PIL import Image
Y0, Y1, T = -480, 1960, 800; blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); rng = np.random.default_rng(5)
SAILS = {'b': [[(133, 1383), (292, 1558), (142, 1580)], [(1447, 1408), (1592, 1583), (1433, 1608)]], 'r': [[(958, 1417), (1083, 1600), (958, 1608)]]}
def keep(m, big): n, lab, st, _ = cv2.connectedComponentsWithStats(m); return np.isin(lab, [k for k in range(1, n) if st[k, 4] > big]).astype(np.uint8)
def noise(h, w, s, seed): return blur(np.random.default_rng(seed).random((h, w), dtype=np.float32), s)
# the net of light: the borders between cells, squashed as the sea lies in perspective, thinner here and stronger there
gx, gy = 14, 25; cw = T / gx; P = np.stack(np.meshgrid(np.arange(gx), np.arange(gy)), -1).reshape(-1, 2) + rng.uniform(.02, .98, (gx * gy, 2))
def tilenoise(c, seed):
    g = np.random.default_rng(seed).random((c, c), dtype=np.float32); g = np.pad(g, 2, mode='wrap'); k = T // c; return cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[2 * k:2 * k + T, 2 * k:2 * k + T]
yy, xx = np.mgrid[0:T, 0:T].astype(np.float32); wx, wy = (tilenoise(20, 1) - .5) * 26, (tilenoise(20, 2) - .5) * 14
Q = np.stack([((xx + wx) / cw) % gx, ((yy + wy) / (T / gy)) % gy], -1).reshape(-1, 2).astype(np.float64); d, _ = cKDTree(P % [gx, gy], boxsize=[gx, gy]).query(np.minimum(Q, [gx - 1e-6, gy - 1e-6]), k=3)
e = (d[:, 1] - d[:, 0]).reshape(T, T).astype(np.float32); knot = (d[:, 2] - d[:, 0]).reshape(T, T).astype(np.float32); n1, n2 = tilenoise(10, 3), tilenoise(25, 4)
wide = .045 + .06 * n2; a = np.exp(-(e / wide) ** 2) * np.clip(n1 * 1.5 - .42 + (n2 - .5) * .9, .04, .9) + np.exp(-(knot / .2) ** 2) * .55 * n1 + np.exp(-(e / .28) ** 2) * .1
pad = np.pad(a, 20, mode='wrap'); a = np.clip(blur(pad, .8)[20:-20, 20:-20], 0, 1)
cv2.imwrite('assets/boards/bay2d-web.webp', np.dstack([np.broadcast_to(np.float32([255, 236, 150]), (T, T, 3)) + a[..., None] * np.float32([0, 16, 70]), a * 190]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
for v in 'rb':
    b, t, o = [cv2.imread(f'assets/boards/bay2d-{v}{x}.webp') for x in ('', '-top', '-bot')]; i = np.vstack([t[500 + Y0:540], b[40:1560], o[:Y1 - 1560]]); f = i.astype(np.float32); hh, ww = i.shape[:2]
    hsv = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); h, s, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    water = ((h >= 88) & (h <= 104) & (V > 175)) | ((V > 232) & (s < 120) & (h > 80) & (h < 112))
    m = keep(cv2.morphologyEx((~water).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))), 350); m = 1 - keep(1 - m, 420)
    for p in SAILS[v]: cv2.fillPoly(m, [np.int32(p) + [0, -240 - Y0]], 1)
    solid = np.clip(blur(cv2.dilate(m, np.ones((3, 3))).astype(np.float32), 1) * 1.15, 0, 1)
    dist = cv2.distanceTransform(1 - m, cv2.DIST_L2, 5); white = np.clip((f[..., 2] - 75) / 110, 0, 1) * (dist < 52); thick = blur((white > .45).astype(np.float32), 7); foam = white * np.clip((thick - .16) / .14, 0, 1)
    open_ = ((m == 0) & (dist > 60) & (f[..., 2] < 60)); rows = np.float32([np.median(f[y][open_[y]], 0) if open_[y].sum() > 60 else [np.nan] * 3 for y in range(hh)]); ok = ~np.isnan(rows[:, 0])
    rows = np.stack([np.interp(np.arange(hh), np.where(ok)[0], rows[ok, k]) for k in range(3)], 1).astype(np.float32); rows = np.stack([np.convolve(np.pad(rows[:, k], 100, mode='edge'), np.ones(201) / 201, 'valid') for k in range(3)], 1)
    print(v, [('#%02x%02x%02x' % tuple(int(round(c)) for c in rows[y][::-1])) for y in np.linspace(0, hh - 1, 7).astype(int)])
    w = ((m == 0) & (white < .3)).astype(np.float32); L = f[..., :2].mean(2); low = blur(L * w, 6) / np.maximum(blur(w, 6), 1e-3); shade = np.clip((rows[:, :2].mean(1)[:, None] - 5 - low) / 110, 0, .6) * np.clip((70 - dist) / 30, 0, 1); shade = np.clip(blur(shade, 3) - .03, 0, 1)  # what stands in the sea darkens it
    top = 1 - (1 - solid) * (1 - foam); edge = np.clip(1 - np.minimum(np.arange(hh), np.arange(hh)[::-1]) / 90, 0, 1)[:, None]; top = np.maximum(top, edge); al = top + (1 - top) * shade
    col = (f * top[..., None] + np.float32([120, 62, 0]) * ((1 - top) * shade)[..., None]) / np.maximum(al, 1e-3)[..., None]
    al = np.where(al < .012, 0, al); full = np.dstack([np.where(al[..., None] > 0, col, np.float32([200, 150, 20]))[..., ::-1], al * 255]).clip(0, 255).astype(np.uint8); Image.fromarray(full).save(f'assets/boards/bay2d-{v}-over.webp', quality=82, alpha_quality=80, method=6)
    shore = keep((foam > .4).astype(np.uint8), 60); out = cv2.distanceTransform(1 - np.maximum(m, cv2.morphologyEx(shore, cv2.MORPH_CLOSE, np.ones((9, 9)))), cv2.DIST_L2, 5); near = cv2.distanceTransform(1 - shore, cv2.DIST_L2, 5)
    wob = (noise(hh, ww, 14, 7) - .5) * 330; br = noise(hh, ww, 10, 8); br = np.clip((br - br.mean()) / br.std() * .55 + .62, 0, 1)
    for k, r in enumerate((9, 23)):
        a = np.exp(-((out - r - wob * .5) / (2.7 - k * .3)) ** 2) * br * np.clip((r + 16 - near) / 9, 0, 1) * (out > 1.5) * (.95 - .25 * k); a = cv2.resize(blur(a, .8), (ww // 2, hh // 2), interpolation=cv2.INTER_AREA)
        cv2.imwrite(f'assets/boards/bay2d-{v}-lap{k + 1}.webp', np.dstack([np.full((*a.shape, 3), [255, 252, 232], np.float32), a * 255]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 76])
