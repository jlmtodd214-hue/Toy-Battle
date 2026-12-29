"""Battlefield's win animation (js/win.js): python3 tools/render/fieldwin2d.py   (pictures in fieldwin/)
trenches2d-w-<name>-<r|b>.webp  the plane from behind, from the front and rolling (a sheet of 6 x 4 pictures), the crate on
                                its parachute, the fallen castle, and the far and near castle cut out of the boards.
trenches2d-w-{crate,open,bare-far,bare-near,deck,puffs,shade}.webp  the crate, burst open; the sand without a castle; the
                                platform in front of the far castle; smoke (red, blue, sand; puffs2: green, purple, gold, brown); the plane's shadow."""
import sys, cv2, numpy as np
OUT = 'assets/boards/trenches2d-w-'; rng = np.random.default_rng(4)
def load(n): i = cv2.imread(f'tools/render/fieldwin/{n}.webp', -1).astype(np.float32); a = np.clip((i[..., 3:] - 70) / 170, 0, 1); return np.dstack([i[..., :3] * a, a * 255])
def save(n, p, q=88): a = p[..., 3:]; cv2.imwrite(OUT + n + '.webp', np.dstack([p[..., :3] * 255 / np.maximum(a, 1), a]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def fit(p, w): return cv2.resize(p, (w, round(p.shape[0] * w / p.shape[1])), interpolation=cv2.INTER_AREA)
def blue(p, seat=None):  # seat: centre and radii of the leather cockpit
    """Red paint turned blue; leather, brass, wood, sand and cream stay."""
    a = np.maximum(p[..., 3:], 1); c = (p[..., :3] * 255 / a).clip(0, 255).astype(np.uint8); h = cv2.cvtColor(c, cv2.COLOR_BGR2HSV).astype(np.float32); hue = (h[..., 0] + 90) % 180 - 90
    top = 7 + 9 * np.clip((h[..., 2] - 105) / 50, 0, 1) if seat else 7; red = np.clip((top - hue) / 3, 0, 1) * np.clip((hue + 25) / 6, 0, 1) * (np.clip((h[..., 1] - 72) / 26, 0, 1) if seat else np.clip((h[..., 1] - 105) / 50, 0, 1)) * np.clip((h[..., 2] - 40) / 50, 0, 1); red = cv2.GaussianBlur(red, (0, 0), .8)[..., None]
    if seat: yy, xx = np.mgrid[0:p.shape[0], 0:p.shape[1]]; d = np.hypot((xx - seat[0]) / seat[2], (yy - seat[1]) / seat[3]); red *= np.where(d < 1, np.clip((5 - hue) / 3, 0, 1) * np.clip((h[..., 2] - 150) / 30, 0, 1), 1)[..., None]
    n = h.copy(); n[..., 0] = 109 + hue * .5; n[..., 1] = np.clip(h[..., 1] * 1.0, 0, 235); n[..., 2] = np.clip(h[..., 2] * 1.02, 0, 255)
    b = cv2.cvtColor(n.clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32); return np.dstack([(c * (1 - red) + b * red) * p[..., 3:] / 255, p[..., 3:]])
def poly(shape, pts, soft=.8): m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(pts)], 255, cv2.LINE_AA); return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), soft)[..., None]
def over(o, p): return o * (1 - p[..., 3:] / 255) + p
def both(n, p, w, seat=None): save(n + '-r', fit(p, w)); save(n + '-b', fit(blue(p, seat), w))
MORE = (((26, 78, 14), (62, 178, 52), (168, 246, 176)), ((122, 24, 62), (228, 72, 146), (255, 192, 220)), ((4, 62, 116), (22, 158, 228), (128, 222, 255)), ((18, 38, 74), (48, 98, 160), (138, 186, 230)))  # green, purple, gold, brown
def smoke(name, colours):
    """balls lit from the upper left, 4 shapes in each colour (dark, middle, light, as blue green red)"""
    rng_ = np.random.default_rng(4); rows = []; G = 220; yy, xx = np.mgrid[0:G, 0:G].astype(np.float32); shapes = []
    for i in range(4):
        z = np.full((G, G), -1e3, np.float32)
        for j in range(26):
            a, d = rng_.random() * 6.28, rng_.random() ** .55 * 66; r = 46 - d * .42 + rng_.random() * 9; cx, cy = 110 + np.cos(a) * d, 112 + np.sin(a) * d * .86; q = r * r - (xx - cx) ** 2 - (yy - cy) ** 2; z = np.maximum(z, np.where(q > 0, np.sqrt(np.maximum(q, 0)) + (52 - d) * .35, -1e3))
        z = z.astype(np.float32); m = cv2.GaussianBlur((z > -500).astype(np.float32), (0, 0), 3.2); z = cv2.GaussianBlur(np.where(z > -500, z, 0).astype(np.float32), (0, 0), 4); gx, gy = cv2.Sobel(z, cv2.CV_32F, 1, 0, scale=.125), cv2.Sobel(z, cv2.CV_32F, 0, 1, scale=.125); n = np.sqrt(gx * gx + gy * gy + 1)
        shapes.append((np.clip((gx * .5 + gy * .72 + .55) / n, -.35, 1), np.clip((m - .25) / .6, 0, 1)))
    for dark, mid, light in colours:
        row = []
        for l, m in shapes:
            l = cv2.GaussianBlur(l, (0, 0), 1.6)[..., None]; c = np.where(l < .35, np.float32(dark) + (np.float32(mid) - dark) * np.clip((l + .35) / .7, 0, 1), np.float32(mid) + (np.float32(light) - mid) * np.clip((l - .35) / .6, 0, 1)); row.append(np.dstack([c * m[..., None], m * 255]))
        rows.append(np.hstack(row))
    save(name, np.vstack(rows))
