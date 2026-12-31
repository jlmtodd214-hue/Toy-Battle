"""Two more animations for every toy, so that the three copies of one do not all do the same: python3 tools/render/acts.py [kwak-b ...] [--red|--blue] [--front|--back] [out=folder] [step=2]
From the same drawings as toy2d.py, whose bending of the parts is used here too; on top of that a toy leaps, tumbles, turns round (the other drawing is seen
then), is squashed and stretched, may have a piece cut out that moves by itself, and has dust, stars, notes about it. The cells are 64 higher than toy2d's, for the leaps.
assets/troops/<toy>-<b|c>-{red,blue}{,-back}-anim.webp; the other colours: armies.py only=-[bc]-, star.py and, for XB-42, this file with 'robots'."""
import sys, os, copy, cv2, numpy as np
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(__file__)); import toy2d as t; t.PX = 330                             # (less empty paper than there: twice as fast)
from PIL import Image
CELL, HIGH, UP = 256, 320, 64
GX, GY = 128., 218. + UP
sin, cos, pi = np.sin, np.cos, np.pi

# ---------- timing
def K(n, *keys): return [(f / n, v) for f, v in keys]
def told(keys, f):                                        # keys in frames, eased
    if f <= keys[0][0]: return keys[0][1]
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if f <= b: q = (f - a) / (b - a); return x + (y - x) * q * q * (3 - 2 * q)
    return keys[-1][1]
def leap(f, a, b, h): q = (f - a) / (b - a); return 4 * h * q * (1 - q) if 0 < q < 1 else 0
def ring(f, at, size, every=5., fade=.16): return size * cos(2 * pi * (f - at) / every) * np.exp(-(f - at) * fade) if f >= at else 0   # shakes and comes to rest

# ---------- what is drawn about the toy
class Air:
    """what lies over or under the toy in its cell; places are measured from between its feet: right, up"""
    y, x = np.mgrid[0:HIGH, 0:CELL].astype(np.float32); brim = np.clip(np.minimum(np.minimum(x, CELL - 1 - x), np.minimum(y, HIGH - 1 - y)) / 9, 0, 1)
    def __init__(s): s.pre, s.al = np.zeros((HIGH, CELL, 3), np.float32), np.zeros((HIGH, CELL), np.float32)
    def lay(s, w, c): w = np.clip(w * s.brim, 0, 1).astype(np.float32); s.pre = s.pre * (1 - w[..., None]) + np.float32(c) * w[..., None]; s.al = s.al + w * (1 - s.al)
    def shape(s, pts, soft=.55): m = np.zeros((HIGH, CELL), np.uint8); cv2.fillPoly(m, [np.round((np.float32([(GX + a, GY - b) for a, b in pts])) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); return cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), soft)
    def glow(s, a, b, r, c, k=1.): s.lay(np.exp(-((s.x - GX - a) ** 2 + (s.y - GY + b) ** 2) / (r * r)) * k, c)
    def oval(s, a, b, rx, ry, turn=0., n=28): v = np.linspace(0, 2 * pi, n, endpoint=False); X, Y = rx * cos(v), ry * sin(v); return [(a + p * cos(turn) - q * sin(turn), b + p * sin(turn) + q * cos(turn)) for p, q in zip(X, Y)]
    def puff(s, a, b, r, k, c=(196, 216, 232)):           # a little cloud of dust
        if r <= .6 or k <= 0: return
        s.lay(s.shape(s.oval(a, b, r, r * .88), .9) * k, np.float32(c) * .86); s.lay(s.shape(s.oval(a - r * .16, b + r * .2, r * .74, r * .64), 1.1) * k * .9, np.float32(c) * 1.05)
    def star(s, a, b, r, turn=0., c=(60, 205, 255), k=1., rim=(10, 120, 205)):   # five points
        pts = lambda r: [(a + r * (1 if j % 2 == 0 else .48) * sin(turn + j * pi / 5), b + r * (1 if j % 2 == 0 else .48) * cos(turn + j * pi / 5)) for j in range(10)]
        s.lay(s.shape(pts(r * 1.22)) * k, rim); s.lay(s.shape(pts(r)) * k, c); s.glow(a - r * .2, b + r * .25, r * .42, (225, 250, 255), .8 * k)
    def glint(s, a, b, r, c=(255, 255, 255), k=1.):       # four thin rays
        if r <= 0: return
        X, Y = np.abs(s.x - GX - a), np.abs(s.y - GY + b); s.lay(np.clip(np.exp(-X / (r * .15) - Y / (r * .55)) + np.exp(-X / (r * .55) - Y / (r * .15)), 0, 1) * 1.15 * k, c); s.glow(a, b, r * .5, c, .45 * k)
    def note(s, a, b, z, c, k=1., two=False, lean=0.):    # a note of music
        c = np.float32(c)
        def one(m, c):
            at = lambda x, y: (a + (x * cos(lean) - y * sin(lean)) * z, b + (x * sin(lean) + y * cos(lean)) * z); q = np.zeros((HIGH, CELL), np.float32)
            for x in ((-5, 5) if two else (0,)):
                q = np.maximum(q, s.shape([at(x + u, v) for u, v in s.oval(0, 0, 3.7 + m, 2.8 + m, .35)])); q = np.maximum(q, s.shape([at(x + 2.3 - m, 0), at(x + 3.7 + m, 0), at(x + 3.7 + m, 14 + m), at(x + 2.3 - m, 14 + m)]))
            q = np.maximum(q, s.shape([at(u, v) for u, v in ([(-2.7 - m, 14 + m), (8.7 + m, 16 + m), (8.7 + m, 12 - m), (-2.7 - m, 10 - m)] if two else [(2.3 - m, 14 + m), (8 + m, 10 + m), (8.6 + m, 5 - m), (6, 8 - m), (3, 9.5 - m)])])); s.lay(q * k, c)
        one(1.3, (52, 34, 30)); one(0, c)
    def rays(s, a, b, r1, r2, ws, c, wide=2.2, k=1.):     # short strokes that fly off
        for w in ws: u, v = cos(w), sin(w); s.lay(s.shape([(a + u * r1 - v * wide, b + v * r1 + u * wide), (a + u * r2, b + v * r2), (a + u * r1 + v * wide, b + v * r1 - u * wide)]) * k, c)
    def arc(s, a, b, r, w0, w1, thick, c, k=1., flat=1.):
        v = np.linspace(w0, w1, 18); z = thick * sin(np.linspace(0, pi, 18)) ** .6 / 2 + .2
        s.lay(s.shape([(a + (r + q) * cos(w), b + (r + q) * sin(w) * flat) for w, q in zip(v, z)] + [(a + (r - q) * cos(w), b + (r - q) * sin(w) * flat) for w, q in zip(v[::-1], z[::-1])]) * k, c)
    def feather(s, a, b, z, turn, c, k=1.):
        v = np.linspace(0, 1, 12); w = z * .24 * sin(pi * v ** .7); at = lambda x, y: (a + x * cos(turn) - y * sin(turn), b + x * sin(turn) + y * cos(turn))
        P = lambda g: [at((q - .5) * (z + g), e + g / 2) for q, e in zip(v, w)] + [at((q - .5) * (z + g), -e - g / 2) for q, e in zip(v[::-1], w[::-1])]
        s.lay(s.shape(P(1.6)) * k, np.float32(c) * .55); s.lay(s.shape(P(0)) * k, c); s.lay(s.shape([at(-z * .5, .4), at(z * .42, .3), at(z * .42, -.3), at(-z * .5, -.4)]) * k * .7, np.float32(c) * .6)
    def drop(s, a, b, r, way, k=1.):                      # water, nearly white: what is blue would be painted in the army's colour
        u, v = cos(way), sin(way); pts = [(a + r * cos(w + way), b + r * sin(w + way)) for w in np.linspace(-pi / 2, pi / 2, 10)] + [(a - u * r * 2.4, b - v * r * 2.4)]
        s.lay(s.shape(pts, .5) * .95 * k, (238, 226, 204)); s.glow(a - r * .1, b + r * .3, r * .6, (255, 255, 255), .9 * k)
def dust(front, behind, f, at, power=1., long=9, wide=1.):  # kicked up on both sides of a landing
    q = (f - at) / long
    if 0 <= q < 1:
        e = 1 - (1 - q) ** 2.2
        for j in range(8):
            side = 1 if j % 2 else -1; z = j // 2; (front if z in (0, 2) else behind).puff(side * (22 + 9 * z + (30 + 9 * (z % 3)) * e * power) * wide, 1 + z * 1.2 + (9 + 5 * (z % 2)) * e * power, (10.5 - 1.3 * z) * (1 - q) ** .7 * power ** .5, .95 * min(1, (1 - q) * 2.4))
def shock(front, behind, f, at, long=8, far=104, c=(214, 232, 246)):   # a ring that runs out over the ground
    q = (f - at) / long
    if 0 <= q < 1:
        r = 30 + (far - 30) * (1 - (1 - q) ** 2); d = np.hypot((Air.x - GX), (Air.y - GY + 2) / .3); w = np.exp(-((d - r) / (3.5 + 7 * (1 - q))) ** 2) * (1 - q) ** .8 * .95; low = np.clip((Air.y - GY + 2) / 4 + .5, 0, 1)
        front.lay(w * low, c); behind.lay(w * (1 - low), c)
