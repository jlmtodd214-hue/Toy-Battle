"""The Quidditch pitch's 2D boards (stadium2d-*.webp) and their layout, from the one supplied picture (Blue's end near).
  python3 tools/render/stadium2d.py <picture> <The Shire's picture> [folder for previews]
The pitch is the same from both ends, so Red's view is the picture with red and blue swapped. Sky goes on above; the
stand is finished below, with a meadow beyond it (some of its trees and flowers come from The Shire's picture)."""
import sys, json, cv2, numpy as np
from multiprocessing import Pool
sys.path.insert(0, 'tools/render')
import shrink, hills2d as Q
from hills2d import soft, lay, put, meadow, TOP, BOT, LAP
K, X0, Y0 = 1600 / 1219, 0, -43.0  # picture pixel -> board
BARREL = [(172,1200),(185,1194),(212,1194),(224,1200),(225,1255),(212,1263),(184,1263),(172,1254)]
CRATE = [(231,1195),(250,1187),(274,1194),(275,1254),(262,1261),(240,1258),(231,1250)]
GIFTS = [(44,1166),(70,1158),(90,1168),(104,1173),(128,1180),(127,1212),(105,1219),(80,1212),(78,1205),(48,1195)]
BUSH = [(-20,1172),(30,1170),(45,1185),(60,1205),(85,1212),(95,1228),(120,1240),(130,1262),(124,1286),(-20,1286)]
BUSH2 = [(1240,1165),(1185,1168),(1160,1172),(1148,1185),(1130,1190),(1118,1205),(1122,1225),(1100,1240),(1094,1262),(1104,1284),(1240,1284)]
CROWN = [(1118,45),(1130,32),(1150,28),(1175,26),(1200,34),(1212,50),(1214,75),(1204,98),(1185,108),(1160,108),(1138,102),(1122,88),(1112,66)]
TOWERS = [[(106,160),(190,205),(188,255),(196,345),(172,425),(84,425),(50,255),(40,215)], [(1134,165),(1200,215),(1196,250),(1155,420),(1050,415),(1048,300),(1052,210)], [(30,540),(126,580),(130,770),(30,785),(-5,760),(-5,540)], [(1195,550),(1225,560),(1225,785),(1090,780),(1088,690),(1100,600)]]
FAR = [(-5,-5),(1225,-5),(1225,160),(1045,160),(960,75),(880,62),(700,50),(690,82),(530,82),(520,50),(370,50),(200,140),(-5,170)]  # sky, castles and hills: their blue stays
def swap(i):
    """Red for blue and blue for red, light and shade as they were."""
    h = cv2.cvtColor(i.astype(np.float32) / 255, cv2.COLOR_BGR2HSV); H, SA, V = h[..., 0], h[..., 1], h[..., 2]; sz = i.shape[:2]
    tower = np.max([soft(sz, t, 1) for t in TOWERS], 0) > .5; far = soft(sz, FAR, 1) > .5; d = (H + 180) % 360 - 180  # hue about red
    red = (d < np.where(tower, 13, 9)) & (d > -40) & (SA > np.where(tower, .3, .45)) & (V > np.where(tower, .1, .42)); blue = (H > 190) & (H < 250) & (SA > .22) & (V > .12) & ~far
    o = h.copy(); o[..., 0] = np.where(red, 212 + d * .6, np.where(blue, (H - 214) * .25 + 359, H) % 360)
    o[..., 1] = np.where(blue, np.clip(SA * 1.04, 0, 1), SA); o[..., 2] = np.where(red, np.clip(V * 1.04, 0, 1), np.where(blue, V * .97, V))
    s = np.clip(cv2.cvtColor(o, cv2.COLOR_HSV2BGR) * 255, 0, 255); m = cv2.GaussianBlur((red | blue).astype(np.float32), (0, 0), .6)[..., None]; return (i * (1 - m) + s * m).astype(np.uint8)
