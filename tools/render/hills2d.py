"""The Shire's 2D boards (hills2d-*.webp) and their layout, from the one supplied picture (Red's end near).
  python3 tools/render/hills2d.py <picture> [folder for previews]
The map is the same from both ends, so Blue's view is the picture with the doors' and flags' colours swapped. The two
Pantry Burrows are bases themselves: toys stand at their doors. Sky goes on above; meadow and hedges below."""
import sys, json, cv2, numpy as np
from multiprocessing import Pool
sys.path.insert(0, 'tools/render')
import shrink
K, X0, Y0 = 1600 / 1212, 0, -57.0  # picture pixel -> board
TOP, BOT, LAP = 500, 1000, 40
# things in the meadow, with a little of the grass they stand on
HAY = [(48,850),(68,830),(118,822),(144,836),(152,870),(168,882),(171,922),(112,948),(62,950),(50,934),(56,902),(50,872)]
BOULDER = [(1016,868),(1038,850),(1050,824),(1090,810),(1150,812),(1192,834),(1200,870),(1192,912),(1180,946),(1120,952),(1070,928),(1030,902)]
STONE = [(1064,562),(1078,535),(1088,518),(1118,516),(1138,545),(1154,565),(1158,588),(1120,594),(1078,584)]
THICKET = [(20,624),(38,592),(58,572),(94,545),(110,520),(150,510),(190,528),(208,560),(222,582),(214,622),(202,650),(110,660),(48,644)]
LILAC = [(368,684),(392,655),(420,643),(447,650),(468,680),(464,706),(420,718),(378,708)]
LILAC2 = [(726,292),(744,265),(775,250),(814,285),(810,310),(770,322),(733,314)]
CASK = [(982,1120),(998,1106),(1042,1106),(1056,1122),(1056,1180),(1042,1200),(998,1200),(984,1180)]
OAK = [(1240,556),(1185,562),(1163,590),(1134,598),(1130,638),(1100,638),(1078,664),(1072,742),(1110,754),(1135,746),(1165,776),(1188,800),(1190,836),(1240,848)]
HEDGE = [(-30,1072),(40,1058),(80,1062),(100,1090),(110,1112),(155,1122),(167,1150),(174,1190),(150,1212),(100,1222),(60,1234),(-30,1234)]
SHRUB = [(1096,1130),(1118,1102),(1150,1100),(1172,1125),(1184,1150),(1172,1187),(1130,1197),(1096,1177)]
FENCE = [(84,1226),(120,1224),(166,1196),(200,1192),(290,1214),(300,1226),(360,1222),(440,1232),(484,1246),(480,1262),(452,1290),(360,1290),(290,1282),(200,1284),(110,1272),(84,1262)]
CROWN = [(1086,440),(1093,415),(1110,402),(1130,393),(1150,394),(1167,399),(1184,412),(1197,427),(1205,446),(1200,460),(1184,468),(1168,464),(1150,470),(1130,464),(1112,468),(1096,458)]
BURROW = [(898,548),(880,536),(869,555),(868,572),(864,586),(866,598),(870,608),(872,622),(877,634),(886,647),(898,657),(914,654),(923,651),(925,660),(920,668),(923,677),(929,680),(927,688),(938,692),(962,692),(973,685),(975,664),(984,662),(1004,667),(1042,664),(1068,652),(1080,630),(1077,605),(1057,588),(1037,563),(1010,548),(985,533),(966,528),(935,531),(921,534),(913,543)]
OLD = [(894,540),(878,532),(860,550),(846,580),(850,606),(862,624),(880,640),(888,655),(892,680),(902,697),(960,700),(990,695),(1000,676),(1050,672),(1082,655),(1090,625),(1085,595),(1050,560),(1010,540),(985,526),(962,536)]
MOVE = (-21, 34)  # brings the right-hand burrow forward, onto the spot where its three paths meet
TAIL = [(862,664),(884,652),(908,690),(956,690),(962,722),(888,722),(880,704),(860,690)]  # path ends no longer wanted
BURROW2 = [(296,282),(306,276),(319,283),(322,291),(345,291),(362,301),(380,316),(392,334),(402,338),(418,342),(427,352),(426,362),(435,370),(434,383),(420,396),(395,403),(370,408),(349,402),(342,400),(344,407),(340,412),(341,418),(334,423),(311,423),(304,418),(301,411),(295,407),(297,402),(290,404),(275,408),(245,403),(228,394),(213,384),(214,366),(226,356),(227,345),(240,338),(250,322),(262,305),(276,297),(280,289)]
OLD2 = [(286,272),(306,268),(318,274),(321,292),(344,297),(368,303),(384,310),(400,328),(424,334),(436,350),(446,372),(442,392),(410,408),(372,416),(350,420),(290,420),(270,416),(236,410),(208,396),(202,372),(216,346),(236,326),(256,300),(272,288)]
MOVE2 = (-10, 34)  # and the left-hand one as far
DOORS = dict(HR=(609,1165,39,36,'r'), HB=(609,143,27,25,'b'), away=(136,273,27,26,'b'), d=(307,399,24,22,'r'), i=(923,648,27,25,'y'))
def soft(shape, poly, s=2.):
    m = np.zeros(shape, np.uint8); cv2.fillPoly(m, [np.array(poly, np.int32)], 255, cv2.LINE_AA); return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), s)
