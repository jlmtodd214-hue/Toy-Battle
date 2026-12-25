"""Kiddie Pool's 2D boards (pool2d-*.webp) and their layout, from the one supplied picture (Red's end near).
  python3 tools/render/pool2d.py [folder for previews]        (the picture: tools/render/pool/board.webp)
The pool is the same from both ends, so Blue's view is the picture with the rafts' red and blue swapped. The picture
stops at the pool's rim: the rim, the stone patio and the palms are carried on around it."""
import sys, json, cv2, numpy as np
from multiprocessing import Pool
sys.path.insert(0, 'tools/render')
import shrink
K, X0, Y0 = 1.25, 105, -65.0  # picture pixel -> board: as wide as a phone shows, bases as far apart as on the 3D map
TOP, BOT, LAP = 500, 1000, 40
W, H = 1600, TOP + 1600 + BOT
# the pool's rim (it leaves the picture for a while on the right)
RIM = [(550,41),(735,47),(882,56),(941,66),(1000,92),(1042,135),(1070,194),(1100,282),(1114,390),(1124,480),(1132,600),(1138,720),(1139,830),(1133,930),(1124,1010),(1112,1065),(1100,1120),(1082,1208),(1059,1284),(1000,1325),(940,1345),(882,1352),(550,1352),(160,1351),(120,1344),(80,1330),(41,1308),(32,1237),(28,1180),(30,1130),(27,1050),(17,1000),(4,900),(1,800),(6,700),(12,600),(24,470),(34,400),(48,300),(65,235),(118,118),(194,70),(282,53),(370,45)]
# palm leaves cut out of the picture: outline, foot, tip
LEAVES = [([(-2,330),(20,326),(50,326),(78,340),(97,372),(70,366),(45,358),(20,360),(-2,362)], (0,346), (96,371)),
          ([(-2,364),(22,362),(48,384),(66,412),(70,436),(64,454),(46,440),(22,412),(-2,396)], (0,372), (64,452))]
# where the picture's own rim stones meet its upper and lower edge
JOINTS = [282, 371, 465, 559, 658, 755, 847, 935], [135, 242, 350, 450, 659, 759, 875, 994]
RAFTS = [(295,180), (829,180), (195,1210), (920,1210)]
to = lambda p: np.float32([[x * K + X0, y * K + Y0 + TOP] for x, y in p])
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
def palm(o, leaf, x, y, size, seed, n=11):
    """A palm's crown seen from above: the picture's own leaves, laid around x, y (picture places)."""
    rng = np.random.default_rng(seed); c = to([(x, y)])[0]; turn = rng.uniform(0, 360); r = int(size * 1.2 + 40)  # (drawn in a window of its own)
    x0, y0 = (max(0, int(v) - r) for v in c); o = o[y0:int(c[1]) + r, x0:int(c[0]) + r]; c = c - (x0, y0); box = o.shape[1::-1]
    for ring, (many, k, lit) in enumerate(((n, 1., .74), (n - 3, .82, .9), (n - 5, .58, 1.06))):
        for q in rng.permutation(many):
            rgb, a, foot, tip = leaf[rng.integers(2)]; A = np.deg2rad(turn + ring * 17 + q * 360 / many + rng.uniform(-9, 9)); L = np.hypot(*(tip - foot)); z = size * k * rng.uniform(.9, 1.1) / L; f = -1 if rng.random() < .5 else 1
            b = np.arctan2(tip[1] - foot[1], tip[0] - foot[0]); ca, sa = np.cos(A), np.sin(A); cb, sb = np.cos(-b), np.sin(-b)
            R = np.array([[ca, -sa], [sa, ca]]) @ np.diag([1, f]) @ np.array([[cb, -sb], [sb, cb]]) * z; R[1] *= .86; t = c - R @ foot; M = np.float32(np.c_[R, t])
            g = cv2.warpAffine(rgb, M, box, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); al = np.clip(cv2.warpAffine(a, M, box, flags=cv2.INTER_LINEAR), 0, 1)
            over(o, np.clip(g * lit * rng.uniform(.94, 1.05), 0, 255), al, .38, (7, 11), 6)
