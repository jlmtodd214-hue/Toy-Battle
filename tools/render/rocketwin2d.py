"""Pictures for the win animation of the 2D station board (assets/boards/rocket2d-w-*.webp), all made from the board itself.
  python3 tools/render/rocketwin2d.py
The rocket is lifted off its pad and cut into pieces; the empty pad comes whole (clean) and blown open (hole), with the
glow in the hole apart; then the supplied explosion pictures, the moon for the close-up, and the green beam. Boxes are in board units; js/win.js has them too."""
import cv2, numpy as np
A, Z = 'assets/boards/', 2
BOX = {'near': (105, 1170, 300, 370), 'far': (1095, -70, 225, 350)}
SHAPE = {'near': [[(246,1185),(252,1191),(262,1210),(277,1240),(286,1262),(291,1290),(291,1325),(288,1360),(283,1390),(279,1403),(270,1412),(255,1415),(238,1412),(230,1403),(226,1390),(218,1365),(212,1325),(211,1290),(215,1262),(221,1245),(232,1212),(241,1190)],
                  [(201,1284),(205,1292),(208,1330),(217,1345),(219,1372),(208,1372),(203,1388),(191,1424),(182,1421),(180,1390),(178,1370),(184,1335),(192,1305)], [(308,1284),(316,1297),(323,1330),(329,1360),(331,1385),(327,1420),(318,1418),(305,1390),(288,1370),(289,1345),(299,1335),(300,1310),(303,1292)]],
         'far': [[(1220,-18),(1224,-14),(1232,8),(1241,34),(1246,60),(1248,90),(1245,130),(1240,155),(1236,168),(1225,174),(1208,175),(1194,171),(1185,160),(1182,130),(1182,85),(1187,58),(1196,33),(1207,8),(1216,-14)],
                 [(1177,71),(1183,78),(1183,142),(1168,156),(1163,178),(1152,187),(1148,178),(1148,140),(1158,115),(1168,85)], [(1251,75),(1258,90),(1265,115),(1271,140),(1269,180),(1264,188),(1254,180),(1250,158),(1238,143),(1243,110),(1247,80)]]}
PAD = {'near': [(150,1276),(392,1276),(383,1500),(376,1522),(116,1522),(112,1490)], 'far': [(1106,108),(1296,108),(1312,232),(1308,262),(1112,262),(1104,215)]}
HOLE = {'near': (252, 1392, 74, 47), 'far': (1210, 172, 53, 31)}
rng = np.random.default_rng(11)
def board(v):
    t, r = cv2.imread(f'{A}rocket2d-{v}-top.webp', -1), cv2.imread(f'{A}rocket2d-{v}.webp')
    return np.vstack([t[:500, :, :3], r]).astype(np.float32)
