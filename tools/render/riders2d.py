"""The broom riders of the Quidditch pitch, moving: python3 tools/render/riders2d.py [preview.png]
From riders/{red,red2,blue,blue2}.webp makes stadium2d-ride-<name>.webp: 40 frames (8 x 5) of a 2.5 second loop. The cell is the
old still picture's box and an eighth more on every side. Wind works on scarf, cape, hair and broom; besides that
red reaches out and grabs for the snitch, red2 swings the bat (at frame 20 it meets the ball that css brings), blue ducks
down and drives the broom on, blue2 tosses the ball ahead, chases it and catches it. Everything is worked out facing right."""
import sys, cv2, numpy as np
from scipy.interpolate import PchipInterpolator
from concurrent.futures import ThreadPoolExecutor
N, COLS, CELL, UP = 40, 8, 232, 2; TAU = 2 * np.pi
st = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def keys(p, *k):  # eased through (time, value) pairs, round the loop
    for (a, x), (b, y) in zip(k, k[1:]):
        if a <= p <= b: return x + (y - x) * st(a, b, p)
    return k[-1][1]
def load(n):
    i = cv2.imread(f'tools/render/riders/{n}.webp', -1).astype(np.float32); a = i[..., 3:] / 255; c = 255 * (i[..., :3] / 255) ** .78; i = np.dstack([c * a, a * 255]); return i[:, ::-1].copy() if n[0] == 'b' else i
def poly(shape, pts, soft=1.2): m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.int32(pts)], 1, cv2.LINE_AA); return cv2.GaussianBlur(m.astype(np.float32), (0, 0), soft)[..., None]
def turned(x, y, piv, deg, by=(0, 0)):  # where a piece turned about piv, then moved, is read from
    r = np.deg2rad(deg); u, v = x - by[0] - piv[0], y - by[1] - piv[1]; return u * np.cos(r) + v * np.sin(r) + piv[0], -u * np.sin(r) + v * np.cos(r) + piv[1]
