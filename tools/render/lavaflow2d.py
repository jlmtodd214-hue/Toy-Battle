"""What moves on the Volcanic Jungle's 2D board: python3 tools/render/lavaflow2d.py <picture> [folder for previews]
  lava2d-lava.webp    the lava's own colour, its bright veins taken out, for the two boxes of POOLS
  lava2d-veins.webp   bright veins (repeats every 800 units both ways)
  lava2d-rocks.webp   rocks, bridges and shores around the lava, cut out, for the same boxes
  lava2d-heat.webp    the glow the lava throws on them
  lava2d-palms.webp   one sheet: the crowns that sway, and the undergrowth behind each
  lava2d-bits.webp    a bubble, the ring it leaves, three puffs of smoke
and js/lava.js, where everything goes."""
import sys, json, cv2, numpy as np
from multiprocessing import Pool
from scipy.spatial import cKDTree
sys.path.insert(0, 'tools/render')
import lava2d as J
from lava2d import K, X0, Y0, TOP
POOLS = [(196, 160, 600, 620), (836, 806, 640, 690)]  # x, y, width, height on the board
AREA = [[(52,150),(140,150),(142,164),(270,164),(290,150),(500,150),(526,190),(526,340),(494,346),(494,446),(526,450),(526,640),(222,640),(222,620),(88,620),(50,634)],
        [(612,700),(858,694),(862,716),(996,716),(1000,690),(1100,690),(1110,1210),(1024,1198),(888,1198),(884,1232),(584,1232),(584,1010),(612,1006),(612,890),(584,888),(584,740)]]
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
def pre(rgb, a, k=1.):
    q = np.dstack([rgb * a[..., None], a * 255]).astype(np.float32); q = cv2.resize(q, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k != 1 else q; q[..., :3] /= np.maximum(q[..., 3:], 1) / 255; return q.clip(0, 255).astype(np.uint8)
def save(n, i, q=84): cv2.imwrite(f'assets/boards/lava2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, q])
def stack(parts):
    W = max(p.shape[1] for p in parts); return np.concatenate([np.pad(p, ((0, 0), (0, W - p.shape[1]), (0, 0))) for p in parts])
def lava(g):
    """How much of each pixel of the board is open lava: glowing orange to yellow; its red rim on the rocks stays painted."""
    q = cv2.cvtColor(g.astype(np.float32) / 255, cv2.COLOR_BGR2HSV); H, SA, V = q[..., 0], q[..., 1], q[..., 2]; G = g[..., 1].astype(np.float32)
    a = np.clip((V - .86) / .1, 0, 1) * np.clip((SA - .7) / .12, 0, 1) * np.clip((G - 62) / 50, 0, 1) * (H < 62); m = np.zeros(a.shape, np.float32)
    for p in AREA: m = np.maximum(m, J.soft(a.shape, [(x * K + X0, y * K + Y0 + TOP) for x, y in p], .5))
    a *= m; big = cv2.morphologyEx((a > .35).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))); n, l, st, _ = cv2.connectedComponentsWithStats(big); big = np.isin(l, [k for k in range(1, n) if st[k, 4] > 900]).astype(np.uint8)
    # the arrows on the stone signs are as yellow as the lava, but not part of it
    for x, y in ((393, 300), (738, 1100)): cv2.ellipse(big, (round(x * K + X0), round(y * K + Y0 + TOP)), (56, 44), 0, 0, 360, 0, -1)
    return blur(a * cv2.dilate(big, np.ones((3, 3))), .6)
