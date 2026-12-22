"""Winter Wonderland's 2D boards (winter2d-*.webp) and their layout, from the two supplied pictures.
  python3 tools/render/winter2d.py <red view picture> <blue view picture>
The pictures show the board at the 3D map's own angle, so they are laid exactly over it: same places, same toy sizes.
What reaches past the square board goes on in the -top and -bot strips."""
import sys, json, cv2, numpy as np
sys.path.insert(0, 'tools/render')
import shrink
K, X0, Y0 = 1.3673, 43.5, -96.0  # picture pixel -> board
TOP, BOT, LAP = 500, 1000, 40
# Snowy trees of the picture, cut out to carry the forest on down both sides of the chest (outline, clockwise from the tip)
TREES = [
    [(803,1213),(811,1232),(823,1254),(818,1261),(830,1262),(838,1285),(843,1298),(845,1308),(838,1315),(852,1325),(848,1335),(856,1342),(852,1355),(860,1368),(852,1380),(863,1392),(848,1400),(842,1415),(835,1421),(795,1414),(765,1419),(755,1405),(738,1393),(745,1380),(742,1362),(752,1352),(745,1340),(755,1330),(752,1320),(765,1310),(760,1298),(768,1285),(765,1272),(782,1262),(780,1250),(795,1235)],
    [(377,1211),(390,1235),(394,1244),(403,1250),(401,1262),(412,1268),(415,1283),(423,1297),(429,1305),(437,1318),(443,1331),(447,1342),(457,1360),(467,1373),(468,1384),(465,1395),(475,1408),(477,1422),(480,1445),(290,1445),(300,1432),(292,1413),(302,1400),(298,1390),(307,1375),(307,1360),(317,1341),(330,1326),(335,1311),(327,1303),(340,1290),(338,1280),(343,1268),(354,1255),(367,1240),(366,1234)],
    [(108,706),(117,722),(126,738),(127,748),(135,755),(140,768),(148,782),(153,798),(158,810),(156,824),(150,836),(140,850),(130,860),(100,869),(83,865),(70,855),(56,841),(62,825),(60,812),(67,796),(75,785),(81,763),(87,755),(92,738),(101,722)]]