read = lambda im, x, y: cv2.remap(im, x.astype(np.float32), y.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
over = lambda a, b: b + a * (1 - b[..., 3:] / 255)  # b on top of a
TOSS = [(0, .15, .25, .37, .5, .64, .75, .82, .89, 1), (0, 0, 175, 372, 396, 376, 262, 120, 0, 0), (0, 0, -185, -222, -186, -206, -172, -84, 0, 0)]  # when, how far ahead, how high
BACK = 92  # blue2 sits this much further back in the cell, to leave room for the ball (.blue.two .film in css makes up for it)
# measures of each picture: scarf root x and lowest y, cape root x, the gap between cape and broom, knees, hips, neck
WHO = dict(red=dict(sx=345, sy=290, cx=300, gap=534, knee=610, hip=440, neck=(470, 240)), red2=dict(sx=375, sy=290, cx=305, gap=595, knee=668, hip=500, neck=(470, 300)),
           blue=dict(sx=400, sy=280, cx=292, gap=559, knee=615, hip=445, neck=(455, 240)), blue2=dict(sx=400, sy=272, cx=292, gap=551, knee=607, hip=437, neck=(455, 232)))
def lean(n, p):  # upper body forward and down, turn of the head, swing of the legs
    if n == 'red': r = keys(p, (0, 0), (.3, -.25), (.5, 1), (.66, .9), (.9, 0), (1, 0)); return 27 * r, 8 * r, -4 * r, 7 * r + 2.5 * np.sin(TAU * p)
    if n == 'red2': r = keys(p, (0, 0), (.36, -1), (.5, 1), (.62, 1), (.92, 0), (1, 0)); return 13 * r, 3 * abs(r), 3 * r, -4 * r
    if n == 'blue': r = .5 - .5 * np.cos(TAU * 2 * p); return 30 * r - 4, 24 * r - 3, -5 * r, 9 * r - 3
    r = keys(p, (0, 0), (.13, -.35), (.36, 1), (.72, .9), (.9, 0), (1, 0)); return 32 * r, 11 * r, -4 * r, 9 * r + 2 * np.sin(TAU * p)
def wind(n, p, x, y, L=None):  # for every point: where in the still picture it comes from
    w = WHO[n]; dx, dy, head, legs = L or lean(n, p); fast = 1.25 if n == 'blue' else 1; X, Y = x.copy(), y.copy()
    # legs hang from the knees
    k = st(w['knee'] - 40, w['knee'] + 110, y) * st(170, 235, x); lx, ly = turned(x, y, (450, w['knee'] - 10), legs); X += (lx - x) * k; Y += (ly - y) * k
    # the upper body leans over hands that stay on the broom
    b = 1 - st(w['neck'][1] + 20, w['hip'] + 10, y); X -= dx * b; Y -= dy * b
    h = (1 - st(w['neck'][1] - 45, w['neck'][1] + 15, y - dy)) * st(330, 385, x - dx) * (1 - st(590, 625, x)); hx, hy = turned(X, Y, w['neck'], head); X, Y = X + (hx - X) * h, Y + (hy - Y) * h
    hair = h * np.clip((w['neck'][1] - 95 - Y) / 130, 0, 1); X += hair * 3.2 * np.sin(TAU * (4 * p + Y / 95)); Y += hair * 2.4 * np.sin(TAU * (4 * p + X / 80 + .2))
    # cloth and bristles: waves that run away from the body and grow on the way
    u = np.clip((w['sx'] - x) / 230, 0, 1.2) * (1 - st(w['sy'], w['sy'] + 35, y)); Y += fast * 19 * u * np.sin(TAU * (4 * p + (x - w['sx']) / 215 + y / 520)); X += 7 * u * np.sin(TAU * (4 * p + x / 215 + .3))
    u = np.clip((w['cx'] - x) / 270, 0, 1.1) ** 1.15 * st(w['sy'] + 10, w['sy'] + 45, y) * (1 - st(w['gap'] - 9, w['gap'] + 9, y)); Y += fast * 19 * u * np.sin(TAU * (3 * p + (x - w['cx']) / 270 + y / 700)); X += 8 * u * np.sin(TAU * (3 * p + x / 270 + .25))
    u = np.clip((250 - x) / 250, 0, 1.1) ** 1.3 * st(w['gap'] - 5, w['gap'] + 12, y); Y += u * (5 * np.sin(TAU * (5 * p + x / 170)) + 4.5 * np.sin(TAU * (7 * p + y / 46 + x / 300))) * fast
    return X, Y
def pieces(n):
    im = load(n)
    if n == 'red': m = poly(im.shape, [(594, 246), (640, 225), (640, 135), (806, 135), (806, 296), (700, 318), (640, 338), (556, 344)]); return dict(base=im * (1 - m), arm=im * poly(im.shape, [(586, 246), (640, 225), (640, 135), (806, 135), (806, 296), (700, 318), (640, 338), (548, 344)]))
    if n == 'red2':
        S, E = (318, 325), (226, 335); bat = poly(im.shape, [(60, 392), (60, 200), (160, 175), (285, -9), (360, -9), (360, 60), (217, 190), (211, 240), (242, 285), (238, 392)]); up = poly(im.shape, [(229, 281), (262, 276), (300, 298), (330, 310), (330, 372), (252, 392), (229, 392)]); pad = poly(im.shape, [(268, 262), (320, 243), (372, 262), (386, 300), (376, 330), (322, 326), (280, 312), (262, 284)])
        scarf = poly(im.shape, [(214, 192), (300, 185), (400, 235), (400, 268), (262, 268), (212, 240)], .8); gone = np.clip(bat + up, 0, 1) * (1 - scarf); return dict(base=im * (1 - gone * (1 - pad)), bat=im * bat * (1 - scarf), up=im * up, pad=im * pad, S=S, E=E)
    if n == 'blue2':
        o = load('blue')[:im.shape[0]]; Y, X = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32); C, R = (542.3, 355), 60.5; at = lambda pts: [(400 + a / 3, 230 + b / 3) for a, b in pts]; disc = np.clip(R + .5 - np.hypot(X - C[0], Y - C[1]), 0, 1)[..., None]
        hand = poly(im.shape, at([(536, 352), (552, 338), (582, 353), (602, 383), (640, 400), (720, 440), (700, 510), (600, 570), (520, 522), (428, 512), (424, 480), (450, 472), (498, 487), (455, 457), (450, 432), (478, 424), (540, 445), (572, 408), (546, 387)]), .7); fore = poly(im.shape, at([(190, 380), (250, 402), (320, 452), (388, 492), (404, 524), (250, 600), (150, 560)]), .7)
        hid = np.clip(hand + fore, 0, 1); rr = np.hypot(X - C[0], Y - C[1]); miss = ((rr < R + 6) & ((rr > R - 3) | (cv2.dilate(hid[..., 0], np.ones((9, 9))) > .05))).astype(np.uint8); ball = np.dstack([cv2.inpaint(im[..., :3].clip(0, 255).astype(np.uint8), miss, 9, cv2.INPAINT_TELEA).astype(np.float32), np.full(X.shape, 255, np.float32)]); ball[..., :3] *= (1 - .42 * np.clip((rr - R + 9) / 9, 0, 1) * .8)[..., None]  # what hands hide is filled in from round about
        held = disc * (1 - hid); mine = poly(im.shape, at([(548, 262), (604, 207), (652, 212), (690, 258), (742, 280), (742, 400), (708, 494), (640, 524), (578, 552), (520, 524), (426, 514), (422, 478), (448, 470), (496, 485), (453, 457), (448, 430), (478, 422), (536, 440), (566, 404), (534, 352), (548, 334), (590, 340)]), .7); gone = np.clip(held + mine, 0, 1)
        sleeve = poly(im.shape, at([(150, -30), (640, -30), (616, 246), (525, 301), (445, 371), (398, 400), (340, 378), (300, 420), (150, 450)]), .7); r = load('red'); out = r * poly(r.shape, [(584, 246), (640, 225), (640, 135), (806, 135), (806, 296), (700, 318), (640, 338), (556, 344)]); g = out[..., :3].mean(2, keepdims=True); cuff = 1 - st(596, 622, np.mgrid[0:r.shape[0], 0:r.shape[1]][1])[..., None]; out[..., :3] = out[..., :3] * (1 - cuff) + g * np.float32([1.35, .95, .75]) * cuff
        return dict(open=im * (1 - gone) + o * gone * sleeve, reach=out, base=im * (1 - held) + o * held, ball=ball * disc, front=im * hid * cv2.GaussianBlur(disc, (0, 0), 1)[..., None] ** .5, C=C)
    return dict(base=im)