def lay(o, i, a, M):
    """Lay the part of picture i that a lets through on o, moved by the 2 x 3 matrix M."""
    H, W = o.shape[:2]; ys, xs = np.where(a > .004); c = np.float32([[x, y, 1] for x in (xs.min(), xs.max()) for y in (ys.min(), ys.max())]) @ np.float32(M).T
    x0, y0 = np.maximum(np.floor(c.min(0)).astype(int) - 2, 0); x1, y1 = np.minimum(np.ceil(c.max(0)).astype(int) + 3, (W, H))
    if x0 >= x1 or y0 >= y1: return
    M = np.float32(M) - np.float32([[0, 0, x0], [0, 0, y0]]); z = (int(x1 - x0), int(y1 - y0))
    p = cv2.warpAffine(i, M, z, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); m = cv2.warpAffine(a, M, z)[..., None]
    o[y0:y1, x0:x1] = o[y0:y1, x0:x1] * (1 - m) + p * m
def put(o, i, poly, x, y, k=1., flip=False, s=4.5, shade=1., only=None):
    """Stand a cut-out with its middle at x and its top at y."""
    q = np.array(poly); q[:, 0] = np.clip(q[:, 0], 0, i.shape[1] - 1); a = np.clip(soft(i.shape[:2], poly, s) * 1.6 - .6, 0, 1); a = a if only is None else a * only; cx = (q[:, 0].min() + q[:, 0].max()) / 2
    lay(o, i if shade == 1 else np.clip(i * shade, 0, 255).astype(np.uint8), a, [[-k if flip else k, 0, x + (k if flip else -k) * cx], [0, k, y - k * q[:, 1].min()]])
