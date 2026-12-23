"""The living sea on Caribbean Sea's 2D board: python3 tools/render/sea2d.py
From the finished boards (x 0..1600, y -480..1960) it makes bay2d-{r,b}-land.webp (islands, bridges, foam and
shadows, with the open water cut out), bay2d-{r,b}-afloat.webp (one sheet of the boats and buoys, which bob on their own), bay2d-{r,b}-lap{1,2}.webp (the little waves that run outward from every shore)
and bay2d-web.webp (the net of sunlight on the water; repeats every 800 units both ways), and prints the water's colours
and where everything afloat belongs (both go in SEA, js/board.js)."""
import sys, cv2, numpy as np
from scipy.spatial import cKDTree
from PIL import Image
PREVIEW = sys.argv[1] if len(sys.argv) > 1 else ''
Y0, Y1, T = -480, 1960, 800; blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); rng = np.random.default_rng(5)
SAILS = {'b': [[(133, 1383), (292, 1558), (142, 1580)], [(1447, 1408), (1592, 1583), (1433, 1608)]], 'r': [[(958, 1417), (1083, 1600), (958, 1608)]]}
def keep(m, big): n, lab, st, _ = cv2.connectedComponentsWithStats(m); return np.isin(lab, [k for k in range(1, n) if st[k, 4] > big]).astype(np.uint8)
def noise(h, w, s, seed): return blur(np.random.default_rng(seed).random((h, w), dtype=np.float32), s)
# the net of light: the borders between cells, squashed as the sea lies in perspective, thinner here and stronger there
gx, gy = 14, 25; cw = T / gx; P = np.stack(np.meshgrid(np.arange(gx), np.arange(gy)), -1).reshape(-1, 2) + rng.uniform(.02, .98, (gx * gy, 2))
def tilenoise(c, seed):
    g = np.random.default_rng(seed).random((c, c), dtype=np.float32); g = np.pad(g, 2, mode='wrap'); k = T // c; return cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[2 * k:2 * k + T, 2 * k:2 * k + T]
