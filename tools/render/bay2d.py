"""Caribbean Sea's 2D boards (bay2d-*.webp) and their layout, from the two supplied pictures.
  python3 tools/render/bay2d.py <picture with red boats near> <picture with blue boats near>
This board is not the same from both ends: Blue has two boats and Red one. The blue view is the supplied picture as it
is. No picture shows Red's end (one red boat near, two blue ones far), so that view is put together from the supplied
pictures' own boats, islands, bridges and water, at the 3D map's places. Sea and islets carry on above and below both."""
import sys, json, cv2, numpy as np
from multiprocessing import Pool
sys.path.insert(0, 'tools/render')
import shrink
K, X0, Y0 = 1600 / 1227, 0, -33.0  # picture pixel -> board
TOP, BOT, LAP = 500, 1000, 40
# outlines on the pictures, foam included
PALM = [(0,60),(3,28),(30,12),(62,8),(112,28),(158,58),(178,92),(190,118),(182,132),(160,146),(168,172),(150,194),(110,212),(60,221),(20,214),(0,202)]
ROCK = [(778,1060),(796,1040),(812,1022),(840,1016),(864,1026),(882,1046),(898,1062),(894,1080),(876,1094),(840,1103),(800,1094),(782,1078)]
BUOY = [(1074,276),(1094,258),(1112,238),(1124,206),(1138,198),(1148,206),(1164,212),(1162,234),(1148,238),(1146,262),(1164,276),(1164,294),(1146,310),(1120,319),(1090,308)]
ISLET = [(12,284),(28,268),(40,250),(62,243),(84,252),(96,272),(108,286),(98,302),(64,314),(28,304)]
MARK = [(1028,496),(1040,484),(1046,458),(1056,454),(1064,464),(1062,484),(1072,500),(1066,514),(1048,521),(1032,512)]
# a boat of the near row, one of the far row
NEAR = [(1089,860),(1105,860),(1108,880),(1178,914),(1177,918),(1110,917),(1160,985),(1205,1046),(1212,1050),(1222,1062),(1221,1082),(1208,1089),(1204,1108),(1214,1108),(1224,1122),(1222,1140),(1200,1172),(1160,1192),(1110,1206),(1040,1202),(980,1180),(930,1150),(908,1105),(914,1072),(936,1060),(936,1024),(945,1018),(958,1019),(964,1013),(965,1001),(979,1000),(981,1014),(996,1016),(1004,1005),(1087,905),(1087,880)]
FAR = [(580,0),(596,0),(600,12),(660,28),(660,34),(608,38),(640,80),(655,84),(664,84),(668,96),(694,94),(698,106),(722,130),(722,160),(700,188),(660,210),(620,218),(560,212),(526,196),(506,170),(508,140),(500,122),(514,112),(530,84),(552,60),(576,34)]
HULL = [(580,0),(596,0),(600,12),(660,28),(660,34),(608,38),(640,80),(664,84),(668,96),(694,94),(698,106),(690,150),(672,178),(640,196),(600,204),(560,198),(532,182),(516,160),(511,126),(502,124),(514,112),(530,84),(552,60),(576,34)]
def noise_free(i):
    """Where the picture shows open, sunlit water."""
    h = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); m = ((h[..., 0] > 88) & (h[..., 0] < 109) & (h[..., 1] > 95) & (h[..., 2] > 214)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3))); m[1230:] = 0; return cv2.erode(m, np.ones((5, 5)))