def cut(i, poly):
    q = np.array(poly); x, y = q.min(0) - 6; X, Y = q.max(0) + 7; Y = min(Y, i.shape[0]); c = i[y:Y, x:X].copy()
    f = np.zeros(c.shape[:2], np.uint8); cv2.fillPoly(f, [q - (x, y)], 1)
    m = np.where(f, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8); m[cv2.erode(f, np.ones((13, 13)), borderValue=1) > 0] = cv2.GC_FGD
    cv2.grabCut(c, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    a = cv2.morphologyEx(((m & 1) > 0).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
    return c, cv2.GaussianBlur(a.astype(np.float32), (0, 0), .8)
def forest(o, i, end):
    """Rows of trees down both sides below the picture, standing on plain snow, nearer ones in front."""
    lib = [cut(i, t) for t in TREES]; rng = np.random.default_rng(5); H = len(o); todo = []
    for side in (0, 1):
        for r, y in enumerate(range(int(end) + 170, H + 420, 118)):  # y = where the row stands
            for j in range(3):
                x = (30, 175, 320)[j] + (70 if r % 2 else 0) + rng.integers(-18, 19); t = (r * 2 + j + side) % 3 if j < 2 else r % 2 * 2  # (the big one is cut off below: never on the open side)
                todo.append((y + int(rng.integers(-24, 25)), 1600 - x if side else x, t, (1.75, 1.35, 2.1)[t] * rng.uniform(.92, 1.08), rng.random() < .5))
    for y, x, t, k, flip in sorted(todo):
        c, a = lib[t]; w, h = int(c.shape[1] * k), int(c.shape[0] * k); c, a = cv2.resize(c, (w, h), interpolation=cv2.INTER_CUBIC), cv2.resize(a, (w, h))
        if flip: c, a = c[:, ::-1], a[:, ::-1]
        sh = np.zeros((h // 3, w + 60), np.float32); cv2.ellipse(sh, (w // 2 + 30, h // 6), (w // 2, h // 12), 0, 0, 360, .4, -1); sh = cv2.GaussianBlur(sh, (0, 0), 12)
        for img, al, x0, y0 in ((np.full((*sh.shape, 3), (150, 105, 95), np.uint8), sh, x - w // 2 - 30, y - h // 6), (c, a, x - w // 2, y - h)):
            xa, ya, xb, yb = max(0, x0), max(0, y0), min(1600, x0 + img.shape[1]), min(H, y0 + img.shape[0])
            if xa >= xb or ya >= yb: continue
            q = al[ya-y0:yb-y0, xa-x0:xb-x0, None]; o[ya:yb, xa:xb] = o[ya:yb, xa:xb] * (1 - q) + img[ya-y0:yb-y0, xa-x0:xb-x0] * q
    return o
def no_snowman(i):
    """Blue view: the upper of the two snowmen on the left goes; snow shaded from what surrounds it takes its place."""
    x0, y0, x1, y1 = 20, 165, 190, 385; c = i[y0:y1, x0:x1].astype(np.float32); m = np.zeros(c.shape[:2], np.uint8)
    for q in ([(86, 224), (110, 216), (138, 224), (142, 246), (136, 262), (152, 284), (152, 300), (137, 302), (142, 325), (134, 345), (70, 345), (66, 318), (50, 314), (40, 285), (40, 256), (54, 247), (76, 252)],
              [(60, 326), (98, 332), (98, 374), (66, 370), (60, 356)],  # a scrap of bush and the ragged edge of the paving
              [(112, 190), (131, 188), (139, 212), (151, 225), (156, 240), (154, 268), (120, 268)]):
        cv2.fillPoly(m, [np.array(q) - (x0, y0)], 1)
    m = cv2.dilate(m, np.ones((3, 3))); h = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV)
    snow = cv2.erode(((h[..., 2] > 195) & (h[..., 0] > 112) & (h[..., 0] < 145) & (m == 0)).astype(np.uint8), np.ones((5, 5)))
    k = 1 - snow[..., None].astype(np.float32); f = c * (1 - k) + c[snow > 0].mean(0) * k  # only snow lends its colour
    for _ in range(6000): f = f * (1 - k) + cv2.blur(f, (3, 3)) * k
    f += np.random.default_rng(1).normal(0, 1.2, f.shape[:2] + (1,)); a = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.6)[..., None]
    i[y0:y1, x0:x1] = np.clip(c * (1 - a) + f * a, 0, 255); return i
def ground(p, v):
    i = cv2.imread(p); i = no_snowman(i) if v == 'b' else i; h, w = i.shape[:2]; P = 520  # mirrored scenery beyond the picture, blurred away from its edge
    b = cv2.copyMakeBorder(i, P, P, P, P, cv2.BORDER_REFLECT_101)
    M = np.float32([[K, 0, X0 - P * K], [0, K, Y0 - P * K + TOP]]); size = (1600, TOP + 1600 + BOT)
    o = cv2.warpAffine(b, M, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
    top, end = Y0 + TOP, Y0 + TOP + h * K; y = np.arange(size[1], dtype=np.float32)
    t = np.clip(np.maximum(top - y, y - end) / 90, 0, 1)[:, None, None]
    o = o * (1 - t) + cv2.GaussianBlur(o, (0, 0), 24) * t
    snow = cv2.resize(np.random.default_rng(2).normal(0, 7, (26, 12, 1)).astype(np.float32), (1600, size[1]), interpolation=cv2.INTER_CUBIC)[..., None] + np.float32([238, 212, 214])
    t = np.clip((y - end + 40) / 70, 0, 1)[:, None, None]; o = forest(o * (1 - t) + snow * t, i, end)
    s = cv2.GaussianBlur(o.astype(np.float32), (0, 0), 1.3)
    return np.clip(o * 1.4 - s * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/winter2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
for v, p in zip('rb', sys.argv[1:3]):
    g = ground(p, v); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/winter2d-{v}.webp')
shrink.card('assets/boards/winter2d-r.webp')
# base centres measured on the pictures (far row first, named for the red view); sizes come from the 3D layout
at = dict(a=(404, 184), b=(581, 294), p1=(254, 299), p2=(833, 299), c=(401, 420), d=(705, 416), L=(213, 563), M=(552, 563), R=(878, 563),
          e=(371, 729), f=(714, 725), p3=(189, 906), p4=(923, 906), g=(509, 904), j=(761, 1114), HB=(793, 158), HR=(190, 1122))
twin = dict(a='j', b='g', p1='p4', p2='p3', c='f', d='e', L='R', M='M', HB='HR'); twin.update({b: a for a, b in twin.items()})
read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
base = read('js/layout.js')[1]['winter']; pre, flat, post = read('js/layout-flat.js')
flat['winter2d'] = {v: {'nodes': {n: [round(at[n if v == 'r' else twin[n]][0] * K + X0, 1), round(at[n if v == 'r' else twin[n]][1] * K + Y0, 1), *q[2:4]] for n, q in base[v]['nodes'].items()}, 'medals': base[v]['medals']} for v in 'rb'}
for v, i in (('r', 8), ('b', 1)):  # these two coins would touch the base beside them
    m = json.loads(json.dumps(flat['winter2d'][v]['medals'])); m[i][0][0] += 42; m[i][1][0] += 42; flat['winter2d'][v]['medals'] = m
open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
for v in 'rb': print(v, 'furthest from the 3D map:', max((round(np.hypot(p[0] - base[v]['nodes'][n][0], p[1] - base[v]['nodes'][n][1])), n) for n, p in flat['winter2d'][v]['nodes'].items()))
