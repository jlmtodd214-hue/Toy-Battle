"""The pictures for the Volcanic Jungle's win: python3 tools/render/lavawin2d.py <picture> [folder where the two boards are kept between runs]
  lava2d-w-{far,near}-{r,b}.webp  each temple in both colours, cut out (boxes: BOX)
  lava2d-w-bare-{far,near}.webp   the jungle where it stood      lava2d-w-cracks-{far,near}.webp  glowing cracks in it, three stages
  lava2d-w-hot-{far,near}.webp    its shape, molten              lava2d-w-pit.webp  the lava it sinks into; -lip.webp  the near edge of that
  lava2d-w-jet.webp  the fountain, two shapes    lava2d-w-bomb.webp  a burning rock    lava2d-w-globs.webp  drops of lava and hot stones
  lava2d-w-bits-{r,b}.webp  blocks of the temple    lava2d-w-ash.webp  dark smoke, four shapes"""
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
def over(o, rgb, a):  # paint on a picture with alpha (0 to 1), not premultiplied
    a = a[..., None] if a.ndim == 2 else a; A = o[..., 3:] ; n = a + A * (1 - a); o[..., :3] = (np.asarray(rgb, np.float32) * a + o[..., :3] * A * (1 - a)) / np.maximum(n, 1e-4); o[..., 3:] = n
def out(o): return np.dstack([o[..., :3], o[..., 3] * 255])
LAVA = [np.float32(c) for c in ((14, 20, 120), (10, 62, 232), (20, 140, 255), (70, 220, 255), (205, 250, 255))]  # dark edge to white heat
def heat(t):
    t = np.clip(t, 0, 1)[..., None] * 4; r = LAVA[0]
    for k in range(4): r = r + (LAVA[k + 1] - LAVA[k]) * np.clip(t - k, 0, 1)
    return r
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
        glow = np.clip(.42 + .5 * noise(h, w, 34, 8) + .25 * noise(h, w, 13, 9) - .2, 0, 1); save(f'hot-{where}', np.dstack([heat(glow), m * 255]), 80)
        cracks(where, m, w, h)
def cracks(where, m, w, h):
    """Branching lines from where the bombs hit; a stage holds all of the one before."""
    rng = np.random.default_rng(5); s = 3; hits = [(.36, .5), (.66, .62), (.5, .24)]; sheet = []; lines = np.zeros((h * s, w * s), np.float32)
    def walk(p, a, n, wd):
        for i in range(n):
            a += rng.uniform(-.95, .95); q = p + np.float32([np.cos(a), np.sin(a) * .9]) * rng.uniform(15, 27); cv2.line(lines, tuple(int(c * s) for c in p), tuple(int(c * s) for c in q), 1, max(1, int(wd * s * (1 - i / (n + 1)))), cv2.LINE_AA)
            if wd > 4 and rng.random() < .3: walk(q, a + rng.choice([-1, 1]) * rng.uniform(.6, 1.1), n - i - 1, wd * .62)
            p = q
    for k, (fx, fy) in enumerate(hits):
        for j in range(5): walk(np.float32([fx * w, fy * h]), j * 1.257 + rng.uniform(-.3, .3), 5, 7.5)
        l = cv2.resize(lines, (w, h), interpolation=cv2.INTER_AREA); o = np.zeros((h, w, 4), np.float32); near = np.clip(blur(l, 7) * 1.7, 0, 1)
        over(o, LAVA[1], near * .75); over(o, (12, 16, 44), np.clip(blur(l, 1.7) * 2.1, 0, 1)); over(o, heat(.55 + .45 * l), np.clip(l * 1.25, 0, 1)); o[..., 3] *= m; sheet.append(out(o))
    save(f'cracks-{where}', np.concatenate(sheet, 1), 84)