def sea(i, H, up, seed):
    """Open water, H rows of it starting `up` rows above the picture: pieces of the picture's own water, sewn together."""
    rng = np.random.default_rng(seed); f = i.astype(np.float32); W = f.shape[1]; w = noise_free(i); P, L = 84, 30
    ys = np.arange(len(f)); rows = np.float32([np.median(f[y][w[y] > 0], 0) if w[y].sum() > 80 else [np.nan] * 3 for y in ys]); ok = ~np.isnan(rows[:, 0]); fit = np.stack([cv2.GaussianBlur(np.interp(ys, ys[ok], rows[ok, c]).astype(np.float32)[None], (0, 0), 22, borderType=cv2.BORDER_REPLICATE)[0] for c in range(3)], -1)
    tint = lambda y: fit[np.clip(y, 0, 1225).astype(int)]
    d = f - tint(ys)[:, None]; bad = cv2.integral(1 - w); q = bad[P:, P:] - bad[:-P, P:] - bad[P:, :-P] + bad[:-P, :-P]; yy, xx = np.where(q < P * P * .003)
    pick = rng.choice(len(yy), min(900, len(yy)), replace=False); lib = np.stack([d[y:y+P, x:x+P] for y, x in zip(yy[pick], xx[pick])]); lib = lib - lib.mean((1, 2), keepdims=True) * .8
    low = np.float32([cv2.blur(b.mean(-1), (17, 17)).min() for b in lib]); lib = lib[low > np.quantile(low, .35)]  # (no pieces with a dark corner)
    o = np.zeros((H + P, W + P, 3), np.float32); G = P - L
    def seam(e):  # cheapest cut down an overlap
        c = e.copy()
        for r in range(1, len(c)): a = np.pad(c[r-1], 1, constant_values=1e9); c[r] += np.minimum(np.minimum(a[:-2], a[1:-1]), a[2:])
        k = int(c[-1].argmin()); m = np.zeros_like(e)
        for r in range(len(c) - 1, -1, -1):
            m[r, k:] = 1
            if r: lo = max(0, k - 1); k = lo + int(c[r-1, lo:k+2].argmin())
        return m
    for y in range(0, H, G):
        for x in range(0, W, G):
            t = o[y:y+P, x:x+P]; e = np.zeros(len(lib), np.float32)
            if x: e += ((lib[:, ::2, :L:2] - t[::2, :L:2]) ** 2).sum((1, 2, 3))
            if y: e += ((lib[:, :L:2, ::2] - t[:L:2, ::2]) ** 2).sum((1, 2, 3))
            n = rng.integers(len(lib)) if not (x or y) else rng.choice(np.argsort(e)[:4]); b = lib[n]; m = np.ones((P, P), np.float32)
            if x: m[:, :L] *= seam(((b[:, :L] - t[:, :L]) ** 2).sum(-1))
            if y: m[:L] *= seam(((b[:L] - t[:L]) ** 2).sum(-1).T).T
            m = cv2.GaussianBlur(m, (0, 0), 1.2)
            if x: m[:, 0] = 0
            if y: m[0] = 0
            o[y:y+P, x:x+P] = t * (1 - m[..., None]) + b * m[..., None]
    return o[:H, :W] + tint(np.arange(H) - up)[:, None]
def soft(shape, polys, s=2.):
    m = np.zeros(shape, np.uint8)
    for q in polys: cv2.fillPoly(m, [np.array(q, np.int32)], 255, cv2.LINE_AA)
    return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), s)
def lay(o, i, a, M):
    """Lay the part of picture i that a lets through on o, moved by the 2 x 3 matrix M."""
    H, W = o.shape[:2]; ys, xs = np.where(a > .004); c = np.float32([[xs.min(), ys.min(), 1], [xs.max(), ys.min(), 1], [xs.min(), ys.max(), 1], [xs.max(), ys.max(), 1]]) @ np.float32(M).T
    x0, y0 = np.maximum(np.floor(c.min(0)).astype(int) - 2, 0); x1, y1 = np.minimum(np.ceil(c.max(0)).astype(int) + 3, (W, H))
    if x0 >= x1 or y0 >= y1: return
    M = np.float32(M) - np.float32([[0, 0, x0], [0, 0, y0]]); z = (int(x1 - x0), int(y1 - y0))
    p = cv2.warpAffine(i, M, z, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); m = cv2.warpAffine(a, M, z)[..., None]
    o[y0:y1, x0:x1] = o[y0:y1, x0:x1] * (1 - m) + p * m
def put(o, i, poly, x, y, k=1., flip=False):
    """Stand a cut-out with its middle at x and its top at y; its own water melts into the sea."""
    q = np.array(poly); a = soft(i.shape[:2], [poly], 2.5); a = np.clip(a * 1.6 - .6, 0, 1); cx = (q[:, 0].min() + q[:, 0].max()) / 2; s = -k if flip else k
    lay(o, i, a, [[s, 0, x - s * cx], [0, k, y - k * q[:, 1].min()]])