def crop(F, b): x, y, w, h = b; return F[y+500:y+500+h, x:x+w].copy()
def mask(polys, b, z=1, soft=.8):
    m = np.zeros((b[3] * z * 4, b[2] * z * 4), np.uint8)
    for p in polys: cv2.fillPoly(m, [np.int32((np.float32(p) - b[:2]) * z * 4)], 255, cv2.LINE_AA)
    return cv2.GaussianBlur(cv2.resize(m, (b[2] * z, b[3] * z), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, (0, 0), soft)
def big(i, z=Z): return cv2.resize(i, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC)
def save(name, bgr, a, q=84): cv2.imwrite(f'{A}rocket2d-w-{name}.webp', np.dstack([bgr.clip(0, 255), a.clip(0, 1) * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def cut(n):
    """A supplied picture without its blue background; its glow becomes see-through."""
    i = cv2.imread(f'tools/render/stationwin/{n}.webp').astype(np.float32); bg = np.median(np.concatenate([i[:12].reshape(-1, 3), i[-12:].reshape(-1, 3)]), 0); more = lambda c: c[..., 0] - c[..., 1:].max(-1)
    a = 1 - np.clip((more(i) - (14 if n in ('smoke', 'burnout') else 0)) / (bg[0] - max(bg[1:]) - 18), 0, 1); a = np.where(a < .07, 0, a); c = ((i - bg * (1 - a[..., None])) / np.maximum(a, .05)[..., None]).clip(0, 255)
    c[..., 0] = np.minimum(c[..., 0], c[..., 1] * (1.1 if n in ('smoke', 'burnout', 'ball') else .93) + 4); return c, a
def empty(F, k):
    """The board without the rocket: every row is carried across from what lies on either side of it."""
    b = BOX[k]; i = crop(F, b); gone = cv2.dilate((mask(SHAPE[k], b) > .1).astype(np.uint8), np.ones((15, 15))) > 0; o = i.copy()
    if k == 'near': gone[118:178, 178:200] = True  # a red strut beside the fin
    for y in range(b[3]):
        xs = np.where(gone[y])[0]
        if not len(xs): continue
        l, r = xs[0], xs[-1] + 1; L, R = np.median(i[y, max(0, l-7):l], 0), np.median(i[y, r:r+7], 0); t = np.linspace(0, 1, r - l)[:, None]; o[y, l:r] = L * (1 - t) + R * t
    if k == 'far': # the planet's clouds go on behind it
        s = cv2.GaussianBlur(o, (0, 0), 5); f = F[b[1]+500:b[1]+500+b[3], b[0]-105:b[0]-105+b[2]]; s += (f - cv2.GaussianBlur(f, (0, 0), 14)) * .8; g = gone.copy(); g[175:] = False; g = cv2.GaussianBlur(g.astype(np.float32), (0, 0), 1.5)[..., None]; o = o * (1 - g) + s * g
    else: g = cv2.GaussianBlur(gone.astype(np.float32), (0, 0), 1.2)[..., None]; o = o * (1 - g) + cv2.GaussianBlur(o, (0, 0), 1.2) * g
    return i, o
def noise(n, m): return cv2.resize(rng.random((n, m)).astype(np.float32), None, fx=1, fy=1)
def blown(o, k):
    b = BOX[k]; cx, cy, rx, ry = HOLE[k]; h, w = o.shape[:2]; Y, X = np.mgrid[:h, :w].astype(np.float32); dx, dy = (X / Z + b[0] - cx) / rx, (Y / Z + b[1] - cy) / ry; d, a = np.hypot(dx, dy), (np.arctan2(dy, dx) / 2 / np.pi) % 1
    ray = lambda n, lo, hi: np.interp(a.ravel(), np.linspace(0, 1, n + 1), (lambda v: np.r_[v, v[0]])(rng.uniform(lo, hi, n))).reshape(a.shape).astype(np.float32)
    fine = cv2.GaussianBlur(rng.random((h, w)).astype(np.float32), (0, 0), 3); fine = (fine - fine.mean()) / fine.std()
    x0, y0, x1, y1 = [int((t - b[j % 2]) * Z) for j, t in enumerate((178, 1494, 316, 1518) if k == 'near' else (1168, 238, 1255, 259))]; L, R = o[y0:y1, x0-4:x0].mean(1), o[y0:y1, x1:x1+4].mean(1); t = np.linspace(0, 1, x1 - x0)[None, :, None]; o = o.copy(); o[y0:y1, x0:x1] = (L[:, None] * (1 - t) + R[:, None] * t) * .8  # its light has gone out
    # soot, thrown outward in streaks
    reach = 1.55 + ray(60, -.35, .6) + ray(17, -.2, .35); soot = np.clip(1.25 - (d / reach) ** 1.7 + fine * .06, 0, 1) * (np.clip((Y / Z + b[1] - (cy - ry * 2.9)) / 24, 0, 1)); o = o * (1 - soot[..., None] * .9) + np.float32([22, 18, 20]) * soot[..., None] * .9
    edge = 1 + ray(26, -.2, .2) + ray(9, -.08, .08); hole = np.clip((edge - d) * rx * Z / 3, 0, 1); lip = np.clip((edge + .17 + ray(26, -.1, .12) - d) * rx * Z / 2.2, 0, 1)
    metal = (105 + 75 * np.clip(-dy, -1, 1) + ray(40, -40, 40) + fine * 5)[..., None] * np.float32([1.05, .95, .95]); o = o * (1 - lip[..., None]) + metal * lip[..., None]
    rim = np.clip(1 - np.abs(edge + .17 - d) * rx * Z / 5, 0, 1)[..., None]; o = o * (1 - rim * .5)
    deep = np.float32([26, 16, 18]) * np.clip(1.5 - d, .25, 1.4)[..., None]; o = o * (1 - hole[..., None]) + deep * hole[..., None]
    for t in (-.55, -.05, .5): # broken beams down in the hole
        x = (t + .12 * dy); g = np.clip(1 - np.abs(dx - x) * 13, 0, 1) * np.clip((edge - d) * 5, 0, 1) * np.clip(.55 - dy + ray(30, -.4, .4), 0, 1); o = o * (1 - g[..., None]) + np.float32([88, 74, 70]) * g[..., None]
    glow = np.zeros((h, w), np.float32); cracks = np.zeros((h, w), np.uint8); hot = np.zeros((h, w), np.uint8)
    for j in range(11):
        t = (j + rng.uniform(-.3, .3)) / 11 * 2 * np.pi; r, p = .98, []
        while r < rng.uniform(1.35, 1.95): p.append(((cx + np.cos(t) * r * rx - b[0]) * Z, (cy + np.sin(t) * r * ry - b[1]) * Z)); r += .17; t += rng.uniform(-.13, .13)
        for q in range(len(p) - 1): cv2.line(cracks, *[tuple(int(v) for v in u) for u in p[q:q+2]], 255, max(1, 7 - q), cv2.LINE_AA); cv2.line(hot, *[tuple(int(v) for v in u) for u in p[q:q+2]], 255, max(1, 3 - q // 2), cv2.LINE_AA)
    c = cracks[..., None] / 255.; o = o * (1 - c * .85); hot = np.maximum(hot / 255. * np.clip(1.9 - d, 0, 1), np.clip(1 - np.abs(edge - .02 - d) * 9, 0, 1) * (.65 + .35 * np.clip(fine, -1, 1)) * np.clip(.7 + dy * .5, .2, 1)); hot = np.maximum(hot, np.clip((.98 - d) * 3.2, 0, 1) * np.clip(dy * 1.1 + .1, 0, 1) * .8 * hole)
    halo = cv2.GaussianBlur(hot.astype(np.float32), (0, 0), 9) * 1.5; a_ = np.clip(hot + halo, 0, 1); col = np.float32([20, 70, 255]) + (np.float32([110, 215, 255]) - np.float32([20, 70, 255])) * np.clip(hot * 1.2, 0, 1)[..., None]
    return o, col, a_
if __name__ == '__main__':
    F = {v: board(v) for v in 'rb'}
    for v in 'rb':
        for k in ('near', 'far'):
            b = BOX[k]; whose = {'r': {'near': 'r', 'far': 'b'}, 'b': {'near': 'b', 'far': 'r'}}[v][k]; i, o = empty(F[v], k); m = mask(SHAPE[k], b, Z)
            save(f'ship-{k}-{whose}', big(i), m, 88); B = big(o); pad = np.maximum(cv2.dilate(mask([PAD[k]], b, Z), np.ones((5, 5))), cv2.dilate((mask(SHAPE[k], b, Z) > .1).astype(np.uint8), np.ones((9 * Z, 9 * Z))).astype(np.float32)); pad = np.clip(cv2.GaussianBlur(cv2.dilate(pad, np.ones((9, 9))), (0, 0), 3), 0, 1)
            save(f'clean-{k}-{whose}', B, cv2.GaussianBlur(cv2.dilate(m, np.ones((13, 13))), (0, 0), 2)); H, col, a = blown(B, k); save(f'hole-{k}-{whose}', H, pad)
            if v == 'r': save(f'glow-{k}', col, a)
            if k == 'near': # its pieces: 16 of the rocket, 4 of the pad's plating
                C, G, big3 = 160, np.zeros((640, 800, 4), np.float32), big(i, 3); M = mask(SHAPE[k], b, 3); ys, xs = np.where(M > .5); r2 = np.random.default_rng(4); pts = [(246, 1218), (232, 1250), (263, 1250), (228, 1290), (252, 1275), (280, 1295), (250, 1324), (224, 1345), (280, 1345), (240, 1375), (268, 1380), (252, 1405), (196, 1325), (194, 1385), (314, 1325), (318, 1385)]
                P = np.float32([((x - b[0]) * 3, (y - b[1]) * 3) for x, y in pts]); Y, X = np.mgrid[:M.shape[0], :M.shape[1]].astype(np.float32); wob = [cv2.GaussianBlur(r2.random(M.shape).astype(np.float32), (0, 0), 7) for _ in 'xy']; wob = [(n - n.mean()) / n.std() * 9 for n in wob]; near = np.argmin([np.hypot(X + wob[0] - x, Y + wob[1] - y) for x, y in P], 0)
                for n in range(16):
                    s = ((near == n) & (M > .5)).astype(np.uint8); _, lab, st, _ = cv2.connectedComponentsWithStats(s); s = (lab == 1 + np.argmax(st[1:, 4])).astype(np.float32); y, x = np.where(s > 0); x0, x1, y0, y1 = x.min(), x.max() + 1, y.min(), y.max() + 1; q = np.pad(s[y0:y1, x0:x1], 8); c = np.pad(big3[y0:y1, x0:x1], ((8, 8), (8, 8), (0, 0)), mode='edge')
                    e = np.clip(cv2.distanceTransform((q > 0).astype(np.uint8), cv2.DIST_L2, 5) / 7, 0, 1)[..., None]; c = c * (.28 + .72 * e); z = 146 / max(q.shape); q, c = [cv2.resize(t, None, fx=z, fy=z, interpolation=cv2.INTER_AREA if z < 1 else cv2.INTER_CUBIC) for t in (cv2.GaussianBlur(q, (0, 0), 1), c)]; h, w = q.shape; oy, ox = n // 5 * C + (C - h) // 2, n % 5 * C + (C - w) // 2; G[oy:oy+h, ox:ox+w] = np.dstack([c, q * 255])
                for n in range(16, 20):
                    s = np.zeros((C * 4, C * 4), np.uint8); t = np.sort(r2.uniform(0, 2 * np.pi, 7)); R = r2.uniform(150, 290, 7); p = np.int32(np.stack([C * 2 + np.cos(t) * R, C * 2 + np.sin(t) * R * .7], 1)); cv2.fillPoly(s, [p], 255, cv2.LINE_AA); s = cv2.resize(s, (C, C), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
                    e = cv2.distanceTransform((s > .5).astype(np.uint8), cv2.DIST_L2, 5); yy = np.mgrid[:C, :C][0]; base = np.float32({'r': [48, 34, 205], 'b': [225, 96, 24]}[whose] if n % 2 else [172, 158, 156]); c = base * (1.15 - yy / C * .5)[..., None] * np.clip(e / 5, .3, 1)[..., None]; c[(e > 5) & (e < 8)] *= 1.2; G[n // 5 * C:n // 5 * C + C, n % 5 * C:n % 5 * C + C] = np.dstack([c, s * 255])
                save(f'bits-{whose}', G[..., :3], G[..., 3] / 255, 86)
    # the supplied explosion pictures (tools/render/stationwin), cut from their blue background
    for n, w in (('flash', 760), ('ball', 900), ('burnout', 900)): c, a = cut(n); c, a = [cv2.resize(t, (w, w), interpolation=cv2.INTER_AREA) for t in (c * a[..., None], a)]; save(n, c / np.maximum(a, .004)[..., None], a, 82)
    for n in ('flames', 'smoke'): # six in a sheet, each in the middle of its cell
        c, a = cut(n); C, G = 340, np.zeros((680, 1020, 4), np.float32); c = c * a[..., None]
        for k in range(6):
            y0, x0 = k // 3 * 416, k % 3 * 416; q = np.dstack([c, a])[y0:y0+416, x0:x0+416]; ys, xs = np.where(q[..., 3] > .1); q = q[ys.min():ys.max()+1, xs.min():xs.max()+1]; z = 324 / max(q.shape[:2]); q = cv2.resize(q, None, fx=z, fy=z, interpolation=cv2.INTER_AREA); h, w = q.shape[:2]; y, x = k // 3 * C + (C - h) // 2, k % 3 * C + (C - w) // 2; G[y:y+h, x:x+w] = q
        save(n, G[..., :3] / np.maximum(G[..., 3:], .004), G[..., 3], 84)
    # the moon, large and crisp, for the close-up; and the space behind it
    L, x0, y0, n = 7, 186, -50, 178; i = F['r'][y0+500:y0+500+n, x0:x0+n]; u = i
    for z, turns in ((2, 3), (2, 5), (1.75, 0)):
        u = cv2.resize(u, None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC)
        for _ in range(turns): # edges drawn together, as in a painted picture
            g = cv2.GaussianBlur(u @ np.float32([.11, .59, .30]), (0, 0), 1.6); lap = cv2.Laplacian(g, cv2.CV_32F)[..., None]; k = np.ones((3, 3)); u = np.where(lap > 0, u + (cv2.erode(u, k) - u) * np.minimum(lap * .25, .5), u + (cv2.dilate(u, k) - u) * np.minimum(-lap * .25, .5))
        u = cv2.bilateralFilter(u.astype(np.float32), 9, 22, 4)
    u = np.dstack([cv2.medianBlur(t.clip(0, 255).astype(np.uint8), 13) for t in cv2.split(u)]).astype(np.float32); u = cv2.GaussianBlur(u, (0, 0), 1.6); u += (u - cv2.GaussianBlur(u, (0, 0), 6)) * .9
    n = u.shape[0]; Y, X = np.mgrid[:n, :n].astype(np.float32); X, Y = X / L + x0, Y / L + y0; r = np.hypot((X - 276.2) / 80.2, (Y - 37.3) / 77.6); a = np.clip((1 - r) * 80 * L / 3, 0, 1); u = u * 1.12 + 6
    ca, sa = np.cos(np.radians(41)), np.sin(np.radians(41)); ex, ey = (X - 317.5) * ca + (Y + 1) * sa, -(X - 317.5) * sa + (Y + 1) * ca; d = np.hypot(ex / 29, ey / 16); e = lambda lo, hi, w=.04: (np.clip((d - lo) / w, 0, 1) * np.clip((hi - d) / w, 0, 1))[..., None]; lit = np.clip(.5 + ey / 34, 0, 1)[..., None]
    for m, c in ((np.clip((1.0 - d) / .04, 0, 1)[..., None], np.float32([92, 70, 62]) * (.5 + .9 * lit)), (e(.9, 1.0), np.float32([40, 28, 26])), (e(.55, .6), np.float32([60, 44, 40])), (e(.2, .26), np.float32([60, 44, 40])), (np.clip((.2 - d) / .04, 0, 1)[..., None], np.float32([44, 32, 30])), (e(1.0, 1.16), np.float32([205, 212, 240]) * (1.05 - .4 * lit)), (e(1.16, 1.2), np.float32([60, 44, 50]))): u = u * (1 - m) + c * m
    for j in range(6): # where the six beams start
        t = np.radians(60 * j); q = np.hypot((ex - 29 * 1.08 * np.cos(t)) / 4, (ey - 16 * 1.08 * np.sin(t)) / 3); m = np.clip((1 - q) * 8, 0, 1)[..., None]; u = u * (1 - m) + np.float32([58, 46, 44]) * m; m = np.clip((.62 - q) * 8, 0, 1)[..., None]; u = u * (1 - m) + np.float32([150, 205, 150]) * m
    save('moon', u, a, 88)
    h, w = 1000, 1000; Y, X = np.mgrid[:h, :w].astype(np.float32) / 1000; r3 = np.random.default_rng(6); cl = sum(cv2.resize(r3.random((2 ** k + 1,) * 2).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) / 2 ** (k - 2) for k in (2, 3, 4, 5)); cl = np.clip((cl - cl.mean()) / cl.std() * .3 + .35, 0, 1)[..., None]
    sky = np.float32([38, 12, 5]) * (1 - cl) + np.float32([98, 40, 18]) * cl
    for k in range(230): x, y, q = r3.random() * w, r3.random() * h, r3.random() ** 6; g = np.zeros((41, 41), np.float32); cv2.circle(g, (20, 20), 1 + int(q * 3), 1, -1, cv2.LINE_AA); g = np.clip(g + cv2.GaussianBlur(g, (0, 0), 2 + q * 4) * 1.6, 0, 1)[..., None] * (.35 + .65 * r3.random()); y, x = int(min(h - 42, y)), int(min(w - 42, x)); sky[y:y+41, x:x+41] = sky[y:y+41, x:x+41] * (1 - g) + np.float32([255, 240, 225]) * g
    cv2.imwrite(f'{A}rocket2d-w-space.webp', sky.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 74])
    # the beam, narrow where it starts far away
    w, h = 1200, 260; Y, X = np.mgrid[:h, :w].astype(np.float32); u = X / w; d = np.abs(Y - h / 2) / (h / 2) / (.2 + .8 * u ** 1.15); rip = .02 * np.sin(u * 60 + 6 * np.sin(u * 17)); core = np.clip((.27 + rip - d) * 16, 0, 1); body = np.clip((.42 + rip - d) * 9, 0, 1); halo = np.clip(1 - d, 0, 1) ** 2 * .75
    al = np.maximum(np.maximum(core, body), halo) * np.clip(X / 16, 0, 1); G = np.float32([62, 255, 70]); c = G + (np.float32([235, 255, 235]) - G) * np.maximum(core, body * .25)[..., None]; save('beam', c, al, 88)
