"""The pictures for the Volcanic Jungle's win, from four supplied ones (lavawin/*.webp, on green) and the board:
  python3 tools/render/lavawin2d.py <the board's picture> [folder where the two boards are kept between runs]
  lava2d-w-{far,near}-{r,b}.webp  each temple in both colours, cut out (boxes: BOX)   lava2d-w-bare-{far,near}.webp  the jungle where it stood
  Reels, in which the painted lava flows (cells side by side, for ever round):
  lava2d-w-erupt.webp  the fountain
  lava2d-w-fall{1,2,3}-{r,b}.webp  the temple as it goes under
  lava2d-w-rim.webp  the crater's near edge, which stands before the fountain, and its shade (box: RIM)
  lava2d-w-pool.webp  the pool where the temple stood (flows)    lava2d-w-lip.webp  its near edge, which stands before what is in it
  Pieces: lava2d-w-drops.webp (rocks, then drops), -boulders, -splash, -smoke.webp, and -bits-{r,b}.webp, blocks off the temple"""
import os, sys, cv2, numpy as np
from multiprocessing import Pool
sys.path.insert(0, 'tools/render')
import lava2d as J
T = J.TOP; blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
BOX = {'far': (1050, 0, 330, 280), 'near': (140, 1336, 330, 300)}
EDGE = {'far': [(1158,28),(1160,21),(1170,13),(1255,13),(1266,22),(1269,37),(1280,38),(1287,49),(1294,52),(1310,65),(1314,77),(1327,87),(1341,112),(1356,140),(1353,166),(1355,184),(1361,197),(1359,217),(1346,214),(1332,206),(1333,232),(1326,240),(1300,252),(1271,248),(1273,267),(1240,267),(1239,259),(1168,259),(1166,267),(1139,262),(1136,248),(1110,242),(1092,230),(1086,212),(1088,204),(1071,213),(1064,195),(1068,186),(1073,170),(1071,150),(1067,146),(1066,134),(1070,121),(1084,108),(1086,92),(1098,79),(1104,68),(1125,57),(1135,51),(1137,42),(1150,36),(1158,36)],
        'near': [(257,1348),(341,1348),(354,1358),(368,1359),(377,1372),(382,1376),(406,1376),(414,1390),(430,1401),(439,1427),(452,1447),(452,1479),(446,1483),(449,1515),(453,1530),(452,1557),(443,1559),(431,1548),(432,1552),(430,1580),(422,1597),(367,1600),(365,1625),(328,1612),(328,1618),(262,1618),(258,1622),(238,1618),(230,1594),(180,1594),(172,1580),(172,1562),(182,1546),(165,1558),(162,1543),(153,1531),(152,1522),(158,1510),(161,1490),(158,1477),(161,1452),(183,1420),(187,1403),(203,1384),(220,1379),(227,1363),(240,1357),(250,1357)]}