def islets(o, i, up, end):
    """What lies in the sea above and below the picture; `up` = the picture's first row on o."""
    for x, y, p, k, fl in ((330, -150, ISLET, .95, 0), (760, -95, MARK, 1, 0), (1137, -215, PALM, .95, 1), (120, -300, ROCK, .9, 0), (560, -330, BUOY, .8, 1), (900, -345, ISLET, .9, 1),
                           (104, 1192, PALM, 1.15, 0), (1122, 1208, PALM, 1.15, 1), (834, 1214, ROCK, 1, 0), (330, 1330, MARK, 1.25, 1), (980, 1352, BUOY, 1.05, 1), (585, 1330, ISLET, 1.1, 1),
                           (62, 1452, ROCK, 1.2, 1), (1172, 1470, ROCK, 1.2, 0), (222, 1500, BUOY, 1.15, 0), (1040, 1530, ISLET, 1.2, 0), (1118, 1606, PALM, 1.2, 1), (108, 1590, PALM, 1.2, 0),
                           (230, 1730, ISLET, 1.2, 1), (1010, 1745, MARK, 1.4, 0), (64, 1862, BUOY, 1.2, 0), (1160, 1880, ROCK, 1.25, 1), (210, 1900, ROCK, 1.2, 0)):
        if y + up + 60 < end: put(o, i, p, x, y + up, k, bool(fl))
def crown(o, i, up):  # the palm that the picture's top edge cuts off
    c = [(0,60),(3,26),(30,12),(62,8),(116,24),(118,44),(110,80),(96,84),(78,72),(72,96),(50,98),(44,84),(6,84)]
    a = np.clip(soft(i.shape[:2], [c], 1.5) * 1.6 - .6, 0, 1); h = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); a = a * cv2.GaussianBlur(((h[..., 0] < 80) | (h[..., 2] < 120)).astype(np.float32), (0, 0), .8)
    lay(o, i, a, [[1, 0, 1042 - 60], [0, 1, up - 74]])
# --- Red's end ---
at_b = dict(HR=(600,150), n1=(311,158), n2=(300,324), n3=(594,324), n4=(831,218), n5=(961,415), n6=(271,545), n7=(599,545), n8=(988,677), n9=(241,778), n10=(516,776), n11=(785,845), n12=(625,1137), HB1=(145,1068), HB2=(1080,1072))
# bridges of the picture: both ends in the middle of the walkway, where it meets the land; reach to each side of that line
STEEP, FLAT = 0, 1
SPANS = {'n1n2': (STEEP, (309,204), (305,288), 34), 'HRn3': (STEEP, (593,204), (593,288), 34), 'n2n6': (STEEP, (293,374), (280,503), 37), 'n3n7': (STEEP, (595,374), (597,502), 37),
         'n8HB2': (STEEP, (991,742), (1007,962), 42), 'n4n11': (STEEP, (825,266), (795,789), 38), 'n4n5': (STEEP, (868,268), (927,377), 34), 'n6n10': (STEEP, (314,592), (466,731), 47), 'n7n11': (STEEP, (629,592), (737,790), 45),
         'n10n12': (STEEP, (533,842), (601,1081), 46), 'n11n12': (STEEP, (752,907), (664,1081), 47),
         'n1HR': (FLAT, (366,160), (507,152), 32), 'n2n3': (FLAT, (361,329), (533,328), 36), 'n3n4': (FLAT, (652,303), (776,232), 40), 'n6n7': (FLAT, (340,549), (533,549), 40), 'n9n10': (FLAT, (312,783), (447,783), 42), 'short': (FLAT, (312,783), (418,783), 42), 'HB1n12': (FLAT, (276,1106), (546,1133), 48)}
def span(o, i, name, a, b, k, flip=False, start=None):
    """Bridge `name` of the picture between a and b (upper then lower end, or left then right), its posts upright, k times as wide."""
    kind, p, q, w = SPANS[name]; p, q, a, b = (np.float32(v) for v in (p, q, a, b)); d = (q - p) / np.hypot(*(q - p)); c = np.float32([w, 0]) if kind == STEEP else np.float32([0, w])
    s, e = (p - d * (start if start is not None else 19 if kind == STEEP else 4), q + d * 4); al = soft(i.shape[:2], [[s - c, s + c, e + c, e - c]], 1.6)
    if flip: a, b = b, a
    c2 = c * k * (-1 if flip and kind == STEEP else 1)
    lay(o, i, al, cv2.getAffineTransform(np.float32([p, q, p + c]), np.float32([a, b, a + c2])))
def island(i):
    """One island clear of bridges: the nearest one's open right side, and that side turned over for its left."""
    x, y0, y1, w = 625, 1076, 1236, 112; r = i[y0:y1, x:x+w]; o = np.concatenate([r[:, ::-1], r], 1).astype(np.float32); g = [(566,1094),(680,1094),(683,1180),(568,1180)]
    lay(o, i, soft(i.shape[:2], [g], 1.5), [[1, 0, w - x], [0, 1, -y0]])  # the real, unmirrored grass
    a = soft(o.shape[:2], [[(42,19),(52,7),(w,5),(2*w-52,7),(2*w-42,19),(2*w-34,40),(2*w-27,80),(2*w-6,112),(2*w-3,130),(2*w-30,152),(w,157),(30,152),(3,130),(6,112),(27,80),(34,40)]], 1.6)
    return np.clip(o, 0, 255).astype(np.uint8), a, (w, 1137 - y0)
