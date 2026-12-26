"""Volcanic Jungle's 2D boards (lava2d-*.webp) and their layout, from the one supplied picture (Blue's end near).
  python3 tools/render/lava2d.py <picture> [folder for previews]
The map is the same from both ends, so Red's view is the picture with the two temples' colours changing places. The
jungle goes on past all four edges, grown from the picture's own palms and bushes."""
import sys, json, cv2, numpy as np
from multiprocessing import Pool
sys.path.insert(0, 'tools/render')
import shrink
from hills2d import soft, lay, TOP, BOT, LAP
K, X0, Y0 = 1.21, 143.0, -5.0  # picture pixel -> board
# crowns of whole palms (outline, its middle, where the trunk goes in), one trunk, and bushes (middle, half width, half height)
CROWNS = dict(A=([(262,1366),(262,1330),(300,1290),(330,1274),(380,1274),(430,1288),(450,1340),(436,1392),(385,1396),(340,1394),(296,1398)], (353,1330)),
    B=([(934,240),(950,205),(985,192),(1030,196),(1068,240),(1068,290),(1040,296),(1016,318),(980,300),(955,284),(938,282)], (1004,232)),
    C=([(845,1360),(850,1300),(890,1284),(960,1288),(1004,1330),(1004,1352),(975,1385),(960,1420),(925,1420),(870,1390)], (918,1340)),
    E=([(694,1352),(700,1318),(745,1296),(800,1302),(834,1340),(828,1372),(812,1412),(780,1396),(740,1398),(724,1375)], (767,1336)),
    H=([(216,1120),(225,1095),(262,1080),(300,1088),(330,1108),(326,1125),(315,1160),(284,1150),(250,1168),(236,1165)], (274,1112)))
TRUNK = [(994,246),(1008,246),(1010,270),(1012,298),(1008,316),(990,308),(982,300),(988,276)]
BUSHES = [(658,1345,46,50), (388,1176,36,40), (214,1066,30,28), (694,582,52,44), (247,748,40,38), (452,980,34,38), (318,1094,30,20), (270,862,36,30), (962,498,40,36), (700,1370,40,34), (345,1160,44,44)]
# palms that sway (lavaflow2d.py): in the picture (middle of the crown, half width, half height), and by number among those set over its edges
SWAY, EDGE = [(353,1330,98,68), (1004,232,70,66), (918,1340,82,84), (767,1336,74,66), (274,1112,60,56), (242,812,50,50), (454,866,54,54), (396,932,60,62), (458,1040,54,54), (734,358,48,48), (788,232,50,46), (812,578,56,52), (650,304,46,44),
        (664,392,44,36), (788,407,48,40), (828,471,48,42), (690,570,54,42), (630,590,30,30), (250,750,36,32), (440,722,44,40), (318,728,44,38), (306,896,50,42), (640,252,38,32), (635,498,40,34)], (0, 6, 9, 11, 12)
RED = [[(846,18),(920,18),(923,66),(844,66)], [(838,68),(930,68),(928,96),(840,96)], [(762,148),(764,120),(822,52),(822,88)], [(946,52),(1004,122),(1004,168),(946,88)], [(866,100),(902,100),(912,222),(842,222)]]
BLUE = [[(4,1110),(258,1110),(258,1345),(4,1345)]]
def swap(i):
    """The far temple's red turns blue and the near one's blue turns red, light and shade as they were."""
    h = cv2.cvtColor(i.astype(np.float32) / 255, cv2.COLOR_BGR2HSV); H, SA, V = h[..., 0], h[..., 1], h[..., 2]; o = h.copy(); d = (H + 180) % 360 - 180; m = np.zeros(H.shape, np.float32)
    inside = lambda polys: np.max([soft(H.shape, p, .5) for p in polys], 0) > .5
    roof = inside([[(852,23),(914,23),(919,29),(919,58),(912,64),(856,64),(849,57),(849,29)]])  # its scratches are nearly orange
    r = roof & (np.abs(d) < 40) | inside(RED) & (np.abs(d + 2) < 14) & (SA > .4); b = inside(BLUE) & (H > 185) & (H < 285) & (SA > .12)
    for k, to in ((r, (212 + np.clip(d, -14, 14) * .5, np.clip(SA * 1.0, 0, 1), np.clip(V * 1.04, 0, 1))), (b, (358 + (np.clip(H, 195, 225) - 212) * .2, np.clip(SA * 1.02, 0, .95), np.clip(V * .98, 0, 1)))):
        k = cv2.morphologyEx(k.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3))) > 0
        for n, q in enumerate(to): o[..., n][k] = q[k]
        m = np.maximum(m, k)
    o[..., 0] %= 360; m = cv2.GaussianBlur(m, (0, 0), .6)[..., None]; return (i * (1 - m) + np.clip(cv2.cvtColor(o, cv2.COLOR_HSV2BGR) * 255, 0, 255) * m).astype(np.uint8)
