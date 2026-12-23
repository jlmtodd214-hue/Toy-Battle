"""Firelight on the 2D Cemetery (renderYard in js/board.js): python3 tools/render/yard2d.py [preview dir]
attic2d-{r,b}-glow.webp: a 1000 x 500 sheet. Four pumpkins, 210 x 210 each: top row the glowing face and mouth brighter, bottom row
the same darker (each fades in and out over the board); at x 840 the near blue crypt's window, lit (view b, where it is painted dark).
attic2d-flame.webp: a looping flame, 24 frames side by side, 80 x 84 each."""
import sys, cv2, numpy as np
R = 105; P = {'r': [(265, 359), (1350, 361), (268, 1238), (1359, 1238)], 'b': [(274, 386), (1326, 389), (271, 1264), (1333, 1268)]}
SIGN = (60, 50, 29)  # the badge on each pumpkin: x, y from its middle, radius. The light leaves it alone
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); yy, xx = np.mgrid[-R:R, -R:R].astype(np.float32)
for v in 'rb':
    i = cv2.imread(f'assets/boards/attic2d-{v}2.webp'); sheet = np.zeros((500, 1000, 4), np.float32)
    for k, (x, y) in enumerate(P[v]):
        c = i[y - R:y + R, x - R:x + R].astype(np.float32); h = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV)
        # how much a spot glows by itself: yellow, not orange skin
        g = np.clip((c[..., 1] - 135) / 60, 0, 1) * (h[..., 0] > 11) * (h[..., 0] < 33) * (h[..., 2] > 215) * (np.hypot(xx / 84, (yy - 4) / 78) < 1); g = blur(g.astype(np.float32), 1.1)
        g[np.hypot(xx - SIGN[0], yy - SIGN[1]) < SIGN[2]] = 0; g = blur(g, .7)
        body = np.clip((1 - np.hypot(xx / 92, yy / 80)) * 4, 0, 1); body[np.hypot(xx - SIGN[0], yy - SIGN[1]) < SIGN[2]] = 0; body = blur(body.astype(np.float32), 3)
        spill = np.clip(blur(g, 9) * 1.1, 0, 1) * body * .55  # the skin round the openings catches the light
        o = g[..., None]; al = np.maximum(np.clip(g * 1.3, 0, 1), spill) * 255
        bright = 255 - (255 - c) * (np.float32([.72, .5, .6]) * o + np.float32([.94, .72, .5]) * (1 - o)); dark = c * (np.float32([.12, .57, 1]) * o + np.float32([.75, .8, .88]) * (1 - o))
        sheet[0:210, k * 210:k * 210 + 210] = np.dstack([bright, al]); sheet[210:420, k * 210:k * 210 + 210] = np.dstack([dark, al])
    if v == 'b':
        w = i[1504:1550, 239:305].astype(np.float32); wh = cv2.cvtColor(w.astype(np.uint8), cv2.COLOR_BGR2HSV); wy, wx = np.mgrid[0:46, 0:66].astype(np.float32)
        wood = ((wh[..., 0] < 22) & (wh[..., 1] > 95)).astype(np.float32); hole = wood * (w[..., 2] < 118) * (wx > 11) * (wx < 54) * (wy > 6) * (wy < 32); hole = cv2.morphologyEx(hole, cv2.MORPH_CLOSE, np.ones((5, 5))); hole = blur(hole, .8)[..., None]; wood = blur(wood, .8)
        k = np.clip(1.1 - np.hypot((wx - 33) / 24, (wy - 27) / 21), 0, 1)[..., None]; fire = np.float32([14, 128, 250]) * (1 - k) + np.float32([110, 236, 255]) * k
        sheet[0:46, 840:906] = np.dstack([np.minimum(w * (1.15, 1.45, 1.6), 255) * (1 - hole) + fire * hole, np.maximum(wood, hole[..., 0]) * 255])
    cv2.imwrite(f'assets/boards/attic2d-{v}-glow.webp', sheet.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
# the flame: a drop of heat whose edge is eaten by noise that rises and repeats exactly once a round
rng = np.random.default_rng(11); N, FW, FH, Z = 24, 80, 84, 2; w, h = FW * Z, FH * Z
def noise(gx, gy): g = rng.random((gy, gx), dtype=np.float32); t = np.tile(g, (3, 3)); t = cv2.resize(t, (w * 3, h * 3), interpolation=cv2.INTER_CUBIC); return t[h:2 * h, w:2 * w]
n1, n2 = noise(4, 4), noise(7, 7); Y, X = np.mgrid[0:h, 0:w].astype(np.float32); u = 1 - Y / h; t0 = X / w * 2 - 1; frames = []
for f in range(N):
    q = f / N; roll = lambda n, s: np.roll(n, -int(round(h * q * s)), 0); a, b = roll(n1, 1) - .5, roll(n2, 2) - .5
    sway = .13 * np.sin(2 * np.pi * (q + u * .8)) * u ** 1.3 + .07 * np.sin(2 * np.pi * (2 * q + u * 1.3)) * u; high = .78 + .08 * np.sin(2 * np.pi * q + 1) + .04 * np.sin(4 * np.pi * q)
    r = np.clip((u - .08) / high, 0, 1.2); wide = .82 * np.sin(np.pi * np.clip(r * .82 + .18, 0, 1) ** .8) ** .9 * np.clip(1 - r, 0, 1) ** .5
    d = wide - np.abs(t0 - sway) + (a * .4 + b * .24) * (.2 + u)  # >0 inside
    al = np.clip(d / .13, 0, 1) * np.clip((u - .03) / .16, 0, 1) * np.clip((1 - u) / .08, 0, 1); core = np.clip(d / .62, 0, 1) * np.clip(1.25 - u * 1.1, 0, 1)
    col = np.zeros((h, w, 3), np.float32); stops = [(0, (24, 88, 240)), (.35, (30, 140, 255)), (.7, (70, 215, 255)), (1, (190, 250, 255))]
    for ch in range(3): col[..., ch] = np.interp(core, [s[0] for s in stops], [s[1][ch] for s in stops])
    frames.append(cv2.resize(np.dstack([col, blur(al, 1.5) * 235]), (FW, FH), interpolation=cv2.INTER_AREA))
F = np.hstack(frames).clip(0, 255).astype(np.uint8); cv2.imwrite('assets/boards/attic2d-flame.webp', F, [cv2.IMWRITE_WEBP_QUALITY, 82])
if len(sys.argv) > 1:
    on = lambda s, bg: (bg * (1 - s[..., 3:] / 255.) + s[..., :3] * (s[..., 3:] / 255.)).astype(np.uint8)
    o = []
    for v in 'rb':
        i = cv2.imread(f'assets/boards/attic2d-{v}2.webp'); s = cv2.imread(f'assets/boards/attic2d-{v}-glow.webp', -1); c = [i[y - R:y + R, x - R:x + R] for x, y in P[v]]
        o.append(np.hstack([on(s[0:210, k * 210:k * 210 + 210], c[k]) for k in (0, 2)] + [c[0], c[2]] + [on(s[210:420, k * 210:k * 210 + 210], c[k]) for k in (0, 2)]))
    st = on(np.hstack([F[:, k * 160:k * 160 + 80] for k in range(12)]), np.full((84, 960, 3), (90, 110, 110), np.uint8)); st = cv2.resize(st, (1260, 110))
    cv2.imwrite(sys.argv[1] + '/z.png', np.vstack(o + [st]))