GRASS = {'n1': (272,131,350,184), 'n2': (253,298,343,353), 'n3': (551,298,637,353), 'n4': (792,196,872,246), 'n6': (222,513,318,579), 'n7': (553,512,645,577), 'n9': (190,741,293,818), 'n10': (470,741,570,818), 'n11': (735,803,834,886)}
def red_end(i, up, H, nodes):
    """The board seen from Red's end, on open sea, with the picture's own islets left and right."""
    o = sea(i, H, up, 4); h, W = i.shape[:2]
    keep = soft((h, W), [[(-9,-9),(205,-9),(205,215),(112,232),(112,330),(104,420),(104,790),(-9,790)], [(940,-9),(1240,-9),(1240,846),(1140,846),(1136,760),(1132,640),(1132,370),(1070,322),(1062,190),(1000,132),(940,126)]], 7)
    lay(o, i, keep, [[1, 0, 0], [0, 1, up]]); P = {n: ((x - X0) / K, (y - Y0) / K + up, sx, sy) for n, (x, y, sx, sy, *_) in nodes.items()}
    isl, ia, (cx, cy) = island(i); size = lambda n: (P[n][2] / 1.46, P[n][3] / 1.41)
    def edge(n, side, f=0.):
        x, y, *_ = P[n]
        if n[0] == 'H': dx, dy = {'b': (-7, 54), 'l': (-93, 2), 'r': (112, 26), 't': (-73, -30)}[side]; return x + dx + f, y + dy
        kx, ky = size(n); return {'t': (x + f * 77 * kx, y - 56 * ky), 'b': (x + f * 77 * kx, y + 72 * ky), 'l': (x - 77 * kx, y + f * 60 * ky), 'r': (x + 77 * kx, y + f * 60 * ky)}[side]
    far = lambda n, poly, fl=False: lay(o, i, np.clip(soft((h, W), [poly], 1.6) * 1.5 - .5, 0, 1), [[-1 if fl else 1, 0, P[n][0] + (600 if fl else -600)], [0, 1, P[n][1] - 150]])
    side = [(610,128),(660,128),(694,94),(698,106),(722,130),(722,160),(700,188),(660,210),(620,218),(610,190)]
    far('HB2', side, True); far('HB2', HULL); far('HB1', FAR)
    for n in sorted((n for n in P if n[0] == 'n'), key=lambda n: P[n][1]):
        kx, ky = size(n); x, y = P[n][:2]; lay(o, isl, ia, [[kx, 0, x - kx * cx], [0, ky, y - ky * cy]])
    for name, u, us, uf, l, ls, lf, k, fl in (
        ('n1HR', 'n12', 'r', 0, 'HB1', 'l', 0, 1, 0), ('HRn3', 'HB1', 'b', 0, 'n9', 't', -.1, 1, 0), 
        ('n11n12', 'n12', 'b', -.55, 'n11', 't', .3, .72, 0), ('n4n5', 'n12', 'b', .5, 'n10', 't', -.3, 1, 0), ('n2n3', 'n10', 'r', 0, 'n9', 'l', 0, .97, 0), ('n3n4', 'n8', 'r', -.3, 'n11', 'l', .3, 1, 0),
        ('n6n10', 'n10', 'b', .55, 'n6', 't', -.45, .9, 0), ('n7n11', 'n11', 'b', .55, 'n7', 't', -.4, .92, 0), ('n4n11', 'n11', 'b', -.3, 'n4', 't', .25, 1.05, 0), ('n2n3', 'n7', 'r', 0, 'n6', 'l', 0, 1.1, 0),
        ('n2n6', 'n8', 'b', -.1, 'n5', 't', .1, 1.05, 0), ('n3n7', 'n7', 'b', 0, 'n3', 't', 0, 1.08, 0), ('n8HB2', 'n6', 'b', .1, 'n2', 't', -.05, .92, 0), ('n2n3', 'n3', 'r', 0, 'n2', 'l', 0, 1.22, 0),
        ('n3n4', 'n4', 'r', -.35, 'n3', 'l', .4, 1.2, 0), ('n10n12', 'n5', 'b', .1, 'n4', 't', -.42, .94, 0), ('n8HB2', 'n2', 'b', .1, 'n1', 't', -.1, 1.05, 0), ('n3n7', 'n3', 'b', 0, 'HR', 't', 0, 1.15, 0)):
        span(o, i, name, edge(u, us, uf), edge(l, ls, lf), k, bool(fl))
    a, b = edge('HB2', 'b'); span(o, i, 'n2n6', (a, b - 37), edge('n8', 't', .1), 1, start=-22)
    span(o, i, 'short', edge('HR', 'r'), edge('n1', 'l', .5), .95, True)  # (its near end is under the hull)
    for n, g in {'n2': 'n11', 'n3': 'n10', 'n4': 'n9', 'n5': 'n7', 'n6': 'n6', 'n7': 'n10', 'n8': 'n3', 'n9': 'n2', 'n10': 'n3', 'n11': 'n4', 'n12': 'n1'}.items():  # over the sand that comes with the bridges' ends
        kx, ky = size(n); x, y = P[n][:2]; a, b, c, d = GRASS[g]; s, t = 118 * kx / (c - a), 88 * ky / (d - b); lay(o, i, soft((h, W), [[(a, b), (c, b), (c, d), (a, d)]], 1.2), [[s, 0, x - s * (a + c) / 2], [0, t, y - t * (b + d) / 2]])
    x, y = P['HR'][:2]; lay(o, i, np.clip(soft((h, W), [NEAR], 1.6) * 1.5 - .5, 0, 1), [[1, 0, x - 1080], [0, 1, y - 1072]])
    for x, y, p, k, fl in ((97, 868, PALM, 1.05, 0), (262, 1092, BUOY, 1.05, 1), (1160, 905, ROCK, 1.05, 1), (1165, 1080, ISLET, 1.05, 0), (420, 1140, ROCK, .85, 1), (1070, 440, MARK, 1, 0)):
        put(o, i, p, x, y + up, k, bool(fl))
    return o
