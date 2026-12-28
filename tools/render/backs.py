"""The cards as pieces of painted board or wood that are much played with: python3 tools/render/backs.py <out folder> [board wood oldwood]
Drawn in the hand cards' shape, 200 wide and 267 high with the tab above it (62 more), three points to each."""
import sys, cv2, numpy as np
K = 3; W, H, TAB = 200, 267, 62; P = 4  # P: room around it
TOP = {'red': ((233, 100, 106), (229, 72, 77), (190, 48, 56)), 'blue': ((88, 145, 222), (59, 125, 216), (40, 92, 168))}
INK = np.float32((11, 16, 36)); PAPER = np.float32((246, 226, 200))
def shape(team, Z):
    h, w = int((H + TAB + 2 * P) * Z), int((W + 2 * P) * Z); at = lambda x, y: [int(round((x + P) * Z * 16)), int(round((y + P + TAB) * Z * 16))]
    def box(i, r):
        m = np.zeros((h, w), np.uint8); q = []
        for cx, cy, a in ((W - i - r, i + r, -90), (W - i - r, H - i - r, 0), (i + r, H - i - r, 90), (i + r, i + r, 180)): q += [at(cx + r * np.cos(np.radians(a + b)), cy + r * np.sin(np.radians(a + b))) for b in range(0, 91, 6)]
        cv2.fillPoly(m, [np.array(q, np.int32)], 255, cv2.LINE_AA, 4); return m
    t = lambda x, y: (10 + .17 * 180 + x / 60 * 118.8, -57 + y / 30 * 87.6); quad = lambda a, b, c: [((1 - k) ** 2 * a[0] + 2 * k * (1 - k) * b[0] + k * k * c[0], (1 - k) ** 2 * a[1] + 2 * k * (1 - k) * b[1] + k * k * c[1]) for k in np.linspace(0, 1, 12)]
    p = [(2, 30), (2, 14)] + quad((2, 14), (2, 3), (13, 3)) + [(47, 3)] + quad((47, 3), (58, 3), (58, 14)) + [(58, 30)] if team == 'blue' else [(2, 30), (2, 10), (30, 2), (58, 10), (58, 30)]
    m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.array([at(*t(*q)) for q in p], np.int32)], 255, cv2.LINE_AA, 4); k = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(2 * r * Z) + 1,) * 2)
    inner = np.maximum(box(10, 24), cv2.erode(m, k(4.6))); tab = cv2.dilate(m, k(4.6)); tab[int((P + TAB + 30) * Z):] = 0; return np.maximum(box(0, 34), tab), inner
