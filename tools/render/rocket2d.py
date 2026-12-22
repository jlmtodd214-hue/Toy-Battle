"""Station Metal-X's 2D boards (rocket2d-*.webp) and their layout, from the two supplied pictures.
  python3 tools/render/rocket2d.py <red view picture> <blue view picture>
The pictures show the board at the 3D map's own angle, so they are laid over it: same places, same toy sizes. Above them
the sky and planet carry on; below, the deck does, down both sides of the chest, with the planet between."""
import sys, json, cv2, numpy as np
sys.path.insert(0, 'tools/render')
import shrink
K, X0, Y0 = 1600 / 1233, 0, -45.0  # picture pixel -> board
TOP, BOT, LAP = 500, 1000, 40
# things on the deck, cut out of the picture (outlines); the first four stand against its edge
POD = [(0,736),(8,734),(55,730),(63,736),(75,763),(74,790),(64,811),(8,818),(0,817)]
RED = [(1175,755),(1186,750),(1232,743),(1232,823),(1222,826),(1173,800),(1171,788)]
NAVY = [(1180,893),(1187,873),(1201,857),(1232,848),(1232,940),(1226,940),(1181,913)]
TRUNK = [(40,1049),(82,1049),(88,1058),(85,1084),(70,1168),(25,1169),(16,1162),(17,1130),(29,1071)]
CRATE = [(1078,222),(1112,219),(1152,233),(1149,262),(1117,286),(1074,266)]
GOLD = [(1138,729),(1166,733),(1164,756),(1155,764),(1134,757),(1132,746)]
def noise(rng, h, w, sy, sx):
    """Soft cloudy noise, 0..1, with features about sy x sx pixels."""
    o = np.zeros((h, w), np.float32)
    for k in range(4):
        n = rng.random((max(2, int(h / sy * 2 ** k) + 2), max(2, int(w / sx * 2 ** k) + 2))).astype(np.float32); o += cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC) / 2 ** k
    return np.clip((o - o.min()) / (o.max() - o.min()), 0, 1)
def put(o, i, poly, x, y, k=1.0, flip=False, right=False):
    """Stand a cut-out on the deck with its left (or right) edge at x and its top at y, over a soft shadow."""
    q = np.array(poly); a, b = q.min(0), q.max(0) + 1; c = i[a[1]:b[1], a[0]:b[0]]
    m = np.zeros(c.shape[:2], np.uint8); cv2.fillPoly(m, [(q - a).astype(np.int32)], 255, cv2.LINE_AA); w, h = round(c.shape[1] * k), round(c.shape[0] * k)
    c = cv2.resize(c, (w, h), interpolation=cv2.INTER_CUBIC); m = cv2.resize(m, (w, h)) / 255.
    if flip: c, m = c[:, ::-1], m[:, ::-1]
    if right: x -= w
    H, W = o.shape[:2]; al, layer = np.zeros((H, W + 400), np.float32), np.zeros((H, W + 400, 3), np.float32); al[y:y+h, x+200:x+200+w] = m[:H-y]; layer[y:y+h, x+200:x+200+w] = c[:H-y]
    sh = np.maximum(np.roll(al, 9, 0), np.roll(al, (14, -8), (0, 1))); sh = cv2.GaussianBlur(sh, (0, 0), 6)[:, 200:200+W, None]
    al, layer = al[:, 200:200+W, None], layer[:, 200:200+W]; o[:] = o * (1 - sh * .55) * (1 - al) + layer * al
def light(o, pts, bgr):
    """A lit strip let into the deck, with its glow."""
    m = np.zeros(o.shape[:2], np.float32); cv2.fillPoly(m, [np.array(pts, np.int32)], 1, cv2.LINE_AA); c = np.float32(bgr)
    o += (cv2.GaussianBlur(m, (0, 0), 14) * .55)[..., None] * c * .8; o[:] = o * (1 - m[..., None]) + (c * .8 + 48) * m[..., None]