def frame(n, P, x, y, p):
    if n == 'red':  # the open hand: out, a snap shut, back
        X, Y = wind(n, p, x, y); o = read(P['base'], X, Y); out = keys(p, (0, 0), (.32, -.6), (.5, 1), (.64, 1), (.88, 0), (1, 0)); shut = keys(p, (0, 0), (.49, 0), (.55, 1), (.66, 1), (.8, 0), (1, 0)); wave = 5 * np.sin(TAU * 2 * p) * (1 - abs(out))
        k = st(575, 650, X); ax, ay = turned(X, Y, (575, 300), -9 * out + wave); X, Y = X + (ax - X) * k, Y + (ay - Y) * k; X -= 66 * out * np.clip((X - 578) / 125, 0, 1); Y += 12 * out * st(580, 680, X)
        f = st(690, 735, X) * shut; X += f * (X - 700) * 1.1; Y += f * (Y - 212) * .5; return over(o, read(P['arm'], X, Y))
    X, Y = wind(n, p, x, y); o = read(P['base'], X, Y)
    if n == 'red2':
        def arm(p):
            a = keys(p, (0, 0), (.36, 14), (.44, -30), (.5, -118), (.58, -138), (.66, -134), (.9, 0), (1, 0)); b = keys(p, (0, 0), (.36, -24), (.44, 12), (.5, 70), (.58, 100), (.66, 98), (.9, 0), (1, 0)); sway = 3 * np.sin(TAU * 2 * p) * (p < .3 or p > .9)
            S, E = P['S'], P['E']; f = st(-20, -110, a); r = np.deg2rad(a); v = (E[0] - S[0], E[1] - S[1]); e = (S[0] + 14 * f + v[0] * np.cos(r) - v[1] * np.sin(r), S[1] + 40 * f + v[0] * np.sin(r) + v[1] * np.cos(r))
            return over(read(P['bat'], *turned(X, Y, E, b + sway, (e[0] - E[0], e[1] - E[1]))), read(P['up'], *turned(X, Y, S, a, (14 * f, 40 * f))))
        q = np.mean([arm(p + d / N) for d in np.linspace(-.42, .42, 7)], 0) if .4 < p < .6 else arm(p); return over(over(o, q), read(P['pad'], X, Y))
    if n == 'blue2':
        # off it goes, ahead of the rider, who leans after it with an arm out and gets it back
        bx, by = (float(PchipInterpolator(TOSS[0], TOSS[k])(p)) for k in (1, 2)); f = min(1, np.hypot(bx, by) / 60); a, b = turned(X + (x - X) * f, Y + (y - Y) * f, P['C'], 360 * st(.16, .88, p), (bx, by)); ball = read(P['ball'], a, b)
        if not .2 < p < .87: return over(over(o, ball), read(P['front'], X, Y))
        piv, to = (585, 300), (566, 322); deg = keys(p, (0, 80), (.22, 80), (.36, 8), (.5, 15), (.68, 9), (.87, 74)) + 3 * np.sin(TAU * 5 * p) * (.35 < p < .7); go = keys(p, (0, 0), (.26, 0), (.42, 1), (.68, 1), (.82, 0))
        ax, ay = turned(X, Y, piv, deg, (to[0] - piv[0], to[1] - piv[1])); ax = ax - 48 * go * np.clip((ax - 588) / 110, 0, 1); q = read(P['open'], X, Y); return over(over(q, ball), read(P['reach'], ax, ay))
    return o