def pit():
    W, H = 760, 420; s = 2; yy, xx = np.mgrid[:H, :W].astype(np.float32); cx, cy = W / 2, H / 2; A, B = 270, 132; an = np.arctan2((yy - cy) / B, (xx - cx) / A); r = np.hypot((xx - cx) / A, (yy - cy) / B)
    wob = sum(a * np.sin(n * an + p) for n, a, p in ((3, .03, .4), (5, .028, 2.1), (8, .02, 4.2), (13, .013, 1.0))); d = (1 + wob - r); o = np.zeros((H, W, 4), np.float32)
    over(o, np.float32([30, 34, 58]) * (.8 + .4 * noise(H, W, 10, 2)[..., None]), np.clip((d + .34 + .1 * noise(H, W, 22, 6)) / .16, 0, 1) * .9)  # scorched ground round it
    # the rim: stones side by side, lit from the lava within
    lip = np.zeros((H, W, 4), np.float32); rng = np.random.default_rng(4); n = 30; ring = sorted(range(n), key=lambda k: np.sin(k / n * 6.283))
    glow = np.zeros((H, W), np.float32)
    lava = np.clip(d / .02, 0, 1); web = np.abs(noise(H, W, 46, 11) + .5 * noise(H, W, 23, 12) - .75); hot = np.clip(.5 + .5 * np.exp(-(web / .07) ** 2) - .1 * np.clip(1 - d * 3, 0, 1), 0, 1); over(o, heat(hot), lava); over(o, LAVA[1], lava * np.exp(-(d / .09) ** 2) * .8)
    for k in ring:
        a = (k + rng.uniform(-.25, .25)) / n * 6.283; w = 1 + float(sum(q * np.sin(m * (a if a < np.pi else a - 6.283) + p) for m, q, p in ((3, .03, .4), (5, .028, 2.1), (8, .02, 4.2)))); X, Y = cx + np.cos(a) * A * (w + .035), cy + np.sin(a) * B * (w + .06); R = rng.uniform(27, 40); up = R * rng.uniform(.62, .85) * (1.15 if np.sin(a) > 0 else .95)
        c = [(X + np.cos(t) * R * rng.uniform(.86, 1.1), Y + np.sin(t) * R * .62 * rng.uniform(.88, 1.1)) for t in np.linspace(0, 6.283, 9)[:-1]]; body = cv2.convexHull(np.float32(c + [(px, py - up * .6) for px, py in c]))[:, 0]; top = np.float32([(X + (px - X) * .74, Y + (py - Y) * .7 - up * .62) for px, py in c]); mid = np.float32([X, Y])
        m1, m2 = poly((H, W), body, 2), poly((H, W), top, 2); edge = poly((H, W), [tuple(mid + (q - mid) * 1.09) for q in body], 2); hue = np.float32([66, 52, 72]) * rng.uniform(.9, 1.12)
        for t in ((o, lip) if np.sin(a) > .12 else (o,)):
            over(t, (26, 18, 30), edge); over(t, hue * .72, m1); warm = np.clip(1 - np.abs((xx - cx) * -np.cos(a) + (yy - cy) * -np.sin(a) + np.hypot(X - cx, Y - cy) - R * .75) / (R * .6), 0, 1); over(t, (24, 84, 236), m1 * warm * .85); over(t, hue * 1.45, m2); over(t, hue * 1.9, np.clip(m2 - np.roll(m2, 3, 0), 0, 1) * .8)
    save('pit', out(o), 88); save('lip', out(lip), 88)