def make(team, kind):
    level = {'board': 2, 'wood': 2, 'oldwood': 3}[kind]; wood = kind != 'board'; R = np.random.default_rng(13 + level + 5 * wood); out, inn = shape(team, K); h, w = inn.shape; y, x = np.mgrid[0:h, 0:w].astype(np.float32); u = x / K - P; v = y / K - P - TAB
    def noise(s, seed=None): n = cv2.resize(R.standard_normal((int(h / K / s) + 3, int(w / K / s) + 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); return n / n.std()
    a, b, c = (np.float32(q) for q in TOP[team]); k = np.clip((v + 20) / 287, 0, 1)[..., None]; col = np.where(k < .42, a + (b - a) * k / .42, b + (c - b) * (k - .42) / .58)
    def streaks(across, along, t):                                                                                      # noise drawn out along the direction t
        L = int(np.hypot(h, w)) + 8; n = cv2.resize(R.standard_normal((int(L / K / along) + 3, int(L / K / across) + 3)).astype(np.float32), (L, L), interpolation=cv2.INTER_CUBIC); M = cv2.getRotationMatrix2D((L / 2, L / 2), t, 1); M[:, 2] += (w / 2 - L / 2, h / 2 - L / 2); n = cv2.warpAffine(n, M, (w, h), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); return n / n.std()
    lay = lambda col, q, m: col * (1 - np.clip(m, 0, 1)[..., None]) + np.float32(q) * np.clip(m, 0, 1)[..., None]
    amt = (.55, 1, 1.5)[level - 1]
    col = col * (1 + .045 * amt * noise(26) + .035 * amt * noise(7) + .02 * amt * noise(1.2))[..., None]           # handled unevenly, and a little grain
    bare = np.broadcast_to(np.float32((214, 176, 128)), col.shape).copy() * (1 + .05 * noise(3) + .05 * noise(1))[..., None]    # what is under the paint: brown board, or wood with its grain
    grain = 0
    if wood:
        bend = 5 * noise(60); line = np.interp((u + bend + .05 * v + 60) * 2, np.arange(700), cv2.GaussianBlur(R.standard_normal((1, 700)).astype(np.float32), (0, 0), 2.2)[0] * 2.7).astype(np.float32); grain = .75 * line + .55 * streaks(1.3, 45, 0)
        knot = np.hypot((u - 150) / 9, (v - 88) / 15); grain = grain + 1.8 * np.sin(knot * 5) * np.exp(-(knot / 1.7) ** 2); bare = np.float32((226, 181, 122)) * (1 + .13 * grain)[..., None]; col = col * (1 + .075 * grain)[..., None]; col = lay(col, a * .32, np.clip(grain - 1.35, 0, 1) * .42)
    d = cv2.distanceTransform((inn > 128).astype(np.uint8), cv2.DIST_L2, 5) / K                                       # from the edge inwards
    near = np.minimum.reduce([np.hypot(u - p, v - q) for p, q in ((14, 14), (186, 14), (14, 253), (186, 253))])
    n = .6 * noise(9) + .5 * noise(3.2) + .3 * noise(1.4); reach = (1.2 + 7 * np.exp(-(near / 30) ** 2)) * amt      # rubbed most at the corners
    rub = np.clip((reach + 2.6 * amt * n + 1.3 * grain - d) / 1.5, 0, 1) * np.clip(1.2 - d / 26, 0, 1); lip = np.clip(cv2.GaussianBlur(rub, (0, 0), 2.2) * 2 - rub, 0, 1) * (1 - rub); col = lay(col, c * .55, lip * .45); col = lay(col, bare, rub * .94)
    def stroke(n, long, wide, q, op, bend=.12, lean=None):
        nonlocal col
        for _ in range(n):
            p = np.array([R.uniform(22, 178), R.uniform(10, 250)]); t = R.uniform(0, np.pi) if lean is None else lean + R.normal(0, .12); m = np.zeros((h, w), np.uint8); L = long * R.uniform(.5, 1.25); g = np.linspace(-.5, .5, 14); c = R.normal(0, bend) * L
            q_ = [p + np.array([np.cos(t), np.sin(t)]) * L * s + np.array([-np.sin(t), np.cos(t)]) * c * (.25 - s * s) for s in g]
            for i in range(13): cv2.line(m, *[tuple(int(round((e + o) * K * 16)) for e, o in zip(z, (P, P + TAB))) for z in (q_[i], q_[i + 1])], 255, max(1, int(round(wide * K * (1 - (2 * abs(g[i])) ** 3)))), cv2.LINE_AA, 4)
            col = lay(col, q, cv2.GaussianBlur(m, (0, 0), .8) / 255. * np.clip(.75 + .35 * noise(4), .2, 1) * op * R.uniform(.7, 1.1))
    stroke((5, 6, 10)[level - 1], 62, 1.7, PAPER, .36); stroke((3, 6, 10)[level - 1], 26, 2.3, PAPER, .34); stroke((2, 4, 7)[level - 1], 48, 1.8, c * .55, .4)
    for _ in range((0, 3, 5)[level - 1]):                                                                               # patches where the paint is rubbed thin
        px, py, t = R.uniform(30, 170), R.uniform(20, 240), 0 if wood else R.uniform(20, 70); q = np.exp(-((u - px) / 24) ** 2 - ((v - py) / 30) ** 2); col = lay(col, bare, np.clip(streaks(1.1, 16, t) * .8 + .7 * noise(9) + 2.6 * q - 2.5, 0, 1) * .85)
    def fold(p, q, op):                                                                                                 # a crease: a light ridge beside a dark one, rubbed through here and there
        nonlocal col
        t = np.subtract(q, p); t = t / np.hypot(*t); f = -(u - p[0]) * t[1] + (v - p[1]) * t[0] + 1.3 * noise(16); col = lay(col, c * .45, np.exp(-((f - 1.9) / 1.7) ** 2) * op * .75); col = lay(col, PAPER, np.exp(-(f / 1.35) ** 2) * op * np.clip(.8 + .45 * noise(5), .25, 1))
    if not wood: fold((200, 192), (138, 267), .85); fold((0, 62), (52, 0), .6)
    if not wood:                                                                                                        # a mark left by a cup, and smudges
        r = np.hypot(u - 52, v - 214); col = lay(col, c * .5, np.exp(-((r - 47) / 2.6) ** 2) * np.clip(.35 + .5 * noise(20), 0, 1) * .3 * (level - 1)); col = lay(col, c * .45, np.clip(noise(30) - 1, 0, 1) * .3)
    ink = np.broadcast_to(INK, col.shape).copy(); D = cv2.distanceTransform((out > 128).astype(np.uint8), cv2.DIST_L2, 5) / K; corner = np.minimum.reduce([np.hypot(u - p, v - q) for p, q in ((8, 8), (192, 8), (8, 259), (192, 259))])
    chip = np.clip((1.2 * amt + 3.4 * amt * np.exp(-(corner / 26) ** 2) + 1.9 * amt * (.7 * noise(6) + .5 * noise(2.2)) + .8 * grain - 2 - D) / 1.3, 0, 1); ink = lay(ink, bare * .92, chip * .85)  # the dark rim, nicked
    m = inn[..., None] / 255.; col = ink * (1 - m) + col * m
    return np.dstack([col[..., ::-1].clip(0, 255), out]).astype(np.uint8)
if __name__ == '__main__':
    for l in sys.argv[2:] or ('board', 'wood', 'oldwood'):
        for t in TOP: cv2.imwrite(f'{sys.argv[1]}/piece-{t}-{l}.png', make(t, l))