def coin(a, x, y, r, turn, k=1.):                         # gold, spinning
    w = abs(cos(turn)); e = max(w, .13); side = 1.7 * (1 - w) + .6
    a.lay(a.shape(a.oval(x + side, y, r * e + 1.1, r + 1.1)), (8, 62, 112)); a.lay(a.shape(a.oval(x + side, y, r * e, r)), (20, 118, 190)); a.lay(a.shape(a.oval(x, y, r * e, r)), (40, 186, 250))
    if w > .3: a.lay(a.shape(a.oval(x, y, r * e * .74, r * .74)), (24, 146, 222)); a.lay(a.shape(a.oval(x, y, r * e * .62, r * .62)), (70, 208, 255)); a.lay(a.shape([(x + r * .42 * e * (1 if j % 2 == 0 else .46) * sin(j * pi / 5), y + r * .42 * (1 if j % 2 == 0 else .46) * cos(j * pi / 5)) for j in range(10)]), (16, 122, 200))
    a.lay(a.shape(a.oval(x - r * .4 * e, y + r * .42, r * .2 * e + .4, r * .24), .8) * .9, (225, 250, 255))
def orbit(front, behind, y, rx, ry, w, draw): (front if sin(w) < 0 else behind) and draw(front if sin(w) < 0 else behind, rx * cos(w), y + ry * sin(w), 1 - .22 * sin(w))

# ---------- building on toy2d's toys
def base(toy, **more):
    T = copy.deepcopy(t.TOYS[toy])
    for s in ('front', 'back'):
        for k in ('fires', 'stab', 'lean', 'leans', 'slides'): T[s].pop(k, None)
        T[s].update(more)
    return T
def quiet(T, *at):                                        # these parts wait for what they are told here
    for s in ('front', 'back'):
        for n in at: p = T[s]['parts'][n]; T[s]['parts'][n] = (p[0], p[1], 0, *p[3:])
def tell(T, s, like, deg, keys, poly=None, at=None, bend=0, free=None):   # one more move of a part: whatever was let go by it is let go by this too. deg: degrees, or a way to go
    p = T[s]['parts'][like] if like is not None else None; n = len(T[s]['parts']); T[s]['parts'].append((poly or p[0], at or p[1], deg, keys, bend, 0, 11 if free is None else free))
    if like is not None and like in T[s].get('still', ()): T[s]['still'] = (*T[s]['still'], n)
    if like is not None: T[s]['apart'] = [(q[0], (*q[1], n) if like in q[1] else q[1], *q[2:]) for q in T[s].get('apart', [])]
    return n
def loose(T, s, n, *pieces): T[s]['apart'] = [(q[0], (*q[1], n) if j in pieces else q[1], *q[2:]) for j, q in enumerate(T[s]['apart'])]
def cut(c, a, poly, soft=1.):                             # a piece of the drawing, by itself
    m = cv2.GaussianBlur(cv2.fillPoly(np.zeros(a.shape, np.float32), [np.array(poly, np.int32) + [t.PX, 60]], 1), (0, 0), soft); return m, np.dstack([c, np.ones_like(a)]) * (a * m)[..., None]
paint = lambda c, a, poly, colour, soft=1.5: (lambda m: (c * (1 - m[..., None]) + np.float32(colour) * m[..., None], np.maximum(a, m)))(cv2.GaussianBlur(cv2.fillPoly(np.zeros(a.shape, np.float32), [(np.float32(poly) + [t.PX, 60]).astype(np.int32)], 1), (0, 0), soft))

ALL = [(-600, -400), (1700, -400), (1700, 1400), (-600, 1400)]   # wherever it goes: for a limb that is a piece of its own
ACTS = {}
def act(name, toy, n, tall=t.TALL):
    def put(f): ACTS[name] = dict(toy=toy, n=n, tall=tall, how=f); return f
    return put
SIDE = {'front': 1, 'back': -1}                           # the back drawings look the other way
"""Each act: make(T) changes the parts; it returns pose(f, side) -> hop, move, roll (about its middle), tilt (about its feet), turn (degrees round), wide, high;
fx(f, side, front, behind, at) draws; at(x, y) is where a point of the drawing is now. 'piece': what moves by itself."""

@act('kwak-b', 'kwak', 44, 174)
def flutter(n):                                           # leaps, flutters, drops feathers
    T = base('kwak', n=n, breaths=1, sway=.6, nod=1.6); beat = [(8, 0)] + [(9 + 2 * j, 1 if j % 2 == 0 else -.35) for j in range(9)] + [(28, .25), (31, 0), (n, 0)]
    for s in SIDE: quiet(T, 0); tell(T, s, 0, 36 * SIDE[s], K(n, (0, 0), *beat), ALL); tell(T, s, 2, -19 * SIDE[s], K(n, (0, 0), *beat)); tell(T, s, 1, 15 * SIDE[s], K(n, (0, 0), (8, 0), (11, 1), (15, -.6), (19, .7), (23, -.5), (27, .4), (31, 0), (n, 0)))
    def pose(f, d):
        hop = told([(9, 0), (13, 36), (16, 33), (19, 41), (22, 37), (24, 34), (28, 0)], f); s = told([(0, 0), (4, 0), (8, 1), (10, -.8), (14, -.2), (24, -.3), (28, -.2), (29, 1.15), (32, -.35), (35, .12), (38, 0)], f)
        return dict(hop=hop, high=1 - .15 * s, wide=1 + .12 * s, tilt=d * told([(9, 0), (13, -7), (19, 5), (24, -4), (28, 0)], f))
    def fx(f, side, front, behind, at):
        dust(front, behind, f, 28, .8); d = SIDE[side]
        for j, (x, y, z, w) in enumerate(((-62, 96, 23, 0), (56, 112, 20, 1.9), (-24, 140, 19, 3.7), (78, 78, 18, 5.2))):
            q = (f - 14 - 2.5 * j) / 25
            if 0 < q < 1: (front if j % 2 == 0 else behind).feather(d * (x + 13 * sin(q * 7 + w)), 8 + (y - 8) * (1 - q), z, .5 * cos(q * 7 + w) * d + .3 * j, (196, 226, 244) if j % 2 else (92, 172, 236), min(1, (1 - q) * 5, q * 8))
    return dict(T=T, pose=pose, fx=fx)

def bubble(a, x, y, r, k=1.):                             # of soap: a thin bright rim, a shine on it, hardly anything inside
    d = np.hypot(Air.x - GX - x, Air.y - GY + y); a.lay((d < r) * .1 * k + .14 * k * np.clip(d / r, 0, 1) ** 3 * (d < r), (244, 240, 250)); a.lay(np.exp(-((d - r) / 1.15) ** 2) * .82 * k, (250, 246, 252))
    a.arc(x, y, r * .7, 1.9, 2.9, r * .2 + .5, (255, 255, 255), .95 * k); a.glow(x + r * .42, y - r * .42, r * .2 + .4, (255, 255, 255), .6 * k)
@act('kwak-d', 'kwak', 62, 174)
def bubbles(n):                                           # rocks as if afloat and blows soap bubbles
    T = base('kwak', n=n, breaths=2, sway=.6, nod=1); Q = (6, 13, 20, 38, 45); quiet(T, 3)
    blow = lambda f: max(told([(q - 4, 0), (q, 1), (q + 2, 1), (q + 5, 0)], f) for q in Q)
    for s in SIDE: tell(T, s, 1, 9 * SIDE[s], K(n, *[(f, sin(4 * pi * f / n)) for f in range(n + 1)])); tell(T, s, 0, 7 * SIDE[s], K(n, *[(f, max(0, sin(4 * pi * f / n))) for f in range(n + 1)]))
    bill = [(560, 470), (600, 488), (640, 503), (680, 511), (720, 512), (760, 506), (800, 493), (850, 474), (900, 458), (956, 450), (962, 480), (912, 526), (850, 552), (760, 558), (680, 548), (610, 528), (556, 500)]
    lips = [(560, 470), (600, 488), (640, 503), (680, 511), (720, 512), (760, 506), (800, 493), (850, 474), (900, 458), (938, 455), (925, 484), (880, 516), (820, 536), (750, 540), (680, 532), (610, 512)]
    piece = dict(sides=('front',), poly=bill, at=(575, 474), under=lambda c, a: paint(c, a, lips, (22, 16, 96)), pose=lambda f: dict(deg=9 * blow(f)))
    rock = lambda f: sin(4 * pi * f / n)
    def pose(f, d): c = blow(f); return dict(tilt=d * (4.2 * rock(f) - 2 * c), move=3 * cos(4 * pi * f / n), hop=2 + 2 * cos(4 * pi * f / n), high=1 + .02 * c, wide=1 - .012 * c)
    def fx(f, side, front, behind, at):
        d = SIDE[side]; X, Y = (88, 96) if side == 'front' else (-60, 112)
        for j, q in enumerate(Q):
            for i in range(2):
                r = (9.5, 5.5, 11.5, 8, 10.5)[j] if i == 0 else (4, 6, 4.5, 5, 3.6)[j]; long = 31 + 3 * ((j * 2 + i * 3) % 4); v = ((f - q - 2.5 * i) % n) / long
                if v < 1:
                    up = 1 - (1 - v) ** 1.5; x = X + d * (20 * (1 - (1 - v) ** 3) - (8 + 27 * ((j + i) % 3)) * v) + 4 * sin(v * 9 + j); y = Y + (52 + 12 * ((j * 2 + i) % 3)) * up; g = r * min(1, .25 + v * 5); (behind if (j + i) % 3 == 2 or side == 'back' and v < .12 else front) and bubble(behind if (j + i) % 3 == 2 or side == 'back' and v < .12 else front, x, min(y, 262), g, min(1, v * 8))
                elif v * long - long < 3: w = (v * long - long) / 3; x = X + d * (20 - (8 + 27 * ((j + i) % 3))) + 4 * sin(9 + j); y = min(262, Y + 52 + 12 * ((j * 2 + i) % 3)); front.rays(x, y, r * .8 + 3 * w, r * 1.3 + 4 * w, [k * pi / 3 + j for k in range(6)], (255, 252, 252), 1, 1 - w)
    return dict(T=T, pose=pose, fx=fx, piece=piece)