def rock(N, seed, k=.4, fire=True):
    """A faceted stone with lava in its cracks."""
    rng = np.random.default_rng(seed); yy, xx = np.mgrid[:N, :N].astype(np.float32); c = N / 2; R = N * k; n = 26; P = np.float32([(c + np.cos(a) * r, c + np.sin(a) * r) for a, r in zip(rng.uniform(0, 6.283, n), R * np.sqrt(rng.uniform(0, 1, n)))]); D = np.stack([np.hypot(xx - p[0], yy - p[1]) for p in P]); I = D.argmin(0); S = np.sort(D, 0); gap = S[1] - S[0]
    an = np.arctan2(yy - c, xx - c); body = np.clip(R * (1 + .06 * np.sin(3 * an + seed) + .05 * np.sin(5 * an + 2)) - np.hypot(xx - c, yy - c) + .5, 0, 1); sun = -(P[:, 0] - c + (P[:, 1] - c) * 1.3) / R; tone = np.clip(.95 + .42 * sun + rng.uniform(-.1, .1, n), .45, 1.6)[I][..., None]
    o = np.zeros((N, N, 4), np.float32); over(o, (14, 12, 34), np.clip(blur(cv2.dilate(body, np.ones((5, 5))), .8), 0, 1)); over(o, np.float32([62, 50, 70]) * tone, body); hot = np.exp(-(gap / (N * .014)) ** 2) * (noise(N, N, N // 4, seed + 3) > .3); over(o, LAVA[1], np.clip(blur(hot, N * .025) * 1.4, 0, 1) * body * .85); over(o, heat(.5 + .5 * hot), np.clip(hot * 1.2, 0, 1) * body); return o
def bomb():
    N = 256; o = np.zeros((N, N, 4), np.float32); yy, xx = np.mgrid[:N, :N].astype(np.float32); r = np.hypot(xx - 128, yy - 128) / 128; an = np.arctan2(yy - 128, xx - 128)
    f = np.clip((.88 + .09 * np.sin(7 * an + 1) + .06 * np.sin(11 * an + 3) - r) / .3, 0, 1); over(o, heat(.25 + .7 * f), np.clip(f * 1.6, 0, 1)); q = rock(N, 7, .33); over(o, q[..., :3], q[..., 3]); save('bomb', out(o), 90)
def globs():
    N = 128; cells = []; yy, xx = (np.mgrid[:N, :N].astype(np.float32) - 63.5) / 64
    for k in range(2):  # a round drop, a long one that points up
        t = np.clip((yy + .85) / 1.7, 0, 1); wide = .5 + .06 * np.sin(np.arctan2(yy, xx) * 3 + 1) if k == 0 else .46 * np.clip(np.sin(np.clip(t, 0, 1) ** 1.5 * np.pi), 0, 1) ** .75 + 1e-3; d = (wide - np.hypot(xx, yy)) if k == 0 else np.where(np.abs(yy) < .85, wide - np.abs(xx), -1); o = np.zeros((N, N, 4), np.float32)
        over(o, LAVA[0], np.clip((d + .07) / .03, 0, 1)); over(o, heat(.25 + d * 2.1), np.clip(d / .03, 0, 1)); over(o, LAVA[4], np.exp(-(((xx + .14) / .09) ** 2 + ((yy + (.18 if k == 0 else -.12)) / .13) ** 2)) * .9); cells.append(out(o))
    cells += [out(rock(N, 11, .4)), out(rock(N, 23, .36))]; save('globs', np.concatenate(cells, 1), 90)
def jet():
    """The fountain: many streams that fly up and curl over, painted from the dark outer ones to the white core."""
    W, H = 520, 640; s = 2; cells = []
    for k in range(2):
        rng = np.random.default_rng(31 + k); o = np.zeros((H, W, 4), np.float32); st = []
        for i in range(34):
            u = rng.uniform(-1, 1); vx, vy = u * 120 + rng.uniform(-14, 14), rng.uniform(.62, 1) * (1 - .35 * abs(u)) * 985; L = rng.uniform(.62, .98); st.append((abs(u), [(W / 2 + u * 20 + vx * t * 1.05, H - 12 - vy * t + 430 * t * t) for t in np.linspace(0, L * vy / 430 * .62, 26)], rng.uniform(13, 23) * (1 - .3 * abs(u))))
        for grow, tone in ((5, LAVA[0]), (1.5, LAVA[1]), (-4, LAVA[2]), (-9, LAVA[3]), (-13.5, LAVA[4])):
            m = np.zeros((H * s, W * s), np.uint8)
            for u, p, wd in st:
                n = len(p)
                for i in range(n - 1):
                    f = i / (n - 1); r = (wd * (1.05 - .5 * f) + (6 * np.sin(np.clip((f - .72) / .28, 0, 1) * np.pi))) + grow - (u * 7 + f * 7 if grow < -3 else 0)
                    if r > .6: cv2.line(m, tuple(int(c * s) for c in p[i]), tuple(int(c * s) for c in p[i + 1]), 255, int(r * s), cv2.LINE_AA)
            over(o, tone, cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255)
        cells.append(out(o))
    save('jet', np.concatenate(cells, 1), 86)
def bits():
    """Blocks broken from the temple: four of gold stone, two in its colour, each a box seen from above."""
    N = 96; gold, red, blue = (70, 178, 240), (34, 40, 214), (226, 128, 30)
    for v, tint in (('r', red), ('b', blue)):
        rng = np.random.default_rng(6); cells = []
        for k in range(6):
            c = np.float32(tint if k % 3 == 2 else gold); a = rng.uniform(0, 6.28); w, d, h = rng.uniform(22, 31), rng.uniform(15, 24), rng.uniform(16, 24); u, q = np.float32([np.cos(a), np.sin(a) * .62]), np.float32([-np.sin(a), np.cos(a) * .62]); m = np.float32([N / 2, N / 2 - h / 2]); top = [m + u * w * i + q * d * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; o = np.zeros((N, N, 4), np.float32); hull = cv2.convexHull(np.float32(top + [p + (0, h) for p in top]))[:, 0]; mid = hull.mean(0)
            over(o, c * .22, poly((N, N), [mid + (p - mid) * 1.1 for p in hull]))
            for i in range(4):
                e, f = top[i], top[(i + 1) % 4]
                if (e + f)[1] / 2 > m[1]: over(o, c * (.55 if (e + f)[0] / 2 < m[0] else .72), poly((N, N), [e, f, f + (0, h), e + (0, h)]))
            over(o, c * 1.04, poly((N, N), top)); over(o, np.minimum(c * 1.3 + 22, 255), poly((N, N), top) - poly((N, N), [m + (p - m) * .84 for p in top]) * .999); cells.append(out(o))
        save(f'bits-{v}', np.concatenate(cells, 1), 90)
def ash():
    i = cv2.imread('assets/boards/trenches2d-w-puffs.webp', -1).astype(np.float32)[440:]; L = i[..., :3].mean(2) / 255; L = np.clip((L - .4) / .5, 0, 1)[..., None]; yy = (np.mgrid[:220, :880][0] / 220)[..., None]; c = np.float32([44, 36, 46]) * (1 - L) + np.float32([112, 100, 112]) * L; c = c + np.float32([10, 70, 190]) * np.clip((yy - .56) / .3, 0, 1) * (.35 + .5 * (1 - L)); save('ash', np.dstack([c, i[..., 3]]), 86)
def job(n):
    if n != 'temples': return globals()[n]()
    g, keep = {}, sys.argv[2] if len(sys.argv) > 2 else ''
    for v in 'rb': f = f'{keep}/g_{v}.npy'; g[v] = np.load(f) if keep and os.path.exists(f) else J.ground(sys.argv[1], v)
    temples(g)
if __name__ == '__main__':
    with Pool(4) as p: p.map(job, ('temples', 'pit', 'jet', 'bomb', 'globs', 'bits', 'ash'), 1)