def sky(i, P):
    """P rows above the picture: the same sky, and the rest of the planet's round edge."""
    rng = np.random.default_rng(3); f = i.astype(np.float32); W = f.shape[1]
    cx, cy, R = 966.8, 353.7, 416.  # the planet's edge, fitted to the picture; it runs on flatter, and into shade, on the right
    Yg, Xg = np.mgrid[-P:140, 0:W].astype(np.float32); d = R - np.hypot((Xg - cx) * np.where(Xg > cx, .5, 1), Yg - cy)  # > 0 inside
    # colour by distance from the edge, measured where the picture shows bare sky and planet
    clean = np.zeros((140, W), bool); clean[2:128, 560:895] = True; clean[60:100, 565:612] = False
    dd, px = d[P:][clean], f[:140][clean]; at = np.arange(-190, 215, 5); prof = np.float32([np.median(px[np.abs(dd - t) < 6], 0) if (np.abs(dd - t) < 6).sum() > 30 else [np.nan] * 3 for t in at])
    for ch in range(3): ok = ~np.isnan(prof[:, ch]); prof[:, ch] = np.interp(at, at[ok], prof[ok, ch])
    prof = cv2.GaussianBlur(prof, (1, 5), 1)
    o = np.dstack([np.interp(d, at, prof[:, ch]) for ch in range(3)]).astype(np.float32)
    o *= (1 - .55 * np.clip((Xg - 960) / 260, 0, 1))[..., None]
    n = noise(rng, *o.shape[:2], 34, 90); cloud = np.clip((n - .55) * 4, 0, 1) * np.clip(d / 30, 0, 1); o = o * (1 - cloud[..., None] * .45) + np.float32([235, 200, 165]) * cloud[..., None] * .45
    dim = noise(rng, *o.shape[:2], 80, 200); o *= (.85 + .3 * dim)[..., None]
    for _ in range(int(P * W / 2600)):
        x, y = rng.integers(3, W - 3), rng.integers(2, P - 2)
        if d[y, x] < -45: cv2.circle(o, (int(x), int(y)), 1, [float(v) for v in np.float32([255, 225, 200]) * rng.uniform(.35, 1)], -1, cv2.LINE_AA)
    # what is left of the difference along the join fades upwards
    diff = cv2.GaussianBlur(f[:3].mean(0)[None] - o[P:P+3].mean(0)[None], (0, 0), 7)[0]; g = np.clip(1 - np.arange(P)[::-1] / 70, 0, 1).astype(np.float32)[:, None, None]
    return np.clip(o[:P] + diff[None] * g, 0, 255)
def deck(i, more):
    """`more` rows below the picture: steel deck left and right, its raised rim, and the planet far below between them."""
    rng = np.random.default_rng(8); f = i.astype(np.float32); h, W = f.shape[:2]; y = np.arange(more, dtype=np.float32)
    n = noise(rng, more, W, 40, 170); M = cv2.getRotationMatrix2D((W / 2, more / 2), 24, 1.6); n = cv2.warpAffine(n, M, (W, more), borderMode=cv2.BORDER_REFLECT)
    cl = np.clip((n - .5) * 3.6, 0, 1)[..., None]; o = np.float32([192, 94, 30]) * (1 - cl * .6) + np.float32([238, 198, 160]) * cl * .6
    o *= (1 - .45 * np.clip(y / 420, 0, 1))[:, None, None]
    floor = np.float32([106, 63, 56]) * (.86 + .28 * noise(rng, more, W, 60, 120))[..., None]
    for side in (0, 1):
        e = (362 - np.minimum(y, 520) * .22) if side == 0 else (830 + np.minimum(y, 520) * .22)  # where the deck ends
        X = np.arange(W, dtype=np.float32)[None]; d = (e[:, None] - X) if side == 0 else (X - e[:, None])  # > 0 on the deck
        a = np.clip(d + .5, 0, 1)[..., None]; g = floor.copy()
        # plates: seams converging like the picture's, with rivets where they cross
        for yy in range(70, more, 150):
            g[yy:yy+3] *= .62; g[yy+3:yy+5] *= 1.18
        for s in (95, 205):
            sx = (s - y * .1) if side == 0 else (W - s + y * .1); m = np.clip(2.2 - np.abs(X - sx[:, None]), 0, 1)[..., None]; g *= 1 - .4 * m
            for yy in range(70, more, 150):
                for dx, dy in ((-14, -13), (14, -13), (-14, 17), (14, 17)):
                    if 0 < yy + dy < more: cv2.circle(g, (int(sx[yy] + dx), yy + dy), 4, (150, 128, 122), -1, cv2.LINE_AA); cv2.circle(g, (int(sx[yy] + dx), yy + dy + 1), 2, (205, 185, 178), -1, cv2.LINE_AA)
        # rim: dark wall, lit top edge, blocks
        g = np.where((d < 46)[..., None], np.float32([134, 92, 84]) * (.94 + .12 * noise(rng, more, W, 30, 30))[..., None], g)
        g = np.where((d < 16)[..., None], np.float32([72, 42, 36]), g); g = np.where((np.abs(d - 17.5) < 1.6)[..., None], np.float32([190, 148, 136]), g); g = np.where((np.abs(d - 46) < 2)[..., None], np.float32([54, 32, 28]), g)
        for yy in range(118, more, 128): r = (d < 46)[yy:yy+4]; g[yy:yy+4][r] *= .5
        sh = np.clip(1 - np.maximum(-d, 0) / 26, 0, 1)[..., None] * (1 - a); o = o * (1 - .5 * sh); o = o * (1 - a) + g * a
    # the join: the picture's last colours melt into the new deck
    diff = cv2.GaussianBlur(f[-4:].mean(0)[None] - o[:4].mean(0)[None], (0, 0), 5)[0]; o += diff[None] * (np.clip(1 - y / 90, 0, 1) ** 1.5)[:, None, None]
    t = np.clip(1 - y[:9] / 9, 0, 1)[:, None, None]; o[:9] = o[:9] * (1 - t) + f[::-1][:9] * t
    for x, yy, dx, dy, c in ((150, 128, -10, 74, (90, 60, 255)), (W - 172, 200, 10, 74, (255, 190, 60)), (118, 430, -9, 66, (255, 190, 60)), (W - 150, 470, 9, 66, (90, 60, 255))):
        light(o, [(x, yy), (x + 15, yy), (x + 15 + dx, yy + dy), (x + dx, yy + dy)], c)
    for x, yy in ((228, 60), (W - 262, 96), (176, 318), (W - 214, 352)): light(o, [(x, yy), (x + 28, yy), (x + 26, yy + 13), (x - 3, yy + 13)], (60, 175, 255))
    return np.clip(o, 0, 255)
