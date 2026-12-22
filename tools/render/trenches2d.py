"""Battlefield's 2D boards (trenches2d-*.webp) and their layout, from the two supplied pictures.
  python3 tools/render/trenches2d.py <red view picture> <blue view picture>
The pictures show the board at the 3D map's own angle, so they are laid over it: same places, same toy sizes. Below them
the sand carries on, with the picture's own rocks, crates and plants down both sides of the chest."""
import sys, json, cv2, numpy as np
sys.path.insert(0, 'tools/render')
import shrink
from flat_ext import quilt
K, X0, Y0 = 1600 / 1225, 0, -53.0  # picture pixel -> board
TOP, BOT, LAP = 500, 1000, 40
# scenery cut out of the picture (outline); all but the last two stand against the picture's edge
ROCK = [(0,628),(24,628),(54,660),(46,676),(66,676),(98,700),(118,722),(118,758),(92,778),(88,796),(68,838),(24,842),(0,836)]
CRATES = [(1224,1030),(1200,1045),(1182,1066),(1165,1060),(1140,1062),(1126,1085),(1124,1150),(1140,1170),(1165,1170),(1180,1162),(1178,1172),(1163,1180),(1161,1206),(1172,1213),(1190,1206),(1224,1203)]
ROCKS = [(0,1034),(30,1034),(47,1046),(62,1074),(74,1100),(80,1130),(112,1144),(112,1188),(152,1200),(158,1235),(148,1262),(112,1270),(80,1262),(75,1247),(60,1238),(0,1226)]
PLANT = [(1078,1212),(1104,1212),(1102,1186),(1118,1190),(1126,1212),(1144,1194),(1160,1194),(1152,1216),(1162,1226),(1146,1238),(1146,1262),(1128,1262),(1100,1264),(1092,1254),(1106,1238),(1084,1226)]
STONE = [(1155,1012),(1165,998),(1180,999),(1190,1014),(1184,1026),(1168,1028),(1156,1020)]
def cut(i, poly):
    q = np.array(poly); x, y = np.maximum(q.min(0) - 6, 0); X, Y = np.minimum(q.max(0) + 7, i.shape[1::-1]); c = i[y:Y, x:X].copy()
    f = np.zeros(c.shape[:2], np.uint8); cv2.fillPoly(f, [q - (x, y)], 1)
    m = np.where(f, cv2.GC_PR_FGD, cv2.GC_BGD).astype(np.uint8); m[cv2.erode(f, np.ones((15, 15)), borderValue=1) > 0] = cv2.GC_FGD
    cv2.grabCut(c, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    a = cv2.morphologyEx(((m & 1) > 0).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
    return c, cv2.GaussianBlur(a.astype(np.float32), (0, 0), .7)
def put(o, piece, x, y, k=1.0, flip=False, right=False, shade=True):
    """Stand a cut-out on the sand (x = its left edge, or right edge), with the picture's long shadow to the lower right."""
    c, a = piece; w, h = round(c.shape[1] * k), round(c.shape[0] * k); c, a = cv2.resize(c, (w, h), interpolation=cv2.INTER_CUBIC), cv2.resize(a, (w, h))
    if flip: c, a = c[:, ::-1], a[:, ::-1]
    if right: x -= w
    H, W = o.shape[:2]; full = np.zeros((H + 200, W + 200), np.float32); full[y:y+h, x+100:x+100+w] = a; full = full[:H]
    n = max(8, int(h * .3)); sh = np.zeros_like(full)
    for d in range(0, n, 2): sh = np.maximum(sh, np.roll(full, (int(d * .55), d), (0, 1)))
    sh = cv2.GaussianBlur(sh, (0, 0), 2.5)[:, 100:100+W, None] * shade; o *= 1 - sh * np.float32([.14, .27, .25])
    al = full[:, 100:100+W, None]; layer = np.zeros_like(o); x0, x1 = max(0, x), min(W, x + w); layer[y:y+h, x0:x1] = c[:H-y, x0-x:x1-x]
    o[:] = o * (1 - al) + layer * al
def extend(i, more, cuts, shade):
    """The picture with `more` rows of sand below it. cuts = outlines of what its lower edge cuts through."""
    h = len(i); s = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); ok = (s[..., 0] > 11) & (s[..., 0] < 18) & (s[..., 2] > 236) & (s[..., 1] > 125) & (s[..., 1] < 165)
    ok = cv2.morphologyEx(ok.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5)))
    f = i.astype(np.float32); o = np.concatenate([f, quilt(f, ok > 0, f[-32:], more)])
    # shadows lying across the edge fade out below it
    edge = cv2.GaussianBlur(f[-8:].mean(0)[None], (0, 0), 5)[0]; plain = np.median(f[-200:][ok[-200:] > 0], 0)
    for d in range(110):
        t = (1 - d / 110) ** 1.3; o[h + d] *= 1 - t * (1 - np.clip(np.roll(edge, d // 2, 0) / plain, .62, 1.03))
    # what the edge cuts through is finished with its own reflection
    m = np.concatenate([i, i[::-1][1:120]])
    for q in cuts:
        c, a = cut(m, q + [(x, 2 * (h - 1) - y) for x, y in reversed(q)]); x, y = max(0, min(x for x, _ in q) - 6), min(y for _, y in q) - 6
        a = a.copy(); a[:h - y - 3] = 0; put(o, (c, a), x, y, shade=shade)
    return o
def ground(p):
    i = cv2.imread(p); h, w = i.shape[:2]; more = int(np.ceil((1600 + BOT - Y0) / K)) - h + 2; P = int(np.ceil((TOP + Y0) / K)) + 4
    o = extend(i, more, ([(0,1229),(40,1234),(78,1250),(104,1284)], [(108,1272),(136,1274),(140,1240),(152,1244),(158,1262),(180,1243),(188,1248),(178,1268),(194,1284)],
              [(1055,1284),(1066,1262),(1090,1254),(1125,1260),(1142,1284)], [(1141,1284),(1150,1240),(1176,1210),(1224,1204)]), True)
    up = lambda q: [(x, h - 1 - y) for x, y in q]  # above: the same, upside down
    sky = extend(i[::-1].copy(), P, [up(q) for q in ([(0,68),(28,62),(48,40),(50,0)], [(50,0),(44,20),(62,30),(42,44),(60,62),(82,74),(88,44),(118,38),(104,20),(120,0)],
              [(1068,0),(1074,12),(1092,14),(1088,32),(1108,34),(1136,28),(1142,0)], [(1140,0),(1142,40),(1162,66),(1190,70),(1224,54)])], False)
    rock, crates, rocks, plant, stone = (cut(i, q) for q in (ROCK, CRATES, ROCKS, PLANT, STONE))
    L = [(crates, 1), (rock, 0), (rocks, 0), (crates, 1)]; R = [(rock, 1), (crates, 0), (rocks, 1), (rock, 1)]
    for n in range(4):
        y = h + 62 + n * 178
        for side, (piece, flip) in ((0, L[n]), (1, R[n])):
            yy = y + side * 24
            if yy + piece[0].shape[0] < len(o): put(o, piece, w if side else 0, yy, 1, bool(flip), bool(side))
        for piece, x, dy, k in ((plant, 128, 96, .9), (stone, 178, 150, 1), (stone, w - 160, 20, .8), (plant, w - 205, 128, .95)):
            if y + dy + 90 < len(o): put(o, piece, x + (n % 2) * 14, y + dy, k, n % 2 == 1)
    o = np.concatenate([sky[h:][::-1], o])
    for piece, x, y, k, flip, right in ((rocks, 0, P - 330, 1, 0, 0), (crates, w, P - 270, 1, 0, 1), (stone, 150, P - 90, 1, 0, 0), (plant, w - 210, P - 150, .85, 1, 0)): put(o, piece, x, y, k, bool(flip), bool(right))
    o = cv2.warpAffine(o, np.float32([[K, 0, X0], [0, K, Y0 - P * K + TOP]]), (1600, TOP + 1600 + BOT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return np.clip(o * 1.4 - cv2.GaussianBlur(o, (0, 0), 1.3) * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/trenches2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
def view(v, p):
    g = ground(p); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/trenches2d-{v}.webp')
for v, p in zip('rb', sys.argv[1:3]): view(v, p)
shrink.card('assets/boards/trenches2d-r.webp')
# places measured on the picture, named for the red view (the blue view is the same picture turned round). Toys stand on
# the towers' roofs; [.., roof, foot] keeps the whole tower tappable
at = dict(HB=(613, 142), a=(372, 166), b=(850, 166), c=(367, 309), s1=(612, 216, 345), d=(860, 309), e=(222, 446, 610), f=(490, 564), g=(740, 564), h=(1006, 446, 610),
          i=(314, 870), s2=(615, 757, 930), j=(918, 870), k=(277, 1113), l=(951, 1113), HR=(613, 1152))
twin = dict(HB='HR', a='l', b='k', c='j', s1='s2', d='i', e='h', f='g'); twin.update({b: a for a, b in twin.items()})
coins = [[(456, 250), (493, 250), (749, 250)],  # far base: either side of the watchtower
         [(490, 392)], [(738, 392)], [(338, 655), (379, 655)], [(594, 520), (635, 520)], [(849, 655), (890, 655)], [(468, 782)], [(762, 782)], [(566, 965), (613, 965), (660, 965)]]
read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
base = read('js/layout.js')[1]['trenches']; pre, flat, post = read('js/layout-flat.js')
X, Y = lambda x: round(x * K + X0, 1), lambda y: round(y * K + Y0, 1)
def spot(n, v):
    p = at[n if v == 'r' else twin[n]]; sx, sy = base[v]['nodes'][n][2:4]
    return [X(p[0]), Y(p[1]), sx, sy] if len(p) < 3 else [X(p[0]), Y(p[1]), sx, round(sy * .74, 2), None, round(Y(p[2]) - Y(p[1]))]
flat['trenches2d'] = {v: {'nodes': {n: spot(n, v) for n in base[v]['nodes']},
    'medals': [[[X(x), Y(y), q[2]] for (x, y), q in zip(c, m)] for c, m in zip(coins if v == 'r' else coins[::-1], base[v]['medals'])]} for v in 'rb'}
open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