def swordsman(n, lift, wrist, **more):
    T = base('skully2', n=n, breaths=1, sway=.6, nod=1.2, **more)
    for s in SIDE: T[s]['sword'].update(lift=lift, wrist=wrist, over=[]); T[s]['sword'].pop('clang', None); p = T[s]['parts']; p[2] = (*p[2][:2], 2 * SIDE[s], .9, 0)
    p = T['front']['parts']; p[3] = (*p[3][:2], 0, 0, 0); return T
SKULL = {'front': [(230, -60), (1000, -60), (1000, 312), (640, 318), (562, 318), (556, 350), (532, 372), (518, 388), (470, 397), (436, 394), (418, 372), (300, 372), (230, 270)],
         'back': [(-110, -60), (640, -60), (640, 312), (503, 312), (503, 344), (462, 344), (470, 286), (428, 276), (428, 302), (340, 276), (320, 250), (290, 284), (-110, 284)]}
@act('skully-b', 'skully2', 48)
def skull(n):                                             # his skull pops off, turns over in the air and lands again
    fly = [(9, 0), (12, 40), (16, 60), (20, 40), (23, 0)]; T = swordsman(n, K(n, (0, 0), (6, 0), (9, 10), (13, -20), (19, -16), (23, 8), (27, -3), (31, 0), (n, 0)), K(n, (0, 0), (8, 0), (13, -14), (19, -10), (23, 10), (28, 0), (n, 0)))
    for s in SIDE: tell(T, s, 2, -11 * SIDE[s], K(n, (0, 0), (7, 0), (10, -.4), (13, 1), (19, .8), (23, -.6), (27, .2), (30, 0), (n, 0)))
    def under(c, a):
        for y, w, h in ((396, 27, 17), (366, 23, 16), (338, 21, 15)):    # his neck, never seen till now
            c, a = paint(c, a, [(505 + w * p, y + h * q) for p, q in Air().oval(0, 0, 1, 1)], (134, 150, 176), 1.5); c, a = paint(c, a, [(502 + w * .8 * p, y - 1 + h * .72 * q) for p, q in Air().oval(0, 0, 1, 1)], (186, 210, 230), 3)
        return c, a
    def lid(f): return dict(up=leap(f, 9, 23, 62) / .196 + leap(f, 23, 28, 7) / .196 + max(0, ring(f, 28, 5, 3)), deg=360 * told([(10, 0), (22, 1)], f) + told([(5, 0), (9, -9), (10, 0)], f) + ring(f, 28, 7, 5), high=1 - .12 * told([(5, 0), (9, 1), (11, -.7), (14, 0), (22, -.4), (23, 1.3), (25, 0)], f))
    piece = {s: dict(poly=SKULL[s], at=(500, 390) if s == 'front' else (445, 300), middle=(500, 200) if s == 'front' else (440, 180), under=under if s == 'front' else None, pose=lid) for s in SIDE}
    def pose(f, d): s = told([(3, 0), (8, 1), (10, -.6), (14, 0), (22, 0), (23.5, .9), (26, -.3), (29, 0)], f); return dict(high=1 - .09 * s, wide=1 + .06 * s, move=d * ring(f, 23, 2, 4) if f >= 23 else 0)
    def fx(f, side, front, behind, at):
        x, y = at(500, 385) if side == 'front' else at(445, 310)
        for h in (9, 23):
            v = (f - h) / 5
            if 0 <= v < 1: r = 24 + 26 * v; (front if h == 23 else behind).rays(x, y + 4, r, r + 9 * (1 - v) + 3, [w for w in (-.35, .25, pi - .25, pi + .35)], (235, 250, 255), 2.2, 1 - v ** 2)
    return dict(T=T, pose=pose, fx=fx, piece=piece)

JAW = [(384, 372), (420, 362), (470, 356), (506, 338), (524, 312), (562, 306), (560, 346), (536, 374), (518, 390), (470, 400), (430, 398)]
@act('skully-d', 'skully2', 58)
def laugh(n):                                             # a big laugh, his jaw going, then the sword up high
    T = swordsman(n, K(n, (0, 0), (4, 0), (8, -9), (27, -9), (31, -14), (37, 34), (47, 32), (53, -2), (56, 0), (n, 0)), K(n, (0, 0), (4, 0), (8, -12), (27, -12), (31, -20), (37, -14), (47, -14), (53, 4), (56, 0), (n, 0))); quiet(T, 2); H = (7, 11.5, 16, 20.5, 25)
    ha = lambda f: max(max(0, 1 - abs(f - h) / 2.3) for h in H)
    def pose(f, d): c = ha(f); r = told([(28, 0), (32, 1), (36, -1), (47, -.8), (52, .4), (56, 0)], f); return dict(tilt=d * (told([(2, 0), (7, 6), (26, 6), (31, -3), (36, 3.5), (47, 3), (54, 0)], f) + 1.2 * c), hop=5 * c + leap(f, 32, 38, 9), high=1 + .035 * c - .07 * r, wide=1 - .02 * c + .05 * r)
    piece = dict(sides=('front',), poly=JAW, at=(555, 318), under=lambda c, a: paint(c, a, [(400, 366), (470, 350), (515, 325), (550, 314), (548, 352), (520, 384), (430, 392)], (26, 24, 34), 2), pose=lambda f: dict(up=-44 * max(ha(f), .8 * told([(33, 0), (36, 1), (45, 1), (49, 0)], f)), deg=3 * ha(f)))
    def fx(f, side, front, behind, at):
        d = SIDE[side]
        for h in H:
            v = (f - h + 1) / 5
            if 0 <= v < 1:
                x, y = at(500, 200) if side == 'front' else at(440, 170)
                for w in (.55, .95): (behind if side == 'back' else front).rays(x, y, 50 + 10 * v, 50 + 10 * v + 8 * (1 - v) + 3, [pi / 2 - w, pi / 2 + w], (250, 253, 255), 2, 1 - v ** 2)
        dust(front, behind, f, 38, .6)
        v = (f - 37) / 9
        if 0 <= v < 1: front.glint(*((-57, 211) if side == 'front' else (43, 201)), 26 * sin(pi * v), (255, 255, 255), min(1, 2 * (1 - v)))
    return dict(T=T, pose=pose, fx=fx, piece=piece)