# The catch that wins the match (js/win.js): stadium2d-catch2-{red,blue}.webp, 40 larger frames over 2.8 seconds that follow on from
# the first frame of the loops above. The rider reaches out, has the snitch at GRAB seconds and holds it up.
GRAB, LONG, BIG = .85, 2.8, 300
def prize():
    b = cv2.imread('assets/boards/stadium2d-bits.webp', -1).astype(np.float32); b[..., :3] *= b[..., 3:] / 255; return b[0:44, 400:444].copy(), b[100:180, 300:353].copy()
# From 1.68 seconds on (the last two rows) the film can go round and round, for the lap of honour: one gust of wind and two small waves of the arm.
def caught(n, P, x, y, t):
    r = keys(t, (0, 0), (.7, 1.1), (.95, 1.25), (1.45, -.45), (1.68, -.3), (2.8, -.3)); p = t / 2.5 if t < 1 else .4 + .4 * (t - 1) + .3625 * (t - 1) ** 2 if t < 1.68 else .8396 + (t - 1.68) / 1.12
    X, Y = wind(n, p % 1, x, y, (30 * r, 10 * r, -4 * r, 8 * r + 2.5 * np.sin(TAU * p)))
    shut = st(GRAB - .03, GRAB + .05, t); go = keys(t, (0, 0), (.2, -.4), (.74, 1), (1, 1), (1.4, .15), (2.8, .15)); pump = 2.5 * np.sin(TAU * (t - 1.5) / .56) * st(1.45, 1.6, t)
    if n == 'red':
        o = read(P['base'], X, Y); arm = P['arm']; deg = keys(t, (0, 0), (.22, 10), (.74, -7), (1, -7), (1.45, -27), (2.8, -27)) + pump; ax, ay = turned(X, Y, (588, 296), deg)
    elif t < .16: return read(P['base'], X, Y)
    else:
        o = read(P['open'], X, Y); arm = P['reach']; deg = keys(t, (0, 62), (.16, 62), (.6, 8), (1, 6), (1.45, -13), (2.8, -13)) + pump; up = st(1, 1.45, t); ax, ay = turned(X, Y, (585, 300), deg, (-19 + 14 * up, 22 - 26 * up))
    ax = ax - 66 * go * np.clip((ax - 580) / 125, 0, 1); hx, hy = ax.copy(), ay.copy(); f = st(690, 735, ax) * shut; ax = ax + f * (ax - 700) * .95; ay = ay + f * (ay - 212) * .45; o = over(o, read(arm, ax, ay))
    if t < GRAB: return o
    ball, wing = P['prize']; c = (728, 196); q = 1.5; beat = 14 if int(round(t * N / LONG)) % 2 else 48
    for side in (1, -1):
        u, v = (hx - c[0]) * side / q - 9, (hy - c[1]) / q + 9; a = np.deg2rad(beat); u, v = u * np.cos(a) + v * np.sin(a), -u * np.sin(a) + v * np.cos(a); o = over(o, read(wing, u + 12, v + 68))
    return over(o, read(ball, (hx - c[0]) / q + 22, (hy - c[1]) / q + 22))

