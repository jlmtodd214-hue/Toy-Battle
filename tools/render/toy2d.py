"""Board toys animated from drawings: python3 tools/render/toy2d.py [toy ...]
A toy is two drawings, its card (front) and toys2d/<toy>-back.webp. Each is bent a little, part by part (points below are in
a drawing scaled to 1000 high), into a loop of N frames with a cast shadow, laid side by side like the rendered toys:
assets/troops/<toy>-{red,blue}{,-back}-anim.webp and the still <toy>-{red,blue}.webp."""
import sys, cv2, numpy as np
N, CELL, TALL = 32, 256, 196  # frames, cell and the toy's height in it
SHADE = (50, 1, 11)           # as the rendered toys' shadows
TOYS = {'hook': {'card': 'monkey',
  'front': {'feet': (420, 978), 'neck': (400, 460), 'hip': 760,
    'holes': [(550, 545, 615, 665)],
    'head': [(215, 0), (864, 0), (864, 250), (690, 400), (600, 462), (330, 462), (270, 420), (205, 250)],
    'parts': [  # outline, the point it turns on, degrees, how late, and whether it bends along its length
      ([(570, -20), (880, -20), (880, 175), (640, 138), (585, 125)], (598, 132), 6, 1.7, 260),
      ([(-20, 100), (110, 100), (262, 440), (345, 515), (345, 620), (290, 700), (70, 700), (70, 480), (-20, 330)], (350, 540), 3.4, -.6, 0),
      ([(715, 530), (880, 530), (880, 810), (640, 810), (640, 755), (722, 745)], (630, 760), 9, .6, 330)]},
  'back': {'feet': (480, 968), 'neck': (430, 445), 'hip': 760, 'holes': [],
    'head': [(60, -20), (705, -20), (705, 300), (640, 420), (560, 445), (350, 445), (240, 392), (165, 250), (60, 210)],
    'parts': [
      ([(60, -20), (335, -20), (368, 90), (358, 185), (290, 165), (60, 210)], (355, 172), -6, 1.7, 290),
      ([(760, 100), (880, 100), (880, 380), (810, 690), (620, 680), (555, 615), (520, 560), (590, 500), (640, 425), (700, 425)], (540, 540), -3.4, -.6, 0),
      ([(10, 520), (192, 520), (196, 640), (208, 716), (380, 690), (385, 765), (200, 805), (10, 790)], (400, 720), -9, .6, 400),
      ([(185, 565), (375, 590), (385, 668), (185, 668)], (400, 540), -5, 2.2, 210)]}}}

