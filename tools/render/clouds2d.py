"""The City of Clouds' 2D boards (clouds2d-*.webp) and their layout, from the one supplied picture (Red's end near).
  python3 tools/render/clouds2d.py <picture> [folder for previews]
The map is the same from both ends, so Blue's view is the picture turned round: mirrored, with the two teams' colours and
the temples' colours changing places. Sky goes on above; below the city the rainbow sinks into more clouds."""
import os, sys, json, cv2, numpy as np
from multiprocessing import Pool
sys.path.insert(0, 'tools/render')
import shrink
from hills2d import soft, lay, TOP, BOT, LAP
ART = '3'  # which drawing of the board: phones keep the pictures, so a new drawing gets a new name
KX, KY, Y0 = 1600 / 1230, 1.26, -42.0  # picture pixel -> board
# what is painted in a colour that changes in Blue's view: outline, the colour there, the colour it gets
BLUE, RED = [
    [(468,56),(474,56),(481,82),(488,110),(471,116),(453,110),(461,82)], [(524,31),(533,31),(545,58),(561,82),(560,90),(530,97),(499,88),(500,78),(516,56)],
    [(552,24),(562,24),(568,44),(574,62),(560,70),(548,66),(542,55)], [(672,24),(681,24),(692,56),(684,66),(672,69),(659,62),(666,44)],
    [(701,31),(711,31),(722,56),(736,80),(735,90),(705,97),(675,88),(677,78),(692,56)], [(759,56),(767,56),(774,82),(781,110),(763,116),(746,110),(755,82)],
    [(594,92),(640,92),(640,122),(628,116),(610,115),(594,122)], [(515,115),(548,115),(548,160),(531,171),(515,160)], [(688,115),(721,115),(721,160),(704,171),(688,160)],
    [(608,28),(625,28),(627,50),(605,50)], [(608,55),(625,55),(625,80),(608,80)], [(560,114),(572,114),(572,140),(560,140)], [(661,114),(674,114),(674,140),(661,140)],
    [(617,195),(631,218),(623,243),(612,243),(605,218)], [(586,232),(650,232),(650,262),(636,264),(618,254),(600,264),(586,256)]], [
    [(474,980),(500,983),(538,986),(538,1004),(500,1002),(474,1000)], [(728,984),(745,982),(776,984),(776,1006),(728,1002)],
    [(493,1008),(507,1008),(518,1034),(528,1056),(538,1076),(533,1086),(500,1092),(468,1086),(463,1076),(480,1046)], [(728,1008),(741,1008),(754,1034),(764,1056),(771,1076),(766,1086),(735,1092),(702,1086),(697,1076),(714,1046)],
    [(534,1040),(549,1040),(560,1062),(546,1069),(528,1063),(526,1054)], [(763,1040),(779,1040),(786,1056),(778,1064),(764,1060),(758,1052)],
    [(608,1024),(632,1024),(642,1048),(650,1064),(644,1080),(596,1080),(588,1064),(600,1044)], [(425,1080),(442,1080),(448,1104),(434,1110),(418,1104)], [(794,1080),(808,1080),(816,1106),(800,1110),(788,1104)],
    [(599,1108),(637,1108),(637,1138),(599,1138)], [(483,1119),(524,1119),(524,1174),(503,1190),(483,1174)], [(715,1119),(756,1119),(756,1174),(735,1190),(715,1174)],
    [(130,1002),(181,1002),(181,1060),(155,1078),(130,1060)], [(1060,1002),(1111,1002),(1111,1060),(1085,1078),(1060,1060)],
    [(612,752),(625,752),(634,778),(645,792),(666,810),(664,826),(646,838),(634,838),(618,820),(600,838),(584,832),(570,820),(572,808),(598,790),(604,770)]]