def catches(n):
    P = pieces(n); P['prize'] = prize()
    if n == 'blue':
        o = pieces('blue2'); H = min(P['base'].shape[0], o['open'].shape[0]); at = lambda pts: [(400 + a / 3, 230 + b / 3) for a, b in pts]; im = P['base']; pic = np.zeros_like(im); pic[2:H] = o['open'][:H - 2]
        m = poly(im.shape, at([(398, 404), (445, 375), (525, 305), (616, 250), (660, 280), (790, 330), (960, 240), (1190, 200), (1190, 420), (950, 560), (910, 680), (760, 680), (690, 625), (640, 585), (600, 552), (540, 526), (470, 488), (430, 440)]), .7); P['open'] = im * (1 - m) + pic * m; P['reach'] = o['reach']
    return P
def draw(n, p, P, CELL=CELL, frame=frame):
    H, W = P['base'].shape[:2]; M = max(H, W) * 240 / 236 * 1.25; G = CELL * UP; y, x = np.mgrid[0:G, 0:G].astype(np.float32); x, y = (x + .5) / G * M - (M - W) / 2, (y + .5) / G * M - (M - H) / 2
    if n == 'blue2': x = x + BACK
    o = cv2.resize(frame(n, P, x, y, p), (CELL, CELL), interpolation=cv2.INTER_AREA); a = o[..., 3:]; o = np.dstack([o[..., :3] * 255 / np.maximum(a, 1), a]); return (o[:, ::-1] if n[0] == 'b' else o).clip(0, 255).astype(np.uint8)
def film(n): P = pieces(n); return [draw(n, i / N, P) for i in range(N)]
# The two bends of the lap of honour (js/win.js): stadium2d-turn2-{red,blue}.webp, three rows of 8 frames for each, .96 seconds, and a row for the rest of the lap. Away from us
# the rider is seen from behind (riders/<name>-back.webp), towards us from the front (-front).
# Going round, what sticks out (broom, cape, arms) draws in to the body, while head and trunk keep their width. All in a cell of 600, facing right.
HEAD = dict(red=(325, 130), blue=(358, 125))  # the head in the side view, then for each picture: scale, head, how far the hips are behind the head
POSE = {'red': -30, 'blue': -58, 'red-back': (1.17, 342, 145, -12), 'blue-back': (1.08, 355, 122, -27), 'red-front': (1.095, 310, 150, -28), 'blue-front': (1.05, 313, 145, -20)}
def view(n, k):  # one of the new pictures, its head where the side view has it
    i = cv2.imread(f'tools/render/riders/{n}-{k}.webp', -1).astype(np.float32); a = i[..., 3:]; a = np.where(a < 40, 0, np.clip((a - 40) / 200, 0, 1)); i = np.dstack([255 * (i[..., :3] / 255) ** .78 * a, a * 255])
    if n == 'blue': i = i[:, ::-1]
    z, hx, hy, _ = POSE[f'{n}-{k}']; f = z * 600 / i.shape[0] * .98; x0 = (600 - 600 * .98 * i.shape[1] / i.shape[0]) // 2; X, Y = HEAD[n]
    return cv2.warpAffine(cv2.GaussianBlur(i, (0, 0), .4), np.float32([[f, 0, X - (hx - x0) * z], [0, f, Y - hy * z]]), (600, 600), flags=cv2.INTER_AREA)
def narrow(n, im, back, s, X, side, legs=False):  # everything further than a head's half width from the axis of the body draws in to s of that; side -1 mirrors
    y, x = np.mgrid[0:600, 0:600].astype(np.float32); hx, hy = HEAD[n]; d = back * st(hy + 30, hy + 230, y); core = 62; s = s + np.maximum(0, .8 - s) * st(hy + 235, hy + 300, y) * legs; u = (x - X) * side - d * s; v = np.abs(u); return read(im, hx + d + np.sign(u) * np.where(v < core, v, core + (v - core) / s), y)
TURN, FR = .96, 24
def blow(n, im, p):  # scarf, cape and bristles of the front view in the wind, round a loop of 8 frames
    y, x = np.mgrid[0:600, 0:600].astype(np.float32); u = np.clip((HEAD[n][0] - 62 - x) / 190, 0, 1) * (1 - st(445, 485, y)); return read(im, x + 4 * u * np.sin(TAU * (p + x / 240 + .3)), y + 13 * u * np.sin(TAU * (p + x / 240 + y / 700)))