def clean(i, holes):
    i = cv2.copyMakeBorder(cv2.resize(i, (round(i.shape[1] * 1000 / i.shape[0]), 1000), interpolation=cv2.INTER_AREA if i.shape[0] > 1000 else cv2.INTER_CUBIC), 60, 60, 120, 120, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    a = i[..., 3].copy()
    for x, y, x2, y2 in holes: b = np.zeros(a.shape, bool); b[y + 60:y2 + 60, x + 120:x2 + 120] = True; a[cv2.dilate((b & (i[..., :3].max(2) < 34)).astype(np.uint8), np.ones((3, 3))) > 0] = 0
    n, l, s, _ = cv2.connectedComponentsWithStats((a > 150).astype(np.uint8)); m = (l == 1 + s[1:, 4].argmax()).astype(np.uint8)
    core = cv2.erode(m, np.ones((5, 5), np.uint8)); _, lab = cv2.distanceTransformWithLabels(1 - core, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.where(core > 0); at = np.zeros((lab.max() + 1, 2), int); at[lab[ys, xs]] = np.stack([ys, xs], 1); k = at[lab]
    c = i[k[..., 0], k[..., 1], :3]                       # the edge takes the colour just inside it: no specks, no halo
    return c.astype(np.float32), cv2.GaussianBlur(cv2.erode(m, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 1.2)

def blue(c):
    q = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32); h, s, v = q[..., 0], q[..., 1], q[..., 2]
    red = np.where(h > 90, 180 - h, h); w = np.clip((6.5 - red) / 2.5, 0, 1) * np.clip((s - 70) / 60, 0, 1) * ((h < 8) | (h > 160)) * np.clip((s - 150) / 30 + (h > 90), 0, 1)
    w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1)[..., None]
    n = q.copy(); n[..., 0] = 108; n[..., 1] = np.clip(s * 1.02, 0, 255); n[..., 2] = np.clip(v * 1.02, 0, 255)
    return c * (1 - w) + cv2.cvtColor(n.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32) * w

def frames(c, a, T):
    H, W = a.shape; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); X, Y = xx - 120, yy - 60; F = T['feet']; out = []
    field = lambda poly, s: cv2.GaussianBlur(cv2.fillPoly(np.zeros((H, W), np.float32), [np.array(poly, np.int32) + [120, 60]], 1), (0, 0), s)
    head = field(T['head'], 16); parts = [(field(p, 11), *r) for p, *r in T['parts']]
    turn = lambda p, deg: (-(Y - p[1]) * np.radians(deg), (X - p[0]) * np.radians(deg))
    for i in range(N):
        t = 2 * np.pi * i / N; up = np.clip((F[1] - Y) / F[1], 0, 1)
        dx = 9 * np.sin(t) * up ** 1.4; dy = -11 * np.sin(t - .3) * np.clip((T['hip'] - Y) / 300, 0, 1)
        x, y = turn(T['neck'], 1.9 * np.sin(t - .8)); dx = dx + head * x; dy = dy + head * y
        for w, p, deg, late, bend in parts:
            d = np.hypot(X - p[0], Y - p[1]); s = np.clip(d / bend, 0, 1.3) if bend else 1
            x, y = turn(p, deg * (np.sin(t - late - (1.3 * s if bend else 0)) * (s if bend else 1))); dx = dx + w * x; dy = dy + w * y
        mp = ((xx - dx).astype(np.float32), (yy - dy).astype(np.float32))
        p = cv2.remap(np.dstack([c * a[..., None], a]), *mp, cv2.INTER_LINEAR)
        k = TALL / 1000; gx, gy = CELL / 2, 218          # where the feet stand in the cell
        toy = cv2.warpAffine(cv2.GaussianBlur(p, (0, 0), 1.6), np.float32([[k, 0, gx - (F[0] + 120) * k], [0, k, gy - (F[1] + 60) * k]]), (CELL, CELL), flags=cv2.INTER_LINEAR)
        # its shadow lies on the ground, away to the left like the others'
        sx, sy = -.17, -.24; fy = F[1] + 60
        M = np.float32([[k * .95, -sx * k, gx - (F[0] + 120) * k * .95 + sx * k * fy], [0, -sy * k, gy - 5 + sy * k * fy]])
        sh = cv2.GaussianBlur(cv2.warpAffine(cv2.GaussianBlur(p[..., 3], (0, 0), 4), M, (CELL, CELL)), (0, 0), 1.3)
        gyy, gxx = np.mgrid[0:CELL, 0:CELL].astype(np.float32); pool = np.exp(-(((gxx - gx + 4) / 46) ** 2 + ((gyy - gy + 3) / 11) ** 2) ** 1.5)
        sh = np.maximum(sh * .42 * np.clip(gxx / 22, 0, 1), pool * .4); ta = toy[..., 3]; al = ta + sh * (1 - ta)
        col = (toy[..., :3] + np.array(SHADE, np.float32) * (sh * (1 - ta))[..., None]) / np.maximum(al, 1e-3)[..., None]
        out.append(np.dstack([col, al * 255]).clip(0, 255).astype(np.uint8))
    return out

if __name__ == '__main__':
    for name in sys.argv[1:] or TOYS:
        T = TOYS[name]
        for color in ('red', 'blue'):
            for side in ('front', 'back'):
                i = cv2.imread(f"assets/cards/{T['card']}-{color}.webp" if side == 'front' else f'tools/render/toys2d/{name}-back.webp', -1)
                if side == 'front' and color == 'blue': i = cv2.resize(i, (cv2.imread(f"assets/cards/{T['card']}-red.webp", -1).shape[1] * i.shape[0] // 420, i.shape[0]))
                c, a = clean(i, T[side]['holes']); c = blue(c) if side == 'back' and color == 'blue' else c
                f = frames(c, a, T[side]); b = '-back' if side == 'back' else ''
                cv2.imwrite(f'assets/troops/{name}-{color}{b}-anim.webp', np.hstack(f), [cv2.IMWRITE_WEBP_QUALITY, 84])
                if side == 'front': cv2.imwrite(f'assets/troops/{name}-{color}.webp', f[0], [cv2.IMWRITE_WEBP_QUALITY, 88])