def pools(g):
    a = lava(g); f = g.astype(np.float32); calm = cv2.erode(f, np.ones((9, 9))); ok = (a > .9).astype(np.float32); base = 0; den = 1e-5
    for s, k in ((9, 1), (26, .05), (80, .002)): base = base + k * np.dstack([blur(calm[..., c] * ok, s) for c in range(3)]); den = den + k * blur(ok, s)[..., None]
    base = base / den; deep = np.float32([0, 96, 250]); base = base * .55 + deep * .45; heat = np.clip(blur(a, 16) * 1.5, 0, 1) * (1 - a) * .8; out = []
    for x, y, w, h in POOLS:
        s = (slice(y + TOP, y + TOP + h), slice(x, x + w)); out.append((base[s], 1 - a[s], f[s], heat[s]))
    save('lava', stack([cv2.resize(b, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA) for b, *_ in out]).clip(0, 255).astype(np.uint8), 92)
    save('rocks', stack([pre(c, m) for _, m, c, _ in out]), 84)
    save('heat', stack([pre(np.zeros_like(c) + np.float32([10, 105, 255]), t, .25) for _, _, c, t in out]), 80)
def veins():
    """Soft bright lines between rounded cells, stretched the way the lava runs, with hotter knots."""
    N, gx, gy, rng = 800, 6, 7, np.random.default_rng(12); C = np.stack(np.meshgrid(np.arange(gx), np.arange(gy)), -1).reshape(-1, 2) + np.float32([(.25 + (k // gx) % 2 * .5, .5) for k in range(gx * gy)]) + rng.uniform(-.34, .34, (gx * gy, 2))
    def noise(c, seed): g = np.random.default_rng(seed).random((c, c), dtype=np.float32); g = np.pad(g, 2, mode='wrap'); k = N // c; return cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[2 * k:2 * k + N, 2 * k:2 * k + N]
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32); wx, wy = (noise(8, 1) - .5) * 90 + (noise(20, 5) - .5) * 26, (noise(8, 2) - .5) * 80 + (noise(20, 6) - .5) * 22
    Q = np.stack([((xx + wx) / N * gx) % gx, ((yy + wy) / N * gy) % gy], -1).reshape(-1, 2).astype(np.float64); d, _ = cKDTree(C % [gx, gy], boxsize=[gx, gy]).query(np.minimum(Q, [gx - 1e-6, gy - 1e-6]), k=3)
    e = (d[:, 1] - d[:, 0]).reshape(N, N).astype(np.float32); knot = (d[:, 2] - d[:, 0]).reshape(N, N).astype(np.float32); n1 = noise(10, 3)
    core = np.exp(-(e / (.06 + .09 * n1)) ** 2) * np.clip(.25 + n1, .3, 1); hot = np.exp(-(knot / .2) ** 2); glow = np.exp(-(e / .3) ** 2) * .5
    wrap = lambda a, s: blur(np.pad(a, 24, mode='wrap'), s)[24:-24, 24:-24]; a = wrap(np.clip(np.maximum(core, hot * .9), 0, 1), 2.2); a2 = np.clip(np.maximum(a, wrap(glow, 5)), 0, 1)
    t = np.clip(a * 1.1, 0, 1)[..., None]; save('veins', np.dstack([np.float32([0, 178, 255]) * (1 - t) + np.float32([90, 242, 255]) * t, a2 * 255]).clip(0, 255).astype(np.uint8), 82)
def palms(p):
    i = cv2.imread(p); o, L, P, loose = J.grow(i, True); g = J.board(o, L, P); parts, at = [], []; to = np.float32([[K, 0, X0 - L * K], [0, K, Y0 - P * K + TOP], [0, 0, 1]])
    for a, c, M in loose:
        M = to @ np.vstack([np.float32(M), [0, 0, 1]]); H, W = g.shape[:2]; m = cv2.warpAffine(a, M[:2], (W, H)); q = cv2.warpAffine(i, M[:2], (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); q = np.clip(q * 1.4 - blur(q, 1.3) * .4, 0, 255)
        ys, xs = np.where(m > .02); x0, x1, y0, y1 = max(0, xs.min() - 8), min(W, xs.max() + 9), ys.min() - 8, ys.max() + 9; s = (slice(y0, y1), slice(x0, x1)); mid = M @ [*c, 1]
        behind = blur(cv2.dilate(m[s], np.ones((7, 7), np.uint8)), 1.5); parts.append((pre(q[s], m[s]), pre(g[s].astype(np.float32), np.clip(behind, 0, 1)))); at.append([int(x0), int(y0 - TOP), int(x1 - x0), int(y1 - y0), round(float(mid[0])), round(float(mid[1] - TOP))])
    W, x, y, row, sheet, spot = 1200, 0, 0, 0, np.zeros((2400, 1200, 4), np.uint8), []
    for pair in parts:
        for q in pair:
            h, w = q.shape[:2]
            if x + w > W: x, y, row = 0, y + row + 2, 0
            sheet[y:y + h, x:x + w] = q; spot.append((x, y)); x += w + 2; row = max(row, h)
    sheet = sheet[:y + row]; save('palms', sheet, 84); rows = [[*a, *spot[2 * k], *spot[2 * k + 1]] for k, a in enumerate(at)]; rows.sort(key=lambda r: r[5])
    open('js/lava.js', 'w').write('// The palms that sway on the Volcanic Jungle\'s 2D board, made by tools/render/lavaflow2d.py.\n// at: x, y, width, height, the middle of the crown (x, y), and on the sheet: the crown, the undergrowth behind it.\nexport const PALMS = ' + json.dumps({'sheet': [W, len(sheet)], 'at': rows}, separators=(',', ':')) + ';\n')
def bits():
    N = 160; yy, xx = (np.mgrid[0:N, 0:N].astype(np.float32) - 79.5) / 80; r = np.hypot(xx, yy * 1.12)
    a = np.clip((.8 - r) / .03, 0, 1); lit = np.clip(1 - np.hypot(xx + .22, yy + .3) / 1.05, 0, 1)[..., None]; c = np.float32([0, 70, 225]) * (1 - lit) + np.float32([20, 190, 255]) * lit; rim = np.exp(-((r - .74) / .08) ** 2)[..., None] * np.clip((yy + .3) / .7, 0, 1)[..., None]; c = c * (1 - rim * .5) + np.float32([60, 225, 255]) * rim * .5
    g = np.exp(-(((xx + .3) / .16) ** 2 + ((yy + .38) / .1) ** 2) ** 1.5)[..., None]; c = c * (1 - g * .95) + np.float32([215, 252, 255]) * g * .95; bubble = np.dstack([c, a * 255])
    q = np.hypot(xx, yy * 1.5); ring = np.exp(-((q - .7) / .09) ** 2) + np.exp(-((q - .7) / .2) ** 2) * .35; ring = np.dstack([np.zeros((N, N, 3), np.float32) + np.float32([70, 230, 255]), np.clip(ring, 0, 1) * 235])
    s = cv2.imread('assets/boards/winter2d-smoke.webp', -1).astype(np.float32); s = cv2.resize(s, (3 * N, N), interpolation=cv2.INTER_CUBIC).clip(0, 255); v = s[..., :3].mean(2, keepdims=True) / 255; s[..., :3] = np.float32([104, 104, 116]) * (.6 + v * .75) + np.float32([10, 40, 70]) * np.tile(np.clip(yy, 0, 1), (1, 3))[..., None]
    save('bits', np.concatenate([bubble, ring, s], 1).clip(0, 255).astype(np.uint8), 88)
def job(n):
    if n == 'pools': g = J.ground(sys.argv[1], 'b'); pools(g); (len(sys.argv) > 2) and cv2.imwrite(sys.argv[2] + '/lavamask.png', (lava(g)[TOP:TOP + 1600] * 255).astype(np.uint8))
    elif n == 'palms': palms(sys.argv[1])
    else: veins(); bits()
if __name__ == '__main__':
    with Pool(3) as p: p.map(job, ('pools', 'palms', 'rest'), 1)