def ground(p, shire, v):
    i = cv2.imread(p); i = i if v == 'b' else swap(i); n = cv2.imread(shire); h, W = i.shape[:2]; P = int(np.ceil((TOP + Y0) / K)) + 4; more = int(np.ceil((1600 + BOT - Y0) / K)) - h + 2; f = i.astype(np.float32); x = np.arange(W, dtype=np.float32)
    g = meadow(i, more + 40, 5); w = np.concatenate([f[:h], np.zeros((60, W, 3), np.float32)])  # the stand and its gate, carried on to their lower edge
    for y in range(h, h + 60, 22): w[y:y + 22] = f[h - 24:h - 2][:len(w[y:y + 22])]
    t = np.linspace(0, 1, 60)[:, None, None]; w[h:] *= 1 - .35 * t
    gate = (np.abs(x - 612) < 78); low = np.where(gate, h + 26, h + 18 - 42 * ((x - 612) / 300) ** 2); yy = np.arange(h - 40, h + more, dtype=np.float32)[:, None]
    m = np.clip(low[None] - yy + .5, 0, 1) * (np.abs(x - 612) < 335); keep = np.clip((h - 6 - yy) / 12, 0, 1); a = np.maximum(m, keep); a = cv2.GaussianBlur(a, (0, 0), 1.0)
    sh = np.exp(-np.maximum(yy - low[None], 0) / 11) * np.clip((335 - np.abs(x - 612)) / 30, 0, 1); b = g[:more + 40] * (1 - .5 * sh[..., None]); ww = np.concatenate([w[h - 40:], np.zeros((max(0, more - 60), W, 3), np.float32)])[:more + 40]
    o = np.concatenate([Q.sky(i, P, False), f[:h - 40], ww * a[..., None] + b * (1 - a[..., None])]).astype(np.float32)
    rng = np.random.default_rng(4); hs = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); green = cv2.GaussianBlur(((hs[..., 0] > 24) & (hs[..., 0] < 88) & (hs[..., 1] > 80)).astype(np.float32), (0, 0), .7)
    for c, half, tall in ((46, 40, 34), (1190, 74, 96)):  # crowns of the trees the picture cuts off
        for r in range(int(tall / 20) + 1, -1, -1):
            y = r * 20; e = half * np.sqrt(max(.05, 1 - (y / (tall + 20)) ** 2)); k = max(1, int(np.ceil(e / 20)))
            for q in rng.permutation(k): z = rng.uniform(.5, .8) * (.8 if half < 50 else 1.1); put(o, i, CROWN, c - e + (q + .5) * 2 * e / k + rng.uniform(-4, 4), P - y - 82 * z + 34, z, rng.random() < .5, 1.1, rng.uniform(.8, 1.02), green)
    for src, X, Y, poly, k, fl in ((n,400,1306,Q.LILAC2,.8,0),(n,800,1308,Q.LILAC2,.8,1),(i,300,1282,BARREL,1.1,0),(i,960,1280,CRATE,1.1,1),(i,35,1262,BUSH,1.1,0),(i,1178,1262,BUSH2,1.1,0),(n,505,1345,Q.LILAC,.8,0),(n,722,1346,Q.LILAC,.8,1),
                                   (i,170,1330,GIFTS,1.1,0),(i,1062,1330,BARREL,1.15,1),(n,90,1365,Q.BOULDER,1.,1),(n,1130,1370,Q.HAY,1.05,1),(n,330,1385,Q.STONE,1.,1),(n,890,1395,Q.STONE,1.,0),(i,985,1375,GIFTS,1.05,1),
                                   (n,1140,1430,Q.OAK,1.25,0),(n,100,1480,Q.THICKET,1.15,0),(n,245,1530,Q.LILAC,1.1,1),(n,985,1560,Q.LILAC2,1.15,0),(n,84,1590,Q.OAK,1.25,1),(n,1110,1690,Q.THICKET,1.15,1),(n,220,1720,Q.BOULDER,1.,1),(n,960,1740,Q.HAY,1.1,1),
                                   (n,70,1860,Q.HEDGE,1.2,0),(n,1140,1850,Q.HEDGE,1.2,1),(n,230,1890,Q.SHRUB,1.2,0),(n,970,1900,Q.STONE,1.2,0)): put(o, src, poly, X, Y + P, k, bool(fl))
    o = cv2.warpAffine(o, np.float32([[K, 0, X0], [0, K, Y0 - P * K + TOP]]), (1600, TOP + 1600 + BOT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return np.clip(o * 1.4 - cv2.GaussianBlur(o, (0, 0), 1.3) * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/stadium2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
def view(v):
    g = ground(sys.argv[1], sys.argv[2], v); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255; save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255; save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/stadium2d-{v}.webp')
    if len(sys.argv) > 3: cv2.imwrite(sys.argv[3] + f'/stadium-{v}.png', cv2.resize(g, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA))
if __name__ == '__main__':
    with Pool(2) as pool: pool.map(view, 'rb')
    shrink.card('assets/boards/stadium2d-r.webp')
    # places measured on the picture, by how it shows them: the far end first
    at = dict(HB=(611,152), a=(397,221), b=(822,221), c=(613,300), d=(135,385), e=(1091,387), L=(258,549), m=(614,550), R=(971,550), f=(84,742), g=(1138,748), j=(616,849), k=(324,974), l=(903,976), HR=(611,1138))
    twin = dict(HB='HR', a='l', b='k', c='j', d='g', e='f', L='R', m='m'); twin.update({b: a for a, b in twin.items()})
    coins = [[(592,232),(632,232)], [(425,378),(463,378)], [(765,378),(803,378)], [(394,556),(434,556)], [(794,556),(834,556)], [(396,772),(438,772)], [(784,772),(826,772)], [(494,1000),(730,1000)]]
    read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
    base = read('js/layout.js')[1]['stadium']; pre, flat, post = read('js/layout-flat.js'); X, Y = lambda x: round(x * K + X0, 1), lambda y: round(y * K + Y0, 1)
    flat['stadium2d'] = {v: {'nodes': {n: [X(at[n if v == 'r' else twin[n]][0]), Y(at[n if v == 'r' else twin[n]][1]), *q[2:4]] for n, q in base[v]['nodes'].items()},
        'medals': [[[X(x), Y(y), q[0][2]] for x, y in c] for c, q in zip(coins if v == 'r' else [coins[k] for k in (7, 6, 5, 4, 3, 2, 1, 0)], base[v]['medals'])]} for v in 'rb'}
    open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
    for v in 'rb': print(v, 'furthest from the 3D map:', max((round(np.hypot(p[0] - base[v]['nodes'][n][0], p[1] - base[v]['nodes'][n][1])), n) for n, p in flat['stadium2d'][v]['nodes'].items()))