def ground(i):
    rng = np.random.default_rng(7); f = i.astype(np.float32); yy, xx = np.mgrid[:H, :W].astype(np.float32); rim = to(spline(RIM))
    pool = np.zeros((H, W), np.uint8); cv2.fillPoly(pool, [np.int32(rim * 16)], 255, cv2.LINE_AA, 4)
    # patio: broad sandstone slabs, each a little different
    px, py = 188., 150.; row = np.floor((yy - 60) / py); sx = xx + (row % 2) * px / 2 + 40; col = np.floor(sx / px); u, v = np.minimum(sx % px, px - sx % px), np.minimum((yy - 60) % py, py - (yy - 60) % py)
    tone = rng.uniform(-1, 1, (64, 32)).astype(np.float32)[row.astype(int) % 64, col.astype(int) % 32]; e = np.minimum(u, v)
    o = np.float32([166, 198, 226]) * (1 + .028 * tone + .05 * cloud(rng, 90) + .035 * cloud(rng, 22))[..., None]
    lit = np.where((sx % px < 9) | ((yy - 60) % py < 9), .07, -.05) * np.clip((9 - e) / 5, 0, 1); o *= (1 + lit)[..., None]; o *= (1 - .27 * np.clip(2.6 - e, 0, 1))[..., None]
    # rim stones, as in the picture
    away = cv2.distanceTransform(255 - (pool > 127).astype(np.uint8) * 255, cv2.DIST_L2, 5); wide = 74.
    sm = lambda v: cv2.GaussianBlur(np.r_[v, v, v][:, None].astype(np.float32), (1, 0), sigmaX=.1, sigmaY=30)[len(v):2 * len(v), 0]; soft = np.c_[sm(rim[:, 0]), sm(rim[:, 1])]
    edge = np.r_[soft, soft[:1]]; run = np.r_[0, np.cumsum(np.hypot(*np.diff(edge, axis=0).T))]; band = (away > 0) & (away < wide + 30); q = np.c_[xx[band], yy[band]]; s = np.zeros(len(q), np.float32)
    for a in range(0, len(q), 20000): D = ((q[a:a + 20000, None] - soft[None, ::2]) ** 2).sum(-1); s[a:a + 20000] = run[:-1][::2][D.argmin(1)]
    arc = np.zeros((H, W), np.float32); arc[band] = s; arc = np.where(band, arc, 0); size = run[-1] / round(run[-1] / 108); j = arc % size; j = cv2.GaussianBlur(np.minimum(j, size - j), (0, 0), 1.6)
    y1, y2 = Y0 + TOP, Y0 + TOP + i.shape[0] * K  # above and below the picture the stones are its own, carried on
    for part, at in ((yy < y1 + 8, JOINTS[0]), (yy > y2 - 8, JOINTS[1])): at = np.float32(at) * K + X0; part = part & (xx > at[0] - 60) & (xx < at[-1] + 60); j = np.where(part, np.abs(xx[..., None] - at).min(-1), j); arc = np.where(part, 0, arc)
    c = np.float32([172, 203, 232]) * (1 + .03 * rng.uniform(-1, 1, 200).astype(np.float32)[(arc / size).astype(int) % 200] + .05 * cloud(rng, 60))[..., None]
    c *= (1 - .22 * np.clip(3.2 - j, 0, 1) + .05 * np.clip((9 - np.abs(j - 7)) / 9, 0, 1))[..., None]; c *= (1 - .16 * np.clip(1 - away / 7, 0, 1) - .1 * np.clip((away - wide + 9) / 9, 0, 1))[..., None]
    o *= (1 - .34 * np.exp(-np.maximum(away - wide, 0) / 11))[..., None]; a = np.clip(wide - away, 0, 1)[..., None]; o = o * (1 - a) + c * a
    # the picture, its last column of water carried on to the rim
    M = np.float32([[K, 0, X0], [0, K, Y0 + TOP]]); pic = cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    out = np.clip((xx - (i.shape[1] * K + X0)) / 26, 0, 1); deep = cv2.GaussianBlur(pic, (1, 0), sigmaX=.1, sigmaY=5) * (1 - out[..., None] * np.float32([.12, .22, .3])); a = (pool / 255.)[..., None]; o = o * (1 - a) + deep * a
    leaf = []; hsv = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); green = cv2.GaussianBlur(((hsv[..., 0] > 28) & (hsv[..., 0] < 80) & (hsv[..., 1] > 90)).astype(np.float32), (0, 0), .8)
    for poly, foot, tip in LEAVES:  # their edges take the leaf's own green, not the water's blue
        m = (cut(i, poly, .5) * green > .9).astype(np.float32); m = cv2.erode(m, np.ones((3, 3))); near = cv2.GaussianBlur(f * m[..., None], (0, 0), 2.5) / np.maximum(cv2.GaussianBlur(m, (0, 0), 2.5), 1e-3)[..., None]
        leaf.append((f * m[..., None] + near * (1 - m[..., None]), np.clip(cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3))), (0, 0), .7), 0, 1), np.float32(foot), np.float32(tip)))
    for x, y, z, k in ((-34,172,92,21),(12,-22,80,23),(1015,-34,85,24),(1150,72,105,22),(-22,352,118,1),(-30,1392,150,2),(1140,1205,120,3),(1092,1432,150,4),(200,-40,120,5),(1105,-36,135,6),(-60,-190,190,7),(1150,-215,200,8),(560,-330,150,17),
                       (-50,1640,190,9),(1170,1700,200,10),(-60,1930,200,11),(1165,1980,190,12),(330,2050,170,18),(800,2080,170,19)): palm(o, leaf, x, y, z, k)
    inside = np.minimum(np.minimum(xx - X0, i.shape[1] * K + X0 - 1 - xx), np.minimum(yy - Y0 - TOP, i.shape[0] * K + Y0 + TOP - 1 - yy)); a = np.clip(inside / 7, 0, 1)[..., None]; a = a * a * (3 - 2 * a); o = o * (1 - a) + pic * a
    # the parasol, whole again: its cut-off side is the other side turned over, its crown is rounded off above
    dome = [(57,-3),(95,3),(124,18),(141,38),(149,60),(147,78),(136,99),(126,102),(113,110),(100,114),(80,117),(57,118)]; flip = np.float32([[-K, 0, 114 * K + X0], [0, K, Y0 + TOP]])
    side = cv2.warpAffine(f, flip, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); ramp = np.clip((X0 + 24 - xx) / 20, 0, 1); a = cv2.warpAffine(cut(i, dome, .7), flip, (W, H))
    sh = cv2.GaussianBlur(cv2.warpAffine(a, np.float32([[1, 0, -6], [0, 1, 14]]), (W, H)), (0, 0), 9) * np.clip((X0 - xx) / 12, 0, 1) * (1 - a); o *= 1 - .35 * sh[..., None]; over(o, side, a * ramp)
    t = np.linspace(-.92, .92, 60); arc = to([(57 + 82 * np.sin(q), 72 - 82 * np.cos(q)) for q in t]); top = np.zeros((H, W), np.uint8); cv2.fillPoly(top, [np.int32(np.r_[arc, to([(110, 8), (4, 8)])] * 16)], 255, cv2.LINE_AA, 4)
    both = side * (xx < 57 * K + X0)[..., None] + pic * (xx >= 57 * K + X0)[..., None]; over(o, both, top / 255. * np.clip((Y0 + TOP + 5 - yy) / 4, 0, 1))
    # the yellow float at the lower edge, whole again
    flip = np.float32([[K, 0, X0], [0, -K, (2 * i.shape[0] - 3) * K + Y0 + TOP]]); block = [(497,1412),(495,1372),(501,1356),(515,1351),(595,1351),(609,1355),(615,1372),(614,1412)]
    a = cv2.warpAffine(cut(i, block, .7), flip, (W, H)) * np.clip((yy - y2 + 7) / 6, 0, 1); over(o, cv2.warpAffine(f, flip, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), a, .3)
    # poolside things further down, from the picture
    def put(poly, x, y, k, fl=False):
        P = np.float32(poly); cx = P[:, 0].mean(); T = np.float32([[(-k if fl else k) * K, 0, 0], [0, k * K, 0]]); T[:, 2] = to([(x, y)])[0] - T[:, :2] @ np.float32([cx, P[:, 1].max()])
        over(o, cv2.warpAffine(f, T, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), np.clip(cv2.warpAffine(cut(i, poly, .7), T, (W, H)), 0, 1), .4)
    ball = lambda x, y, r: [(x + r * np.cos(t), y + r * np.sin(t)) for t in np.linspace(0, 6.28, 40)]
    put(ball(78.5, 545, 40.5), 105, 1560, 1.15); put(ball(1051, 524.5, 42.5), 1040, 1590, 1.1, True); put(ball(78.5, 545, 40.5), 960, 1890, 1.2, True)
    return np.clip(o * 1.35 - cv2.GaussianBlur(o, (0, 0), 1.2) * .35, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/pool2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 86])
