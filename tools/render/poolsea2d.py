"""The moving water on the Kiddie Pool's 2D board: python3 tools/render/poolsea2d.py [folder for previews]
From the supplied picture (and pool/submarine.webp) it makes, for x -200..1800 and y -280..1960 of the board:
  pool2d-water.webp       the plain water, its light taken out
  pool2d-web.webp         the net of sunlight (repeats every 800 units both ways)
  pool2d-jet.webp         a stretch of splash path that repeats, to run along every path
  pool2d-{r,b}-land.webp  all that keeps still: patio and rim without the palms that sway, rafts and rings
  pool2d-float.webp       one sheet: duck, beach balls, palms in two layers each, submarine
and js/pool.js, where everything goes."""
import sys, json, cv2, numpy as np
from multiprocessing import Pool
from scipy.spatial import cKDTree
sys.path.insert(0, 'tools/render')
import pool2d as P
from pool2d import AT, TO, K, X0, Y0, TOP, W, H, L, T, wide, long, cut, stretch
PREVIEW = sys.argv[1] if len(sys.argv) > 1 else ''
Y1, Y2 = -280, 1960; blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); R1, R2 = Y1 + TOP, Y2 + TOP  # rows of the canvas
SWAY = {5: (200,-40), 1: (-22,352), 3: (1140,1205), 2: (-30,1392), 4: (1092,1432)}; SIZE = {5: 120, 1: 118, 3: 112, 2: 150, 4: 150}
FROND = {5: [(128,-2),(290,-2),(290,14),(222,14),(222,76),(196,76),(128,30)], 1: [(-2,296),(50,296),(102,368),(76,458),(-2,414)], 3: [(1119,1112),(1080,1112),(1040,1270),(1076,1346),(1119,1336)], 2: [(-2,1300),(60,1300),(132,1411),(-2,1411)], 4: [(1119,1330),(1010,1330),(962,1411),(1119,1411)]}
ell = lambda x, y, a, b: [(x + a * np.cos(t), y + b * np.sin(t)) for t in np.linspace(0, 6.28, 72)]
def fill(shape, poly): m = np.zeros(shape, np.uint8); cv2.fillPoly(m, [np.int32(np.float32(poly) * 16)], 255, cv2.LINE_AA, 4); return m.astype(np.float32) / 255
def canvas(a, back=0.):  # something in the picture's own places -> on the canvas, moved as the picture was
    return cv2.warpAffine(stretch(a), np.float32([[1, 0, L * K + X0], [0, 1, T * K + Y0 + TOP]]), (W, H), flags=cv2.INTER_LINEAR, borderValue=back)