def meadow(i, H, seed):
    """H rows of plain grass: pieces of the picture's own, sewn together."""
    rng = np.random.default_rng(seed); f = i.astype(np.float32); W = f.shape[1]; P, L = 72, 26; h = cv2.cvtColor(i, cv2.COLOR_BGR2HSV)
    ok = ((h[..., 0] > 36) & (h[..., 0] < 54) & (h[..., 1] > 170) & (h[..., 2] > 112) & (h[..., 2] < 215)).astype(np.uint8); v = h[..., 2].astype(np.float32); sd = np.sqrt(np.maximum(cv2.blur(v * v, (15, 15)) - cv2.blur(v, (15, 15)) ** 2, 0)); ok[sd > 17] = 0; ok[:150] = 0
    bad = cv2.integral(1 - ok); q = bad[P:, P:] - bad[:-P, P:] - bad[P:, :-P] + bad[:-P, :-P]; yy, xx = np.where(q < P * P * .012); pick = rng.choice(len(yy), min(900, len(yy)), replace=False)
    lib = np.stack([f[y:y+P, x:x+P] for y, x in zip(yy[pick], xx[pick])]); mean = np.median(lib.reshape(-1, 3), 0); lib = lib - lib.mean((1, 2), keepdims=True) * .85 + mean * .85
    # leave each piece's slow light and dark behind: only its blades come along
    lib = np.stack([b - (cv2.GaussianBlur(b, (0, 0), 16) - b.mean((0, 1))) * .8 for b in lib]); o = np.zeros((H + P, W + P, 3), np.float32)
    def seam(e):
        c = e.copy()
        for r in range(1, len(c)): a = np.pad(c[r-1], 1, constant_values=1e9); c[r] += np.minimum(np.minimum(a[:-2], a[1:-1]), a[2:])
        k = int(c[-1].argmin()); m = np.zeros_like(e)
        for r in range(len(c) - 1, -1, -1):
            m[r, k:] = 1
            if r: lo = max(0, k - 1); k = lo + int(c[r-1, lo:k+2].argmin())
        return m
    for y in range(0, H, P - L):
        for x in range(0, W, P - L):
            t = o[y:y+P, x:x+P]; e = np.zeros(len(lib), np.float32)
            if x: e += ((lib[:, ::2, :L:2] - t[::2, :L:2]) ** 2).sum((1, 2, 3))
            if y: e += ((lib[:, :L:2, ::2] - t[:L:2, ::2]) ** 2).sum((1, 2, 3))
            b = lib[rng.choice(np.argsort(e)[:5])]; m = np.ones((P, P), np.float32)
            if x: m[:, :L] *= seam(((b[:, :L] - t[:, :L]) ** 2).sum(-1))
            if y: m[:L] *= seam(((b[:L] - t[:L]) ** 2).sum(-1).T).T
            m = cv2.GaussianBlur(m, (0, 0), 1.3)
            if x: m[:, 0] = 0
            if y: m[0] = 0
            o[y:y+P, x:x+P] = t * (1 - m[..., None]) + b * m[..., None]
    o = o[:H, :W]; n = cv2.resize(rng.random((max(3, H // 130), 8)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC); return o * (.9 + .2 * n)[..., None]  # broad patches of light
def recolour(i, m, pal):
    """Give the pixels of m the colours of another door, darkest to darkest and lightest to lightest."""
    p = i[m].astype(np.float32); y = p @ np.float32([.114, .587, .299]); r = np.argsort(np.argsort(y)) / max(1, len(y) - 1); i[m] = np.clip(np.stack([np.interp(r, np.linspace(0, 1, len(pal)), pal[:, c]) for c in range(3)], 1), 0, 255)
def paint(i, v):
    """The burrow door goes yellow like the other; for Blue's view red and blue change places."""
    o = i.copy(); h = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); H, SA, V = (h[..., c].astype(int) for c in range(3)); is_ = dict(r=((H < 9) | (H > 168)) & (SA > 110), b=(H > 97) & (H < 122) & (SA > 90), y=(H > 8) & (H < 30) & (SA > 110)); m, pal = {}, {}
    for n, (x, y, rx, ry, c) in DOORS.items():
        e = np.zeros(H.shape, np.uint8); cv2.ellipse(e, (x, y), (rx, ry), 0, 0, 360, 1, -1); m[n] = (e > 0) & is_[c]
    for c, n in (('r', 'HR'), ('b', 'HB'), ('y', 'i')):
        p = i[m[n]].astype(np.float32); p = p[np.argsort(p @ np.float32([.114, .587, .299]))]; pal[c] = cv2.GaussianBlur(np.stack([q.mean(0) for q in np.array_split(p, 48)]), (1, 5), 1)
    recolour(o, m['d'], pal['y'])
    if v == 'b':
        for n, c in (('HR', 'b'), ('HB', 'r'), ('away', 'r')): recolour(o, m[n], pal[c])
        for (x0, y0, x1, y1), a, c in (((683, 1031, 730, 1061), 'r', 'b'), ((645, 23, 692, 55), 'b', 'r')):
            e = np.zeros(H.shape, bool); e[y0:y1, x0:x1] = True; p = pal[c]; recolour(o, e & is_[a], p[len(p) // 3:])
    return o
def sky(i, P, hills=True):
    """P rows above the picture: the last blue hills, a bright sky with clouds, and the crowns of the trees it cuts off."""
    rng = np.random.default_rng(6); f = i.astype(np.float32); W = f.shape[1]; y = np.arange(P, dtype=np.float32)[::-1] + 1; X = np.arange(W, dtype=np.float32)  # y = rows above the picture
    t = np.clip(y / 330, 0, 1)[:, None]; o = ((np.float32([250, 232, 200]) if hills else np.median(f[:4, 640:].reshape(-1, 3)[f[:4, 640:].reshape(-1, 3)[:, 0] > 190], 0)) * (1 - t) + np.float32([238, 172, 92]) * t)[:, None].repeat(W, 1)
    def cloudy(sy, sx):
        n = np.zeros((P, W), np.float32)
        for k in range(5): n += cv2.resize(rng.random((max(3, int(P / sy * 2 ** k) + 2), max(3, int(W / sx * 2 ** k) + 2))).astype(np.float32), (W, P), interpolation=cv2.INTER_CUBIC) / 1.9 ** k
        return (n - n.min()) / (n.max() - n.min())
    for cx, cy, w, hh in ((300, 118, 120, 34), (640, 190, 150, 42), (930, 262, 130, 38), (120, 285, 130, 40), (520, 330, 120, 34), (760, 92, 90, 24)):  # heaped clouds: round tops, flat undersides
        a = np.zeros((P, W), np.float32); cv2.ellipse(a, (cx, P - cy - hh // 5), (int(w * 1.05), hh // 3), 0, 0, 360, 1, -1, cv2.LINE_AA)
        for u in np.linspace(-.85, .85, 9):
            z = hh * (.95 - .6 * u * u) * rng.uniform(.55, .85); cv2.circle(a, (int(cx + u * w), int(P - cy - z * .7)), int(z), 1, -1, cv2.LINE_AA)
        a *= np.clip((y - cy + hh * .25) / (hh * .3), 0, 1)[:, None]; a = cv2.GaussianBlur(a, (0, 0), 3.2); lit = np.clip((y[:, None] - cy) / (hh * 1.5), 0, 1)[..., None]
        o = o * (1 - a[..., None] * .92) + (np.float32([240, 214, 190]) * (1 - lit) + np.float32([255, 253, 250]) * lit) * a[..., None] * .92
    tex = cloudy(26, 60)
    for base, amp, ph, far, near in ((58, 20, .6, (226, 188, 150), (222, 190, 158)), (34, 15, 2.4, (206, 164, 118), (196, 168, 124)), (15, 9, 4.4, (188, 158, 98), (176, 160, 108))) if hills else ():
        top = base + amp * (np.sin(X / 97 + ph) * .55 + np.sin(X / 41 + ph * 3) * .3 + np.sin(X / 19 + ph * 5) * .15); a = np.clip(top[None] - y[:, None] + .5, 0, 1)[..., None]; u = np.clip((top[None] - y[:, None]) / 40, 0, 1)[..., None]
        o = o * (1 - a) + (np.float32(far) * (1 - u) + np.float32(near) * u) * (.93 + .14 * tex[..., None]) * a
    if not hills:  # only the sky itself goes on, not what stands before it
        q = cv2.GaussianBlur(f[:3], (9, 1), 0).mean(0); ok = cv2.erode(((q[:, 0] > 200) & (q[:, 0] - q[:, 2] > -5) & (q[:, 1] < q[:, 0] + 3)).astype(np.uint8), np.ones((9, 9))).ravel() > 0; q = np.stack([np.interp(X, X[ok], q[ok, c]) for c in range(3)], 1); a = lambda n: cv2.GaussianBlur(q[None], (0, 0), n, borderType=cv2.BORDER_REPLICATE)
        g = lambda n: (lambda u: u * u * (3 - 2 * u))(np.clip(1 - y / n, 0, 1)[:, None, None]); o = o * (1 - g(75)) + a(45) * g(75); return o * (1 - g(16)) + a(5) * g(16)
    mir = f[1:P+1][::-1] if P < len(f) else f[:P]; g = np.clip(1 - y / 22, 0, 1)[:, None, None]; g = g * g * (3 - 2 * g); return o * (1 - g) + mir * g
def crowns(o, i, up):
    rng = np.random.default_rng(12); w = 1205 - 1086; h = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); green = cv2.GaussianBlur(cv2.erode(((h[..., 0] > 24) & (h[..., 0] < 80) & (h[..., 1] > 95)).astype(np.float32), np.ones((2, 2))), (0, 0), .7)
    for x0, x1, top, k in ((-20, 92, 78, .62), (112, 176, 14, .4), (896, 1235, 150, .72)):  # each a dome of leaf clumps over the cut, lower ones in front
        c, half, step = (x0 + x1) / 2, (x1 - x0) / 2, 77 * k * .42; rows = int(top / step) + 1
        for n in range(rows, -1, -1):
            y = n * step; r = half * np.sqrt(max(.06, 1 - (y / (top + step)) ** 2)); m = max(1, int(np.ceil(2 * r / (w * k * .52))))
            for q in rng.permutation(m):
                x = c - r + (q + .5) * 2 * r / m + rng.uniform(-5, 5); g = k * rng.uniform(.8, 1.45); put(o, i, CROWN, x, up - y - 77 * g + 7 + rng.uniform(-4, 4), g, rng.random() < .5, 1.1, rng.uniform(.62, .98) + .14 * (y / max(top, 1)), green)
def line_up(i):
    """Move the two burrows over their paths, and end each path at them."""
    f = i.astype(np.float32); h, w = i.shape[:2]; hs = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); old = np.maximum(soft((h, w), OLD, 2), soft((h, w), TAIL, 1.5)); old = np.maximum(old, soft((h, w), OLD2, 2))
    ok = ((hs[..., 0] > 36) & (hs[..., 0] < 54) & (hs[..., 1] > 170) & (hs[..., 2] > 112) & (old < .01)).astype(np.float32); B = lambda x: cv2.GaussianBlur(x, (0, 0), 22)
    g = meadow(i, 760, 3); g = np.concatenate([g, np.repeat(g[-1:], h - 760, 0)]); low = B(f * ok[..., None]) / (B(ok)[..., None] + 1e-4); o = f * (1 - old[..., None]) + np.clip(g * low / B(g), 0, 255) * old[..., None]
    for poly, dx, dy in (([(884,488),(948,488),(952,531),(890,531)], 8, 46), ([(904,699),(918,698),(958,694),(962,716),(894,716),(897,705)], 2, 22), ([(327,252),(382,252),(374,298),(318,298)], -11, 38)):  # the path from behind goes on, the one in front starts later: a whole number of its stones
        lay(o, i, soft((h, w), poly, 1.5), [[1, 0, dx], [0, 1, dy]])
    for b, (x, y) in ((BURROW, MOVE), (BURROW2, MOVE2)): lay(o, i, soft((h, w), b, 1.6), [[1, 0, x], [0, 1, y]])
    return np.clip(o, 0, 255).astype(np.uint8)
def ground(p, v):
    i = paint(line_up(cv2.imread(p)), v); h, W = i.shape[:2]; P = int(np.ceil((TOP + Y0) / K)) + 4; more = int(np.ceil((1600 + BOT - Y0) / K)) - h + 2; src = i.copy(); f = i.astype(np.float32)
    g = meadow(src, more + 60, 5); t = np.zeros((h, W), np.float32); t[-14:] = np.linspace(0, 1, 14)[:, None]
    low = np.concatenate([f[:-60], f[-60:] * (1 - t[-60:, :, None]) + g[:60] * t[-60:, :, None], g[60:]]); o = np.concatenate([sky(src, P), low]).astype(np.float32); crowns(o, src, P)
    for x, y, poly, k, fl in ((330, 1246, LILAC2, .9, 0), (505, 1250, LILAC, .95, 1), (735, 1256, LILAC2, .95, 1), (940, 1262, LILAC, .9, 0), (56, 1216, HEDGE, 1.05, 0), (1148, 1212, HEDGE, 1.15, 1), (165, 1262, SHRUB, 1.05, 0), (1042, 1270, SHRUB, 1., 1),
                              (232, 1330, STONE, 1.05, 1), (972, 1368, CASK, 1., 0), (606, 1352, LILAC, .9, 0), (86, 1352, HAY, 1.15, 0), (1120, 1350, BOULDER, 1.05, 0), (440, 1385, LILAC2, .85, 0), (800, 1392, STONE, .95, 0),
                              (1128, 1420, OAK, 1.25, 0), (100, 1475, THICKET, 1.15, 0), (240, 1530, LILAC, 1.1, 1), (985, 1560, LILAC2, 1.15, 0), (84, 1590, OAK, 1.25, 1), (1110, 1690, THICKET, 1.15, 1), (220, 1720, BOULDER, 1., 1), (960, 1740, HAY, 1.1, 1),
                              (70, 1860, HEDGE, 1.2, 0), (1140, 1850, HEDGE, 1.2, 1), (230, 1890, SHRUB, 1.2, 0), (970, 1900, STONE, 1.2, 0)): put(o, src, poly, x, y + P, k, bool(fl))
    o = cv2.warpAffine(o, np.float32([[K, 0, X0], [0, K, Y0 - P * K + TOP]]), (1600, TOP + 1600 + BOT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return np.clip(o * 1.4 - cv2.GaussianBlur(o, (0, 0), 1.3) * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/hills2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
def view(v):
    g = ground(sys.argv[1], v); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255; save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255; save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/hills2d-{v}.webp')
    if len(sys.argv) > 2: cv2.imwrite(sys.argv[2] + f'/hills-{v}.png', cv2.resize(g, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
if __name__ == '__main__':
    with Pool(2) as pool: pool.map(view, 'rb')
    shrink.card('assets/boards/hills2d-r.webp')
    # places measured on the picture, named for the red view (the blue view is the same picture turned round)
    at = dict(HB=(609,140), a=(366,208), b=(849,208), c=(607,282), d=(307,410), e=(906,404), f=(499,541), g=(717,541), h=(278,695), i=(923,660), j=(607,861), k=(289,982), l=(928,982), HR=(609,1130))
    twin = dict(HB='HR', a='l', b='k', c='j', d='i', e='h', f='g'); twin.update({b: a for a, b in twin.items()})
    coins = [[(515,207),(700,207)], [(425,345),(462,345)], [(752,350),(789,350)], [(607,455)], [(368,540)], [(812,532)], [(607,650)], [(395,775),(437,775)], [(790,775),(832,775)], [(566,985),(650,985)]]
    read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
    base = read('js/layout.js')[1]['hills']; pre, flat, post = read('js/layout-flat.js'); X, Y = lambda x: round(x * K + X0, 1), lambda y: round(y * K + Y0, 1)
    flat['hills2d'] = {v: {'nodes': {n: [X(at[n if v == 'r' else twin[n]][0]), Y(at[n if v == 'r' else twin[n]][1]), *q[2:4]] for n, q in base[v]['nodes'].items()},
        'medals': [[[X(x), Y(y), q[0][2]] for x, y in c] for c, q in zip(coins if v == 'r' else [coins[k] for k in (9, 8, 7, 6, 5, 4, 3, 2, 1, 0)], base[v]['medals'])]} for v in 'rb'}
    open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
    for v in 'rb': print(v, 'furthest from the 3D map:', max((round(np.hypot(p[0] - base[v]['nodes'][n][0], p[1] - base[v]['nodes'][n][1])), n) for n, p in flat['hills2d'][v]['nodes'].items()))