def view(v):
    i = cv2.imread('tools/render/pool/board.webp'); m = np.zeros(i.shape[:2], np.uint8); m[:12, 838:942] = 255; i = cv2.inpaint(i, m, 4, cv2.INPAINT_TELEA)  # (a yellow sliver at the top)
    g = ground(i if v == 'r' else swap(i)); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, W)) * 255; save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, W)) * 255; save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/pool2d-{v}.webp')
    if len(sys.argv) > 1: cv2.imwrite(sys.argv[1] + f'/pool2d-{v}.png', cv2.resize(g, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
if __name__ == '__main__':
    with Pool(2) as pool: pool.map(view, 'rb')
    shrink.card('assets/boards/pool2d-r.webp')
    # places measured on the picture: the middle of each ring and of each raft's seat
    at = dict(HB1=(295,170), a=(559,180), HB2=(829,170), b=(274,349), c=(553,354), d=(836,344), e=(258,528), g=(851,519), f=(553,612), h=(245,714), i=(878,706), j=(221,930), k=(552,926), l=(888,926), m=(549,1189), HR1=(195,1202), HR2=(921,1202))
    twin = dict(HB1='HR2', HB2='HR1', a='m', b='l', c='k', d='j', e='i', g='h', f='f'); twin.update({b: a for a, b in twin.items()})
    # medals between the paths, in the order of the map's regions, seen by Red
    read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
    base = read('js/layout.js')[1]['pool']; pre, flat, post = read('js/layout-flat.js'); X, Y = lambda x: round(x * K + X0, 1), lambda y: round(y * K + Y0, 1)
    coins = json.load(open('tools/render/pool/coins.json')); n = len(coins)
    flat['pool2d'] = {v: {'nodes': {n: [X(at[n if v == 'r' else twin[n]][0]), Y(at[n if v == 'r' else twin[n]][1]), *q[2:4]] for n, q in base[v]['nodes'].items()},
        'medals': [[[X(x), Y(y), q[0][2]] for x, y in c] for c, q in zip(coins if v == 'r' else coins[::-1], base[v]['medals'])]} for v in 'rb'}
    open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
    for v in 'rb': print(v, 'furthest from the 3D map:', max((round(np.hypot(p[0] - base[v]['nodes'][n][0], p[1] - base[v]['nodes'][n][1])), n) for n, p in flat['pool2d'][v]['nodes'].items()))
