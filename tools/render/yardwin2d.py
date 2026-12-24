"""The Cemetery's win animation (js/win.js): python3 tools/render/yardwin2d.py
attic2d-hand.webp  the zombie hand from yardwin/{reach,grab,thumb}.webp, 7 cells of 366 x 655: reaching with the fingers ever more
                   bent (4), grabbing (1), the grabbing fingers alone, which lie over the roof (1), and thumb up (1).
attic2d-crypt-<viewer><f|n>.webp  two cells side by side: the far or near crypt cut out of the board, and the ground without it.
attic2d-night.webp  the sky beyond the fence; attic2d-hole.webp  the hole in the ground; attic2d-clods.webp four lumps of earth."""
import cv2, numpy as np
rng = np.random.default_rng(5); OUT = 'assets/boards/attic2d-'
def poly(shape, pts, soft=.8): m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(pts)], 255, cv2.LINE_AA); return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), soft)[..., None]
def save(n, p): a = p[..., 3:]; cv2.imwrite(OUT + n + '.webp', np.dstack([p[..., :3] * 255 / np.maximum(a, 1), a]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
# --- the hand
def load(n): i = cv2.imread(f'tools/render/yardwin/{n}.webp', -1).astype(np.float32); a = np.clip((i[..., 3:] - 50) / 180, 0, 1); return np.dstack([i[..., :3] * a, a * 255])
def squeeze(im, y0, y1, f):  # what lies from y0 (stays put) to y1 becomes f as long; beyond y1 it moves along
    y, x = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32); d = 1 if y1 > y0 else -1; u = (y - y0) * d; L = abs(y1 - y0); v = np.where(u <= 0, u, np.where(u < L * f, u / f, u + L * (1 - f))); return cv2.remap(im, x, y0 + v.astype(np.float32) * d, cv2.INTER_AREA, borderValue=0)
F = [[(205, 398), (148, 478), (140, 520), (162, 605), (235, 668), (264, 648), (264, 610), (227, 550), (226, 515), (242, 480), (240, 420), (262, 380)], [(250, 385), (238, 430), (258, 530), (298, 612), (325, 645), (367, 638), (374, 600), (338, 520), (332, 440), (352, 360), (320, 314), (283, 320)],
     [(365, 330), (353, 400), (378, 470), (395, 572), (420, 602), (457, 598), (474, 565), (472, 490), (457, 420), (470, 330), (440, 278), (390, 268)], [(470, 298), (495, 340), (523, 410), (516, 540), (545, 574), (587, 574), (614, 540), (614, 360), (592, 308), (550, 278), (505, 276)], [(608, 600), (605, 662), (640, 712), (672, 709), (726, 620), (724, 590), (690, 556), (640, 565)]]
reach, grab, thumb = load('reach'), load('grab'), load('thumb'); top = np.max([poly(grab.shape, p) for p in F], 0) * grab
cells = [squeeze(reach, 345, 60, f) for f in (1, .9, .72, .45)] + [grab, top, thumb]
cells = [cv2.resize(c[60:1152, 125:735], (366, 655), interpolation=cv2.INTER_AREA) for c in cells]; save('hand', np.hstack(cells))
# --- the crypts: corner of the cut, outline (in pixels 2.6 times the board's), how far off the ground to put in its place comes from
at = lambda ox, oy, pts: [((x - ox) / 2.6, (y - oy) / 2.6) for x, y in pts]
C = {'rf': ('r', 1130, 0, -250, at(0, 0, [(255, 45), (330, 40), (335, -9), (410, -9), (415, 40), (490, 45), (493, 68), (560, 100), (612, 93), (614, 140), (605, 150), (625, 232), (640, 235), (638, 312), (612, 316), (612, 366), (640, 366), (638, 500), (615, 504), (590, 480), (545, 470), (543, 567), (460, 580), (380, 580), (222, 567), (222, 480), (170, 470), (165, 507), (110, 477), (106, 368), (140, 366), (140, 312), (111, 312), (111, 231), (131, 230), (135, 136), (165, 133), (175, 100), (255, 70)])),
     'bf': ('b', 1130, 0, -250, at(940, 0, [(1048, 116), (1125, 110), (1255, 63), (1283, 36), (1337, 36), (1354, 63), (1490, 110), (1562, 114), (1564, 185), (1548, 187), (1570, 240), (1572, 330), (1580, 335), (1578, 380), (1524, 388), (1560, 490), (1560, 560), (1462, 562), (1462, 574), (1148, 574), (1148, 562), (1056, 558), (1056, 490), (1080, 470), (1044, 376), (1044, 334), (1046, 245), (1073, 240), (1070, 185), (1048, 182)])),
     'rn': ('r', 100, 1290, 265, at(0, 780, [(121, 916), (207, 913), (280, 888), (358, 858), (360, 830), (452, 830), (457, 860), (605, 913), (689, 913), (690, 1020), (670, 1030), (678, 1053), (720, 1053), (724, 1202), (702, 1207), (702, 1302), (647, 1307), (652, 1400), (688, 1403), (688, 1457), (597, 1462), (597, 1500), (226, 1500), (226, 1458), (123, 1454), (123, 1413), (158, 1400), (130, 1302), (83, 1300), (83, 1205), (66, 1195), (83, 1053), (133, 1053), (136, 1030), (120, 1020)])),
     'bn': ('b', 100, 1310, 280, at(940, 780, [(1243, 943), (1328, 933), (1333, 873), (1434, 873), (1439, 933), (1527, 943), (1527, 970), (1600, 1008), (1670, 1013), (1672, 1050), (1692, 1133), (1710, 1138), (1708, 1222), (1694, 1227), (1694, 1276), (1740, 1280), (1740, 1462), (1700, 1457), (1668, 1450), (1666, 1335), (1627, 1355), (1624, 1535), (1158, 1535), (1168, 1395), (1103, 1395), (1100, 1462), (1018, 1442), (1023, 1278), (1103, 1273), (1103, 1227), (1058, 1217), (1060, 1133), (1083, 1128), (1100, 1013), (1160, 1011), (1243, 985)]))}
for k, (v, x, y, d, p) in C.items():
    im = cv2.imread(f'assets/boards/attic2d-{v}2.webp').astype(np.float32); w, h = (300, 300) if y == 0 else (320, 300) if v == 'r' else (340, 290); pic = im[y:y + h, x:x + w]; m = poly(pic.shape, p, .7)
    src = im[y:y + h, x + d:x + d + w]; big = cv2.GaussianBlur(cv2.dilate(m[..., 0], np.ones((13, 13))), (0, 0), 4)[..., None]; big[-1:] *= 1; cell = np.zeros((300, 340, 4), np.float32), np.zeros((300, 340, 4), np.float32)
    cell[0][:h, :w] = np.dstack([pic * m, m * 255]); cell[1][:h, :w] = np.dstack([src * big, big * 255]); save(f'crypt-{k}', np.hstack(cell))
# --- earth
def noise(h, w, s): return cv2.resize(rng.random((max(2, h // s), max(2, w // s)), dtype=np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
H, W = 220, 420; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); an = np.arctan2((yy - 110) / 78, (xx - 210) / 180); r = np.hypot((yy - 110) / 78, (xx - 210) / 180); wob = lambda s, a: a * sum(np.sin(an * k + s * k) / k ** .5 for k in (5, 8, 13, 21))
edge = lambda R, s, a, soft=.02: np.clip((R + wob(s, a) - r) / soft, 0, 1)[..., None]
tex = (.75 + .5 * noise(H, W, 7) * .6 + .25 * noise(H, W, 3))[..., None]; earth = np.float32([48, 82, 128]) * tex * np.clip(1.25 - (yy[..., None] - 60) / 300, .7, 1.3); o = np.zeros((H, W, 4), np.float32)
def lay(o, col, a): return np.dstack([o[..., :3] * (1 - a) + col * a, np.maximum(o[..., 3:], 0) * (1 - a) + 255 * a])
o = lay(o, np.float32([20, 34, 52]), edge(1.0, 1.3, .035)); o = lay(o, earth, edge(.965, 1.3, .035)); o = lay(o, np.float32([24, 40, 60]), edge(.86, 2.1, .02)); o = lay(o, np.float32([18, 26, 34]), edge(.84, 2.1, .02))
deep = np.clip((yy - 60) / 110, 0, 1)[..., None]; o = lay(o, np.float32([30, 60, 24]) * (1 - deep) + np.float32([70, 235, 110]) * deep * (.75 + .25 * noise(H, W, 20))[..., None], edge(.8, 2.1, .02, .16) * .85); save('hole', o)
cl = []
for i in range(4):
    a = np.sort(rng.random(9)) * 2 * np.pi; rad = 24 + rng.random(9) * 13; pts = np.stack([40 + np.cos(a) * rad, 40 + np.sin(a) * rad * .85], 1); c = np.zeros((80, 80, 4), np.float32); g = np.mgrid[0:80, 0:80].astype(np.float32); t = (.85 + .3 * noise(80, 80, 9))[..., None] * np.clip(1.35 - (g[0] + g[1])[..., None] / 170, .6, 1.35)
    c = lay(c, np.float32([18, 30, 46]), poly(c.shape, pts, .8)); c = lay(c, np.float32([52, 90, 142]) * t, poly(c.shape, (pts - 40) * .86 + 40, .8)); cl.append(c)
save('clods', np.hstack(cl))
# --- the night sky beyond the far fence: 2200 x 740 of the board's units
rng = np.random.default_rng(8); H, W = 444, 1320; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); t = (yy / H)[..., None]
o = np.float32([58, 24, 20]) * (1 - t) + np.float32([112, 74, 44]) * t; o += noise(H, W, 90)[..., None] * np.float32([26, 14, 10])
for _ in range(120): x, y, r = rng.random() * W, rng.random() ** 1.3 * 330, .7 + rng.random() ** 4 * 2.2; o += np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / r ** 2)[..., None] * np.float32([255, 240, 225]) * (.5 + .5 * rng.random())
mx, my, R = 668, 214, 58; d = np.hypot(xx - mx, yy - my); o += (np.exp(-np.maximum(d - R, 0) / 46) * .5)[..., None] * np.float32([150, 190, 170]); moon = np.float32([176, 238, 250]) * (1 - .1 * np.clip((xx + yy - mx - my) / 100, -1, 1))[..., None]
for x, y, r in ((-22, -14, 13), (18, 12, 17), (-10, 28, 8), (26, -26, 8), (-34, 14, 6)): moon *= 1 - .13 * np.clip((r - np.hypot(xx - mx - x, yy - my - y)) / 2, 0, 1)[..., None]
o = o * (1 - np.clip(R - d, 0, 1))[..., None] + moon * np.clip(R - d, 0, 1)[..., None]
for layer, (col, base, size, gap) in enumerate(((np.float32([84, 62, 34]), 392, 62, 30), (np.float32([50, 40, 20]), 424, 78, 38))):
    m = np.zeros((H, W), np.float32)
    for x in np.arange(-20, W + 40, gap):
        cx, h = x + rng.random() * 14 - 7, size * (.75 + rng.random() * .5)
        for k in range(4): yt, ye, w = base - h + h * k * .2, base - h + h * (.42 + k * .2), h * (.13 + .075 * k); m = np.maximum(m, poly((H, W), [(cx, yt), (cx - w, ye), (cx, ye - 5), (cx + w, ye)], .7)[..., 0])
        m[base - 4:] = 1
    o = o * (1 - m[..., None]) + col * m[..., None]
    fog = np.clip(1 - np.abs(yy - base) / 46, 0, 1)[..., None] * (.35 + .4 * noise(H, W, 70)[..., None]); o = o * (1 - fog) + np.float32([128, 108, 66]) * fog
cv2.imwrite(OUT + 'night.webp', np.dstack([o, 255 * np.clip((H - 4 - yy) / 22, 0, 1)]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 84])
