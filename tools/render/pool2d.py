"""Kiddie Pool's 2D boards (pool2d-*.webp) and their layout, from the one supplied picture (Red's end near).
  python3 tools/render/pool2d.py [folder for previews]        (the picture: tools/render/pool/board.webp)
The pool is the same from both ends, so Blue's view is the picture with the rafts' red and blue swapped. To give the toys
room, the pool is a little wider and longer than in the picture: every raft and ring is moved whole (AT -> TO) and only
the splash paths and the water between them stretch. The picture stops at the pool's rim: the rim, the stone patio and
the palms are carried on around it, half as wide again as the board needs (WIDE in js/board.js)."""
import sys, json, cv2, numpy as np
from multiprocessing import Pool
sys.path.insert(0, 'tools/render')
import shrink
K, Y0 = 1.25, -65.0  # picture pixel -> board
TOP, BOT, LAP, SIDE = 500, 1000, 40, 200
W, H = 1600 + 2 * SIDE, TOP + 1600 + BOT
X0 = 105 + SIDE  # (on the canvas)
# where the middle of each ring and raft's seat is in the picture, and where it goes
AT = dict(HB1=(295,170), a=(559,180), HB2=(829,170), b=(274,349), c=(553,354), d=(836,344), e=(258,528), g=(851,519), f=(553,612), h=(245,714), i=(878,706), j=(221,930), k=(552,926), l=(888,926), m=(549,1189), HR1=(195,1202), HR2=(921,1202))
GO = dict(HB1=246, a=557, HB2=866, b=213, c=556, d=888, e=200, g=906, f=556, h=185, i=932, j=158, k=556, l=954, m=555, HR1=120, HR2=990)
PATHS = 'a-c a-d a-HB2 HB1-c b-c c-d b-e b-f c-f d-g g-f e-h m-k m-j m-HR1 HR2-k l-k k-j l-i l-f k-f j-h h-f i-g'.split()
wide = lambda x: (x - 556) * .11      # how far everything else moves
long = lambda y: -28 + (y - 180) * .087
L, R, T, B = 0 + wide(0), 1117 + wide(1117), long(0), 1409 + long(1409)  # the stretched picture's edges
TO = {n: (GO[n], y + long(y)) for n, (x, y) in AT.items()}
mv = lambda p: [(x + wide(x), y + long(y)) for x, y in p]
# the pool's rim (it leaves the picture for a while on the right)
RIM = [(550,41),(735,47),(882,56),(941,66),(1000,92),(1042,135),(1070,194),(1100,282),(1114,390),(1124,480),(1132,600),(1138,720),(1139,830),(1133,930),(1124,1010),(1112,1065),(1100,1120),(1082,1208),(1059,1284),(1000,1325),(940,1345),(882,1352),(550,1352),(160,1351),(120,1344),(80,1330),(41,1308),(32,1237),(28,1180),(30,1130),(27,1050),(17,1000),(4,900),(1,800),(6,700),(12,600),(24,470),(34,400),(48,300),(65,235),(118,118),(194,70),(282,53),(370,45)]
# palm leaves cut out of the picture: outline, foot, tip
LEAVES = [([(-2,330),(20,326),(50,326),(78,340),(97,372),(70,366),(45,358),(20,360),(-2,362)], (0,346), (96,371)),
          ([(-2,364),(22,362),(48,384),(66,412),(70,436),(64,454),(46,440),(22,412),(-2,396)], (0,372), (64,452))]
# where the picture's own rim stones meet its upper and lower edge
JOINTS = [282, 371, 465, 559, 658, 755, 847, 935], [135, 242, 350, 450, 659, 759, 875, 994]
RAFTS = [(295,180), (829,180), (195,1210), (920,1210)]
to = lambda p: np.float32([[x * K + X0, y * K + Y0 + TOP] for x, y in p])
FIELD = {}
def stretch(i):
    """The picture (or a mask drawn on it) with its bases moved, at the board's scale; its edges stay straight."""
    if not FIELD: FIELD["at"] = field(*i.shape[:2])
    return np.clip(cv2.remap(i.astype(np.float32), *FIELD["at"], cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), 0, 255)
