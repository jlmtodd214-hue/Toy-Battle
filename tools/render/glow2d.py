"""The cosy lights on the 2D Winter Wonderland: python3 tools/render/glow2d.py [preview dir]
From the finished boards it makes winter2d-{r,b}-twinkle{1,2,3}.webp (the glow of the Christmas bulbs, in three groups with
their own rhythm; board area x 0..1600, y -200..1800) and winter2d-smoke.webp (three puffs of chimney smoke).
Window and lantern glows are drawn by the browser: js/glow.js."""
import json, re, sys, cv2, numpy as np
t = open('js/layout-flat.js').read(); L = json.loads(t[t.index('{'):t.rindex('}') + 1])['winter2d']
m = open('js/maps.js').read(); m = m[m.index("id: 'winter'"):]; m = m[m.index('edges: ['):]; edges = re.findall(r"\['(\w+)', '(\w+)'\]", m[:m.index('regions')])
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); rng = np.random.default_rng(4)
TREES = [(377, 200, 72, 120), (1195, 220, 68, 105), (290, 1080, 80, 120), (1332, 1080, 80, 125)]
NOT = {'r': [(95, 160, 260, 375), (1262, 130, 1430, 275), (0, 395, 295, 590), (1262, 405, 1435, 600), (1290, 1225, 1440, 1420), (825, -60, 935, 115)],
       'b': [(1262, 130, 1430, 275), (1220, 395, 1462, 600), (100, 410, 245, 590), (1285, 1215, 1465, 1430), (825, -60, 935, 115)]}
for v in 'rb':
    a, top, bot = [cv2.imread(f'assets/boards/winter2d-{v}{x}.webp') for x in ('', '-top', '-bot')]
    i = np.vstack([top[300:500], a, bot[40:240]]).astype(np.float32); hsv = cv2.cvtColor(i.astype(np.uint8), cv2.COLOR_BGR2HSV); V = i.max(2)
    spot = (hsv[..., 0] > 7) & (hsv[..., 0] < 168) & (hsv[..., 1] > 105) & (V > 205) & (V - blur(V, 11) > 38); no = np.zeros(V.shape, np.uint8); at = L[v]['nodes']
    for p, q in edges: cv2.line(no, (int(at[p][0]), int(at[p][1]) + 200), (int(at[q][0]), int(at[q][1]) + 200), 1, 96)
    for x, y, w, h in TREES: cv2.ellipse(no, (x, y + 200), (w, h), 0, 0, 360, 0, -1)
    for x, y, x2, y2 in NOT[v]: no[y + 200:y2 + 200, x:x2] = 1
    n, lab, st, mid = cv2.connectedComponentsWithStats((spot & (no == 0)).astype(np.uint8)); k = 0
    dots = [np.zeros((*V.shape, 4), np.float32) for _ in 'abc']
    for j in range(1, n):
        x, y, w, h, area = st[j]
        if not 6 <= area <= 420 or max(w, h) > 30: continue
        c = i[lab == j].mean(0); c = c / c.max() * 255; tree = any(((mid[j][0] - x) / w) ** 2 + ((mid[j][1] - 200 - y) / h) ** 2 < 1 for x, y, w, h in TREES); r = (3 + np.sqrt(area) * .45) * (1.1 if tree else .85); o = dots[rng.integers(3)]; k += 1
        cv2.circle(o, (int(mid[j][0]), int(mid[j][1])), int(r), (*map(float, c), 1.), -1, cv2.LINE_AA)
    for h, o in enumerate(dots):
        al = o[..., 3]; halo = blur(al, 7) * 1.0 + blur(al, 3) * .75; col = blur(o[..., :3], 9) / np.maximum(blur(al, 9), 1e-3)[..., None]; core = np.clip(blur(al, 1.4) * 1.1, 0, 1)[..., None] * .9
        col = col * (1 - core) + np.float32([225, 250, 255]) * core
        cv2.imwrite(f'assets/boards/winter2d-{v}-twinkle{h + 1}.webp', cv2.resize(np.dstack([col, np.clip(halo + core[..., 0], 0, 1) * 255]).clip(0, 255).astype(np.uint8), (800, 1000), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 70])
    print(v, k, 'bulbs')
    if len(sys.argv) > 1:
        z = i.copy()
        for h in '123': g = cv2.resize(cv2.imread(f'assets/boards/winter2d-{v}-twinkle{h}.webp', -1), (1600, 2000)).astype(np.float32); z = z * (1 - g[..., 3:] / 255) + g[..., :3] * g[..., 3:] / 255
        cv2.imwrite(f'{sys.argv[1]}/glow-{v}.png', cv2.resize(z, None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA).astype(np.uint8))
N = 128; yy, xx = np.mgrid[-1:1:N * 1j, -1:1:N * 1j].astype(np.float32); puffs = []
for k in range(3):  # a few soft balls, lit from above, with torn edges
    d = np.zeros((N, N), np.float32)
    for _ in range(9): a, r, s = rng.uniform(0, 6.28), rng.uniform(.05, .5), rng.uniform(.36, .52); d += np.clip(1 - np.hypot(xx - r * np.cos(a), yy - r * np.sin(a)) / s, 0, 1)
    noise = sum(cv2.resize(rng.random((g, g), dtype=np.float32), (N, N), interpolation=cv2.INTER_CUBIC) * w for g, w in ((5, .5), (10, .3), (20, .2)))
    al = np.clip(d * .8 * (.35 + noise * 1.5), 0, .95) * np.clip((1 - np.hypot(xx, yy)) * 3, 0, 1); al = blur(al, 2.5); lit = np.clip(.5 - yy * 1.3 + (noise - .5) * .5, 0, 1)[..., None]
    puffs.append(np.dstack([np.float32([150, 112, 112]) * (1 - lit) + np.float32([246, 243, 246]) * lit, al * 255]))
cv2.imwrite('assets/boards/winter2d-smoke.webp', np.hstack(puffs).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