yy, xx = np.mgrid[0:T, 0:T].astype(np.float32); wx, wy = (tilenoise(20, 1) - .5) * 26, (tilenoise(20, 2) - .5) * 14
Q = np.stack([((xx + wx) / cw) % gx, ((yy + wy) / (T / gy)) % gy], -1).reshape(-1, 2).astype(np.float64); d, _ = cKDTree(P % [gx, gy], boxsize=[gx, gy]).query(np.minimum(Q, [gx - 1e-6, gy - 1e-6]), k=3)
e = (d[:, 1] - d[:, 0]).reshape(T, T).astype(np.float32); knot = (d[:, 2] - d[:, 0]).reshape(T, T).astype(np.float32); n1, n2 = tilenoise(10, 3), tilenoise(25, 4)
wide = .045 + .06 * n2; a = np.exp(-(e / wide) ** 2) * np.clip(n1 * 1.5 - .42 + (n2 - .5) * .9, .04, .9) + np.exp(-(knot / .2) ** 2) * .55 * n1 + np.exp(-(e / .28) ** 2) * .1
pad = np.pad(a, 20, mode='wrap'); a = np.clip(blur(pad, .8)[20:-20, 20:-20], 0, 1)
cv2.imwrite('assets/boards/bay2d-web.webp', np.dstack([np.broadcast_to(np.float32([255, 236, 150]), (T, T, 3)) + a[..., None] * np.float32([0, 16, 70]), a * 190]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
# --- the boats' outlines on the board. Foam and water are left out by colour, so an outline only has to be exact beside a bridge. ---
def outline(name):  # the ones bay2d.py put the boats together with
    src = open('tools/render/bay2d.py').read(); return eval(src[src.index(f'\n{name} = ') + len(name) + 4:].split('\n')[0])
K = 1600 / 1227; at = lambda poly, px, py, x, y: [((a - px) * K + x, (b - py) * K + y) for a, b in poly]
import json; src = open('js/layout-flat.js').read(); NODES = json.loads(src[src.index('{'):src.rindex('}') + 1])['bay2d']; place = lambda v, n: NODES[v]['nodes'][n][:2]
LEFT = [(98,1090),(122,1090),(124,1110),(228,1150),(226,1156),(131,1154),(281,1303),(299,1303),(303,1284),(322,1282),(327,1302),(340,1294),(359,1300),(361,1322),(350,1334),(345,1382),(334,1425),(318,1455),(240,1490),(170,1492),(100,1475),(50,1440),(30,1390),(28,1345),(8,1336),(8,1312),(22,1290),(98,1142)]
# (outline, lies over the land picture?, the end of a bridge that lies on its hull)
BOATS = {'r': [(at(outline('FAR'), 600, 150, *place('r', 'HB1')), 0, [(372,300),(372,263),(446,263),(446,244),(458,244),(466,300)]), (at(outline('FAR'), 600, 150, *place('r', 'HB2')), 0, [(1098,300),(1110,263),(1174,263),(1172,243),(1184,243),(1200,300)]),
               (at(outline('NEAR'), 1080, 1072, *place('r', 'HR')), 1, None)],
         'b': [(at(outline('FAR'), 0, 0, 0, -33), 0, [(728,300),(732,224),(742,224),(744,232),(796,232),(796,208),(806,208),(812,300)]), (LEFT, 1, None), (at(outline('NEAR'), 0, 0, 0, -33), 1, None)]}
# the near boats' sails, drawn exactly (white sail and bright water look alike), and the wedge beside them where the bridge shows
BIG = [[(936,1167),(944,1360),(812,1320)], [(956,1171),(1087,1353),(958,1364)], [(958,1136),(1048,1180),(958,1172)]]; WEDGE = [(806,1313),(932,1165),(932,1100),(840,1200),(803,1284)]; by = lambda q, dx, dy: [(a + dx, b + dy) for a, b in q]
SAIL = {('r', 2): (BIG, WEDGE), ('b', 2): ([by(q, 486, -18) for q in BIG], by(WEDGE, 486, -18)), ('b', 1): ([[(103,1143),(26,1298),(125,1312)], [(131,1153),(283,1303),(150,1338)], [(124,1113),(224,1151),(128,1151)]], None)}
def spread(img, known, reach):
    """Carry the known part of a picture `reach` px further, each new pixel like the known one nearest to it."""
    d, lab = cv2.distanceTransformWithLabels(1 - known, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(known > 0); of = np.zeros((lab.max() + 1, 2), int); of[lab[ys, xs]] = np.stack([ys, xs], 1)
    q = of[lab]; o = img[q[..., 0], q[..., 1]]; s = np.dstack([blur(o[..., c], 1.2) for c in range(o.shape[2])]); return np.where((known > 0)[..., None], img, s), ((d <= reach)).astype(np.uint8)
for v in 'rb':
    b, t, o = [cv2.imread(f'assets/boards/bay2d-{v}{x}.webp') for x in ('', '-top', '-bot')]; i = np.vstack([t[500 + Y0:540], b[40:1560], o[:Y1 - 1560]]); f = i.astype(np.float32); hh, ww = i.shape[:2]
    hsv = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); h, s, V = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    water = ((h >= 88) & (h <= 104) & (V > 175)) | ((V > 232) & (s < 120) & (h > 80) & (h < 112))
    m = keep(cv2.morphologyEx((~water).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))), 350); m = 1 - keep(1 - m, 420)
    for p in SAILS[v]: cv2.fillPoly(m, [np.int32(p) + [0, -240 - Y0]], 1)
    solid = np.clip(blur(cv2.dilate(m, np.ones((3, 3))).astype(np.float32), 1) * 1.15, 0, 1)
    dist = cv2.distanceTransform(1 - m, cv2.DIST_L2, 5); white = np.clip((f[..., 2] - 75) / 110, 0, 1) * (dist < 52); thick = blur((white > .45).astype(np.float32), 7); foam = white * np.clip((thick - .16) / .14, 0, 1)
    open_ = ((m == 0) & (dist > 60) & (f[..., 2] < 60)); rows = np.float32([np.median(f[y][open_[y]], 0) if open_[y].sum() > 60 else [np.nan] * 3 for y in range(hh)]); ok = ~np.isnan(rows[:, 0])
    rows = np.stack([np.interp(np.arange(hh), np.where(ok)[0], rows[ok, k]) for k in range(3)], 1).astype(np.float32); rows = np.stack([np.convolve(np.pad(rows[:, k], 100, mode='edge'), np.ones(201) / 201, 'valid') for k in range(3)], 1)
    print(v, [('#%02x%02x%02x' % tuple(int(round(c)) for c in rows[y][::-1])) for y in np.linspace(0, hh - 1, 7).astype(int)])
    w = ((m == 0) & (white < .3)).astype(np.float32); L = f[..., :2].mean(2); low = blur(L * w, 6) / np.maximum(blur(w, 6), 1e-3); shade = np.clip((rows[:, :2].mean(1)[:, None] - 5 - low) / 110, 0, .6) * np.clip((70 - dist) / 30, 0, 1); shade = np.clip(blur(shade, 3) - .03, 0, 1)  # what stands in the sea darkens it
    top = 1 - (1 - solid) * (1 - foam); edge = np.clip(1 - np.minimum(np.arange(hh), np.arange(hh)[::-1]) / 90, 0, 1)[:, None]; top = np.maximum(top, edge); al = top + (1 - top) * shade
    col = (f * top[..., None] + np.float32([120, 62, 0]) * ((1 - top) * shade)[..., None]) / np.maximum(al, 1e-3)[..., None]
    al = np.where(al < .012, 0, al)
    # what is afloat: boats by their outlines, buoys by their red
    rgba = np.dstack([col, al * 255]).astype(np.float32); parts = []
    for bi, (poly, over, front) in enumerate(BOATS[v]):
        q = np.zeros((hh, ww), np.uint8); cv2.fillPoly(q, [np.int32(np.round(poly)) + [0, -Y0]], 1); z = keep(cv2.morphologyEx(q & m, cv2.MORPH_OPEN, np.ones((3, 3))), 400); z = 1 - keep(1 - z, 900); sails, wedge = SAIL.get((v, bi), ([], None))
        if wedge: cv2.fillPoly(z, [np.int32(wedge) + [0, -Y0]], 0)
        for t in sails: cv2.fillPoly(z, [np.int32(t) + [0, -Y0]], 1)
        if front: cv2.fillPoly(z, [np.int32(front) + [0, -Y0]], 0); z = keep(z, 400)
        parts.append((z, over, 'boat'))
    red = (((h < 9) | (h > 172)) & (s > 150) & (V > 130)).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    for k in range(1, n):
        x, y, bw, bh, area = st[k]
        if 600 < area < 14000 and x > 6 and x + bw < ww - 6 and bh > bw * 1.1 and -330 < y + Y0 and y + bh + Y0 < 1850 and red[lab == k].mean() > .25: q = cv2.morphologyEx((lab == k).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))); parts.append((keep(q, 500), 0, 'buoy'))
    gone = np.zeros((hh, ww), np.uint8); sprites = []
    for z, *_ in parts: gone |= z
    other = keep(cv2.morphologyEx(m & (1 - cv2.dilate(gone, np.ones((5, 5)))), cv2.MORPH_OPEN, np.ones((5, 5))), 700); others = np.clip(blur(cv2.dilate(other, np.ones((5, 5))).astype(np.float32), 1) * 1.2, 0, 1)
    for z, over, kind in parts:  # no foam or shade clings to masts and sails
        ys = np.where(z)[0]; cut = ys.min() + (ys.max() - ys.min()) * ((.62 if over else .52) if kind == 'boat' else .7); rim = blur(cv2.dilate(z, np.ones((25, 25))).astype(np.float32), 3) * np.clip((cut - np.arange(hh)) / 12, 0, 1)[:, None]; rgba[..., 3] *= 1 - rim * (1 - others)
    for z, over, kind in parts:
        soft = blur(cv2.dilate(z, np.ones((3, 3))).astype(np.float32), .9)
        if over: pic, a = spread(f, z, 3)[0], np.clip(soft * 1.1, 0, 1)
        else: pic, near_ = spread(f, cv2.erode(z, np.ones((3, 3))), 15); a = np.maximum(np.clip(soft * 1.1, 0, 1), near_ * np.where(cv2.distanceTransform(1 - z, cv2.DIST_L2, 5) < 7, np.clip((top - .6) / .3, 0, 1), other))  # it goes on beneath the foam and the bridge
        ys, xs = np.where(a > .02); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; foot = np.where(z)[0].max()
        sprites.append((kind, over, x0, y0, np.dstack([pic, a * 255])[y0:y1, x0:x1], (foot - y0) / (y1 - y0)))
    up = np.zeros_like(gone)
    for z, over, _ in parts:
        if over: up |= z
        else: rgba[..., 3] *= 1 - np.clip(blur(z.astype(np.float32), .8), 0, 1)
    hole = cv2.dilate(up, np.ones((5, 5))); fill, reach = spread(rgba, 1 - hole, 16); rgba = np.where(hole[..., None] > 0, fill * np.dstack([np.ones((hh, ww, 3)), reach]), rgba); col, al = rgba[..., :3], rgba[..., 3] / 255
    full = np.dstack([np.where(al[..., None] > 0, col, np.float32([200, 150, 20]))[..., ::-1], al * 255]).clip(0, 255).astype(np.uint8); Image.fromarray(full).save(f'assets/boards/bay2d-{v}-land.webp', quality=82, alpha_quality=80, method=6)
    x = y = line = 0; spots = []; aw = 760; sheet = np.zeros((2400, aw, 4), np.float32)
    for kind, over, x0, y0, p, foot in sorted(sprites, key=lambda q: -q[4].shape[0]):
        ph, pw = p.shape[:2]
        if x + pw > aw: x, y, line = 0, y + line + 4, 0
        sheet[y:y + ph, x:x + pw] = p; spots.append([int(q) for q in (over, kind == 'boat', x0, y0 + Y0, pw, ph, x, y, round(foot * 100))]); x += pw + 4; line = max(line, ph)
    sheet = sheet[:y + line]; Image.fromarray(np.where(sheet[..., 3:] > 0, sheet, 0)[..., [2, 1, 0, 3]].clip(0, 255).astype(np.uint8)).save(f'assets/boards/bay2d-{v}-afloat.webp', quality=86, alpha_quality=85, method=6)
    print(v, 'afloat', [aw, y + line], str(spots).replace(' ', ''))
    if PREVIEW: z = np.zeros((hh, ww, 3), np.float32) + [200, 0, 200]; a = al[..., None]; cv2.imwrite(f'{PREVIEW}/land-{v}.png', (z * (1 - a) + col * a).clip(0, 255)); a = sheet[..., 3:] / 255; cv2.imwrite(f'{PREVIEW}/afloat-{v}.png', ([200, 0, 200] * (1 - a) + sheet[..., :3] * a).clip(0, 255))
    shore = keep((foam > .4).astype(np.uint8), 60); out = cv2.distanceTransform(1 - np.maximum(m, cv2.morphologyEx(shore, cv2.MORPH_CLOSE, np.ones((9, 9)))), cv2.DIST_L2, 5); near = cv2.distanceTransform(1 - shore, cv2.DIST_L2, 5)
    wob = (noise(hh, ww, 14, 7) - .5) * 330; br = noise(hh, ww, 10, 8); br = np.clip((br - br.mean()) / br.std() * .55 + .62, 0, 1)
    for k, r in enumerate((9, 23)):
        a = np.exp(-((out - r - wob * .5) / (2.7 - k * .3)) ** 2) * br * np.clip((r + 16 - near) / 9, 0, 1) * (out > 1.5) * (.95 - .25 * k); a = cv2.resize(blur(a, .8), (ww // 2, hh // 2), interpolation=cv2.INTER_AREA)
        cv2.imwrite(f'assets/boards/bay2d-{v}-lap{k + 1}.webp', np.dstack([np.full((*a.shape, 3), [255, 252, 232], np.float32), a * 255]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 76])