def field(h, w):
    yy, xx = np.mgrid[:h, :w].astype(np.float32); free = np.dstack([wide(xx), long(yy)]).astype(np.float32); want = free.copy(); held = np.zeros((h, w), bool)
    def hold(m, d): want[m] = d; held[m] = True
    for e in PATHS:
        a, b = e.split('-'); p, q = np.float32(AT[a]), np.float32(AT[b]); u = q - p; n = np.hypot(*u); u /= n; s = (xx - p[0]) * u[0] + (yy - p[1]) * u[1]; side = np.abs((yy - p[1]) * u[0] - (xx - p[0]) * u[1])
        ra, rb = 58, 58; m = (side < 14) & (s > 0) & (s < n); t = np.clip((s - ra) / (n - ra - rb), 0, 1)[..., None]; da, db = np.float32(TO[a]) - p, np.float32(TO[b]) - q; v = da + (db - da) * t; want[m] = v[m]; held |= m
    def blob(poly, d): m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32(poly)], 1); hold(m > 0, d)
    oval = lambda x, y, a, b: [(x + a * np.cos(t), y + b * np.sin(t)) for t in np.linspace(0, 6.28, 48)]
    aff = lambda x, y: (wide(x), long(y))
    # loose things: whole, too
    blob([(0,0),(110,0),(152,55),(152,105),(155,215),(120,225),(75,255),(0,200)], (wide(0), long(100)))
    blob(oval(196, 243, 17, 27), (TO['HB1'][0] - 295, TO['HB1'][1] - 170)); blob(oval(172, 466, 17, 28), (-62, -8)); blob(oval(78.5, 546, 47, 47), (-52, 0)); blob(oval(1017, 251, 42, 45), (52, -26)); blob(oval(1051, 526, 49, 49), (56, 2))
    blob([(1000,35),(1060,28),(1117,60),(1117,200),(1040,200),(1000,165)], (wide(1117), long(110)))
    blob([(0,302),(45,302),(99,368),(72,455),(0,410)], (wide(0), long(370))); blob([(1117,1120),(1084,1122),(1044,1268),(1078,1340),(1117,1330)], (wide(1117), long(1225)))
    blob([(491,1348),(619,1348),(619,1408),(491,1408)], aff(555, 1409))
    for n, (x, y) in AT.items():
        d = (TO[n][0] - x, TO[n][1] - y); hq = len(n) > 1; far = n[:2] == 'HB'; k = 57 + (y - 180) * .0155
        if hq: blob(oval(x, y + 8, 91, 74) if far else oval(x, y + 9, 111, 94), d)
        else: blob(oval(x, y + 3, k + 6, (k + 4) * .86) if n not in 'defij' else [(x - k - 9, y - k), (x + k + 9, y - k), (x + k + 9, y + k + 14), (x - k - 9, y + k + 14)], d)
        if n in ('HB1', 'HR2'): blob([(x - 48, y + 50), (x + 48, y + 50), (x + 48, y + (90 if far else 142)), (x - 48, y + (90 if far else 142))], d)
    # in between, the shift changes as evenly as it can
    q = 4; hh, ww = h // q, w // q; m = cv2.resize(held.astype(np.uint8), (ww, hh), interpolation=cv2.INTER_NEAREST) > 0; fix = cv2.resize(np.where(held[..., None], want - free, 0), (ww, hh), interpolation=cv2.INTER_NEAREST); m[[0, -1]] = m[:, [0, -1]] = True; fix[[0, -1], :, 1] = 0; fix[:, [0, -1], 0] = 0
    v = fix.copy(); ker = np.float32([[0, .25, 0], [.25, 0, .25], [0, .25, 0]])
    for _ in range(4000): v = cv2.filter2D(v, -1, ker, borderType=cv2.BORDER_REPLICATE); v[m] = fix[m]
    v = cv2.resize(v, (w, h), interpolation=cv2.INTER_CUBIC); near = cv2.GaussianBlur(np.where(held[..., None], want - free, v), (0, 0), 2.); d = free + near
    ny, nx = np.mgrid[:int((B - T) * K), :int((R - L) * K)].astype(np.float32); nx = nx / K + L; ny = ny / K + T; ox, oy = nx.copy(), ny.copy()
    for _ in range(25): g = cv2.remap(d, ox, oy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); ox, oy = nx - g[..., 0], ny - g[..., 1]
    return ox, oy
def spline(p, n=24):
    p = np.array(p, float); o = []
    for i in range(len(p)):
        a, b, c, d = (p[(i + j) % len(p)] for j in (-1, 0, 1, 2)); t = np.linspace(0, 1, n, endpoint=False)[:, None]
        o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(o)