def small(n, f): f = cv2.resize(f, (BIG, BIG), interpolation=cv2.INTER_AREA); al = f[..., 3:]; f = np.dstack([f[..., :3] * 255 / np.maximum(al, 1), al]).clip(0, 255).astype(np.uint8); return f[:, ::-1] if n == 'blue' else f
def bend(n, P, k, t0, t1):  # one unbroken move: he draws in once and opens out once, and broom and raised hand each change sides once
    side = lambda t: (lambda o: np.dstack([o[..., :3] * (o[..., 3:] / 255), o[..., 3]]))(draw(n, 1.68 + (t - 1.68) % 1.12 if t > 1.68 else t, P, 600, caught)[:, ::(-1 if n == 'blue' else 1)].astype(np.float32)); new = view(n, k); out = []; X0 = HEAD[n][0]; hips = POSE[f'{n}-{k}'][3]
    mid, cut = (.6, (.22, .6)) if k == 'back' else (.45, (.45, 9))
    for i in range(FR):
        e = (i + .5) / FR; q = e / mid if e < mid else (1 - e) / (1 - mid); s = 1 - .7 * st(0, 1, q); X = X0 + (600 - 2 * X0) * st(0, 1, e)
        a = lambda: narrow(n, side(t0 + e * TURN), POSE[n], s, X, 1, True); b = lambda: narrow(n, side(t1 - (1 - e) * TURN), POSE[n], s, X, -1, True); c = lambda: narrow(n, new, hips, s, X, 1) if k == 'back' else narrow(n, blow(n, new, (e - 1) * TURN / .56 % 1), hips, s, X, -1, True)
        m, o = st(cut[0] - .03, cut[0] + .03, e), st(cut[1] - .03, cut[1] + .03, e); f = sum(g() * w for g, w in ((a, 1 - m), (c, m * (1 - o)), (b, o)) if w > 0)
        out.append(small(n, f))
    return out + ([] if k == 'back' else [small(n, narrow(n, blow(n, new, i / 8), hips, 1, X0, 1)) for i in range(8)])  # and on, as he is, to the end
# the times in the film above at which each bend starts and ends (it starts CATCH = 2200 into the show and goes round from 5000 on)
def bends(n): P = catches(n); at = lambda T: (T - 2200) / 1000 if T < 5000 else 1.68 + (T - 5000) % 1120 / 1000; return bend(n, P, 'back', at(4440), at(5400) + 1.12) + bend(n, P, 'front', at(5840), at(6800) + 1.12)
if __name__ == '__main__':
    with ThreadPoolExecutor(2) as ex:
        for n, f in zip(('red', 'blue'), ex.map(bends, ('red', 'blue'))): cv2.imwrite(f'assets/boards/stadium2d-turn2-{n}.webp', np.vstack([np.hstack(f[r:r + COLS]) for r in range(0, 2 * FR + 8, COLS)]), [cv2.IMWRITE_WEBP_QUALITY, 82])
    if sys.argv[1:] == ['turns']: sys.exit()
    names = ['red', 'red2', 'blue', 'blue2']
    with ThreadPoolExecutor(4) as ex: films = dict(zip(names, ex.map(film, names)))
    for n, f in films.items(): cv2.imwrite(f'assets/boards/stadium2d-ride-{n}.webp', np.vstack([np.hstack(f[r:r + COLS]) for r in range(0, N, COLS)]), [cv2.IMWRITE_WEBP_QUALITY, 82])
    def catch(n): P = catches(n); return [draw(n, i / N * LONG, P, BIG, caught) for i in range(N)]
    with ThreadPoolExecutor(2) as ex:
        for n, f in zip(('red', 'blue'), ex.map(catch, ('red', 'blue'))): cv2.imwrite(f'assets/boards/stadium2d-catch2-{n}.webp', np.vstack([np.hstack(f[r:r + COLS]) for r in range(0, N, COLS)]), [cv2.IMWRITE_WEBP_QUALITY, 80])
    if len(sys.argv) > 1:
        on = lambda q: (q[..., :3] * (q[..., 3:] / 255.) + np.float32([110, 190, 110]) * (1 - q[..., 3:] / 255.)).astype(np.uint8)
        cv2.imwrite(sys.argv[1], np.vstack([np.hstack([on(cv2.resize(draw(n, i / N, pieces(n)), None, fx=1.4, fy=1.4)) for i in (0, 13, 17, 20, 23, 28)]) for n in names]))