def save(n, i, q=88): cv2.imwrite(f'assets/boards/lava2d-w-{n}.webp', i.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def noise(h, w, c, seed): return cv2.resize(np.random.default_rng(seed).random((max(2, h // c + 2), max(2, w // c + 2)), dtype=np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
def poly(shape, pts, s=4):  # smooth-edged
    m = np.zeros((shape[0] * s, shape[1] * s), np.uint8); cv2.fillPoly(m, [np.int32(np.float32(pts) * s)], 255); return cv2.resize(m, (shape[1], shape[0]), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def temple(where, g):
    x, y, w, h = BOX[where]; m = poly((h, w), [(a - x, b - y) for a, b in EDGE[where]]); q = g['b'][y + T:y + T + h, x:x + w].astype(np.float32) / 255; hsv = cv2.cvtColor(q, cv2.COLOR_BGR2HSV)
    green = ((hsv[..., 0] > 66) & (hsv[..., 0] < 178) & (hsv[..., 1] > .3)).astype(np.uint8); green = cv2.morphologyEx(green, cv2.MORPH_OPEN, np.ones((3, 3))); n, l, st, _ = cv2.connectedComponentsWithStats(green); green = np.isin(l, [k for k in range(1, n) if st[k, 4] > 40])
    return m * (1 - blur((green).astype(np.float32), .6))
def temples(g):
    for where, (x, y, w, h) in BOX.items():
        m = temple(where, g)
        for v, name in zip('rb', 'br' if where == 'far' else 'rb'): save(f'{where}-{name}', np.dstack([g[v][y + T:y + T + h, x:x + w].astype(np.float32), m * 255]), 90)
        # the jungle behind: undergrowth from elsewhere on the board, darker lower down where the ground is bare
        a, b = (g['b'][T + k:T + k + h, 0:195].astype(np.float32) for k in ((1090, 800) if where == 'far' else (840, 1120))); r = np.linspace(0, 1, 60, dtype=np.float32)[None, :, None]; s = np.concatenate([a[:, ::-1][:, :135], a[:, ::-1][:, 135:] * (1 - r) + b[:, :60] * r, b[:, 60:]], 1)[:, :w] * .8; yy, xx = np.mgrid[:h, :w].astype(np.float32); wide = blur(cv2.dilate(m, np.ones((9, 9))), 2.5)
        soil = np.clip((yy / h - .5 + (noise(h, w, 24, 3) - .5) * .16) / .1, 0, 1)[..., None]; dirt = np.float32([56, 66, 104]) * (.8 + noise(h, w, 9, 4)[..., None] * .4); save(f'bare-{where}', np.dstack([s * (1 - soil) + dirt * soil, np.clip(wide, 0, 1) * 255]), 82)
SRC = 'tools/render/lavawin/'
def cutout(name):
    """A supplied picture without its green: colour, and how much of it shows."""
    i = cv2.imread(SRC + name + '.webp').astype(np.float32); B, G, R = i[..., 0], i[..., 1], i[..., 2]; e = G - np.maximum(R, B); a = 1 - np.clip((e - 12) / 90, 0, 1); i[..., 1] = np.minimum(G, np.maximum(R, B) * np.where(e > 0, .8, 1)); a = np.clip((a - .15) / .85, 0, 1)
    solid = (a > .5).astype(np.uint8); return i, a, solid
def parts(solid, least=60):
    n, l, st, c = cv2.connectedComponentsWithStats(solid); return l, sorted([(int(st[k, 4]), k, tuple(int(q) for q in st[k, :4])) for k in range(1, n) if st[k, 4] >= least], reverse=True)
def only(a, l, k):  # one piece with its soft edge
    return a * blur(cv2.dilate((l == k).astype(np.uint8), np.ones((5, 5))).astype(np.float32), .7)
def pick(i, a, k):  # smaller, with clean edges
    q = np.dstack([i * a[..., None], a * 255]); q = cv2.resize(q, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); q[..., :3] /= np.maximum(q[..., 3:], 1) / 255; return q
def molten(i, s=.84, v=.84):
    h = cv2.cvtColor(i / 255, cv2.COLOR_BGR2HSV); m = ((h[..., 0] < 54) & (h[..., 1] > s) & (h[..., 2] > v)).astype(np.uint8); return cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3)))
def reel(i, a, m, vx, vy, k, N=8, wob=None):
    """N pictures in which what is lava (m) moves by vx, vy each time round: two copies on the way, one fading in as the other fades out.
    The lava is first painted on beneath the rocks, so that they leave no ghosts."""
    h, w = a.shape; yy, xx = np.mgrid[:h, :w].astype(np.float32); s = .5; sm = cv2.resize(i, None, fx=s, fy=s, interpolation=cv2.INTER_AREA).clip(0, 255).astype(np.uint8); hole = 1 - cv2.resize(cv2.erode(m, np.ones((3, 3))), (sm.shape[1], sm.shape[0]), interpolation=cv2.INTER_AREA)
    near = cv2.dilate(m, np.ones((61, 61))); near = cv2.resize(near, (sm.shape[1], sm.shape[0]), interpolation=cv2.INTER_NEAREST); full = cv2.inpaint(sm, ((hole > 0) & (near > 0)).astype(np.uint8), 4, cv2.INPAINT_TELEA); full = cv2.resize(full, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32)
    inside = blur(cv2.erode(m, np.ones((3, 3))).astype(np.float32), 1.4)[..., None]; src = i * inside + full * (1 - inside); f = blur(cv2.erode(m, np.ones((5, 5))).astype(np.float32), 2.2)[..., None]; out = []
    for n in range(N):
        t = n / N; o = 0
        for p in (t, (t + .5) % 1): o = o + (1 - abs(2 * p - 1)) * cv2.remap(src, xx - vx * (p - .5), yy - vy * (p - .5), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        q, b = i * (1 - f) + o * f, a
        if wob is not None: dx, dy = wob(xx, yy, t * 6.28319); q, b = (cv2.remap(z, xx + dx, yy + dy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE) for z in (q, a))
        out.append(pick(q.clip(0, 255), b.clip(0, 1), k))
    return np.concatenate(out, 1)
def erupt():
    i, a, solid = cutout('eruption'); l, P = parts(solid); a0 = only(a, l, P[0][1]); h, w = a.shape; yy, xx = np.mgrid[:h, :w].astype(np.float32)
    # it comes out of the crater: narrower and narrower towards its foot, and without its puddle
    t = np.clip((yy - 820) / 440, 0, 1); t = t * t * (3 - 2 * t); sx = 556 + (xx - 556) / (1 - .56 * t); I, A = (cv2.remap(q, sx, yy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT) for q in (i, a0 * (1 - np.clip((yy - 1240) / 44, 0, 1)))); I, A = I[:1290], A[:1290].clip(0, 1); y1, x1 = yy[:1290], xx[:1290]
    save('erupt', reel(I, A, molten(I, .8, .8), (x1 - 556) / 420 * 34, np.full_like(y1, -92), .36, 8, lambda x, y, t: (5 * np.sin(y / 74 + t) * np.clip((1180 - y) / 500, 0, 1), 6 * np.sin(x / 90 + y / 130 + t) * np.clip((1180 - y) / 500, 0, 1))), 84)
    # what flies loose: six rocks, then six drops, each in the middle of a square
    dark = lambda k: np.median(i[l == k].max(1)); rest = [p for p in P[1:] if p[0] > 330]; rocks, drops = [p for p in rest if dark(p[1]) < 150][:8], [p for p in rest if dark(p[1]) >= 200]; rocks = [p for p in rocks if p[2][2] < 150][:6]; cells = []
    for _, k, (x, y, W, H) in rocks + drops[:6]:
        N = max(W, H) + 12; c = np.zeros((N, N, 4), np.float32); m = only(a, l, k); X, Y = (N - W) // 2, (N - H) // 2; c[Y:Y + H, X:X + W] = np.dstack([i, m * 255])[y:y + H, x:x + W]; c[..., :3] *= c[..., 3:] / 255; c = cv2.resize(c, (112, 112), interpolation=cv2.INTER_AREA if N > 112 else cv2.INTER_CUBIC); c[..., :3] /= np.maximum(c[..., 3:], 1) / 255; cells.append(c)
    print('rocks', len(rocks), 'drops', len(cells) - len(rocks)); save('drops', np.concatenate(cells, 1), 90)
FALL = [(20, 645), (672, 1322), (1366, 1994)]  # where each stage stands in the picture
def fall(n):
    i, a, solid = cutout('temple'); k = i.shape[1] / 2000; x0, x1 = (round(v * k) for v in FALL[n]); i, a = i[:, x0:x1], a[:, x0:x1]; h, w = a.shape; yy, xx = np.mgrid[:h, :w].astype(np.float32); m = molten(i, .86, .86); pool = np.clip((yy / h - (.66, .5, .5)[n]) / .1, 0, 1); u = (xx - w * .5) / w
    hsv = cv2.cvtColor(i / 255, cv2.COLOR_BGR2HSV); blue = blur(((hsv[..., 0] > 175) & (hsv[..., 0] < 250) & (hsv[..., 1] > .3)).astype(np.float32), .6)[..., None]; r = hsv.copy(); r[..., 0] = 356; r[..., 1] = np.clip(r[..., 1] * 1.0, 0, .92); r[..., 2] = np.clip(r[..., 2] * .98, 0, 1); red = i * (1 - blue) + cv2.cvtColor(r, cv2.COLOR_HSV2BGR) * 255 * blue
    if n == 0:  # four blocks broken off it: two of gold, a beam, a stair
        for v, q in (('b', i), ('r', red)):
            cells = []
            for P in ([(133,308),(205,305),(213,345),(205,415),(165,428),(113,400),(118,345)], [(228,238),(275,237),(262,310),(232,362),(212,345)], [(455,312),(520,308),(543,395),(540,432),(470,438),(450,350)], [(303,330),(385,330),(386,372),(310,375)]):
                P = (np.float32(P) - (x0 / k, 0)) * k; c = np.zeros((h, w), np.uint8); cv2.fillPoly(c, [P.astype(np.int32)], 255, cv2.LINE_AA); g = np.dstack([q, c]); line = cv2.morphologyEx(c, cv2.MORPH_GRADIENT, np.ones((3, 3)))[..., None] / 255; g[..., :3] = g[..., :3] * (1 - line * .7) + np.float32([24, 40, 74]) * line * .7
                e = ((P.min(0) + P.max(0)) / 2).astype(int); R = 78; cells.append(cv2.resize(np.pad(g, ((R, R), (R, R), (0, 0)))[e[1]:e[1] + 2 * R, e[0]:e[0] + 2 * R], (112, 112), interpolation=cv2.INTER_AREA))
            save(f'bits-{v}', np.concatenate(cells, 1), 90)
    for v, q in (('b', i), ('r', red)): save(f'fall{n + 1}-{v}', reel(q, a, m, u * 80 * pool, 34 * (1 - pool) + 20 * pool, .56 / k, 6), 84)
RIM = (990, 890, 280, 190)  # the crater's near edge, on the board
def rim():
    x, y, w, h = RIM; k = 2; b = cv2.imread('assets/boards/lava2d-b.webp')[y:y + h, x:x + w]; b = cv2.resize(b, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); m = np.zeros(b.shape[:2], np.uint8)
    for P in ([(1062,1070),(1085,1040),(1098,1003),(1120,982),(1138,966),(1160,962),(1181,966),(1184,961),(1200,957),(1217,963),(1200,938),(1206,908),(1226,922),(1242,942),(1254,990),(1258,1070)], [(996,1003),(1026,958),(1050,952),(1052,930),(1078,901),(1096,900),(1128,922),(1127,942),(1102,985),(1086,1010),(1060,1038),(1010,1072)]): cv2.fillPoly(m, [((np.float32(P) - (x, y)) * k).astype(np.int32)], 1)
    f = b.astype(np.float32); rock = ((f[..., 2] < 196) | (f[..., 1] > f[..., 2] * .8)).astype(np.uint8) & m; rock = cv2.morphologyEx(cv2.morphologyEx(rock, cv2.MORPH_OPEN, np.ones((5, 5))), cv2.MORPH_CLOSE, np.ones((9, 9))); a = blur(rock.astype(np.float32), 1.2)
    yy, xx = np.mgrid[:h * k, :w * k].astype(np.float32); a = a * np.clip((h * k - 4 - yy) / 60, 0, 1) * np.clip((xx - 10) / 60, 0, 1) * np.clip((w * k - 24 - xx) / 24, 0, 1)
    save('rim', np.concatenate([np.dstack([f, a * 255]), np.dstack([np.full_like(f, (57, 25, 12)), a * 255])], 1), 92)
def pool():
    i, a, solid = cutout('pool'); l, P = parts(solid); a = only(a, l, P[0][1]); i, a = i[176:848, 20:1518], a[176:848, 20:1518]; h, w = a.shape; yy, xx = np.mgrid[:h, :w].astype(np.float32); X, Y = (xx - 750) / 625, (yy - 330) / 262; d = np.hypot(X, Y)
    m = molten(i, .8, .8); turn = np.clip(1.15 - d, 0, 1); save('pool', reel(i, a, m, -Y * 70 * turn + 14 * np.sin(yy / 60), X * 44 * turn + 10 * np.sin(xx / 80), .36, 8), 84)
    rock = cv2.morphologyEx(((i.max(2) < 172) & (a > .5)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 7))); n, L = cv2.connectedComponents(rock); out = d > 1; keep = np.zeros_like(rock)
    for k in range(1, n):
        q = L == k
        if (q & out & (yy > 330)).sum() > .3 * q.sum(): keep |= q.astype(np.uint8)
    near = np.maximum(blur((out & (yy > 330)).astype(np.float32), 1.5), blur(cv2.dilate(keep, np.ones((5, 5))).astype(np.float32), 1.2)) * np.clip((yy - 300) / 50, 0, 1); save('lip', pick(i, a * near, .5), 88)
def pieces():
    i, a, solid = cutout('pieces'); l, P = parts(solid, 300); mid = lambda p: (p[2][0] + p[2][2] / 2, p[2][1] + p[2][3] / 2)
    def grab(x, y, W, H, k): return pick(i[y:y + H, x:x + W], a[y:y + H, x:x + W], k)
    big = sorted([p for p in P if p[0] > 20000], key=lambda p: (round(mid(p)[1] / 330), mid(p)[0])); print([p[2] for p in big]); cells = []
    for _, k, (x, y, W, H) in big[:3]:
        N = max(W, H) + 8; c = np.zeros((N, N, 4), np.float32); X, Y = (N - W) // 2, (N - H) // 2; c[Y:Y + H, X:X + W] = np.dstack([i, only(a, l, k) * 255])[y:y + H, x:x + W]; c = pick(c[..., :3], c[..., 3] / 255, 240 / N)[:240, :240]; cells.append(c)
    save('boulders', np.concatenate(cells, 1), 90)
    cells = [cv2.resize(np.dstack([i, a * 255])[375:700, x:x + 520], (416, 260), interpolation=cv2.INTER_AREA) for x in (14, 508)]; save('splash', np.concatenate(cells, 1), 90)
    save('smoke', grab(1020, 366, 500, 366, .8), 88)
def job(n):
    if isinstance(n, tuple): return globals()[n[0]](n[1])
    if n != 'temples': return globals()[n]()
    g, keep = {}, sys.argv[2] if len(sys.argv) > 2 else ''
    for v in 'rb': f = f'{keep}/g_{v}.npy'; g[v] = np.load(f) if keep and os.path.exists(f) else J.ground(sys.argv[1], v)
    temples(g)
if __name__ == '__main__':
    with Pool(4) as p: p.map(job, ('erupt', 'rim', 'pool', 'temples', 'pieces', ('fall', 0), ('fall', 1), ('fall', 2)), 1)