def cloud(rng, size):
    n = rng.random((H // size + 3, W // size + 3)).astype(np.float32); return cv2.resize(n, (W, H), interpolation=cv2.INTER_CUBIC) - .5
def swap(i):
    """The rafts' red for blue and blue for red; nothing else in the picture changes."""
    h = cv2.cvtColor(i.astype(np.float32) / 255, cv2.COLOR_BGR2HSV); hh, s, v = h[..., 0], h[..., 1], h[..., 2]; m = np.zeros(i.shape[:2], np.float32); o = h.copy()
    for k, (x, y) in enumerate(RAFTS):
        far = k < 2; r = (86, 68) if far else (104, 88); e = np.zeros(i.shape[:2], np.uint8); cv2.ellipse(e, (x, y), r, 0, 0, 360, 255, -1); e = e > 0
        if far:
            seat = np.zeros(i.shape[:2], np.uint8); cv2.ellipse(seat, (x, y - 8), (54, 45), 0, 0, 360, 255, -1); cv2.ellipse(seat, (x, y - 2), (74, 56), 0, 0, 360, 255, -1); c = e & (hh > 203) & (hh < 235) & (s > .28) | (seat > 0) & (hh > 175) & (hh < 240) & (s > .12)
        else: c = e & ((hh < 18) | (hh > 335)) & (s > .2) & (v > .3)
        c = c.copy(); c &= ~((s < .42) & (hh > 18) & (hh < 60)); d = (hh + 180) % 360 - 180
        o[..., 0] = np.where(c, 356 + (hh - 215) * .25 if far else 217 + d * .35, o[..., 0]) % 360
        o[..., 1] = np.where(c, np.clip(s * (.88 if far else 1.1), 0, 1), o[..., 1]); m = np.maximum(m, c.astype(np.float32))
    n = np.clip(cv2.cvtColor(o, cv2.COLOR_HSV2BGR) * 255, 0, 255); m = cv2.GaussianBlur(m, (0, 0), .6)[..., None]; return (i * (1 - m) + n * m).astype(np.uint8)
def over(o, rgb, a, shadow=0., at=(9, 14), soft=9):
    if shadow: s = cv2.GaussianBlur(cv2.warpAffine(a, np.float32([[1, 0, at[0]], [0, 1, at[1]]]), a.shape[::-1]), (0, 0), soft)[..., None] * shadow; o *= 1 - s * np.float32([.75, .85, 1])
    o[:] = o * (1 - a[..., None]) + rgb * a[..., None]
def cut(i, poly, grow=1.):
    m = np.zeros(i.shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(poly)], 255, cv2.LINE_AA); return cv2.GaussianBlur(m, (0, 0), grow).astype(np.float32) / 255
def palm(o, leaf, x, y, size, seed, n=11, rings=(0, 1, 2)):
    """A palm's crown seen from above: the picture's own leaves, laid around x, y (picture places)."""
    rng = np.random.default_rng(seed); c = to([(x, y)])[0]; turn = rng.uniform(0, 360); r = int(size * 1.2 + 40)  # (drawn in a window of its own)
    x0, y0 = (max(0, int(v) - r) for v in c); o = o[y0:int(c[1]) + r, x0:int(c[0]) + r]; c = c - (x0, y0); box = o.shape[1::-1]
    for ring, (many, k, lit) in enumerate(((n, 1., .74), (n - 3, .82, .9), (n - 5, .58, 1.06))):
        for q in rng.permutation(many):
            rgb, a, foot, tip = leaf[rng.integers(2)]; A = np.deg2rad(turn + ring * 17 + q * 360 / many + rng.uniform(-9, 9)); L = np.hypot(*(tip - foot)); z = size * k * rng.uniform(.9, 1.1) / L; f = -1 if rng.random() < .5 else 1
            b = np.arctan2(tip[1] - foot[1], tip[0] - foot[0]); ca, sa = np.cos(A), np.sin(A); cb, sb = np.cos(-b), np.sin(-b)
            R = np.array([[ca, -sa], [sa, ca]]) @ np.diag([1, f]) @ np.array([[cb, -sb], [sb, cb]]) * z; R[1] *= .86; t = c - R @ foot; M = np.float32(np.c_[R, t])
            g = cv2.warpAffine(rgb, M, box, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); al = np.clip(cv2.warpAffine(a, M, box, flags=cv2.INTER_LINEAR), 0, 1)
            shade = rng.uniform(.94, 1.05)
            if ring in rings: over(o, np.clip(g * lit * shade, 0, 255), al, .38, (7, 11), 6)
def leaves(i):
    f = i.astype(np.float32)
    leaf = []; hsv = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); green = cv2.GaussianBlur(((hsv[..., 0] > 28) & (hsv[..., 0] < 80) & (hsv[..., 1] > 90)).astype(np.float32), (0, 0), .8)
    for poly, foot, tip in LEAVES:  # their edges take the leaf's own green, not the water's blue
        m = (cut(i, poly, .5) * green > .9).astype(np.float32); m = cv2.erode(m, np.ones((3, 3))); near = cv2.GaussianBlur(f * m[..., None], (0, 0), 2.5) / np.maximum(cv2.GaussianBlur(m, (0, 0), 2.5), 1e-3)[..., None]
        leaf.append((f * m[..., None] + near * (1 - m[..., None]), np.clip(cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3))), (0, 0), .7), 0, 1), np.float32(foot), np.float32(tip)))
    return leaf