def ground(p):
    i = cv2.imread(p); h, W = i.shape[:2]; more = int(np.ceil((1600 + BOT - Y0) / K)) - h + 2; P = int(np.ceil((TOP + Y0) / K)) + 4
    o = np.concatenate([i.astype(np.float32), deck(i, more)])
    for n in range(4):  # over the join first: these finish what the picture's edge cuts through
        y = h - 42 + n * 186
        for poly, x, dy, k, flip, right in ((POD if n % 2 == 0 else NAVY, 0, 0, 1.2, n % 2 == 1, 0), (TRUNK, 12, 104, .95, 0, 0) if n % 2 == 0 else (GOLD, 84, 96, 1.05, 1, 0),
                                            (RED if n % 2 == 0 else POD, W, -14, 1.65 if n == 0 else 1.25, n % 2 == 1, 1), (GOLD, W - 104, 112, 1.05, 0, 1) if n % 2 == 0 else (CRATE, W - 12, 112, 1, 0, 1)):
            if y + dy + 150 < len(o): put(o, i, poly, x, y + dy, k, bool(flip), bool(right))
    o = np.concatenate([sky(i, P), o]).astype(np.float32)
    o = cv2.warpAffine(o, np.float32([[K, 0, X0], [0, K, Y0 - P * K + TOP]]), (1600, TOP + 1600 + BOT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return np.clip(o * 1.4 - cv2.GaussianBlur(o, (0, 0), 1.3) * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/rocket2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
for v, p in zip('rb', sys.argv[1:3]):
    g = ground(p); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/rocket2d-{v}.webp')
shrink.card('assets/boards/rocket2d-r.webp')
# places measured on the picture, named for the red view (the blue view is the same picture turned round)
at = dict(HB=(930, 178), a=(325, 168), b=(663, 238), c=(297, 362), e=(618, 412), d=(960, 362), x1=(418, 548), x2=(622, 548), x3=(832, 548),
          g=(237, 793), f=(628, 730), h=(1013, 790), i=(578, 985), j=(1053, 1112), HR=(195, 1110))
twin = dict(HB='HR', a='j', b='i', c='h', d='g', e='f', x1='x3', x2='x2'); twin.update({b: a for a, b in twin.items()})
coins = [(530, 250), (400, 315), (755, 335), (512, 440), (732, 440), (528, 529), (722, 529), (531, 606), (735, 606), (425, 690), (820, 690), (444, 822), (915, 870), (760, 1020)]
read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
base = read('js/layout.js')[1]['rocket']; pre, flat, post = read('js/layout-flat.js')
X, Y = lambda x: round(x * K + X0, 1), lambda y: round(y * K + Y0, 1)
flat['rocket2d'] = {v: {'nodes': {n: [X(at[n if v == 'r' else twin[n]][0]), Y(at[n if v == 'r' else twin[n]][1]), *q[2:4]] for n, q in base[v]['nodes'].items()},
    'medals': [[[X(x), Y(y), q[0][2]]] for (x, y), q in zip(coins if v == 'r' else coins[::-1], base[v]['medals'])]} for v in 'rb'}
open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
for v in 'rb': print(v, 'furthest from the 3D map:', max((round(np.hypot(p[0] - base[v]['nodes'][n][0], p[1] - base[v]['nodes'][n][1])), n) for n, p in flat['rocket2d'][v]['nodes'].items()))