def grow(i, bare=False):
    """The picture with jungle all round it: the canvas, and where the picture's corner is on it. bare = with undergrowth in place
    of the crowns that sway; then also those crowns: picture, how much of it shows, its middle, where that goes."""
    h, w = i.shape[:2]; f = i.astype(np.float32); q = cv2.cvtColor(f / 255, cv2.COLOR_BGR2HSV); H, SA, V = q[..., 0], q[..., 1], q[..., 2]; rng = np.random.default_rng(5)
    L = int(np.ceil(X0 / K)) + 2; R = int(np.ceil((1600 - X0) / K)) - w + 2; P = int(np.ceil((TOP + Y0) / K)) + 2; D = int(np.ceil((1600 + BOT - Y0) / K)) - h + 2
    def crown(poly):
        m = ((soft((h, w), poly, .5) > .5) & (H > 70) & (H < 124) & (SA > .6) & (V > .36)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3)))
        l, st = cv2.connectedComponentsWithStats(m)[1:3]; m = cv2.morphologyEx((l == 1 + np.argmax(st[1:, 4])).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))); return cv2.GaussianBlur(m.astype(np.float32), (0, 0), .7)
    crowns = {n: (crown(p), c) for n, (p, c) in CROWNS.items()}; trunk = soft((h, w), TRUNK, .7); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); green = cv2.GaussianBlur(((H > 70) & (H < 190)).astype(np.float32), (0, 0), .8)
    wob = cv2.GaussianBlur(rng.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 5); wob /= wob.std()
    bushes = [(green * np.clip((1.02 + wob * .1 - np.hypot((xx - x) / rx, (yy - y) / ry)) / .07, 0, 1) * (np.hypot((xx - x) / rx, (yy - y) / ry) < 1.4), x, y) for x, y, rx, ry in BUSHES]
    o = np.zeros((P + h + D, L + w + R, 3), np.float32) + np.float32([58, 74, 18]); HH, WW = o.shape[:2]
    at = lambda k, fl, cx, cy, x, y: [[-k if fl else k, 0, x + (k if fl else -k) * cx], [0, k, y - k * cy]]
    dark = lambda x, y, rx, ry, a: o.__imul__(1 - a * np.exp(-(((np.arange(WW) - x) / rx) ** 2)[None, :, None] - (((np.arange(HH) - y) / ry) ** 2)[:, None, None]).astype(np.float32)) if a else None
    def bush(x, y, k, dim=1.):
        a, cx, cy = bushes[int(rng.integers(len(bushes)))]; lay(o, f * dim, a, at(k, rng.random() < .5, cx, cy, x, y))
    loose = []
    def palm(x, y, k, n=None, sways=False):                              # x, y = the middle of its crown
        a, (cx, cy) = crowns[n or 'ABCEH'[int(rng.integers(5))]]; fl = rng.random() < .5; s = k * (1 if n else 1)
        patch(x, y + 74 * k, 50 * k, 16 * k); lay(o, f, trunk, at(k * 1.02, fl, 1002, 250, x, y + 12 * k)); loose.append((a, (cx, cy), at(k, fl, cx, cy, x, y))) if sways else lay(o, f, a, at(k, fl, cx, cy, x, y))
    def patch(x, y, rx, ry):                                # the shade a palm stands in
        x0, x1, y0, y1 = max(0, int(x - 2 * rx)), min(WW, int(x + 2 * rx)), max(0, int(y - 2 * ry)), min(HH, int(y + 2 * ry))
        if x0 >= x1 or y0 >= y1: return
        a = np.exp(-((np.arange(x0, x1) - x) / rx)[None] ** 2 - ((np.arange(y0, y1) - y) / ry)[:, None] ** 2)[..., None]; o[y0:y1, x0:x1] *= 1 - .45 * a.astype(np.float32)
    outside = lambda x, y, m: not (L + m < x < L + w - m and P + m < y < P + h - m)
    for y in np.arange(-20, HH + 40, 34):                   # dark undergrowth everywhere
        for x in np.arange(-20, WW + 40, 40):
            if outside(x, y, 60): bush(x + rng.uniform(-14, 14), y + rng.uniform(-12, 12), rng.uniform(.85, 1.15), rng.uniform(.5, .66))
    jobs = []
    for n, y in enumerate(np.arange(-10, HH + 60, 52)):     # rows of bushes, with palms among them, from the back to the front
        for x in np.arange(-30 + (n % 2) * 35, WW + 60, 70):
            X, Y = x + rng.uniform(-14, 14), y + rng.uniform(-14, 14)
            if outside(X, Y, -26): jobs.append((Y + 30, 'bush', X, Y, rng.uniform(.8, 1.1)))
    for n, y in enumerate(np.arange(20, HH + 60, 118)):
        for x in np.arange(20 + (n % 2) * 95, WW + 60, 190):
            X, Y = x + rng.uniform(-26, 26), y + rng.uniform(-20, 20)
            if outside(X, Y, -78): jobs.append((Y + 74, 'palm', X, Y, rng.uniform(.8, 1.0)))
    # the sides are narrow: palms down them by hand
    for x, y, k in ((-52,150,.8),(-58,330,.9),(-50,620,.85),(-60,850,.9),(-54,1130,.85),(w+52,150,.85),(w+60,262,.8),(w+50,455,.8),(w+58,700,.9),(w+46,905,.85),(w+58,1080,.9),(w+54,1210,.8)): jobs.append((P + y + 74, 'palm', L + x, P + y, k))
    jobs.sort(key=lambda j: j[0]); before = [j for j in jobs if j[0] < P + 40]; after = [j for j in jobs if j[0] >= P + 40]
    for _, kind, x, y, k in before: (palm if kind == 'palm' else bush)(x, y, k)
    o[P:P + h, L:L + w] = f
    if bare:
        kept = rng; leaf = ((H > 70) & (H < 126) & (SA > .6) & (V > .34)).astype(np.uint8)
        rng = np.random.default_rng(9)
        for cx, cy, rx, ry in SWAY:
            m = leaf * (np.hypot((xx - cx) / rx, (yy - cy) / ry) < 1.12); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))); l = cv2.connectedComponents(m)[1]
            m = cv2.morphologyEx((l == l[cy - 6:cy + 7, cx - 6:cx + 7].max()).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))); a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), .7); loose.append((a, (cx, cy), [[1, 0, L], [0, 1, P]]))
            was = o.copy()
            for Y in np.arange(cy - ry, cy + ry + 20, 22):
                for X in np.arange(cx - rx, cx + rx + 20, 26): bush(L + X + rng.uniform(-6, 6), P + Y + rng.uniform(-6, 6), rng.uniform(.7, .9), rng.uniform(.52, .72))
            c = np.zeros(o.shape[:2], np.float32); c[P:P + h, L:L + w] = cv2.GaussianBlur(cv2.dilate(m, np.ones((7, 7), np.uint8)).astype(np.float32), (0, 0), 1.2); o[:] = was * (1 - c[..., None]) + o * c[..., None]
        rng = kept
    # what the edges cut through is covered by a whole one, a little larger
    seam = [(y + 74 * k, 'palm', L + x, P + y, k, n, bare and j in EDGE) for j, (x, y, k, n) in enumerate(((62,30,1.0,'A'),(150,-14,.8,'E'),(396,-22,.85,'E'),(788,-20,.8,'E'),(958,-24,.8,'E'),(1050,48,1.0,'B'),(18,247,.95,'B'),(6,540,1.05,'B'),(20,718,1.,'A'),(30,1012,1.05,'B'),(58,1372,1.0,'A'),(1072,366,1.05,'A'),(1080,512,1.05,'B'),(1074,634,.95,'E'),(1086,1296,.9,'E'),(1046,1404,.95,'C')))]
    after += [(P + s[0],) + s[1:] for s in seam]
    for y in np.arange(-6, h, 46):
        for x in (-16, w + 16): after.append((P + y + 26, 'bush', L + x + rng.uniform(-8, 8), P + y + rng.uniform(-8, 8), rng.uniform(.7, .9)))
    for x in np.arange(-20, w + 30, 34):
        if not 820 < x < 940: after.append((P - 1, 'bush', L + x + rng.uniform(-8, 8), P - 12 + rng.uniform(-9, 7), rng.uniform(.7, .95)))
        after.append((P + h + 34, 'bush', L + x + rng.uniform(-8, 8), P + h + 20 + rng.uniform(-8, 10), rng.uniform(.95, 1.2)))
    for j in sorted(after, key=lambda j: j[0]): palm(*j[2:]) if j[1] == 'palm' else bush(*j[2:5])
    return (o, L, P, loose) if bare else (o, L, P)