def ground(i, skip=(), hide=None):
    rng = np.random.default_rng(7); f = i.astype(np.float32); yy, xx = np.mgrid[:H, :W].astype(np.float32); rim = to(mv(spline(RIM)))
    pool = np.zeros((H, W), np.uint8); cv2.fillPoly(pool, [np.int32(rim * 16)], 255, cv2.LINE_AA, 4)
    # patio: broad sandstone slabs, each a little different
    px, py = 188., 150.; row = np.floor((yy - 60) / py); sx = xx + (row % 2) * px / 2 + 40; col = np.floor(sx / px); u, v = np.minimum(sx % px, px - sx % px), np.minimum((yy - 60) % py, py - (yy - 60) % py)
    tone = rng.uniform(-1, 1, (64, 32)).astype(np.float32)[row.astype(int) % 64, col.astype(int) % 32]; e = np.minimum(u, v)
    o = np.float32([166, 198, 226]) * (1 + .028 * tone + .05 * cloud(rng, 90) + .035 * cloud(rng, 22))[..., None]
    lit = np.where((sx % px < 9) | ((yy - 60) % py < 9), .07, -.05) * np.clip((9 - e) / 5, 0, 1); o *= (1 + lit)[..., None]; o *= (1 - .27 * np.clip(2.6 - e, 0, 1))[..., None]
    # rim stones, as in the picture
    away = cv2.distanceTransform(255 - (pool > 127).astype(np.uint8) * 255, cv2.DIST_L2, 5); brim = 74.
    sm = lambda v: cv2.GaussianBlur(np.r_[v, v, v][:, None].astype(np.float32), (1, 0), sigmaX=.1, sigmaY=30)[len(v):2 * len(v), 0]; soft = np.c_[sm(rim[:, 0]), sm(rim[:, 1])]
    edge = np.r_[soft, soft[:1]]; run = np.r_[0, np.cumsum(np.hypot(*np.diff(edge, axis=0).T))]; band = (away > 0) & (away < brim + 30); q = np.c_[xx[band], yy[band]]; s = np.zeros(len(q), np.float32)
    for a in range(0, len(q), 20000): D = ((q[a:a + 20000, None] - soft[None, ::2]) ** 2).sum(-1); s[a:a + 20000] = run[:-1][::2][D.argmin(1)]
    arc = np.zeros((H, W), np.float32); arc[band] = s; arc = np.where(band, arc, 0); size = run[-1] / round(run[-1] / 108); j = arc % size; j = cv2.GaussianBlur(np.minimum(j, size - j), (0, 0), 1.6)
    y1, y2 = Y0 + TOP + T * K, Y0 + TOP + B * K  # above and below the picture the stones are its own, carried on
    for part, at in ((yy < y1 + 8, JOINTS[0]), (yy > y2 - 8, JOINTS[1])): at = np.float32([x + wide(x) for x in at]) * K + X0; part = part & (xx > at[0] - 60) & (xx < at[-1] + 60); j = np.where(part, np.abs(xx[..., None] - at).min(-1), j); arc = np.where(part, 0, arc)
    c = np.float32([172, 203, 232]) * (1 + .03 * rng.uniform(-1, 1, 200).astype(np.float32)[(arc / size).astype(int) % 200] + .05 * cloud(rng, 60))[..., None]
    c *= (1 - .22 * np.clip(3.2 - j, 0, 1) + .05 * np.clip((9 - np.abs(j - 7)) / 9, 0, 1))[..., None]; c *= (1 - .16 * np.clip(1 - away / 7, 0, 1) - .1 * np.clip((away - brim + 9) / 9, 0, 1))[..., None]
    o *= (1 - .34 * np.exp(-np.maximum(away - brim, 0) / 11))[..., None]; a = np.clip(brim - away, 0, 1)[..., None]; o = o * (1 - a) + c * a
    # the picture, its last column of water carried on to the rim
    M = np.float32([[1, 0, L * K + X0], [0, 1, T * K + Y0 + TOP]]); pic = cv2.warpAffine(stretch(i), M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    out = np.clip((xx - (R * K + X0)) / 26, 0, 1); deep = cv2.GaussianBlur(pic, (1, 0), sigmaX=.1, sigmaY=5) * (1 - out[..., None] * np.float32([.12, .22, .3])); a = (pool / 255.)[..., None]; o = o * (1 - a) + deep * a
    leaf = leaves(i)
    for x, y, z, k in ((-34,172,92,21),(12,-22,80,23),(1015,-34,85,24),(1150,72,105,22),(-22,352,118,1),(-30,1392,150,2),(1140,1205,120,3),(1092,1432,150,4),(200,-40,120,5),(1105,-36,135,6),(-60,-190,190,7),(1150,-215,200,8),(560,-330,150,17),
                       (-190,560,150,25),(-185,960,160,26),(1290,420,150,27),(1310,860,160,28),(-215,130,150,29),(1300,40,140,30),(-200,1330,150,31),(1310,1290,150,32),(-215,-330,170,33),(1330,-390,170,34),
                       (-110,1640,190,9),(1230,1700,200,10),(-120,1930,200,11),(1225,1980,190,12),(330,2050,170,18),(800,2080,170,19)): x, y = mv([(x, min(y, 1409))])[0][0], y + long(np.clip(y, 0, 1409)); k in skip or palm(o, leaf, x, y, z, k)
    inside = np.minimum(np.minimum(xx - L * K - X0, R * K + X0 - 1 - xx), np.minimum(yy - y1, y2 - 1 - yy)); a = np.clip(inside / 7, 0, 1)[..., None]; a = a * a * (3 - 2 * a)
    if hide is not None: a = a * (1 - np.clip(cv2.warpAffine(stretch(hide * 255.), M, (W, H)) / 255, 0, 1) * (1 - pool / 255.))[..., None]  # (behind the picture's own leaves: rim stones)
    o = o * (1 - a) + pic * a
    # the parasol, whole again: its cut-off side is the other side turned over, its crown is rounded off above
    dome = [(57,-3),(95,3),(124,18),(141,38),(149,60),(147,78),(136,99),(126,102),(113,110),(100,114),(80,117),(57,118)]; flip = np.float32([[-K, 0, (114 + wide(0)) * K + X0], [0, K, (long(100)) * K + Y0 + TOP]])
    side = cv2.warpAffine(f, flip, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); ramp = np.clip((L * K + X0 + 24 - xx) / 20, 0, 1); a = cv2.warpAffine(cut(i, dome, .7), flip, (W, H))
    sh = cv2.GaussianBlur(cv2.warpAffine(a, np.float32([[1, 0, -6], [0, 1, 14]]), (W, H)), (0, 0), 9) * np.clip((L * K + X0 - xx) / 12, 0, 1) * (1 - a); o *= 1 - .35 * sh[..., None]; over(o, side, a * ramp)
    t = np.linspace(-.92, .92, 60); ux, uy = wide(0), long(100); arc = to([(57 + ux + 82 * np.sin(q), 72 + uy - 82 * np.cos(q)) for q in t]); top = np.zeros((H, W), np.uint8); cv2.fillPoly(top, [np.int32(np.r_[arc, to([(110 + ux, 8 + uy), (4 + ux, 8 + uy)])] * 16)], 255, cv2.LINE_AA, 4)
    upright = cv2.warpAffine(f, np.float32([[K, 0, ux * K + X0], [0, K, uy * K + Y0 + TOP]]), (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); mid = (57 + ux) * K + X0; both = side * (xx < mid)[..., None] + upright * (xx >= mid)[..., None]; over(o, both, top / 255. * np.clip((uy * K + Y0 + TOP + 12 - yy) / 4, 0, 1))
    # the yellow float at the lower edge, whole again
    flip = np.float32([[K, 0, wide(555) * K + X0], [0, -K, (2 * i.shape[0] - 3 + long(1409)) * K + Y0 + TOP]]); block = [(497,1412),(495,1372),(501,1356),(515,1351),(595,1351),(609,1355),(615,1372),(614,1412)]
    a = cv2.warpAffine(cut(i, block, .7), flip, (W, H)) * np.clip((yy - y2 + 7) / 6, 0, 1); over(o, cv2.warpAffine(f, flip, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), a, .3)
    # poolside things further down, from the picture
    def put(poly, x, y, k, fl=False):
        P = np.float32(poly); cx = P[:, 0].mean(); T = np.float32([[(-k if fl else k) * K, 0, 0], [0, k * K, 0]]); T[:, 2] = to([(x, y)])[0] - T[:, :2] @ np.float32([cx, P[:, 1].max()])
        over(o, cv2.warpAffine(f, T, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), np.clip(cv2.warpAffine(cut(i, poly, .7), T, (W, H)), 0, 1), .4)
    ball = lambda x, y, r: [(x + r * np.cos(t), y + r * np.sin(t)) for t in np.linspace(0, 6.28, 40)]
    put(ball(78.5, 545, 40.5), 60, 1660, 1.15); put(ball(1051, 524.5, 42.5), 1085, 1690, 1.1, True); put(ball(78.5, 545, 40.5), 960, 1990, 1.2, True)
    return np.clip(o * 1.35 - cv2.GaussianBlur(o, (0, 0), 1.2) * .35, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/pool2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 86])
def sign(i):
    # the near raft's sign goes up onto its front edge, clear of the chest; the same spot by the other raft fills its old place
    o = i.astype(np.float32); up = 34; a = cut(i, [(870,1295),(978,1295),(971,1340),(877,1340)], .6); old = cut(i, [(862,1287),(986,1287),(980,1348),(868,1348)], 2.5)[..., None]; a = np.roll(a, -up, 0)[..., None]
    i = (o * (1 - old) + np.roll(o, 726, 1) * old); i = (i * (1 - a) + np.roll(o, -up, 0) * a).astype(np.uint8)
    return i
def view(v):
    i = cv2.imread('tools/render/pool/board.webp'); m = np.zeros(i.shape[:2], np.uint8); m[:12, 838:942] = 255; i = cv2.inpaint(i, m, 4, cv2.INPAINT_TELEA)  # (a yellow sliver at the top)
    i = sign(i)
    g = ground(i if v == 'r' else swap(i)); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, W)) * 255; save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, W)) * 255; save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/pool2d-{v}.webp')
    if len(sys.argv) > 1: cv2.imwrite(sys.argv[1] + f'/pool2d-{v}.png', cv2.resize(g, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
if __name__ == '__main__':
    with Pool(2) as pool: pool.map(view, 'rb')
    shrink.card('assets/boards/pool2d-r.webp')
    at = TO
    twin = dict(HB1='HR2', HB2='HR1', a='m', b='l', c='k', d='j', e='i', g='h', f='f'); twin.update({b: a for a, b in twin.items()})
    # medals between the paths, in the order of the map's regions, seen by Red
    read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
    base = read('js/layout.js')[1]['pool']; pre, flat, post = read('js/layout-flat.js'); X, Y = lambda x: round(x * K + X0 - SIDE, 1), lambda y: round(y * K + Y0, 1)
    coins = json.load(open('tools/render/pool/coins.json')); n = len(coins)
    flat['pool2d'] = {v: {'nodes': {n: [X(at[n if v == 'r' else twin[n]][0]), Y(at[n if v == 'r' else twin[n]][1]), *q[2:4]] for n, q in base[v]['nodes'].items()},
        'medals': [[[X(x), Y(y), q[0][2]] for x, y in c] for c, q in zip(coins if v == 'r' else coins[::-1], base[v]['medals'])]} for v in 'rb'}
    open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
    for v in 'rb': print(v, 'furthest from the 3D map:', max((round(np.hypot(p[0] - base[v]['nodes'][n][0], p[1] - base[v]['nodes'][n][1])), n) for n, p in flat['pool2d'][v]['nodes'].items()))