def ground(i, v, nodes):
    h, W = i.shape[:2]; P = int(np.ceil((TOP + Y0) / K)) + 4; H = P + int(np.ceil((1600 + BOT - Y0) / K)) + 2
    if v == 'r': o = red_end(i, P, H, nodes)
    else:  # the picture as it is; below it the sea takes over from the cut-off palms and rock and the brown lock
        o = sea(i, H, P, 7); m = np.ones((h, W), np.float32); m[:9] = np.linspace(0, 1, 9)[:, None]
        m = np.minimum(m, 1 - soft((h, W), [[(-30,1300),(-30,1188),(170,1188),(246,1230),(500,1244),(520,1236),(738,1236),(770,1206),(900,1206),(930,1230),(1070,1222),(1120,1204),(1260,1204),(1260,1300)]], 4)); m[-12:] = 0
        lay(o, i, m, [[1, 0, 0], [0, 1, P]])
    islets(o, i, P, H); crown(o, i, P)
    o = cv2.warpAffine(o, np.float32([[K, 0, X0], [0, K, Y0 - P * K + TOP]]), (1600, TOP + 1600 + BOT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return np.clip(o * 1.4 - cv2.GaussianBlur(o, (0, 0), 1.3) * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/bay2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
base = read('js/layout.js')[1]['bay']; pre, flat, post = read('js/layout-flat.js')
X, Y = lambda x: round(x * K + X0, 1), lambda y: round(y * K + Y0, 1)
flat['bay2d'] = {v: {'nodes': {n: [X(at_b[n][0]), Y(at_b[n][1]), *q[2:4]] if v == 'b' else q for n, q in base[v]['nodes'].items()}, 'medals': base[v]['medals']} for v in 'rb'}
for v, at in (('b', [(810, 1030), (872, 1030), (841, 1088)]), ('r', [(890, 592), (946, 592), (1002, 592)])):  # these three would lie under an island
    flat['bay2d'][v]['medals'] = [[[x, y, q[2]] for (x, y), q in zip(at, m)] if len(m) == 3 else m for m in base[v]['medals']]
flat['bay2d']['r']['nodes']['HR'][:2] = X(707), Y(1086)  # the red boat lies where its two bridges reach it straight
flat['bay2d']['r']['medals'][0][0][:2] = X(868), Y(956)
open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
def view(v, p):
    g = ground(cv2.imread(p), v, flat['bay2d'][v]['nodes']); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/bay2d-{v}.webp')
    cv2.imwrite(sys.argv[3] + f'/bay-{v}.png', cv2.resize(g, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA)) if len(sys.argv) > 3 else None
with Pool(2) as pool: pool.starmap(view, zip('rb', sys.argv[1:3]))
shrink.card('assets/boards/bay2d-b.webp')