def ground(p, v):
    i = cv2.imread(p); i = i if v == 'b' else swap(i); o, L, P = grow(i)
    return board(o, L, P)
def board(o, L, P):
    o = cv2.warpAffine(o, np.float32([[K, 0, X0 - L * K], [0, K, Y0 - P * K + TOP]]), (1600, TOP + 1600 + BOT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return np.clip(o * 1.4 - cv2.GaussianBlur(o, (0, 0), 1.3) * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/lava2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
def view(v):
    g = ground(sys.argv[1], v); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255; save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255; save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/lava2d-{v}.webp')
    if len(sys.argv) > 2: cv2.imwrite(sys.argv[2] + f'/lava-{v}.png', cv2.resize(g, None, fx=.55, fy=.55, interpolation=cv2.INTER_AREA))
if __name__ == '__main__':
    with Pool(2) as pool: pool.map(view, 'rb')
    shrink.card('assets/boards/lava2d-r.webp')
    # places measured on the picture, by the 3D map's names for Blue's view (Blue near); from Red's side every base is its opposite
    at = dict(HB=(120,1268), k=(208,118), j=(559,134), p2=(160,388), i=(557,391), g=(153,671), h=(892,391), f=(545,671), e=(926,671), d=(164,941), c=(547,943), p1=(970,942), b=(544,1236), a=(955,1249), HR=(880,150))
    twin = {'HB': 'HR', 'HR': 'HB', 'a': 'k', 'b': 'j', 'p1': 'p2', 'c': 'i', 'd': 'h', 'e': 'g', 'f': 'f'}; twin.update({b: a for a, b in list(twin.items())})
    coins = [[(642,1062),(652,1186)], [(728,812),(842,866)], [(365,806),(343,842),(387,842)], [(445,490),(379,567)], [(341,170),(494,212)], [(728,491),(706,527),(750,527)]]  # by region, for Blue
    back = [4, 3, 5, 1, 0, 2]                               # the region that lies there for Red
    read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
    base = read('js/layout.js')[1]['lava']; pre, flat, post = read('js/layout-flat.js'); X = lambda x: round(x * K + X0, 1); Y = lambda y: round(y * K + Y0, 1)
    z = lambda y: round(1.08 + .16 * (y - 118) / 1130, 2); flat['lava2d'] = {}
    for v in 'rb':
        p = {n: at[n if v == 'b' else twin[n]] for n in base[v]['nodes']}
        flat['lava2d'][v] = {'nodes': {n: [X(x), Y(y), z(y), round(z(y) * .72, 2)] for n, (x, y) in p.items()}, 'medals': [[[X(x), Y(y), 1] for x, y in c] for c in (coins if v == 'b' else [coins[k] for k in back])]}
        print(v, 'furthest from the 3D map:', max((round(np.hypot(q[0] - base[v]['nodes'][n][0], q[1] - base[v]['nodes'][n][1])), n) for n, q in flat['lava2d'][v]['nodes'].items()))
    open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