def rounded(x, y, a, b, r): return [(x + sx * (a - r) + r * np.cos(t), y + sy * (b - r) + r * np.sin(t)) for sx, sy, t0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)) for t in np.linspace(t0, t0 + 1, 12) * np.pi / 2]
def rings(i, only=lambda n: True):
    """The rafts and rings with their signs, as a mask on the picture, and each one's half width and height."""
    hsv = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); m = np.zeros(i.shape[:2], np.float32); size = {}
    for n, (x, y) in AT.items():
        if not only(n): continue
        if len(n) > 1: size[n] = (91, 72) if n[:2] == 'HB' else (109, 96); q = ell(x, 180 if n[:2] == 'HB' else 1212, *size[n])
        elif n in 'defij': a, b = 66 + (y - 344) * .018, 56 + (y - 344) * .02; size[n] = (a, b); q = rounded(x + {'d':0,'e':0,'f':0,'i':0,'j':0}[n], y + 2, a, b, 30)
        else: size[n] = (57 + (y - 180) * .0159, 45 + (y - 180) * .0185); q = ell(x, y + 1, *size[n])
        m = np.maximum(m, fill(m.shape, q))
        if n in 'defij' or n in ('HB1', 'HR2'):  # its sign
            box = np.zeros(m.shape, np.uint8); cv2.rectangle(box, (int(x - 58), int(y + 34)), (int(x + 58), int(y + 104)), 1, -1)
            o = box * ((hsv[..., 0] > 8) & (hsv[..., 0] < 24) & (hsv[..., 1] > 130)).astype(np.uint8); o = cv2.morphologyEx(o, cv2.MORPH_CLOSE, np.ones((9, 9))); c = max(cv2.findContours(o, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea)
            g = np.zeros(m.shape, np.uint8); cv2.drawContours(g, [cv2.convexHull(c)], -1, 255, -1); m = np.maximum(m, blur(g.astype(np.float32) / 255, .7))
    return m, size
def net():
    """The borders between cells, as the painted light has them: rounded cells, soft lines, bright knots."""
    N, gx, gy, rng = 800, 7, 10, np.random.default_rng(3); C = np.stack(np.meshgrid(np.arange(gx), np.arange(gy)), -1).reshape(-1, 2) + np.float32([(.25 + (k // gx) % 2 * .5, .5) for k in range(gx * gy)]) + rng.uniform(-.3, .3, (gx * gy, 2))
    def noise(c, seed): g = np.random.default_rng(seed).random((c, c), dtype=np.float32); g = np.pad(g, 2, mode='wrap'); k = N // c; return cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[2 * k:2 * k + N, 2 * k:2 * k + N]
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); wx, wy = (noise(16, 1) - .5) * 34, (noise(16, 2) - .5) * 26
    Q = np.stack([((xx + wx) / N * gx) % gx, ((yy + wy) / N * gy) % gy], -1).reshape(-1, 2).astype(np.float64); d, _ = cKDTree(C % [gx, gy], boxsize=[gx, gy]).query(np.minimum(Q, [gx - 1e-6, gy - 1e-6]), k=3)
    e = (d[:, 1] - d[:, 0]).reshape(N, N).astype(np.float32); knot = (d[:, 2] - d[:, 0]).reshape(N, N).astype(np.float32); n1, n2 = noise(10, 3), noise(20, 4)
    a = np.exp(-(e / (.045 + .05 * n2)) ** 2) * np.clip(n1 * .8 - .02, .1, .62) + np.exp(-(knot / .17) ** 2) * .6 * n1 + np.exp(-(e / .22) ** 2) * .2; a = np.clip(blur(np.pad(a, 20, mode='wrap'), 1.6)[20:-20, 20:-20], 0, 1)
    cv2.imwrite('assets/boards/pool2d-web.webp', np.dstack([np.broadcast_to(np.float32([255, 240, 130]), (N, N, 3)) + a[..., None] * np.float32([0, 12, 70]), a * 205]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
def jet(i):
    """Level stretches of the painted paths, joined into one that repeats; the water around the foam is left out."""
    f = i.astype(np.float32); parts = []; h = 50; fade = 26
    for (x0, y0), (x1, y1) in (((303, 929), (481, 928)), ((625, 928), (815, 929)), ((306, 1200), (474, 1200))):
        n = x1 - x0; t = np.linspace(0, 1, n, dtype=np.float32); mx = np.tile(x0 + t * n, (2 * h, 1)); my = y0 + t * (y1 - y0) + np.arange(-h, h, dtype=np.float32)[:, None]; g = cv2.remap(f, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_CUBIC)
        v = np.abs(np.arange(-h, h, dtype=np.float32) + .5)[:, None]; white = np.clip((g[..., 2] - 92) / 85, 0, 1); near = np.clip((46 - v) / 7, 0, 1); core = np.clip((25 - v) / 6, 0, 1)
        a = np.clip(np.maximum(core, blur(cv2.morphologyEx(white, cv2.MORPH_CLOSE, np.ones((3, 3))), .6) * near), 0, 1); parts.append(np.dstack([g, a]))
    pre = [np.dstack([p[..., :3] * p[..., 3:], p[..., 3]]) for p in parts]; r = np.linspace(0, 1, fade, dtype=np.float32)[None, :, None]; o = []
    for k, p in enumerate(pre): q = p[:, :p.shape[1] - fade].copy(); b = pre[k - 1][:, -fade:]; q[:, :fade] = b * (1 - r) + q[:, :fade] * r; o.append(q)
    o = np.concatenate(o, 1); o = cv2.resize(o, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC); a = np.clip(o[..., 3:], 0, 1); o = np.dstack([o[..., :3] / np.maximum(a, .02), a * 255]).clip(0, 255).astype(np.uint8)
    cv2.imwrite('assets/boards/pool2d-jet.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 88]); return o.shape[1], o.shape[0]
def plain(i, solid):
    f = i.astype(np.float32); busy = cv2.dilate((solid > .05).astype(np.uint8), np.ones((25, 25))); h, w = busy.shape
    for e in P.PATHS: a, b = e.split('-'); cv2.line(busy, AT[a], AT[b], 1, 104)
    for x, y, r in ((1017,250,52), (78,546,56), (1051,526,58), (196,243,30), (172,466,32)): cv2.circle(busy, (x, y), r, 1, -1)
    pool = np.zeros((h, w), np.uint8); cv2.fillPoly(pool, [np.int32(P.spline(P.RIM))], 1); inner = cv2.distanceTransform(cv2.copyMakeBorder(pool, 0, 0, 30, 30, cv2.BORDER_REPLICATE), cv2.DIST_L2, 5)[:, 30:-30]
    dark = np.dstack([cv2.morphologyEx(f[..., c], cv2.MORPH_ERODE, np.ones((13, 13))) for c in range(3)]) * .75 + np.dstack([cv2.morphologyEx(f[..., c], cv2.MORPH_OPEN, np.ones((9, 9))) for c in range(3)]) * .25
    ok = ((busy == 0) & (inner > 40)).astype(np.float32); ok[P.cv2.cvtColor(i, cv2.COLOR_BGR2HSV)[..., 0] < 85] = 0; num, den = 0, 1e-4
    for s in (14, 40, 110): k = {14: 1, 40: .06, 110: .004}[s]; num = num + k * np.dstack([blur(dark[..., c] * ok, s) for c in range(3)]); den = den + k * blur(ok, s)[..., None]
    return num / den, inner
def land(name, g, pool, keep, solid):
    d = cv2.distanceTransform((pool > 127).astype(np.uint8), cv2.DIST_L2, 5); yy = np.mgrid[:H, :W][0]; lip = np.interp(yy[:, 0], [430, 560, 640], [66, 60, 46]).astype(np.float32)[:, None]  # the tiled wall shows more at the far end
    edge = np.clip((lip - d) / 16, 0, 1); edge = edge * edge * (3 - 2 * edge); al = np.maximum(keep, edge)
    only = np.clip(canvas(solid * 255.) / 255, 0, 1); sh = blur(cv2.warpAffine(only, np.float32([[1, 0, 5], [0, 1, 13]]), (W, H)), 9) * .42 * (1 - al); a = al + sh; col = (g * al[..., None] + np.float32([150, 78, 0]) * sh[..., None]) / np.maximum(a, 1e-3)[..., None]
    land = np.dstack([col, a * 255])[R1:R2]; land[land[..., 3] < 3] = 0; k = .85; pm = np.dstack([land[..., :3] * land[..., 3:] / 255, land[..., 3]]); pm = cv2.resize(pm, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); pm[..., :3] /= np.maximum(pm[..., 3:], 1) / 255
    cv2.imwrite(f'assets/boards/pool2d-{name}.webp', pm.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82])
HQ = {'HB1': 0, 'HB2': 1, 'HR1': 2, 'HR2': 3}; BOX = {0: (175, 140), 1: (175, 140), 2: (215, 180), 3: (215, 180)}
def cut_rafts(v, i0, g, pool, still, solid):
    """For the win: the board without its four rafts (the same for both players), and each raft with its shadow."""
    hq = rings(i0, lambda n: n in HQ)[0]; out = []
    if v == 'r': rest = np.clip(solid - hq, 0, 1); land('w-bare', g, pool, np.clip(canvas(np.clip(still - hq, 0, 1) * 255.) / 255, 0, 1), rest)
    for n, k in HQ.items():
        al = np.clip(canvas(rings(i0, lambda q: q == n)[0] * 255.) / 255, 0, 1); x, y = [int(round(t)) for t in P.to([TO[n]])[0]]; w, h = BOX[k]
        sh = blur(cv2.warpAffine(al, np.float32([[1, 0, 5], [0, 1, 13]]), (W, H)), 9) * .42 * (1 - al); a = al + sh; col = (g * al[..., None] + np.float32([150, 78, 0]) * sh[..., None]) / np.maximum(a, 1e-3)[..., None]
        out.append((k, (x - P.SIDE, y - TOP), np.dstack([col, a * 255])[y - h:y + h, x - w:x + w]))
    return out
def board(v, rafts=False):
    i0 = cv2.imread('tools/render/pool/board.webp'); m = np.zeros(i0.shape[:2], np.uint8); m[:12, 838:942] = 255; i0 = cv2.inpaint(i0, m, 4, cv2.INPAINT_TELEA); i0 = P.sign(i0); i = i0 if v == 'r' else P.swap(i0)
    solid, size = rings(i0); hsv = cv2.cvtColor(i0, cv2.COLOR_BGR2HSV); leaf = np.zeros(m.shape, np.float32)
    for q in FROND.values(): leaf = np.maximum(leaf, fill(m.shape, q) * ((hsv[..., 0] > 27) & (hsv[..., 0] < 84) & (hsv[..., 1] > 70)))
    leaf = blur(cv2.morphologyEx(leaf, cv2.MORPH_CLOSE, np.ones((5, 5))), .7); gone = cv2.dilate(leaf, np.ones((9, 9))); bare = cv2.inpaint(i, (gone > .02).astype(np.uint8), 5, cv2.INPAINT_TELEA)
    water, inner = plain(i0, solid)
    # what keeps still, over the water: rafts and rings, the foot of the chair and the ladder, the marker cones
    still = np.maximum.reduce([solid, blur(fill(m.shape, [(0,0),(150,0),(153,190),(146,222),(112,234),(60,250),(0,250)]), 4), blur(fill(m.shape, [(1000,24),(1119,20),(1119,230),(1050,222),(1036,205),(998,166)]), 4), blur(fill(m.shape, ell(197, 243, 13, 24)), 1.2), blur(fill(m.shape, ell(172, 466, 14, 24)), 1.2)])
    g = P.ground(bare, skip=SWAY, hide=np.clip(gone, 0, 1)).astype(np.float32); keep = np.clip(canvas(still * 255.) / 255, 0, 1); rim = P.to(P.mv(P.spline(P.RIM))); pool = np.zeros((H, W), np.uint8); cv2.fillPoly(pool, [np.int32(rim * 16)], 255, cv2.LINE_AA, 4)
    if rafts: return cut_rafts(v, i0, g, pool, still, solid)
    land(f'{v}-land', g, pool, keep, solid)
    if v == 'b': return
    base = canvas(water.astype(np.float32)); base = np.where((pool > 0)[..., None], base, 0); w = (pool > 0).astype(np.float32); r = (P.R * K + X0); w[:, int(r) - 2:] = 0
    base = np.dstack([blur(base[..., c] * w, 30) / np.maximum(blur(w, 30), 1e-3) for c in range(3)]); far = blur(w, 30) < .02; base[far] = np.median(base[w > 0], 0)
    cv2.imwrite('assets/boards/pool2d-water.webp', cv2.resize(base[R1:R2], (250, 280), interpolation=cv2.INTER_AREA).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])
    # the sheet of things that move
    f = i0.astype(np.float32); parts = []
    def loose(name, mask, at, box):  # at = its place in the picture, moved to
        x0, y0, x1, y1 = box; M = np.float32([[K, 0, -x0 * K], [0, K, -y0 * K]]); s = (int((x1 - x0) * K), int((y1 - y0) * K)); q = np.dstack([cv2.warpAffine(f, M, s, flags=cv2.INTER_CUBIC), np.clip(cv2.warpAffine(mask, M, s), 0, 1) * 255]); parts.append((name, q, (x0 + at[0]) * K + 105, (y0 + at[1]) * K + Y0))
    duck = (((hsv[..., 0] < 34) | (hsv[..., 0] > 172)) & (hsv[..., 1] > 90)).astype(np.uint8); duck[:, :974] = 0; duck[:206] = 0; duck[294:] = 0; duck = cv2.morphologyEx(duck, cv2.MORPH_OPEN, np.ones((3, 3))); c = max(cv2.findContours(cv2.morphologyEx(duck, cv2.MORPH_CLOSE, np.ones((5, 5))), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=cv2.contourArea); z = np.zeros(m.shape, np.uint8); cv2.drawContours(z, [c], -1, 255, -1); x, y, bw, bh = cv2.boundingRect(c)
    loose('duck', blur(z.astype(np.float32) / 255, .7), (52, -26), (x - 3, y - 3, x + bw + 3, y + bh + 3))
    for n, (x, y, r), at in (('ball', (78.5, 545.5, 41), (-52, 0)), ('ball', (1051, 525, 42.5), (56, 2))): loose(n, fill(m.shape, ell(x, y, r, r)), at, (int(x - r - 3), int(y - r - 3), int(x + r + 4), int(y + r + 4)))
    gx, gy = np.arange(W, dtype=np.float32)[None], np.arange(H, dtype=np.float32)[:, None]; brim = np.clip((np.minimum(np.minimum(gx - L * K - X0, P.R * K + X0 - gx), np.minimum(gy - T * K - Y0 - TOP, P.B * K + Y0 + TOP - gy)) - 2) / 18, 0, 1)
    lf = P.leaves(i0); pic, fro = canvas(f), canvas(leaf * 255.) / 255
    for k, (x, y) in SWAY.items():
        x, y = P.mv([(x, min(y, 1409))])[0][0], y + long(np.clip(y, 0, 1409)); cx, cy = P.to([(x, y)])[0]; near = fill((H, W), P.to(P.mv(FROND[k])) if k not in (1, 3) else P.to([(a + wide(0 if k == 1 else 1117), b + long(370 if k == 1 else 1225)) for a, b in FROND[k]])); near = cv2.dilate(near, np.ones((25, 25)))
        for layer, which in ((0, (0,)), (1, (1, 2))):
            b, w_ = np.zeros((H, W, 3), np.float32), np.full((H, W, 3), 255, np.float32)
            for o in (b, w_): P.palm(o, lf, x, y, SIZE[k], k, rings=which)
            a = 1 - (w_ - b).mean(2) / 255; c = b / np.maximum(a, 1e-3)[..., None]
            if layer: p = fro * near * brim; c = (c * a[..., None] + pic * (p * (1 - a))[..., None]) / np.maximum(a + p * (1 - a), 1e-3)[..., None]; a = a + p * (1 - a)  # the picture's fronds come out from under the crown
            ys, xs = np.where(a > .03); u0, u1, t0, t1 = max(0, xs.min() - 2), min(W, xs.max() + 3), ys.min() - 2, ys.max() + 3
            parts.append((f'palm{layer}', np.dstack([c, a * 255])[t0:t1, u0:u1], u0 - P.SIDE, t0 - TOP, (cx - u0) / (u1 - u0), (cy - t0) / (t1 - t0)))
    sub = cv2.imread('tools/render/pool/submarine.webp', -1).astype(np.float32); sub = cv2.resize(sub, None, fx=.44, fy=.44, interpolation=cv2.INTER_AREA); sub[..., :3] = sub[..., :3] * .95 + np.float32([240, 190, 60]) * .05; parts.append(('sub', sub, 0, 0))
    aw = 1000; X = Y = line = 0; sheet = np.zeros((3000, aw, 4), np.float32); out = []
    for q in sorted(parts, key=lambda q: -q[1].shape[0]):
        h, w = q[1].shape[:2]
        if X + w > aw: X, Y, line = 0, Y + line + 4, 0
        sheet[Y:Y + h, X:X + w] = q[1]; out.append([q[0], *[round(float(t)) for t in (q[2], q[3], w, h, X, Y)], *[round(float(t) * 100) for t in q[4:]]]); X += w + 4; line = max(line, h)
    sheet = sheet[:Y + line]; sheet[sheet[..., 3] < 2] = 0; cv2.imwrite('assets/boards/pool2d-float.webp', sheet.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
    # the paths, from inside one ring's edge to inside the other's
    runs = []; xy = lambda p: np.float32([p[0] * K + 105, p[1] * K + Y0])
    for e in P.PATHS:
        a, b = e.split('-'); a, b = (a, b) if AT[a][1] >= AT[b][1] else (b, a); p, q = xy(TO[a]), xy(TO[b]); u = (q - p) / np.hypot(*(q - p))
        def off(n): sx, sy = size[n]; sq = n in 'defij'; t = min(sx / max(abs(u[0]), 1e-3), sy / max(abs(u[1]), 1e-3)) if sq else 1 / np.hypot(u[0] / sx, u[1] / sy); return t * K * .76
        p2, q2 = p + u * off(a), q - u * off(b); runs.append([round(float(t), 1) for t in (*p2, np.hypot(*(q2 - p2)), np.degrees(np.arctan2(u[1], u[0])))])
    jw, jh = jet(i0)
    open('js/pool.js', 'w').write('// The moving water on the Kiddie Pool\'s 2D board, made by tools/render/poolsea2d.py.\n// runs: each splash path: x, y, length, angle. jet: the size of its picture. parts: kind, x, y, width, height, place on the sheet, and what a palm sways about (%).\nexport const POOL = ' + json.dumps({'jet': [jw, jh], 'sheet': [aw, Y + line], 'runs': runs, 'parts': out}, separators=(',', ':')) + ';\n')
if __name__ == '__main__' and 'rafts' in sys.argv:  # python3 tools/render/poolsea2d.py rafts: pool2d-w-bare.webp and pool2d-w-rafts.webp (red above, blue below)
    with Pool(2) as pool: q = {v: pool.apply_async(board, (v, True)) for v in 'rb'}; q = {v: t.get() for v, t in q.items()}
    sheet = np.zeros((720, 1720, 4), np.float32)
    for v in 'rb':
        for k, at, p in q[v]: row = int((v == 'r') == (k < 2)); h, w = p.shape[:2]; sheet[row * 360 + 180 - h // 2:row * 360 + 180 + h // 2, k * 430 + 215 - w // 2:k * 430 + 215 + w // 2] = p; v == 'r' and print(k, at)
    sheet[sheet[..., 3] < 2] = 0; cv2.imwrite('assets/boards/pool2d-w-rafts.webp', sheet.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
elif __name__ == '__main__':
    with Pool(3) as pool: q = [pool.apply_async(net)] + [pool.apply_async(board, (v,)) for v in 'rb']; [t.get() for t in q]