if sys.argv[1:] == ['smoke']: smoke('puffs2', MORE); sys.exit()  # only the smoke in the other armies' colours
if __name__ == '__main__':
    back, front, crate, opened, heap = (load(n) for n in ('plane-back', 'plane-front', 'crate', 'crate-open', 'heap'))
    both('back', back[100:964, 32:992], 640, (480, 332, 98, 76)); both('front', front[70:890, 32:992], 640, (480, 366, 96, 80))
    both('chute', crate[70:1270, 28:728], 320, (350, 1000, 220, 240)); save('open', fit(opened[90:930, 72:972], 330)); both('heap', heap[124:640, 20:1324], 700)
    a = cv2.GaussianBlur(fit(back[100:964, 32:992], 240), (0, 0), 4)[..., 3:]; save('shade', np.dstack([a * 0 + a * v / 255 for v in (18, 34, 60)] + [a]))
    # --- the roll: seen from the side, turned about its own length. Wings and fins are flat plates, so each is only
    # stretched another way; the body is round, so its paint moves round it.
    side_ = load('plane-side'); H = 512; im = cv2.resize(side_, (H, H), interpolation=cv2.INTER_AREA)
    e1 = np.float64([.983, .182]); e2 = np.float64([-.182, .983]); C0 = np.float64([275, 250]); D = .387; S0, U0 = np.radians(44), np.radians(134)
    p = lambda t: np.cos(t) * e2 - D * np.sin(t) * e1
    P = lambda pts: poly(im.shape, np.array(pts) / 2, .6)
    near = P([(352, 580), (372, 572), (450, 580), (560, 612), (622, 652), (612, 715), (480, 850), (420, 880), (330, 885), (240, 830), (250, 760), (340, 630)]); far = P([(540, 372), (640, 240), (700, 222), (775, 228), (820, 275), (812, 340), (788, 420), (752, 412), (690, 400), (640, 362), (600, 368)])
    fin = P([(120, 280), (160, 265), (222, 282), (296, 384), (240, 402), (190, 412), (128, 412)]); tn = P([(50, 560), (55, 510), (110, 440), (170, 446), (244, 480), (238, 510), (150, 575), (80, 575)]); tf = P([(238, 335), (285, 305), (335, 312), (345, 350), (336, 380), (292, 384)])
    plates = [(near, S0, 32, 1), (near, S0, 32, -1), (tn, S0, -8, 1), (tn, S0, -8, -1), (fin, U0, 0, 1)]  # -1: the far one, a mirror image of the near one
    def film(im):
      body = im * (1 - np.clip(near + far + fin + tn + tf, 0, 1)); y, x = np.mgrid[0:H, 0:H].astype(np.float64); rx, ry = x - C0[0], y - C0[1]; al = rx * e1[0] + ry * e1[1]; v = rx * e2[0] + ry * e2[1]
      # half the thickness of the body along its length
      R = lambda q: np.interp(q, [-212, -190, -150, -110, -60, 0, 60, 110], [6, 16, 30, 42, 54, 62, 67, 69])
      solid = np.where(im[..., 3:] > 200, im, 0); hole = ((body[..., 3] < 200) & (np.abs(v) < R(al) + 2) & (al > -212)).astype(np.uint8); hole[near[..., 0] > .02] = 1; hole = cv2.dilate(hole, np.ones((5, 5)))
      paint = cv2.inpaint(np.where(body[..., 3:] > 100, body[..., :3] * 255 / np.maximum(body[..., 3:], 1), 0).clip(0, 255).astype(np.uint8), (hole | (body[..., 3] < 240)).astype(np.uint8), 5, cv2.INPAINT_TELEA).astype(np.float32)
      plain = np.median(paint[(al > -90) & (al < 60) & (v > 5) & (v < 30)], 0) * .93; nose = np.clip((al - (112 - 26 * np.sqrt(np.clip(1 - (v / 70) ** 2, 0, 1)))) / 1.5, 0, 1)[..., None]  # cowling and hub look the same all round
      def roll(t):
          o = np.zeros_like(im); r = R(al); u = np.clip(v / r, -1, 1); q = np.arccos(u); r = R(al + D * r * np.sin(q)); u = np.clip(v / r, -1, 1); q = np.arccos(u); A = al + D * r * np.sin(q); s = (q - t) % (2 * np.pi)
          m = (2 * U0 - s) % (2 * np.pi); s = np.where(s < np.pi, s, np.where(m < np.pi, m, 0)); known = np.clip(np.minimum(s, np.pi - s) / .3, 0, 1)[..., None]; s = np.clip(s, .1, np.pi - .1); sx = A - D * r * np.sin(s); sy = r * np.cos(s)
          X = (C0[0] + sx * e1[0] + sy * e2[0]).astype(np.float32); Y = (C0[1] + sx * e1[1] + sy * e2[1]).astype(np.float32); tex = cv2.remap(paint, X, Y, cv2.INTER_LINEAR) * known + plain * (1 - known)
          lit = 1 - .34 * np.clip((v / r + .1), 0, 1) ** 2 + .34 * np.clip((r * np.cos(s) / r + .1), 0, 1) ** 2  # the light stays above
          e = np.clip(r - np.abs(v) + .5, 0, 1) * np.clip((al + 212) / 3, 0, 1) * (al < 108); hull = np.dstack([tex * np.clip(lit, .72, 1.1)[..., None], np.full((H, H), 255.)]) * e[..., None]
          hull = over(hull, im * nose * (1 - np.clip(near + far, 0, 1))); front_, behind = [], []
          for m_, base, low, side in plates:
              to, up = p(base + t) * side, p(U0 + t); M0 = np.column_stack([e1, p(base)]); M1 = np.column_stack([e1, to]); flat = abs(np.linalg.det(M1))
              c0 = C0 - low * p(U0) * (base == S0); c1 = C0 - low * up * (base == S0)
              if flat < .06: M1 = np.column_stack([e1, to + e2 * .06 * (1 if np.dot(to, e2) >= 0 else -1)])
              L = M1 @ np.linalg.inv(M0); T = c1 - L @ c0; w = cv2.warpAffine((im * m_).astype(np.float32), np.column_stack([L, T]), (H, H), flags=cv2.INTER_AREA if flat > .5 else cv2.INTER_LINEAR)
              under = np.sin(U0 + t) < 0; edge = cv2.warpAffine(w, np.float32([[1, 0, 0], [0, 1, 3]]), (H, H)); edge[..., :3] *= .55; w = over(edge, w)
              if under: w[..., :3] *= .84
              (front_ if side * np.sin(base + t) > 0 else behind).append(w)
          for w in behind: o = over(o, w)
          o = over(o, hull)
          for w in front_: o = over(o, w)
          return o
      return [im] + [roll(2 * np.pi * i / 24) for i in range(1, 24)]
    N = 24; box = lambda c: cv2.resize(c, (360, 360), interpolation=cv2.INTER_AREA)
    for k, i in (('r', im), ('b', cv2.resize(blue(side_, (556, 432, 136, 74)), (H, H), interpolation=cv2.INTER_AREA))): cells = film(i); save(f'roll-{k}', np.vstack([np.hstack([box(c) for c in cells[r:r + 6]]) for r in range(0, N, 6)]), 84)
    smoke('puffs', (((42, 20, 132), (70, 58, 226), (176, 176, 255)), ((128, 52, 16), (232, 122, 42), (255, 214, 160)), ((62, 112, 168), (112, 172, 226), (186, 226, 252))))  # red, blue and sand
    smoke('puffs2', MORE)
    # --- the castles, out of the boards
    def full(v):
        f = np.zeros((2200, 1600, 3), np.float32); B = 'assets/boards/trenches2d-' + v; f[500:2100] = cv2.imread(B + '.webp')
        for n, y0 in (('-top', 0), ('-bot', 2060)): i = cv2.imread(B + n + '.webp', -1).astype(np.float32); h = min(len(i), 2200 - y0); i = i[:h]; a = i[..., 3:] / 255; f[y0:y0 + h] = f[y0:y0 + h] * (1 - a) + i[..., :3] * a
        return f
    boards = {v: full(v) for v in 'rb'}; cut = lambda v, b: boards[v][b[1] + 500:b[3] + 500, b[0]:b[2]]
    FAR, NEAR = (600, -80, 1020, 340), (560, 1200, 1060, 1640)  # x0 y0 x1 y1 on the board
    DECK = [(717, 210), (724, 204), (742, 205), (748, 194), (764, 189), (836, 189), (854, 194), (862, 204), (876, 206), (884, 214), (884, 330), (717, 330)]
    for name, b, shown in (('far', FAR, 'br'), ('near', NEAR, 'rb')):
        cells = []
        for v in shown:  # the board that shows this castle in red, then the one that shows it in blue
            pic = cut(v if name == 'near' else v, b); ov = cv2.imread(f'assets/boards/trenches2d-{v}-over.webp', -1).astype(np.float32); al_ = np.zeros((2300, 1600), np.float32); al_[460:2100] = ov[..., 3] / 255; m = al_[b[1] + 500:b[3] + 500, b[0]:b[2]]
            if name == 'far': m = m * (1 - poly(pic.shape, [(X - b[0], Y - b[1]) for X, Y in DECK], .6)[..., 0]); m[225 - b[1]:] = 0; m[:, 947 - b[0]:] = 0; m[:, :655 - b[0]] = 0
            lab = cv2.connectedComponentsWithStats((m > .3).astype(np.uint8)); big = 1 + np.argmax(lab[2][1:, 4]); m = m * cv2.dilate((lab[1] == big).astype(np.uint8), np.ones((5, 5)))
            other = cut('b' if v == 'r' else 'r', b); differ = cv2.morphologyEx((np.abs(pic - other).max(2) > 60).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3))) * cv2.dilate((m > .3).astype(np.uint8), np.ones((9, 9)))  # paint, and a rim round it to cover the other colour
            m = np.maximum(m, cv2.GaussianBlur(cv2.dilate(differ, np.ones((9, 9))).astype(np.float32), (0, 0), 1)); cells.append(m); save(f'{name}-{"rb"[len(cells) - 1]}', np.dstack([pic * m[..., None], m * 255]), 92)
        pic = cut('r', b); gone = cv2.dilate((np.maximum(*cells) > .05).astype(np.uint8), np.ones((9, 9))); sh = np.zeros_like(gone)
        for d in range(0, 60, 3): sh |= np.roll(gone, (d // 3, d), (0, 1))
        y0, y1 = ((125, 205) if name == 'far' else (1380, 1485)); sh[y0 - b[1]:y1 - b[1]] = 0  # the bridges stay
        gone = np.maximum(gone, sh); small = cv2.resize(pic, None, fx=.125, fy=.125, interpolation=cv2.INTER_AREA).astype(np.uint8); g8 = cv2.dilate(cv2.resize(gone, small.shape[1::-1], interpolation=cv2.INTER_NEAREST), np.ones((3, 3)))
        wood = cv2.dilate(((cv2.cvtColor(small, cv2.COLOR_BGR2HSV)[..., 2] < 185) | (cv2.cvtColor(small, cv2.COLOR_BGR2HSV)[..., 0] > 22)).astype(np.uint8), np.ones((3, 3))); low = cv2.GaussianBlur(cv2.resize(cv2.inpaint(small, g8 | wood, 4, cv2.INPAINT_TELEA), pic.shape[1::-1], interpolation=cv2.INTER_CUBIC).astype(np.float32), (0, 0), 9)
        src = boards['r'][330:440, 560:1060]; grain = src - cv2.GaussianBlur(src, (0, 0), 14); h, w = pic.shape[:2]; grain = np.vstack([grain, grain[::-1]] * 3)[:h, :w]; bare = low + grain
        m = cv2.GaussianBlur(cv2.dilate(gone, np.ones((5, 5))).astype(np.float32), (0, 0), 3)[..., None]
        for e in range(12): m[e] *= e / 12; m[-1 - e] *= e / 12; m[:, e] *= e / 12; m[:, -1 - e] *= e / 12
        save(f'bare-{name}', np.dstack([bare * m, m * 255]))
        if name == 'far': m = poly(pic.shape, [(X - b[0], Y - b[1]) for X, Y in DECK], .7); m[-14:] *= np.linspace(1, 0, 14)[:, None, None]; save('deck', np.dstack([pic * m, m * 255]))
