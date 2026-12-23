"""The flowing river on Castle Field's 2D board: python3 tools/render/river2d.py [preview dir]
Makes, for the strip y 680..850 of the finished boards, fort2d-{r,b}-shore.webp (all that stands over the water: banks,
rocks, bridges and their shadows, with the water cut out) and the water that slides beneath it, which repeats every 800
units: fort2d-water.webp and, see-through and faster, fort2d-ripples.webp."""
import sys, cv2, numpy as np
Y0, Y1, T = 680, 850, 800; H = Y1 - Y0; rng = np.random.default_rng(11); blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
def wrap(f):  # work on a strip that repeats sideways
    return lambda a, *k: f(np.hstack([a[:, -200:], a, a[:, :200]]), *k)[:, 200:200 + a.shape[1]]
def noise(cx, cy):
    g = rng.random((cy + 3, cx), dtype=np.float32); g = np.hstack([g[:, -2:], g, g[:, :3]]); sx = T / cx
    b = cv2.resize(g, (int(g.shape[1] * sx), int((cy + 3) * H / cy)), interpolation=cv2.INTER_CUBIC); o = int(2 * sx); return b[10:10 + H, o:o + T]
paint = {v: cv2.imread(f'assets/boards/fort2d-{v}.webp')[Y0:Y1].astype(np.float32) for v in 'rb'}; masks = {}
for v, i in paint.items():
    h = cv2.cvtColor(i.astype(np.uint8), cv2.COLOR_BGR2HSV); m = ((h[..., 0] > 92) & (h[..., 0] < 114) & (h[..., 1] > 120) & (h[..., 2] > 120)).astype(np.uint8)
    m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9))), cv2.MORPH_OPEN, np.ones((7, 7)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = np.isin(lab, [k for k in range(1, n) if st[k, 4] > 2500]).astype(np.uint8); masks[v] = m
deep = cv2.erode(masks['r'], np.ones((25, 25))) > 0; px = paint['r'][deep]; lum = px.mean(1); tone = lambda q: px[np.abs(lum - np.percentile(lum, q)) < 3].mean(0)
dark, mid, light = tone(8), tone(45), tone(90); print('water', dark.astype(int), mid.astype(int), light.astype(int))
# long wavy bands of the painted blues
warp = (noise(7, 3) - .5) * 1.0 + (noise(16, 6) - .5) * .5; big = noise(8, 7) * .6 + noise(17, 13) * .4
f = wrap(blur)(big, 1.2); f = (f - f.min()) / np.ptp(f); f = np.clip((f - .5) * 1.5 + .5, 0, 1)[..., None]
water = np.where(f < .5, dark + (mid - dark) * f * 2, mid + (light - mid) * (f * 2 - 1) * .75)
cv2.imwrite('assets/boards/fort2d-water.webp', water.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
# light catching the crests: tapered, slightly bowed strokes
a = np.zeros((H * 2, T * 2 + 800), np.float32)
for _ in range(74):
    x, y, L, w = rng.uniform(0, T), rng.uniform(4, H - 4), rng.uniform(26, 96), rng.uniform(1.2, 3.4); bow, k, s = rng.uniform(-5, 5), rng.uniform(.6, 1.4), rng.uniform(.45, 1)
    t = np.linspace(0, 1, 40); xs, ys = x + L * t, y + bow * np.sin(np.pi * t) + 1.6 * np.sin(t * 6.28 * k + x)
    for off in (0, T, -T):
        for p in range(39): cv2.line(a, (int((xs[p] + off + 200) * 2), int(ys[p] * 2)), (int((xs[p + 1] + off + 200) * 2), int(ys[p + 1] * 2)), float(s), max(1, int(2 * w * np.sin(np.pi * (p + .5) / 39))), cv2.LINE_AA)
a = cv2.resize(blur(a, 1.1), (T + 400, H), interpolation=cv2.INTER_AREA)[:, 200:200 + T]; col = np.broadcast_to(np.float32([255, 226, 150]), (H, T, 3)) * (1 - a[..., None] * .5) + 255 * a[..., None] * .5
cv2.imwrite('assets/boards/fort2d-ripples.webp', np.dstack([col, a * 215]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
for v, i in paint.items():
    m = masks[v]; d = cv2.distanceTransform(m, cv2.DIST_L2, 5); solid = np.clip(1 - (d - 3) / 9, 0, 1)
    w = m.astype(np.float32); L = i.mean(2); low = blur(L * w, 9) / np.maximum(blur(w, 9), 1e-3); shade = np.clip((mid.mean() - 6 - low) / 95, 0, .6) * w  # shadows of banks and bridges on the water
    al = solid + (1 - solid) * shade; col = (i * solid[..., None] + np.float32([92, 38, 6]) * ((1 - solid) * shade)[..., None]) / np.maximum(al, 1e-3)[..., None]
    cv2.imwrite(f'assets/boards/fort2d-{v}-shore.webp', np.dstack([col, al * 255]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    if len(sys.argv) > 1:
        s, r = [cv2.imread(f'assets/boards/fort2d-{n}.webp', -1).astype(np.float32) for n in (f'{v}-shore', 'ripples')]; z = np.hstack([water, water]); r = np.hstack([r, r])
        for o in (r, s): z = z * (1 - o[..., 3:] / 255) + o[..., :3] * o[..., 3:] / 255
        cv2.imwrite(f'{sys.argv[1]}/river-{v}.png', np.vstack([i, z]).clip(0, 255).astype(np.uint8))