@act('capn-b', 'capn2', 32)
def march(n):                                             # left, right, left, right
    T = base('capn2', n=n, breaths=4, sway=.4, nod=1.2); w = [(f, sin(2 * pi * f / 16)) for f in range(n + 1)]; up = lambda q: max(0, q) ** .75
    L, R, B = K(n, *[(f, up(v)) for f, v in w]), K(n, *[(f, up(-v)) for f, v in w]), K(n, *w)
    legs = {'front': ([(40, 700), (425, 700), (425, 1100), (40, 1100)], [(425, 700), (820, 700), (820, 1100), (425, 1100)]), 'back': ([(60, 705), (408, 705), (408, 1100), (60, 1100)], [(408, 705), (760, 705), (760, 1100), (408, 1100)])}
    quiet(T, 0, 1, 2)
    for s in SIDE: d = SIDE[s]; tell(T, s, None, (26 * d, -92), L, legs[s][0], (0, 0), free=22); tell(T, s, None, (16 * d, -92), R, legs[s][1], (0, 0), free=22); tell(T, s, 0, -13 * d, K(n, *[(f, v) for f, v in w])); tell(T, s, 1, 17 * d, K(n, *[(f, v) for f, v in w])); tell(T, s, 2, 3, B)
    pose = lambda f, d: dict(hop=5.5 * abs(sin(2 * pi * f / 16)), tilt=2.6 * sin(2 * pi * f / 16) * d, high=1 - .035 * cos(4 * pi * f / 16))
    def fx(f, side, front, behind, at):
        for h in range(-8, n, 8):
            q = (f - h - 1) / 6
            if 0 <= q < 1: x = (-34 if (h // 8) % 2 == 0 else 30) * SIDE[side]; [(front if j else behind).puff(x + z * (8 + 15 * q), 2 + 7 * q, 6.5 * (1 - q) ** .7, .85 * (1 - q)) for j, z in enumerate((-1, 1))]
    return dict(T=T, pose=pose, fx=fx)

HELMET = {'front': [(160, 205), (185, 150), (195, 105), (255, 40), (350, 5), (440, 45), (486, 100), (522, 135), (520, 180), (480, 208), (466, 200), (464, 148), (440, 145), (380, 151), (305, 172), (238, 206), (246, 258), (205, 256), (165, 225)],
          'back': [(245, 165), (270, 105), (325, 42), (400, 22), (505, 70), (572, 195), (580, 240), (548, 278), (490, 270), (400, 243), (320, 212), (285, 196), (255, 190)]}
@act('capn-c', 'capn2', 50)
def cover(n):                                             # ducks for cover, helmet over his eyes, peeps out and springs up again
    T = base('capn2', n=n, breaths=1, sway=.5, nod=1.2); quiet(T, 0, 1, 2); low = [(4, 0), (8, 1), (11, .93), (24, 1), (26, 1.12), (29, 0)]; quiver = lambda f: (1 if f % 2 else -1) * max(0, min(1, (f - 9) / 2, (18 - f) / 2))
    for s in SIDE:
        d = SIDE[s]; tell(T, s, 0, -14 * d, K(n, (0, 0), (4, 0), (8, -.75), (24, -.7), (30, 1.35), (38, 1.15), (44, 0), (n, 0))); tell(T, s, 1, 17 * d, K(n, (0, 0), (4, 0), (8, -.9), (24, -.8), (29, 1.2), (34, .5), (38, .7), (44, 0), (n, 0)))
        tell(T, s, 2, 7 * d, K(n, (0, 0), (15, 0), (18, -1), (20, -1), (22, 1), (24, 1), (27, 0), (n, 0)))
    def under(s):
        x, y = (352, 150) if s == 'front' else (412, 195)
        dome = lambda c, a: paint(*paint(c, a, [(x + 112 * p, y + 88 * q) for p, q in Air().oval(0, 0, 1, 1)], (104, 158, 226), 2), [(x - 8 + 88 * p, y - 8 + 66 * q) for p, q in Air().oval(0, 0, 1, 1)], (134, 190, 250), 9)
        def f(c, a): d, b = dome(c, a); m = cut(c, a, HELMET[s], 2)[0]; return c * (1 - m[..., None]) + d * m[..., None], np.maximum(a, b * m)   # (only where the helmet was)
        return f
    lid = lambda f: dict(up=told([(6, 0), (9, -46), (16, -46), (19, -12), (25, -12), (28, 40), (31, 78), (35, 0), (36.5, 14), (38, 0)], f), deg=told([(6, 0), (9, 5), (16, 5), (19, 0), (28, 0), (31, -11), (35, 3), (38, 0)], f), high=1 - .08 * told([(33, 0), (35, 1), (37, 0)], f))
    piece = {s: dict(poly=HELMET[s], at=(352, 215) if s == 'front' else (412, 240), middle=(350, 130) if s == 'front' else (412, 140), under=under(s), pose=lid) for s in SIDE}
    def pose(f, d): k = told(low, f); s = told([(26, 0), (29, -1), (33, -.2), (35, .9), (38, -.25), (41, 0)], f); return dict(high=1 - .27 * k - .1 * s, wide=1 + .1 * k + .06 * s, hop=leap(f, 27, 35, 27), move=1.3 * quiver(f) + d * told([(15, 0), (18, -4), (20, -4), (22, 4), (24, 4), (27, 0)], f), tilt=d * told([(4, 0), (8, -4), (15, -3), (18, -5), (20, -5), (22, 5), (24, 5), (28, 0)], f))
    def fx(f, side, front, behind, at):
        dust(front, behind, f, 8, .6, 7); dust(front, behind, f, 27, .5, 6); dust(front, behind, f, 35, .85)
        for j in range(8):                                # what rains down on him
            v = (f - 8 - (j * 3 % 8)) / 9
            if 0 < v < 1: x = -58 + 16.5 * j; top = 118 + 9 * (j % 3); y = top * (1 - v * v) + 2; r = 3.4 - (j % 3) * .6; pts = [(x + r * cos(w + f * .6), y + r * sin(w + f * .6)) for w in (0, 1.4, 2.7, 4.1, 5.2)]; q = front if j % 2 else behind; q.lay(q.shape([(x + (u - x) * 1.4, y + (z - y) * 1.4) for u, z in pts]) * min(1, v * 5), (36, 52, 74)); q.lay(q.shape(pts) * min(1, v * 5), (92, 128, 164))
        v = (f - 31) / 5
        if 0 <= v < 1: x, y = at(340, 60); r = 40 + 14 * v; front.rays(x, y, r, r + 9 * (1 - v) + 3, [.15, .65, pi - .65, pi - .15], (240, 252, 255), 2.2, 1 - v ** 2)
    return dict(T=T, pose=pose, fx=fx, piece=piece)

RISE = {('back', 0): [(413, 480), (300, 425), (262, 400), (275, 330), (240, 60), (-200, 60), (-200, 580), (130, 600), (320, 590), (385, 530)], ('back', 1): [(600, 310), (680, 60), (1000, 60), (1000, 500), (640, 510), (590, 490)]}
LIMB = ([(-60, 180), (200, 190), (300, 235), (330, 280), (385, 308), (403, 317), (430, 360), (461, 383), (467, 427), (457, 470), (443, 478), (449, 500), (437, 549), (396, 564), (381, 580), (370, 607), (350, 642), (317, 644), (273, 636), (205, 665), (100, 670), (-60, 620)],
        [(588, 296), (640, 290), (690, 270), (960, 270), (960, 640), (700, 640), (590, 575), (556, 572), (536, 565), (550, 527), (573, 460), (574, 380), (571, 356), (590, 345)])
def knight(n):                                            # from the front his arms are pieces of their own
    T = base('jumbo', n=n, breaths=1, sway=.6, nod=1.4); quiet(T, 0, 1); T['front']['still'] = (0, 1); T['front']['apart'] += [(LIMB[1], (0,), 0, 0), (LIMB[0], (1,), 0, 0)]; return T
def arms(T, n, keys, *degs):
    up, down = [(q, max(0, v)) for q, v in keys], [(q, min(0, v)) for q, v in keys]
    for (s, j), deg in zip((('front', 0), ('front', 1), ('back', 0), ('back', 1)), degs):
        if s == 'front': tell(T, s, j, -deg, keys, ALL)
        else: deg = deg if j == 0 else -deg; tell(T, s, j, deg, up, RISE[s, j]); tell(T, s, j, deg, down)
@act('jumbo-b', 'jumbo', 46)
def slam(n):                                              # up into the air, down with both fists: the ground shakes
    T = knight(n); A = K(n, (0, 0), (4, 0), (12, 1), (18, 1.12), (21, -.55), (28, -.5), (35, .08), (39, 0), (n, 0))
    arms(T, n, A, 38, 32, 32, 22)
    def pose(f, d): s = told([(2, 0), (8, 1), (11, -.7), (16, -.3), (20, -.5), (21.5, 1.5), (27, 1.2), (31, -.3), (35, 0)], f); return dict(hop=told([(9, 0), (13, 32), (16, 38), (18, 35), (21, 0)], f), high=1 - .12 * s, wide=1 + .085 * s, tilt=d * told([(4, 0), (12, -7), (18, -8), (21, 6), (28, 4.5), (34, 0)], f), move=ring(f, 21, 2.6, 2.2, .3))
    def fx(f, side, front, behind, at):
        shock(front, behind, f, 21, 8, 112); shock(front, behind, f, 23, 8, 92); dust(front, behind, f, 21, 1.35, 12, 1.12)
        for j in range(9):                                # bits of stone
            v = (f - 21) / (9 + j % 3 * 2)
            if 0 < v < 1: w = (j - 4) / 4; x = w * (40 + 62 * v) + (4 if j % 2 else -4); y = (66 + 16 * (j % 3)) * 4 * v * (1 - v) * .7 + 3; r = 4.4 - (j % 3) * .8; q = f * .7 + j; pts = [(x + r * cos(q + z) * (1 + .25 * (k % 2)), y + r * sin(q + z)) for k, z in enumerate(np.arange(0, 6.2, 1.25))]; a = front if j % 2 else behind; a.lay(a.shape([(x + (u - x) * 1.35, y + (v2 - y) * 1.35) for u, v2 in pts]) * min(1, (1 - v) * 4), (54, 66, 80)); a.lay(a.shape(pts) * min(1, (1 - v) * 4), (138, 156, 172))
    return dict(T=T, pose=pose, fx=fx)

@act('jumbo-c', 'jumbo', 48)
def knuckles(n):                                          # bang, bang, and shows his strength
    T = knight(n); H = (10, 17)
    M = K(n, (0, 0), (4, 0), (8, -.55), (10, 1), (11, .85), (14, -.5), (17, 1), (18, .85), (22, 0), (n, 0)); U = K(n, (0, 0), (21, 0), (24, -.3), (28, 1), (30, .85), (32, 1), (34, .85), (36, 1), (41, 0), (n, 0))
    tell(T, 'front', 0, (72, -14), M, ALL); tell(T, 'front', 1, (-78, 6), M, ALL); tell(T, 'back', 0, (74, 22), M); tell(T, 'back', 1, (-62, 6), M)
    arms(T, n, U, 24, 27, 24, 20)
    def pose(f, d): s = told([(4, 0), (8, -.4), (10, .8), (13, -.2), (15, -.4), (17, .8), (21, .7), (24, .9), (28, -.8), (36, -.7), (41, 0)], f); return dict(high=1 - .06 * s, wide=1 + .045 * s, move=ring(f, 17, 1.8, 2.2, .4) if f >= 17 else ring(f, 10, 1.8, 2.2, .4), tilt=d * told([(21, 0), (28, -4), (36, -4), (41, 0)], f))
    def fx(f, side, front, behind, at):
        x, y = at(540, 455) if side == 'front' else at(400, 400)
        for h in H:
            v = (f - h) / 5
            if 0 <= v < 1 and side == 'front': front.glow(x, y, 24, (110, 215, 255), .85 * (1 - v)); front.glint(x, y, 34 * (1 - v * .6), (225, 250, 255), min(1, 1.5 * (1 - v))); [front.glow(x + (12 + 40 * (1 - (1 - v) ** 2)) * cos(w), y + (12 + 40 * (1 - (1 - v) ** 2)) * sin(w) - 14 * v * v, 3, (120, 232, 255), (1 - v) ** .5) for w in np.arange(0, 6.2, .7)]
            elif 0 <= v < 1: r = 60 + 24 * v; behind.rays(x, y, r, r + 12 * (1 - v) + 4, [.35, .85, pi - .35, pi - .85, pi / 2 + .5, pi / 2 - .5], (120, 232, 255), 2.6, 1 - v ** 2); behind.glow(x, y, 74, (150, 225, 255), .3 * (1 - v))
        for h, p, z in ((29, (90, 300), (70, 150)), (33, (640, 250), (-52, 126))):
            v = (f - h) / 5
            if 0 <= v < 1: front.glint(*(z if side == 'front' else at(*p)), 24 * sin(pi * (v * .85 + .12)), (255, 255, 255))
    return dict(T=T, pose=pose, fx=fx)

@act('hook-b', 'hook', 40)
def jig(n):                                               # a pirate's jig, from foot to peg leg and back
    T = base('hook', n=n, breaths=1, sway=.4, nod=1); g = lambda f, late=0.: sin(2 * pi * (f / 20 - late)); fs = range(n + 1); up = lambda q: max(0, q) ** .7; quiet(T, 0, 1, 2)
    legs = {'front': ([(60, 800), (470, 800), (470, 1150), (60, 1150)], [(470, 812), (900, 812), (900, 1150), (470, 1150)]), 'back': ([(430, 800), (900, 800), (900, 1150), (430, 1150)], [(60, 800), (430, 800), (430, 1150), (60, 1150)])}
    for s in SIDE:
        d = SIDE[s]; tell(T, s, None, (-34 * d, -62), K(n, *[(f, up(g(f))) for f in fs]), legs[s][0], (0, 0), free=20); tell(T, s, None, (36 * d, -58), K(n, *[(f, up(-g(f))) for f in fs]), legs[s][1], (0, 0), free=20)
        tell(T, s, 1, 7 * d, K(n, *[(f, sin(4 * pi * f / 20)) for f in fs])); tell(T, s, 2, 24 * d, K(n, *[(f, g(f, .12)) for f in fs]), [(-110, 430), (195, 430), (300, 600), (385, 690), (392, 765), (260, 788), (-110, 788)] if s == 'back' else None, bend=330); tell(T, s, 0, 13 * d, K(n, *[(f, sin(4 * pi * (f / 20 - .1))) for f in fs]), bend=260)
        tell(T, s, None, -8 * d, K(n, *[(f, g(f, .04)) for f in fs]), T[s]['head'], T[s]['neck'], free=16)
    def pose(f, d): h = abs(g(f)); return dict(hop=17 * h ** .85, tilt=d * 8.5 * g(f), move=d * 7 * g(f, .03), high=1 - .06 * cos(4 * pi * f / 20), wide=1 + .035 * cos(4 * pi * f / 20))
    def fx(f, side, front, behind, at):
        for h in range(-10, n, 10): dust(front, behind, f, h, .62, 7, .8)
    return dict(T=T, pose=pose, fx=fx)

@act('hook-c', 'hook', 50)
def toss(n):                                              # flips a gold coin and catches it, two times
    T = base('hook', n=n, breaths=1, sway=.6, nod=1); A = ((5, 19, 1.), (21, 33, .72)); quiet(T, 2)
    arm = {'front': ([(560, 480), (740, 480), (760, 640), (740, 800), (560, 780), (560, 600)], (630, 530), 1), 'back': ([(180, 470), (330, 470), (330, 620), (325, 730), (190, 740), (180, 600)], (300, 530), 0)}
    keys = K(n, (0, 0), (2, 0), (4, .8), (6, -1), (9, -.25), (17, -.2), (19, .55), (20, .7), (22, -.8), (25, -.2), (31, -.2), (33, .6), (35, .2), (37, -1.3), (40, -1.2), (45, 0), (n, 0))
    for s in SIDE:
        d = SIDE[s]; p, at, piece = arm[s]; k = tell(T, s, None, 17 * d, keys, p, at); T[s]['still'] = (k,) if s == 'front' else (); tell(T, s, 2, 9 * d, K(n, (0, 0), (6, 1), (13, -1), (20, 1), (27, -1), (34, 1), (41, -.4), (n, 0)), bend=330)
        head = [(p[0], p[1]) for p in T[s]['head']]; tell(T, s, None, -7 * -d, K(n, (0, 0), (4, .3), (9, -1), (15, -1), (19, .5), (24, -.8), (28, -.8), (33, .5), (37, 0), (n, 0)), head, T[s]['neck'], free=16)
    def pose(f, d): s = told([(0, 0), (4, .7), (6, -.6), (10, 0), (18, 0), (20, .7), (22, -.5), (26, 0), (32, 0), (34, .6), (37, -.8), (40, 0)], f); return dict(high=1 - .06 * s, wide=1 + .04 * s, hop=leap(f, 36, 41, 12))
    def fx(f, side, front, behind, at):
        hx, hy = at(655, 640) if side == 'front' else at(255, 655); a = front if side == 'front' else front
        for p, q, k in A:
            if p <= f <= q:
                z = (f - p) / (q - p); y = hy + 14 + (150 * k) * 4 * z * (1 - z); turn = 2 * pi * 3.5 * z * k + .3; coin(a, hx + (5 if side == 'front' else -7) * sin(pi * z), y, 11.5, turn)
                if .42 < z < .62: a.glint(hx - 4, y + 8, 20 * sin(pi * (z - .42) / .2), (225, 252, 255))
        v = (f - 34) / 6
        if 0 <= v < 1: r = 15 + 13 * v; a.rays(hx, hy, r, r + 8 * (1 - v) + 3, [pi / 2 - .9, pi / 2 - .3, pi / 2 + .3, pi / 2 + .9], (90, 220, 255), 2.2, 1 - v ** 2)
    return dict(T=T, pose=pose, fx=fx)

def jet(front, x, y, z, long, hue, f):                    # a flame under a boot
    pale = np.float32(hue) * .35 + 166
    for k, c, w in ((1., hue, .75), (.72, pale, .95), (.42, (255, 255, 255), 1.)):
        l = long * k * (1 + .16 * sin(f * 2.4 + x)); b = z * (.45 + .55 * k); front.lay(front.shape([(x - b, y + 2), (x + b, y + 2), (x + b * .82, y - l * .4), (x + sin(f * 3 + x) * 1.5, y - l), (x - b * .82, y - l * .4)], 1.5) * w, c)
    front.glow(x, y - long * .3, z * 2.3, hue, .4)
def robot(n, **more):
    T = base('robot4', n=n, breaths=1, sway=.5, nod=1, load=[(0, 0), (1, 0)], **more); quiet(T, 0, 1, 2, 3); return T
FEET = {'front': ((165, 985), (560, 962)), 'back': ((275, 965), (590, 925))}
@act('robot-b', 'robot4', 52)
def hover(n):                                             # up on its boot jets
    T = robot(n, eyed=[(0, 'open'), (7 / 52, 'shut'), (9 / 52, 'wide'), (17 / 52, 'happy'), (37 / 52, 'shut'), (39 / 52, 'open')]); far = lambda f: told([(9, 0), (16, 1), (34, 1), (42, 0)], f)
    for s in SIDE: d = SIDE[s]; tell(T, s, 2, 15 * d, K(n, (0, 0), (8, 0), (14, 1), (20, .7), (26, 1), (33, .7), (41, 0), (n, 0))); tell(T, s, 1, 9 * d, K(n, (0, 0), (8, 0), (14, 1), (20, .5), (26, 1), (33, .5), (41, -.4), (45, 0), (n, 0))); tell(T, s, 0, -15 * d, K(n, (0, 0), (9, 0), (13, 1), (18, -.5), (23, .4), (30, -.3), (40, .3), (43, -.8), (46, .3), (n, 0)), bend=130); tell(T, s, 3, 4 * d, K(n, (0, 0), (10, 0), (17, -1), (25, 1), (34, -.6), (42, 0), (n, 0)))
    hop = lambda f: far(f) * (36 + 5 * sin(2 * pi * (f - 12) / 13))
    def pose(f, d): s = told([(3, 0), (8, 1), (12, -.6), (18, 0), (40, 0), (42, .9), (45, -.25), (48, 0)], f); return dict(hop=hop(f), tilt=d * 4.5 * far(f) * sin(2 * pi * (f - 11) / 26), move=d * 5 * far(f) * sin(2 * pi * (f - 11) / 26), high=1 - .08 * s, wide=1 + .055 * s)
    def fx(f, side, front, behind, at, hue=None):
        k = told([(7, 0), (10, 1.15), (14, 1), (34, .8), (41, .35), (43, 0)], f)
        if k > .03:
            for j, p in enumerate(FEET[side]): x, y = at(*p); jet(front, x, y, (12, 11)[j], min(34 * k, 6 + max(0, y)), hue, f + j)
            behind.lay(np.exp(-(((Air.x - GX) / 62) ** 2 + ((Air.y - GY + 1) / 13) ** 2)) * .5 * k, hue)
        for h in range(10, 38, 4): dust(front, behind, f, h, .5, 7, .9)
        dust(front, behind, f, 42, .8)
    return dict(T=T, pose=pose, fx=fx)
@act('robot-c', 'robot4', 48)
def disco(n):                                             # dances the robot, in clicks
    clicks = lambda *v: K(n, (0, 0), *[p for j, x in enumerate(v) for p in ((6 * j + 1.6, x * 1.12), (6 * j + 2.6, x), (6 * j + 6 - .01, x))][:-1], (n - .01, 0), (n, 0))
    T = robot(n, eyed=[(0, 'happy'), (12 / 48, 'shut'), (13 / 48, 'open'), (24 / 48, 'happy'), (36 / 48, 'shut'), (37 / 48, 'wide'), (42 / 48, 'shut'), (43 / 48, 'happy')])
    L, R, H = (1, 0, 1, -.35, 0, 1, .2, 0), (0, 1, -.4, 1, 1, 0, 1, 0), (1, -1, 1, -1, 0, 1, -1, 0)
    for s in SIDE: d = SIDE[s]; tell(T, s, 2, 19 * d, clicks(*L)); tell(T, s, 1, -17 * d, clicks(*R)); tell(T, s, 3, 7 * d, clicks(*H)); tell(T, s, 0, 16 * d, K(n, *[(f, -np.exp(-(f % 6) * .5) * cos(f % 6 * 2.1) * (1 if f // 6 % 2 else -1) * (0 if f in (0, n) else 1)) for f in range(n + 1)]), bend=130)
    side_ = clicks(*[-h for h in H])
    def pose(f, d): b = np.exp(-(f % 6) * .75); return dict(move=d * 6.5 * t.told(side_, f / n), tilt=d * -3.2 * t.told(side_, f / n), high=1 - .055 * b, wide=1 + .035 * b)
    def fx(f, side, front, behind, at, hue=None):
        for j, (h, x, two) in enumerate(((1, -86, 0), (13, 84, 1), (25, -80, 1), (36, 86, 0))):
            v = ((f - h) % n) / 17
            if v < 1: (front if j % 2 else behind).note(x + 6 * sin(v * 8 + j), 118 + 66 * v, 1.25, np.float32(hue) * .55 + 114, min(1, v * 6, (1 - v) * 3.5), bool(two), .18 * sin(v * 8))
        q = f % 12 / 12; behind.lay(np.exp(-(((Air.x - GX) / 84) ** 2 + ((Air.y - GY + 2) / 19) ** 2) ** 2) * (.5 * (1 - q) + .1), hue)
    return dict(T=T, pose=pose, fx=fx)

@act('star-b', 'star', 36)
def gallop(n):                                            # runs on the spot
    T = base('star', n=n, breaths=1, sway=.4, nod=1); g = lambda f, late=0.: sin(2 * pi * (f / 12 - late)); fs = range(n + 1); quiet(T, 5, 6)
    for s in SIDE:
        d = SIDE[s]; tell(T, s, 5, 17 * d, K(n, *[(f, g(f) - g(0) * 0) for f in fs])); tell(T, s, 6, 17 * d, K(n, *[(f, g(f, .3)) for f in fs])); tell(T, s, 0, 15 * d, K(n, *[(f, g(f, .55)) for f in fs]), bend=280)
        for j in (1, 2, 3, 4): tell(T, s, j, 13 * d, K(n, *[(f, g(f, .5 + .07 * j)) for f in fs]), bend=110)
        tell(T, s, None, 6 * d, K(n, *[(f, g(f, .45)) for f in fs]), T[s]['head'], T[s]['neck'], free=16)
    pose = lambda f, d: dict(hop=15 * max(0, sin(2 * pi * f / 12 + .3)) ** .8, tilt=d * 9 * g(f, .1), move=-d * 4 * g(f, .1), high=1 + .045 * g(f, .0), wide=1 - .03 * g(f, 0))
    def fx(f, side, front, behind, at):
        d = SIDE[side]
        for h in range(-12, n, 12):
            for z in (0, 2.5):
                q = (f - h - 6.4 - z) / 9
                if 0 <= q < 1: [(front if j % 2 else behind).puff(d * (30 + 9 * j + 46 * q), 2 + (5 + 5 * j) * q ** .6, (8 - j) * (1 - q) ** .7, .9 * min(1, 2 * (1 - q))) for j in range(4)]
        for j in range(9):                                # stars blow away behind
            q = ((f + j * 4) % n) / 17
            if q < 1: behind.star(d * (44 + 72 * q + (j % 3) * 5), 52 + (j * 41 % 92) + 7 * sin(q * 6 + j), (6.4 - (j % 3) * 1.1) * sin(pi * min(1, q * 1.05 + .06)) ** .6, q * 4 + j, k=min(1, (1 - q) * 3))
    return dict(T=T, pose=pose, fx=fx)
@act('star-c', 'star', 52)
def magic(n):                                             # light gathers in the horn and bursts
    T = base('star', n=n, breaths=1, sway=.5, nod=1.2)
    for s in SIDE:
        d = SIDE[s]; tell(T, s, None, 10 * d, K(n, (0, 0), (4, 0), (12, -1), (20, -1.1), (23, 1), (30, .75), (38, 0), (n, 0)), T[s]['head'], T[s]['neck'], free=18); W = K(n, (0, 0), (18, 0), (22, -.6), (26, 1), (31, -.6), (36, .3), (41, 0), (n, 0))
        for j in (1, 2, 3, 4): tell(T, s, j, 20 * d, W, bend=110)
        tell(T, s, 0, 13 * d, W, bend=280); U = K(n, (0, 0), (18, 0), (24, 1), (32, .8), (39, 0), (n, 0)); tell(T, s, 5, 13 * d, U); tell(T, s, 6, 12 * d, U)
    hop = [(20, 0), (25, 27), (29, 31), (33, 27), (39, 0)]
    def pose(f, d): s = told([(3, 0), (12, .8), (19, 1), (23, -.8), (29, 0), (38, 0), (40, .8), (43, -.2), (46, 0)], f); return dict(hop=told(hop, f), high=1 - .08 * s, wide=1 + .05 * s, tilt=d * told([(3, 0), (14, -4), (20, -4), (25, 6), (32, 5), (39, 0)], f))
    def fx(f, side, front, behind, at):
        x, y = at(258, 22) if side == 'front' else at(612, 12); k = told([(5, 0), (18, 1), (21, 1.25), (24, .5), (36, 0)], f)
        if k > .02: b = 1 + .12 * sin(f * 2.2); front.glow(x, y, 25 * k * b, (70, 205, 255), .7 * min(1, k)); front.glow(x, y, 11 * k * b, (235, 253, 255), min(1, k)); front.glint(x, y, 25 * k * b, (240, 254, 255), min(1, k))
        for j in range(10):                               # drawn in
            q = (f - 4 - j * 1.35) / 7
            if 0 < q < 1: w = j * 2.4; r = 46 * (1 - q) ** 1.2 + 2; front.glow(x + r * cos(w + q * 1.6), y + r * sin(w + q * 1.6), 3.1, (120, 228, 255), min(1, q * 3)); front.glow(x + r * cos(w + q * 1.6), y + r * sin(w + q * 1.6), 1.6, (255, 255, 255), min(1, q * 3))
        v = (f - 21) / 7
        if 0 <= v < 1: d = np.hypot(Air.x - GX - x, Air.y - GY + y); behind.lay(np.exp(-((d - 10 - 74 * (1 - (1 - v) ** 2)) / (3 + 6 * (1 - v))) ** 2) * (1 - v) * .9, (190, 240, 255))
        for j in range(13):                               # and rains down as stars round about
            v = (f - 21 - (j % 4) * .7) / (17 + j % 5)
            if 0 < v < 1: w = j * 2.4; e = 1 - (1 - v) ** 2.4; X = x + (0 - x) * e * .7 + (44 + 60 * (j * .618 % 1)) * cos(w) * e; Y = y - 14 * e + (34 + 40 * (j * .37 % 1)) * sin(w) * e - 118 * v * v; (front if j % 3 == 0 else behind).star(X, max(6, Y), (7.4 - (j % 3) * 1.4) * min(1, v * 6), v * 5 + j, k=min(1, (1 - v) * 3.2))
    return dict(T=T, pose=pose, fx=fx)

@act('roxy-b', 'roxy', 48)
def roar(n):
    T = base('roxy', n=n, breaths=1, sway=.5, nod=1); J = K(n, (0, 0), (5, 0), (12, -.75), (16, -.6), (19, 1), (32, .95), (37, 0), (n, 0))
    for s in SIDE:
        d = SIDE[s]; p = T[s]['parts'][0]; T[s]['parts'][0] = (*p[:2], 0, 0, 0, 0, p[6]); tell(T, s, 0, -15 * d, J, [(60, 330), (205, 330), (300, 285), (420, 250), (415, 330), (330, 470), (220, 620), (40, 620)] if s == 'front' else [(615, 225), (715, 245), (860, 262), (860, 520), (645, 430)], free=17); tell(T, s, None, 13 * d, K(n, (0, 0), (4, 0), (12, .8), (16, .9), (19, -.55), (32, -.5), (38, 0), (n, 0)), T[s]['head'], T[s]['neck'], free=16)
        for q in ((2, -14 * d), (3, -14 * d)): tell(T, s, *q, K(n, (0, 0), (6, 0), (13, -.7), (19, 1), (22, .7), (25, 1), (28, .7), (32, 1), (38, 0), (n, 0)))
        tell(T, s, 1, 12 * d, K(n, (0, 0), (6, 0), (13, 1), (19, -1), (25, -.5), (32, -1), (39, .3), (43, 0), (n, 0)), bend=230 if s == 'front' else 430)
    quake = lambda f: (1 if f % 2 else -1) * max(0, min(1, (f - 18) / 1.5, (33 - f) / 3))
    def pose(f, d): s = told([(3, 0), (13, -.8), (16, -.9), (19, .8), (32, .6), (37, 0)], f); return dict(move=1.7 * quake(f), tilt=d * told([(3, 0), (13, 6), (16, 6.5), (19, -5.5), (32, -5), (38, 0)], f), high=1 - .07 * s, wide=1 + .055 * s)
    def fx(f, side, front, behind, at):
        x, y = at(165, 345) if side == 'front' else at(745, 300); a, way = (front, pi + .22) if side == 'front' else (behind, -.22)
        for h in (19, 22.5, 26, 29.5):
            v = (f - h) / 7.5
            if 0 <= v < 1: r = 24 + 40 * v; z = .55 + .1 * v; a.arc(x, y, r, way - z, way + z, 4.2 * (1 - v) + 1.6, (250, 253, 255), (1 - v) ** .8)
        dust(front, behind, f, 19, .8); dust(front, behind, f, 25, .5)
    return dict(T=T, pose=pose, fx=fx)
@act('roxy-d', 'roxy', 52)
def stomps(n):                                            # heavy happy steps, from foot to foot, then down with both
    T = base('roxy', n=n, breaths=1, sway=.5, nod=1); S = (4, 12, 20, 28); up = lambda f, h: sin(pi * max(0, min(1, (f - h) / 7))) ** .8; one = lambda f: max(up(f, 4), up(f, 20)); two = lambda f: max(up(f, 12), up(f, 28)); g = lambda f: one(f) - two(f)
    legs = {'front': ([(100, 740), (470, 740), (470, 1080), (100, 1080)], [(500, 720), (960, 720), (960, 1080), (500, 1080)]), 'back': ([(470, 760), (900, 760), (900, 1080), (470, 1080)], [(100, 760), (430, 760), (430, 1080), (100, 1080)])}; F = range(n + 1)
    for s in SIDE:
        d = SIDE[s]; tell(T, s, None, (-8 * d, -58), K(n, *[(f, one(f)) for f in F]), legs[s][0], (0, 0), free=24); tell(T, s, None, (10 * d, -58), K(n, *[(f, two(f)) for f in F]), legs[s][1], (0, 0), free=24)
        tell(T, s, 1, 13 * d, K(n, *[(f, g(f - 1.5) * min(1, f / 4) if f < 38 else 0) for f in F]), bend=230 if s == 'front' else 430); tell(T, s, None, -5 * d, K(n, *[(f, g(f)) for f in F]), T[s]['head'], T[s]['neck'], free=16)
    def pose(f, d):
        land = sum(told([(h + 6, 0), (h + 7.5, 1), (h + 10, 0)], f) for h in S); b = told([(35, 0), (38, 1), (40, -.7), (43, -.4), (45, 1.35), (48, -.25), (51, 0)], f)
        return dict(tilt=d * 6.5 * g(f), move=d * 5 * g(f), hop=leap(f, 38.5, 44.5, 24), high=1 - .05 * land - .09 * b, wide=1 + .035 * land + .07 * b)
    def fx(f, side, front, behind, at):
        d = SIDE[side]
        for j, h in enumerate(S):                         # each step raises dust under its own foot
            q = (f - h - 7) / 8; x0 = (-50 if j % 2 == 0 else 44) * d
            if 0 <= q < 1:
                for i, (w, z) in enumerate(((-1, 8), (.95, 9.5), (-.45, 5), (.5, 5.5), (1.5, 4), (-1.55, 4.5))): (front if i < 4 else behind).puff(x0 + w * (15 + 17 * (1 - (1 - q) ** 2)), 1 + (4 + 3 * (i % 3)) * (1 - (1 - q) ** 2), z * (1 - q) ** .7, .9 * min(1, (1 - q) * 2.4))
        dust(front, behind, f, 44, 1.); shock(front, behind, f, 44, 8, 96)
    return dict(T=T, pose=pose, fx=fx)

# ---------- drawing them
def place(F, k, p):                                       # from the drawing to the cell
    m = lambda *r: np.float64([*r, [0, 0, 1]]); r = lambda d: m([cos(np.radians(d)), -sin(np.radians(d)), 0], [sin(np.radians(d)), cos(np.radians(d)), 0]); s = lambda x, y: m([1, 0, x], [0, 1, y])
    mid = 95 * k / .196; turn = p.get('turn', 0) % 360; w = abs(cos(np.radians(turn))); w = .55 + .45 * w
    body = r(p.get('tilt', 0)) @ s(0, -mid) @ r(p.get('roll', 0)) @ s(0, mid) @ m([p.get('wide', 1) * w, 0, 0], [0, p.get('high', 1), 0]) @ m([k, 0, 0], [0, k, 0]) @ s(-(F[0] + t.PX), -(F[1] + 60))
    return s(GX + p.get('move', 0), GY - p.get('hop', 0)) @ body, s(p.get('move', 0), 0) @ body, 90 < turn < 270
REACH = {}
def badge(name, side):                                    # where its number stands: as near as it can to its usual place, clear of whatever the toy does (as js/looks.js wants it)
    m = REACH[name, side]; old = OLD[ACTS[name]['toy']][side]; u = 220 / 256; best = None
    for x in range(-100, -38, 2):
        for y in range(-196, -96, 2):
            hit = float(m[((Air.x - GX) * u - x) ** 2 + ((Air.y - GY) * u - y) ** 2 < 23 ** 2].mean()); q = np.hypot(x - old[0], y - old[1]) + 420 * max(0, hit - .015)
            if best is None or q < best[0]: best = (q, x, y, round(hit, 2))
    return best[1:]
OLD = dict(kwak=dict(front=(-47, -139), back=(-60, -139)), skully2=dict(front=(-93, -166), back=(-70, -157)), capn2=dict(front=(-67, -142), back=(-75, -139)), jumbo=dict(front=(-56, -151), back=(-55, -146)), hook=dict(front=(-75, -163), back=(-89, -163)), robot4=dict(front=(-60, -145), back=(-62, -141)), star=dict(front=(-84, -157), back=(-42, -155)), roxy=dict(front=(-81, -157), back=(-52, -142)))
def draw(name, side, c, a, other=None, team='red', only=None, shot=None, dress=None):
    """its frames; other: colours and solidity of the other drawing, for those that turn round"""
    A = ACTS[name]; n = A['n']; W = A['how'](n); T, pose, fx, k = W['T'], W['pose'], W['fx'], A['tall'] / 1000; hue = t.HUE[shot or team]; frames = [f for f in range(n) if only is None or f in only]
    P = {f: pose(f, SIDE[side]) for f in frames}; seen = {f: place((0, 0), k, P[f])[2] for f in frames}; hold = {}
    def ready(s, c, a):
        Q = W.get('piece'); Q = Q and (Q.get(s) if s in Q else Q if s in Q.get('sides', ()) else None); extra = dict(T[s], team=team, **({'shot': shot} if shot else {}))
        if T.get('swap'): extra['hair'] = team
        if not Q: return c, a, extra, None
        m, piece = cut(c, a, Q['poly']); body = a * (1 - m) if s == 'back' or 'middle' in Q else a
        b = (body > .3).astype(np.uint8); good = cv2.dilate(cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((7, 7))), np.ones((9, 9))); near = cv2.dilate((m > .02).astype(np.uint8), np.ones((15, 15))); body = np.where((near > 0) & (good == 0), 0, body).astype(np.float32)
        if Q.get('under'): c, body = Q['under'](c, body); body = np.where((m > .5) & (a < .5) & (body < .5), 0, body).astype(np.float32)
        return c, body, extra, (Q, piece)
    def piece_at(q, f, total):
        Q, piece = q; x, y = Q['at']; d = total(); D = np.float32([d[0][y + 60, x + t.PX], d[1][y + 60, x + t.PX]]); E = np.float32([d[0][y + 60, x + t.PX + 60], d[1][y + 60, x + t.PX + 60]]); lean = np.degrees(np.arctan2(E[1] - D[1], 60 + E[0] - D[0])); w = Q['pose'](f); mx, my = Q.get('middle', Q['at'])
        m = lambda *r: np.float64([*r, [0, 0, 1]]); r = lambda d: m([cos(np.radians(d)), -sin(np.radians(d)), 0], [sin(np.radians(d)), cos(np.radians(d)), 0]); s = lambda x, y: m([1, 0, x], [0, 1, y]); way = 1 if side == 'front' else -1
        M = s(x + t.PX + D[0], y + 60 + D[1] - w.get('up', 0)) @ r(lean) @ m([2 - w.get('high', 1), 0, 0], [0, w.get('high', 1), 0]) @ s(mx - x, my - y) @ r(w.get('deg', 0) * way) @ s(-mx - t.PX, -my - 60)
        return piece, M
    if any(seen.values()):
        s = 'back' if side == 'front' else 'front'; cc, aa, X, q = ready(s, *other); t.frames(cc, aa, dict(X, only=[f for f in frames if seen[f]], then=lambda p, i, u, total: hold.__setitem__(i, np.dstack([p[..., :3], p[..., 3] * 255]).clip(0, 255).astype(np.uint8))))
    c, a, X, q = ready(side, c, a)
    def then(p, f, u, total):
        s = side
        if seen[f]: s = 'back' if side == 'front' else 'front'; p = hold.pop(f).astype(np.float32); p[..., 3] /= 255
        F = T[s]['feet']; M, low, _ = place(F, k, P[f]); toy = cv2.warpAffine(cv2.GaussianBlur(p, (0, 0), 1.6), M[:2].astype(np.float32), (CELL, HIGH), flags=cv2.INTER_LINEAR); more = None
        if q and not seen[f]: z, N = piece_at(q, f, total); z = cv2.GaussianBlur(z, (0, 0), 1.6); more = z[..., 3], N; z = cv2.warpAffine(z, (M @ N)[:2].astype(np.float32), (CELL, HIGH), flags=cv2.INTER_LINEAR); toy = z + toy * (1 - z[..., 3:])
        if not seen[f]:
            d = total(); on = lambda x, y: (lambda v: (v[0] - GX, GY - v[1]))(M @ [x + t.PX + d[0][min(max(y + 60, 0), len(d[0]) - 1), x + t.PX], y + 60 + d[1][min(max(y + 60, 0), len(d[0]) - 1), x + t.PX], 1])
        else: on = lambda x, y: (0, 100)
        # its shadow lies on the ground, away to the left like the others', and pales as it leaves it
        S = np.float64([[.95, .17, GX], [0, .24, GY - 5], [0, 0, 1]]) @ low; hop = P[f].get('hop', 0); away = np.clip(hop / 60, 0, 1)
        flat = cv2.warpAffine(cv2.GaussianBlur(p[..., 3], (0, 0), 4), S[:2].astype(np.float32), (CELL, HIGH))
        if more: flat = np.maximum(flat, cv2.warpAffine(cv2.GaussianBlur(more[0], (0, 0), 4), (S @ more[1])[:2].astype(np.float32), (CELL, HIGH)))
        sh = cv2.GaussianBlur(flat, (0, 0), 1.3 + 2 * away); pool = np.exp(-(((Air.x - GX + 4 - P[f].get('move', 0)) / (X.get('pool', 46) * (1 - .25 * away))) ** 2 + ((Air.y - GY + 3) / (11 - 2 * away)) ** 2) ** 1.5)
        sh = np.maximum(sh * .42 * np.clip(Air.x / 22, 0, 1), pool * .4) * (1 - .45 * away)
        front, behind = Air(), Air(); fx(f, side, front, behind, on, **({'hue': hue} if 'robot' in name else {}))
        ta = toy[..., 3]; REACH[name, side] = np.maximum(REACH.get((name, side), 0), ta)
        if dress: rgb = toy[..., :3] / np.maximum(ta, 1e-3)[..., None]; toy = np.dstack([dress(rgb, ta) * ta[..., None], ta])
        pre, al = np.float32(t.SHADE) * sh[..., None], sh
        for q_, w in ((behind.pre, behind.al), (toy[..., :3], ta), (front.pre, front.al)): pre = q_ + pre * (1 - w[..., None]); al = w + al * (1 - w)
        return np.dstack([pre / np.maximum(al, 1e-3)[..., None], al * 255]).clip(0, 255).astype(np.uint8)
    return t.frames(c, a, dict(X, only=frames, then=then))
def save(f, file): os.makedirs(os.path.dirname(file), exist_ok=True); Image.fromarray(cv2.cvtColor(np.hstack(f), cv2.COLOR_BGRA2RGBA)).save(file, quality=74, alpha_quality=75, method=6)
def make(q):
    name, side, team, out, step = q; cv2.setNumThreads(1); T = t.TOYS[ACTS[name]['toy']]; both = {s: t.drawing(T, s, team) for s in SIDE}
    if name[:6] == 'skully' and team == 'blue':             # the pink edges of his scarf from behind
        c, a = both['back']; q = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV); w = ((q[..., 0] > 126) | (q[..., 0] < 9)) & (q[..., 1] > 70); w[340:] = False; q[..., 0] = 108; w = cv2.GaussianBlur(w.astype(np.float32), (0, 0), 1)[..., None]; both['back'] = (c * (1 - w) + cv2.cvtColor(q, cv2.COLOR_HSV2BGR) * w).astype(np.float32), a
    f = draw(name, side, *both[side], both['back' if side == 'front' else 'front'], team, only=range(0, 99, step) if step > 1 else None); b = '-back' if side == 'back' else ''
    if out == 'assets': save(f, f'assets/troops/{name}-{team}{b}-anim.webp')
    else: save(f, f'{out}/{name}-{team}{b}.webp')
    return (name, side, ACTS[name]['n'], badge(name, side)) if team == 'blue' else None
def robots(q):                                            # XB-42 in any army's colour: robots.py knows how
    import robots as R
    name, side, colour, out = q; cv2.setNumThreads(1); T = t.TOYS['robot4']; team = 'red' if colour == 'red' else 'blue'; both = {}
    for s in SIDE:
        art = T['art'][s]; i = cv2.imread(art.format(team), -1); red = cv2.imread(art.format('red'), -1)
        if s == 'front': i = R.lights(i, colour)
        if '{}' in art and team == 'blue': i = cv2.resize(i, (red.shape[1] * i.shape[0] // 420, i.shape[0]))
        c, a = t.clean(i, []); both[s] = (t.red(c, T['paint']) if s == 'back' and team == 'red' else c), a
    f = draw(name, side, *both[side], team=team, shot=colour, dress=R.dress(colour) if colour in R.NEW else None); b = '-back' if side == 'back' else ''
    save(f, f'{out}/armies/{colour}/troops/{name}-blue{b}-anim.webp' if colour in R.NEW else f'{out}/troops/{name}-{colour}{b}-anim.webp'); return (name, side, ACTS[name]['n'], badge(name, side)) if colour == 'blue' else None
if __name__ == '__main__':
    A = sys.argv[1:]; get = lambda n, d: next((a.split('=', 1)[1] for a in A if a.startswith(n + '=')), d); names = [a for a in A if a in ACTS] or [n for n in ACTS]; pick = lambda *v: [x for x in v if f'--{x}' in A] or v
    with ProcessPoolExecutor(4) as p:
        if 'robots' in A: found = p.map(robots, [(n, s, c, get('out', 'assets')) for n in names if 'robot' in n for s in SIDE for c in ('blue', 'red', 'green', 'purple', 'gold3', 'brown')])
        else: found = p.map(make, [(n, s, c, get('out', 'assets'), int(get('step', 1))) for n in names if 'robot' not in n or get('step', 0) for s in pick('front', 'back') for c in pick('red', 'blue')])
        for q in found: q and print(*q, flush=True)