PURPLE = [[(617,357),(633,382),(630,398),(655,414),(657,424),(638,438),(618,422),(601,438),(580,426),(578,412),(600,396),(605,380)]]
TEAL = [[(610,570),(640,574),(655,590),(666,606),(664,618),(640,630),(618,610),(598,630),(574,618),(572,606),(584,590),(596,578)]]
def swap(i):
    """Red for blue and blue for red, purple for teal and teal for purple, light and shade as they were."""
    h = cv2.cvtColor(i.astype(np.float32) / 255, cv2.COLOR_BGR2HSV); H, SA, V = h[..., 0], h[..., 1], h[..., 2]; sz = i.shape[:2]; o = h.copy(); m = np.zeros(sz, np.float32)
    d = (H + 180) % 360 - 180; flag = soft(sz, [(460,970),(790,970),(790,1006),(460,1006)], 1) > .5; dome = soft(sz, RED[-1], 1) > .5  # hue about red
    for turn, (polys, on, to) in enumerate(((BLUE, (H > 186) & (H < 262) & (SA > .24), lambda: ((H - 218) * .2 + 356, np.clip(SA * 1.08, 0, .9), np.clip(V * .98, 0, 1))),
                          (RED, (d > -48) & (d < np.where(dome, 22, 17)) & (SA > np.where(flag, .66, .36)), lambda: (219 + d * .35, np.clip(SA * 1.04, 0, .92), np.clip(V * 1.02, 0, 1))),
                          (PURPLE, (H > 236) & (H < 336) & (SA > .16), lambda: (178 + (278 - H) * .35, SA * .86, np.clip(V * .96, 0, 1))),
                          (TEAL, (H > 160) & (H < 226) & (SA > .16), lambda: (274 + (184 - H) * .5, np.clip(SA * 1.05, 0, 1), np.clip(V * 1.04, 0, 1))))):
        a = np.max([soft(sz, p, .5) for p in polys], 0); k = cv2.morphologyEx(((a > .5) & on).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((2, 2))) > 0
        rim = cv2.dilate(k.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0; k |= rim & (SA > .17) & {0: (H > 190) & (H < 262) & (V < .8), 1: (np.abs(d) < 22) | (d > -60) & (d < 0), 2: (H > 240) & (H < 330), 3: (H > 165) & (H < 215)}[turn]
        for n, q in enumerate(to()): o[..., n][k] = q[k]
        m = np.maximum(m, k)
    o[..., 0] %= 360; s = np.clip(cv2.cvtColor(o, cv2.COLOR_HSV2BGR) * 255, 0, 255); m = cv2.GaussianBlur(m, (0, 0), .55)[..., None]; return (i * (1 - m) + s * m).astype(np.uint8)
PUFFS = [(168,28,425,140), (802,20,985,138), (0,466,150,594), (165,1196,390,1278), (856,1132,1034,1278), (0,810,66,1080), (1122,650,1230,798)]  # open cloud in the picture
ISLE = [(996,86),(1010,74),(1046,70),(1060,36),(1070,40),(1082,20),(1112,4),(1148,38),(1152,70),(1180,72),(1204,96),(1200,122),(1180,150),(1168,196),(1132,214),(1126,250),(1094,250),(1088,212),(1050,196),(1024,160),(1012,120)]
def puff(o, i, b, x, y, k, flip, dim=1.):
    """Lay a piece of the picture's clouds on o, its middle at x, y: only what is cloud, fading out all round."""
    x0, y0, x1, y1 = b; p = i[y0:y1, x0:x1].astype(np.float32); h, w = p.shape[:2]; q = cv2.cvtColor(p / 255, cv2.COLOR_BGR2HSV); yy, xx = np.mgrid[-1:1:h*1j, -1:1:w*1j].astype(np.float32)
    a = np.clip((.5 - q[..., 1]) / .22, 0, 1) * np.clip((1 - np.hypot(np.abs(xx) ** 1.3, np.abs(yy) ** 1.3)) / np.where(yy > 0, .8, .45), 0, 1); a = cv2.GaussianBlur(a, (0, 0), 1.2)
    lay(o, np.clip(p * dim, 0, 255), a, [[-k if flip else k, 0, x + (k if flip else -k) * w / 2], [0, k, y - k * h / 2]])
def one_flag(i):
    """The picture's left tower flies a flag on both sides of its pole: paint sky over the left one."""
    o = i.copy(); f = i.astype(np.float32); up, down = (cv2.GaussianBlur(f[a:b, 455:495].mean(0, keepdims=True), (0, 0), 1)[0] for a, b in ((978, 981), (1000, 1003)))
    for y in range(980, 1001):
        t = (y - 979) / 22; row = up * (1 - t) + down * t
        for x in range(474, 499):
            if x < 495 or y > 984: o[y, x] = row[min(x, 494) - 455]
    a = np.zeros(i.shape[:2], np.float32); a[981:1000, 475:495] = 1; a[985:1000, 495:499] = 1; m = cv2.GaussianBlur(a, (0, 0), .7) * (a + (np.arange(i.shape[1]) < 495) > 0); m = np.maximum(m, a)[..., None]
    return (i * (1 - m) + o * m).astype(np.uint8)
def no_flags(i):
    """The near castle without its flags: they are pictures of their own, so that they can wave (city2d.py)."""
    i = i.copy(); f = i.astype(np.float32)
    for x0, x1 in ((504, 542), (738, 781)):
        up, down = (cv2.GaussianBlur(f[a:b, x0:x1].mean(0, keepdims=True), (0, 0), 1)[0] for a, b in ((979, 982), (1007, 1009))); t = np.linspace(0, 1, 26)[:, None, None]
        new = up[None] * (1 - t) + down[None] * t; h = cv2.cvtColor(f[982:1008, x0:x1] / 255, cv2.COLOR_BGR2HSV); d = (h[..., 0] + 180) % 360 - 180; m = ((h[..., 1] > .5) & (d > -28) & (d < 18)).astype(np.uint8); m = cv2.GaussianBlur(cv2.dilate(m, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), .8)[..., None]; i[982:1008, x0:x1] = f[982:1008, x0:x1] * (1 - m) + new * m
    return i
def ground(p, v, flags=True):
    i = one_flag(cv2.imread(p)); i = i if flags else no_flags(i); i = i if v == 'r' else swap(i)[:, ::-1].copy(); h, W = i.shape[:2]; f = i.astype(np.float32); rng = np.random.default_rng(11); lib = i if v == 'r' else i[:, ::-1]
    P = int(np.ceil((TOP + Y0) / KY)) + 4; more = int(np.ceil((1600 + BOT - Y0) / KY)) - h + 4
    # above: the sky and the rainbow go on
    row = cv2.GaussianBlur(f[:6].mean(0, keepdims=True), (0, 0), 3)[0]; sky = np.float32([246, 158, 104]); t = np.linspace(1, 0, P)[:, None, None]; x = np.arange(W, dtype=np.float32); mid = 618 if v == 'r' else W - 1 - 618
    band = np.clip((95 - np.abs(x - mid)) / 14, 0, 1)[None, :, None]; plain = cv2.GaussianBlur(np.where(band > 0, sky, row[None]).astype(np.float32), (0, 0), 30)
    top = plain * (1 - t) + sky * t; top = top * (1 - band * (1 - t * .5)) + row[None] * band * (1 - t * .5); near = np.clip(1 - np.arange(P)[::-1] / 16, 0, 1)[:, None, None]; top = top * (1 - near) + row[None] * near
    # below: open air, with the rainbow sinking into it
    foot = cv2.GaussianBlur(f[-10:].mean(0, keepdims=True), (0, 0), 3)[0]; air = np.float32([244, 178, 150]); t = np.linspace(0, 1, more)[:, None, None]; bow = np.clip((150 - np.abs(x - mid)) / 30, 0, 1)[None, :, None]
    low = air * (1 - .12 * t); sink = bow * np.clip(1 - t / .42, 0, 1); low = low * (1 - sink) + foot[None] * sink; near = np.clip(1 - np.arange(more) / 26, 0, 1)[:, None, None]; low = np.repeat(low, 1, 0) * (1 - near) + foot[None] * near
    o = np.concatenate([top, f, low]).astype(np.float32); B = P + h
    for (X, Y, k) in ((130,-60,1.7),(330,-120,1.3),(1090,-70,1.7),(900,-150,1.2),(60,-190,1.5),(1180,-210,1.6),(420,-260,1.2),(820,-300,1.3),(200,-320,1.6),(1040,-350,1.5)):
        puff(o, lib, PUFFS[int(rng.integers(0, 2))], X, P + Y, k, rng.random() < .5)
    def bank(y, n, k0, k1, gap):                            # a row of clouds, open where the rainbow comes down
        for X in np.linspace(-20, W + 20, n):
            if abs(X - mid) < gap: continue
            b = PUFFS[int(rng.choice([0, 2, 3, 3, 4, 6]))]; puff(o, lib, b, X + rng.uniform(-25, 25), y + rng.uniform(-18, 18), rng.uniform(k0, k1), rng.random() < .5)
    isle = lambda X, Y, k, fl: lay(o, lib, np.clip(soft(lib.shape[:2], ISLE, 2.5) * 1.5 - .5, 0, 1), [[-k if fl else k, 0, X + (k if fl else -k) * 1100], [0, k, Y - k * 10]])
    for z in range(10):
        y = B + 95 * z; bank(y - 6, 12, 1.2, 1.8, (200, 175, 140, 60)[z] if z < 4 else 0)
        if z < 2: [puff(o, lib, PUFFS[3 + z], mid + s * (232 - 30 * z), y + 12, 1.25, s > 0) for s in (-1, 1)]
        for n, X, k, fl in ((2, 175, 1.05, True), (3, 1050, 1., False), (6, 930, 1.05, True), (7, 300, .95, False)):
            if n == z: isle(X, y - 175, k, fl)
    o = cv2.warpAffine(o, np.float32([[KX, 0, 0], [0, KY, Y0 - P * KY + TOP]]), (1600, TOP + 1600 + BOT), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return np.clip(o * 1.4 - cv2.GaussianBlur(o, (0, 0), 1.3) * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/clouds2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
def view(v):
    g = ground(sys.argv[1], v, False); save(v + ART, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255; save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255; save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/clouds2d-{v}{ART}.webp'); os.replace(f'assets/boards/clouds2d-{v}{ART}-blur.webp', f'assets/boards/clouds2d-{v}-blur.webp')
    if len(sys.argv) > 2: cv2.imwrite(sys.argv[2] + f'/clouds-{v}.png', cv2.resize(g, None, fx=.55, fy=.55, interpolation=cv2.INTER_AREA))
if __name__ == '__main__':
    with Pool(2) as pool: pool.map(view, 'rb')
    whole = ground(sys.argv[1], 'r')[TOP:TOP + 1600]; save('x9', whole); shrink.card('assets/boards/clouds2d-x9.webp'); os.remove('assets/boards/clouds2d-x9.webp'); os.replace('assets/boards/clouds2d--card.webp', f'assets/boards/clouds2d-card{ART}.webp')
    # places measured on the picture, by how it shows them; the middle line is at 618
    at = dict(HB=(618,163), S1=(618,317), S2=(618,490), S3=(619,683), S4=(619,893), HR=(618,1180), L0=(277,190), L1=(246,349), L2=(220,530), L3=(194,722), L4=(155,947), R0=(966,190), R1=(990,349), R2=(1014,530), R3=(1039,722), R4=(1080,947))
    twin = {'HB': 'HR', 'HR': 'HB', **{f'S{k}': f'S{5 - k}' for k in range(1, 5)}, **{f'{s}{k}': f'{s}{4 - k}' for s in 'LR' for k in range(5)}}
    coins = [[(618,186)], [(385,282)], [(851,282)], [(530,375),(706,375)], [(365,455)], [(871,455)], [(525,560),(712,560)], [(350,648)], [(886,648)], [(525,752),(712,752)], [(335,852)], [(901,852)], [(618,965)]]
    back = [12, 10, 11, 9, 7, 8, 6, 4, 5, 3, 1, 2, 0]        # the region that lies there for Blue (X turns left and right about already)
    read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
    base = read('js/layout.js')[1]['clouds']; pre, flat, post = read('js/layout-flat.js'); Y = lambda y: round(y * KY + Y0, 1); X = lambda x, v: round((x if v == 'r' else 1229 - x) * KX, 1)
    flat['clouds2d'] = {v: {'nodes': {n: [X(at[n if v == 'r' else twin[n]][0], v), Y(at[n if v == 'r' else twin[n]][1]), q[2], q[3] if n[0] == 'H' else round(q[2] * .64, 2)] for n, q in base[v]['nodes'].items()},
        'medals': [[[X(x, v), Y(y), q[0][2]] for x, y in (c if v == 'r' else c[::-1])] for c, q in zip(coins if v == 'r' else [coins[k] for k in back], base[v]['medals'])]} for v in 'rb'}
    open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
    for v in 'rb': print(v, 'furthest from the 3D map:', max((round(np.hypot(p[0] - base[v]['nodes'][n][0], p[1] - base[v]['nodes'][n][1])), n) for n, p in flat['clouds2d'][v]['nodes'].items()))
