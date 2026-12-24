"""The Shire's win animation (js/win.js): python3 tools/render/shirewin2d.py   (pictures in shirewin/)
hills2d-w-dab.webp    the gardener, 4 cells: body, back leg, front leg (they walk), cheering.
hills2d-w-cart.webp   4 cells: the cart without rockets and near wheel, the small rockets, the big one, and all of it for reference;
hills2d-w-wheel.webp  the wheel's face made round, so that it can turn; hills2d-w-rockets.webp  5 rockets, upright.
hills2d-w-dragon-<r|b>.webp  the spark dragon beating its wings, 6 x 4 cells.
hills2d-w-doors.webp  the doors, 6 cells: far red, far blue, near red, near blue, side red, side blue.
hills2d-w-hide-<far|near>.webp  the winner's house, which the cart comes out from behind."""
import cv2, numpy as np
OUT = 'assets/boards/hills2d-w-'; rng = np.random.default_rng(6)
def load(n, lo=60, hi=170): i = cv2.imread(f'tools/render/shirewin/{n}.webp', -1).astype(np.float32); a = np.clip((i[..., 3:] - lo) / hi, 0, 1); return np.dstack([i[..., :3] * a, a * 255])
def save(n, p, q=88): a = p[..., 3:]; cv2.imwrite(OUT + n + '.webp', np.dstack([p[..., :3] * 255 / np.maximum(a, 1), a]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
def poly(shape, pts, soft=.8): m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(pts)], 255, cv2.LINE_AA); return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), soft)[..., None]
def fit(p, w, h=None): return cv2.resize(p, (w, h or round(p.shape[0] * w / p.shape[1])), interpolation=cv2.INTER_AREA)
def over(o, p): return o * (1 - p[..., 3:] / 255) + p
if __name__ == '__main__':
    # --- the gardener. The legs overlap the body's hem, which hides where they turn
    push, cheer = load('push'), load('cheer')
    back = poly(push.shape, [(100, 960), (100, 780), (190, 690), (290, 600), (330, 560), (470, 600), (520, 660), (480, 740), (340, 860), (300, 960)]); front = poly(push.shape, [(430, 600), (610, 600), (680, 680), (680, 820), (740, 880), (740, 960), (500, 960), (500, 800), (440, 740), (420, 660)])
    hem = poly(push.shape, [(300, 550), (330, 580), (400, 632), (490, 678), (520, 668), (585, 640), (600, 615), (640, 645), (640, 560), (900, 560), (900, 0), (300, 0)], 1); seat = poly(push.shape, [(318, 580), (490, 678), (600, 615), (640, 650), (600, 700), (450, 735), (300, 690), (285, 640)], 6)
    body = push * np.maximum(hem, seat * poly(push.shape, [(270, 560), (660, 560), (660, 745), (270, 745)]))
    save('dab', np.hstack([fit(p, 380) for p in (body, push * back * (1 - hem), push * front * (1 - hem), cheer)]))
    # --- the cart
    cart = load('cart'); H = 1024
    rockets = poly(cart.shape, [(280, 350), (350, 310), (410, 220), (500, 220), (560, 250), (630, 200), (630, 150), (815, 60), (870, 270), (840, 310), (925, 305), (910, 420), (845, 455), (835, 492), (546, 524), (540, 522), (500, 522), (455, 521), (345, 489), (300, 460)], .8)
    rope = poly(cart.shape, [(832, 490), (836, 455), (880, 435), (940, 480), (980, 620), (930, 640), (915, 520), (870, 480), (845, 492)], .8)
    big = poly(cart.shape, [(630, 150), (825, 55), (870, 280), (806, 270), (770, 370), (752, 400), (745, 440), (712, 508), (680, 480), (640, 470), (610, 520), (575, 522), (612, 452), (570, 425), (520, 425), (560, 370), (612, 340), (650, 215)], .8)
    small = cart * np.clip(rockets - big - rope, 0, 1)
    base = cart * (1 - np.clip(rockets - rope, 0, 1)); inner = np.zeros_like(cart); inner[..., :3] = (22, 38, 62); inner[..., 3] = 255
    well = np.zeros_like(cart) + inner * poly(cart.shape, [(343, 484), (850, 474), (866, 496), (546, 526), (455, 524)]); plank = np.zeros_like(cart); plank[..., :3] = (52, 92, 140); plank[..., 3] = 255; well = over(well, plank * poly(cart.shape, [(338, 480), (852, 470), (854, 482), (345, 492)])); base = over(well, base)
    # the wheel: its face is an ellipse; without it, wood shows through above and nothing below
    cx, cy, rx, ry = 746, 765, 119, 158; y, x = np.mgrid[0:H, 0:H].astype(np.float32); face = np.clip((1 - np.hypot((x - cx) / rx, (y - cy) / ry)) * 110, 0, 1)[..., None]
    M = np.float32([[2 * rx / 256, 0, cx - rx], [0, 2 * ry / 256, cy - ry]]); disc = cv2.warpAffine(cart, M, (256, 256), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP); r = np.hypot(*(np.mgrid[0:256, 0:256] - 127.5)); an = np.arctan2(*(np.mgrid[0:256, 0:256] - 127.5))
    # keep only wood and iron: between the spokes it is open
    sat = cv2.cvtColor((disc[..., :3]).clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV); disc = disc * np.clip((127 - r) / 2, 0, 1)[..., None]
    save('wheel', fit(disc, 200))
    wood = np.zeros_like(cart); wood[..., :3] = (30, 52, 82); wood[..., 3] = 255; hole = wood * np.clip((742 - (y - (x - 746) * -.12)) / 3, 0, 1)[..., None] * face * .96
    base = over(base * (1 - face), hole)
    save('cart', np.hstack([fit(p, 420) for p in (base, small, cart * big, cart)]))
    # --- rockets that fly, turned upright: cap, middle of the foot, half width in the picture
    R = [((335, 370), (388, 512), 46), ((381, 330), (470, 522), 52), ((446, 238), (498, 440), 50), ((563, 272), (563, 470), 42), ((895, 326), (800, 494), 46), ((806, 84), (600, 520), 130)]; cells = []
    for k, (t, f, w) in enumerate(R):
        t, f = np.float32(t), np.float32(f); d = f - t; L = np.hypot(*d); d /= L; n = np.float32([-d[1], d[0]]); s = L / 300 if k < 5 else L / 420; c = 170 if k < 5 else 300; h = 300 if k < 5 else 420
        A = np.float32([[-n[0] * s, d[0] * s, t[0] + n[0] * s * c / 2], [-n[1] * s, d[1] * s, t[1] + n[1] * s * c / 2]])
        src = cart * (big if k == 5 else np.clip(rockets - big, 0, 1)); q = cv2.warpAffine(src, A, (c, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); lim = w / s
        hw = np.interp(np.arange(h), [0, h * .3, h * .34, h], [8, lim * 1.02, lim * (.72 if k < 5 else 1.05), lim * (.72 if k < 5 else 1.05)]); q *= np.clip(hw[:, None] - np.abs(np.arange(c)[None] - c / 2) + .5, 0, 1)[..., None]; cells.append(q)
    save('rockets', np.hstack([np.vstack([q, np.zeros((420 - len(q), q.shape[1], 4), np.float32)]) for q in cells]))
    # --- the dragon. Its light is kept, not the haze round it
    i = cv2.imread('tools/render/shirewin/dragon.webp', -1).astype(np.float32); lum = i[..., :3] * (i[..., 3:] / 255); lum = np.clip(lum - 10, 0, 255); D = 512; lum = cv2.resize(lum, (D, D), interpolation=cv2.INTER_AREA)
    Y, X = np.mgrid[0:D, 0:D].astype(np.float32); X -= 256; ax = np.abs(X)
    def beat(t):
        s = np.sin(t); w = np.clip((ax - 34) / 180, 0, 1.3); fold = 1 - .30 * (.5 - .5 * s); u = np.where(ax > 34, 34 + (ax - 34) / fold, ax); dy = -s * 40 * w ** 1.25 + np.cos(t) * 12 * w ** 2
        ty = np.clip((Y - 250) / 220, 0, 1); hy = np.clip((170 - Y) / 120, 0, 1); sway = np.sin(t - ty * 2.6) * 30 * ty ** 1.3 + np.sin(t + 1) * 7 * hy
        m = np.where(ax > 34, 0, 1); return cv2.remap(lum, (256 + np.sign(X) * u - sway * np.clip(1 - (ax - 34) / 60, 0, 1)).astype(np.float32), (Y - dy - 4 * s).astype(np.float32), cv2.INTER_LINEAR)
    noise = cv2.resize(rng.random((20, 20)).astype(np.float32), (D, D), interpolation=cv2.INTER_CUBIC); outs = {'r': [], 'b': []}
    for k in range(24):
        t = k / 24 * 2 * np.pi; f = beat(t) * (.86 + .34 * np.sin(t * 2 + noise * 25))[..., None]; f = f + cv2.GaussianBlur(f, (0, 0), 7) * .4; f = cv2.resize(f, (330, 330), interpolation=cv2.INTER_AREA)
        for v in 'rb':
            g = f if v == 'r' else f[..., ::-1] * np.float32([1, .92, 1]) + f[..., 1:2] * np.float32([.1, .12, 0]); a = np.clip(g.max(2, keepdims=True), 0, 255); outs[v].append(np.dstack([np.clip(g, 0, a), a]))
    for v in 'rb': save(f'dragon-{v}', np.vstack([np.hstack(outs[v][q:q + 6]) for q in range(0, 24, 6)]), 58)
    # --- doors and the winner's house
    B = {v: cv2.imread(f'assets/boards/hills2d-{v}.webp').astype(np.float32) for v in 'rb'}; diff = np.abs(B['r'] - B['b']).max(2) > 24; cells = []
    for X0, Y0, order in ((805, 133, 'br'), (803, 1483, 'rb'), (181, 302, 'br')):  # the red view shows Blue's far doors
        for v in order:
            c = (slice(Y0 - 65, Y0 + 65), slice(X0 - 65, X0 + 65)); m = cv2.GaussianBlur(cv2.dilate(cv2.morphologyEx(diff[c].astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25))), np.ones((5, 5))).astype(np.float32), (0, 0), 1)[..., None]; cells.append(np.dstack([B[v][c] * m, m * 255]))
    save('doors', np.hstack(cells), 92)
    for n, (x0, y0, w, h), P in (('near', (860, 1290, 160, 300), [(860, 1318), (891, 1330), (891, 1298), (904, 1298), (905, 1338), (950, 1372), (972, 1420), (968, 1452), (985, 1475), (985, 1588), (860, 1588)]),
                                 ('far', (846, 0, 130, 220), [(846, 0), (852, 0), (853, 38), (900, 62), (922, 100), (930, 130), (930, 190), (846, 190)])):
        c = B['r'][y0:y0 + h, x0:x0 + w]; m = poly(c.shape, [(X - x0, Y - y0) for X, Y in P], 1); save(f'hide-{n}', np.dstack([c * m, m * 255]))
