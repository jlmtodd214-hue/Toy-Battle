"""The eight princesses of the Princesses map: python3 -B tools/render/princess/cast.py [name ...] [out=folder] [--front|--back] [--idle|--act]
From the user's own drawings (cast/<name>-front|back.webp, cut out, 1000 high, feet at y 1040). One drawing each: its parts are bent and turned
(head, hair, gown, arm), what it holds is a piece of its own, and light, petals, bubbles ... are painted round it. Two sheets for each side:
what it usually does (256 x 256) and its show (256 x 320, with room to rise). Prints where the number badge may stand (js/looks.js)."""
import cv2, numpy as np, os, sys
from math import sin, cos, pi, exp
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
cv2.setNumThreads(1)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../../..')
K, CELL = 2, 256                                          # drawn twice as large
GOLD, WARM, WHITE = (120, 214, 255), (70, 170, 255), (255, 255, 255)

def ease(t): t = min(1, max(0, t)); return t * t * (3 - 2 * t)
def told(keys, f):                                        # [(frame, value)], eased
    for (a, x), (b, y) in zip(keys, keys[1:]):
        if a <= f <= b: return x + (y - x) * ease((f - a) / (b - a))
    return keys[-1][1] if f > keys[-1][0] else keys[0][1]
def rect(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

# ---- bending. Everything is worked out on the drawing at half size; a part is (how, mask, ...) and gives where each of its points goes.
AH, AW = 540, 600
YY, XX = np.mgrid[0:AH, 0:AW].astype(np.float32); XX, YY = XX * 2, YY * 2
def mask(poly, blur, without=()):
    if poly is None: return np.ones((AH, AW), np.float32)
    m = cv2.fillPoly(np.zeros((AH, AW), np.float32), [(np.float32(poly) / 2).astype(np.int32)], 1); m = cv2.GaussianBlur(m, (0, 0), blur / 2)
    for p, b in without: m = m * (1 - mask(p, b))
    return m
class Bend:
    def __init__(s): s.dx, s.dy = np.zeros((AH, AW), np.float32), np.zeros((AH, AW), np.float32)
    def turn(s, m, at, deg=0., dx=0., dy=0., sx=1., sy=1.):   # (order: what hangs on a thing before the thing itself)
        c, n = cos(deg * pi / 180), sin(deg * pi / 180); x, y = XX + s.dx - at[0], YY + s.dy - at[1]
        s.dx += m * (c * x * sx - n * y * sy + dx - x); s.dy += m * (n * x * sx + c * y * sy + dy - y); return s
    def sway(s, m, at, way, size, ph, lag=1.6, up=0.):        # loose things: the further from where it hangs, the more and the later
        d = np.clip(((XX - at[0]) * way[0] + (YY - at[1]) * way[1]) / (way[0] ** 2 + way[1] ** 2), 0, 1.3); w = m * d ** 1.4 * size
        s.dx += w * np.sin(ph - lag * d); s.dy += w * up * np.sin(ph - lag * d + .8); return s
    def to(s, p): x, y = int(np.clip(p[0] / 2, 0, AW - 1)), int(np.clip(p[1] / 2, 0, AH - 1)); return p[0] + float(s.dx[y, x]), p[1] + float(s.dy[y, x])
class Body:                                               # from the drawing to the cell: size, lean, squash, lift
    def __init__(s, tall, h, lift=0., dx=0., lean=0., sq=0., foot=1040, x0=600): s.k, s.foot, s.x0 = h / 1000 * K, foot, x0; s.gy = (CELL * (1.25 if tall else 1) - 28) * K; s.H = int(CELL * (1.25 if tall else 1) * K); s.lift, s.dx, s.lean, s.sq = lift, dx, lean, sq
    def to(s, p): X, Y = p[0] - s.x0, p[1] - s.foot; return CELL * K / 2 + (X * (1 + s.sq * .6) - s.lean * Y + s.dx) * s.k, s.gy + (Y * (1 - s.sq) - s.lift) * s.k
    def back(s):
        y, x = np.mgrid[0:s.H, 0:CELL * K].astype(np.float32); Y = ((y - s.gy) / s.k + s.lift) / (1 - s.sq); X = ((x - CELL * K / 2) / s.k - s.dx + s.lean * Y) / (1 + s.sq * .6); return X + s.x0, Y + s.foot
def drawn(art, bend, body):                               # art: half size, colours times how solid
    X, Y = body.back(); qx, qy = X.copy(), Y.copy()
    for _ in range(9):
        dx = cv2.remap(bend.dx, qx / 2, qy / 2, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); dy = cv2.remap(bend.dy, qx / 2, qy / 2, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        qx, qy = X - dx, Y - dy
    return cv2.remap(art, qx / 2 - .25, qy / 2 - .25, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
def over(a, b): a *= 1 - b[..., 3:]; a += b; return a     # b in front of a, both times how solid
def load(name):
    i = cv2.imread(f'{HERE}/cast/{name}.webp', -1).astype(np.float32); a = i[..., 3:] / 255; return np.dstack([i[..., :3] * a, a])
def half(i): return cv2.resize(i, (AW, AH), interpolation=cv2.INTER_AREA)
def blink(i, eyes, k):                                    # the lids go down: the strip above each eye is drawn out over it
    H, W = i.shape[:2]; y, x = np.mgrid[0:H, 0:W].astype(np.float32); my = y.copy()
    for (x0, y0), (x1, y1), up, dn in eyes:
        t = (x - x0) / (x1 - x0); w = np.maximum(np.sin(np.pi * np.clip(t, 0, 1)), 0) ** .7; c = y0 + (y1 - y0) * t; top, bot = c - up * w, c + dn * w; lid = 20.; shut = top + (bot - top) * .86 * k; on = (t > 0) & (t < 1)
        above = on & (y > top - lid) & (y <= shut); my = np.where(above, top - lid + (y - top + lid) * lid / (shut - top + lid), my)
        inside = on & (y > shut) & (y < bot); my = np.where(inside, top + (y - shut) * (bot - top) / np.maximum(bot - shut, .1), my)
    return cv2.remap(i, x, my, cv2.INTER_LINEAR)

# ---- light and small things, painted into the cell (x, y, r in its doubled pixels)
def blob(a, x, y, r, c, k=1., p=2.):
    R = int(r * 2.4) + 2; x0, y0, x1, y1 = max(0, int(x) - R), max(0, int(y) - R), min(a.shape[1], int(x) + R), min(a.shape[0], int(y) + R)
    if x1 <= x0 or y1 <= y0 or k <= 0: return
    v, u = np.mgrid[y0:y1, x0:x1].astype(np.float32); m = (np.exp(-(((u - x) ** 2 + (v - y) ** 2) / r ** 2) ** (p / 2)) * min(k, 1))[..., None]
    q = a[y0:y1, x0:x1]; q *= 1 - m; q += m * np.float32([*c, 1])
def star(a, x, y, r, k=1., c=GOLD):                       # four points and a glow
    R = int(r * 1.3) + 3; x0, y0, x1, y1 = max(0, int(x) - R), max(0, int(y) - R), min(a.shape[1], int(x) + R), min(a.shape[0], int(y) + R)
    if x1 <= x0 or y1 <= y0 or k <= .02: return
    blob(a, x, y, r * .5, c, k * .55); v, u = np.mgrid[y0:y1, x0:x1].astype(np.float32); u, v = np.abs(u - x) / r, np.abs(v - y) / r
    m = (np.clip(1.25 - (np.sqrt(u) + np.sqrt(v)) * 1.15, 0, 1) ** .7 * min(k, 1))[..., None]; q = a[y0:y1, x0:x1]; col = np.float32(c) * .25 + 255 * .75; q *= 1 - m; q += m * np.float32([*col, 1])
def petal(a, x, y, r, turn, fold, k=1., c=(120, 70, 235)):
    pts = [(r * cos(t) * (1 if cos(t) < 0 else 1.25), r * .72 * fold * sin(t) * (1 - .25 * cos(t))) for t in np.linspace(0, 2 * pi, 22)]; q = [(x + u * cos(turn) - v * sin(turn), y + u * sin(turn) + v * cos(turn)) for u, v in pts]
    fill(a, q, c, k); fill(a, [(x + (u * .6 - r * .15) * cos(turn) - v * .5 * sin(turn), y + (u * .6 - r * .15) * sin(turn) + v * .5 * cos(turn)) for u, v in pts], tuple(min(255, z * .7 + 90) for z in c), k * .55)
def fill(a, poly, c, k=1.):
    m = np.zeros(a.shape[:2], np.float32); cv2.fillPoly(m, [np.round(np.float32(poly) * 16).astype(np.int32)], float(k), cv2.LINE_AA, 4) if False else None
    b = np.zeros(a.shape[:2], np.uint8); cv2.fillPoly(b, [np.round(np.float32(poly) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4); m = (b.astype(np.float32) / 255 * k)[..., None]; a *= 1 - m; a += m * np.float32([*c, 1])
def bubble(a, x, y, r, k=1.):
    R = int(r) + 4; x0, y0, x1, y1 = max(0, int(x) - R), max(0, int(y) - R), min(a.shape[1], int(x) + R), min(a.shape[0], int(y) + R)
    if x1 <= x0 or y1 <= y0 or k <= 0: return
    v, u = np.mgrid[y0:y1, x0:x1].astype(np.float32); d = np.hypot(u - x, v - y); rim = np.exp(-((d - r * .9) / max(1.1, r * .13)) ** 2); ins = np.clip(r - d, 0, 1)
    m = (np.clip(rim * .85 + ins * .17, 0, 1) * k)[..., None]; q = a[y0:y1, x0:x1]; col = np.dstack([np.full_like(d, 255), 235 + 15 * np.sin(u / r * 2), 205 + 45 * np.sin(v / r * 2), np.ones_like(d)]); q *= 1 - m; q += m * col
    blob(a, x - r * .38, y - r * .4, r * .22, WHITE, k * .95)
def drop(a, x, y, r, k=1., turn=0.): fill(a, [(x + r * (.62 * sin(t) * (1 - .45 * (cos(t) < 0) * -cos(t)) * cos(turn) + cos(t) * (1.7 if cos(t) < 0 else .8) * sin(turn) * -1), y + r * (cos(t) * (1.7 if cos(t) < 0 else .8) * cos(turn) + .62 * sin(t) * sin(turn))) for t in np.linspace(0, 2 * pi, 20)], (250, 216, 150), k); blob(a, x - r * .15, y + r * .1, r * .3, WHITE, k * .9)
def lantern(a, x, y, r, k=1., tilt=0.):                   # of paper, with a light in it
    blob(a, x, y, r * 2.1, (70, 165, 255), k * .42); c, s = cos(tilt), sin(tilt); at = lambda P: [(x + u * r * c - v * r * s, y + u * r * s + v * r * c) for u, v in P]
    fill(a, at([(-.62, .95), (-.82, -.35), (-.6, -.95), (0, -1.15), (.6, -.95), (.82, -.35), (.62, .95)]), (70, 150, 250), k); fill(a, at([(-.5, .9), (-.62, -.1), (-.4, -.7), (0, -.85), (.4, -.7), (.62, -.1), (.5, .9)]), (130, 208, 255), k)
    blob(a, x - r * .0, y + r * .35, r * .55, (225, 248, 255), k * .9); fill(a, at([(-.66, .88), (.66, .88), (.62, 1.06), (-.62, 1.06)]), (40, 95, 190), k)
def glow(a, x, y, r, c, k): blob(a, x, y, r, c, k * .6)
R_ = lambda i, j=0: (sin(i * 127.1 + j * 311.7) * 43758.5453) % 1     # always the same chance
def shade(out, sil, body, k=1., contact=(1., 0.)):        # its shadow: thrown to the left over the ground, and close under it
    h, w = sil.shape; y, x = np.mgrid[0:h, 0:w].astype(np.float32); up = (body.gy - 4 - y) / .2; X = x + up * .46; Y = body.gy - up - body.lift * body.k
    s = cv2.remap(sil, X, Y, cv2.INTER_LINEAR, borderValue=0) * (up > -8); s = cv2.GaussianBlur(s, (0, 0), 2.6) * .42 * k
    e = np.exp(-(((x - CELL * K / 2 - contact[1]) / (62 * contact[0])) ** 2 + ((y - body.gy + 5) / 11) ** 2) ** 1.3) * .5 * k; m = np.maximum(s, e)[..., None]; out += m * np.float32([46, 10, 22, 1]); return out

# ---- the eight of them. p: where things are in the drawing
SHOT = {}
class Who: pass
def who(name, **q): w = Who(); w.__dict__.update(dict(h=186, eyes=[], foot=1040, n=40, m=50, feet=None, waist=560, piece=None, hair=[], gown=(1, 1.)), **q); w.name = name; SHOT[name] = w; return w
EYES = dict(
    tink=[((524, 242), (580, 255), 13, 14), ((606, 240), (645, 208), 17, 13)], belle=[((518, 254), (564, 263), 8, 18), ((592, 248), (645, 219), 9, 17)], tiana=[((509, 246), (556, 261), 16, 11), ((581, 240), (633, 208), 21, 18)],
    jasmine=[((540, 217), (581, 231), 13, 14), ((608, 225), (654, 196), 17, 15)], rapunzel=[((517, 203), (562, 217), 22, 15), ((586, 190), (643, 160), 20, 29)], ariel=[((438, 204), (493, 228), 21, 19), ((518, 203), (577, 170), 23, 31)],
    ella=[((518, 245), (564, 262), 15, 14), ((585, 234), (640, 211), 16, 25)], aurora=[((592, 247), (654, 256), 20, 12), ((679, 236), (708, 217), 19, 19)])
# side: head (poly, neck), hair [(poly, where it hangs, which way and how long, how much)], arm (poly, shoulder), piece (poly, where it is held), fx (where its light comes from), feet
P = {
 'belle-front': dict(head=(rect(420, 10, 770, 335), (610, 345)), hair=[(rect(395, 290, 515, 580), (500, 290), (0, 270), 16), (rect(715, 290, 850, 540), (720, 290), (30, 230), 15), (rect(380, 505, 545, 690), (550, 535), (-150, 120), 15)], arm=([(500, 350), (790, 340), (800, 560), (500, 560)], (620, 540)), fx=(690, 385), feet=rect(540, 940, 710, 1080)),
 'belle-back': dict(head=(rect(420, 10, 770, 300), (610, 330)), hair=[(rect(350, 270, 690, 590), (560, 270), (-30, 290), 15), (rect(380, 560, 540, 690), (560, 560), (-170, 110), 14)], arm=([(600, 350), (760, 350), (780, 560), (700, 560)], (690, 540)), fx=(735, 400), feet=rect(540, 950, 710, 1080)),
 'tiana-front': dict(head=(rect(440, 10, 740, 335), (620, 345)), hair=[(rect(470, 250, 530, 345), (510, 250), (0, 90), 7)], arm=([(370, 260), (470, 260), (490, 330), (560, 400), (560, 500), (430, 500), (370, 380)], (530, 430)), piece=([(385, 268), (470, 268), (474, 330), (466, 353), (415, 357), (385, 338)], (435, 350)), fx=(430, 300), feet=rect(540, 930, 720, 1080)),
 'tiana-back': dict(head=(rect(440, 10, 760, 325), (600, 340)), hair=[(rect(680, 200, 745, 350), (710, 210), (0, 130), 7)], arm=([(830, 260), (720, 270), (700, 360), (640, 410), (660, 510), (770, 500), (830, 380)], (680, 430)), piece=([(722, 280), (800, 280), (808, 330), (800, 352), (760, 362), (722, 356)], (765, 356)), fx=(765, 310), feet=rect(510, 930, 690, 1080)),
 'jasmine-front': dict(head=(rect(440, 10, 790, 300), (650, 335)), hair=[(rect(690, 270, 900, 700), (740, 260), (70, 400), 26)], arm=([(310, 230), (530, 230), (530, 330), (560, 390), (560, 500), (430, 500), (320, 380)], (560, 400)), piece=([(310, 235), (522, 235), (522, 300), (470, 322), (460, 346), (385, 346), (380, 322), (310, 322)], (425, 345)), fx=(512, 282), feet=rect(440, 930, 760, 1080), waist=620),
 'jasmine-back': dict(head=(rect(390, 10, 715, 300), (530, 335)), hair=[(rect(540, 280, 800, 725), (620, 280), (90, 400), 26)], arm=([(860, 230), (660, 230), (700, 400), (640, 440), (700, 480), (790, 400), (860, 340)], (670, 430)), piece=([(655, 240), (850, 240), (850, 290), (810, 325), (800, 346), (725, 346), (720, 322), (655, 322)], (765, 345)), fx=(838, 285), feet=rect(430, 940, 760, 1080), waist=620),
 'rapunzel-front': dict(head=(rect(440, 10, 745, 300), (600, 315)), hair=[(rect(665, 250, 950, 1060), (710, 240), (40, 800), 17)], arm=([(310, 230), (440, 230), (470, 320), (510, 340), (510, 430), (430, 440), (400, 380), (310, 480)], (520, 380)), piece=([(310, 272), (390, 258), (436, 283), (436, 490), (310, 490)], (385, 268)), fx=(376, 420), feet=rect(510, 920, 690, 1080)),
 'rapunzel-back': dict(head=(rect(410, 10, 745, 270), (590, 315)), hair=[(rect(520, 250, 930, 1060), (590, 240), (120, 800), 17)], arm=([(310, 240), (430, 240), (470, 320), (520, 340), (520, 430), (440, 440), (400, 380), (310, 490)], (510, 370)), piece=([(310, 285), (372, 275), (412, 285), (412, 490), (310, 490)], (365, 285)), fx=(355, 430), feet=rect(500, 950, 690, 1080)),
 'ariel-front': dict(head=(rect(360, 10, 700, 315), (540, 330)), hair=[(rect(640, 210, 830, 560), (650, 210), (80, 290), 20), (rect(280, 390, 420, 570), (400, 400), (-40, 150), 14)], arm=([(280, 200), (440, 200), (445, 360), (470, 500), (390, 500), (300, 380)], (460, 470)), fx=(425, 300), tail=((470, 890), 1), arm2=([(610, 440), (900, 440), (900, 625), (760, 628), (620, 590)], (640, 480))),
 'ariel-back': dict(head=(rect(470, 10, 860, 300), (650, 330)), hair=[(rect(390, 210, 560, 540), (540, 210), (-80, 290), 20)], arm=([(910, 200), (770, 200), (765, 360), (730, 500), (800, 510), (880, 380)], (740, 470)), fx=(850, 270), tail=((730, 890), -1), arm2=([(575, 440), (290, 440), (290, 620), (440, 628), (560, 590)], (545, 480))),
 'ella-front': dict(head=(rect(440, 10, 750, 325), (620, 340)), hair=[(rect(460, 210, 530, 350), (500, 220), (0, 110), 6)], arm=([(320, 230), (480, 230), (480, 330), (540, 400), (540, 490), (430, 490), (330, 370)], (520, 420)), piece=([(325, 232), (420, 232), (470, 295), (470, 322), (455, 344), (395, 346), (340, 342), (325, 300)], (405, 343)), fx=(370, 262), feet=rect(510, 940, 700, 1080)),
 'ella-back': dict(head=(rect(430, 10, 755, 320), (590, 335)), hair=[(rect(680, 210, 745, 350), (710, 215), (0, 110), 6)], arm=([(860, 230), (720, 230), (730, 330), (650, 400), (650, 490), (760, 490), (860, 380)], (670, 420)), piece=([(720, 290), (770, 232), (850, 232), (850, 300), (832, 342), (770, 346), (720, 344)], (785, 345)), fx=(818, 262), feet=rect(510, 940, 690, 1080)),
 'aurora-front': dict(head=(rect(430, 10, 760, 325), (640, 345)), hair=[(rect(360, 250, 520, 570), (480, 250), (-30, 300), 19), (rect(745, 360, 830, 520), (745, 370), (30, 120), 11)], arm=([(600, 350), (760, 350), (760, 560), (600, 560)], (660, 560)), fx=(703, 390), feet=rect(540, 950, 700, 1080)),
 'aurora-back': dict(head=(rect(420, 10, 760, 300), (620, 335)), hair=[(rect(350, 230, 640, 610), (540, 230), (-40, 340), 18)], arm=([(620, 440), (770, 440), (770, 570), (640, 570)], (690, 430)), fx=(745, 470), feet=rect(540, 970, 700, 1080)),
 'tink-front': dict(head=(rect(430, 10, 710, 320), (620, 335)), hair=[(rect(475, 230, 545, 350), (510, 240), (0, 90), 8), (rect(635, 260, 690, 350), (665, 260), (0, 80), 7)], arm=([(330, 230), (450, 230), (470, 330), (540, 390), (530, 460), (430, 460), (330, 350)], (540, 390)), fx=(400, 300),
   wings=[(rect(220, 180, 530, 400), (530, 400)), (rect(220, 401, 560, 530), (560, 420)), (rect(690, 140, 980, 400), (670, 400)), (rect(725, 401, 920, 530), (680, 410))], legs=([(420, 690), (700, 690), (680, 800), (560, 1080), (400, 1080)], (610, 650))),
 'tink-back': dict(head=(rect(480, 10, 760, 290), (600, 330)), hair=[(rect(500, 230, 555, 350), (525, 240), (0, 90), 8), (rect(680, 230, 745, 350), (705, 240), (0, 90), 8)], arm=None, fx=(790, 300),
   wings=[(rect(220, 140, 590, 400), (590, 400)), (rect(280, 401, 570, 520), (580, 410)), (rect(640, 170, 980, 400), (620, 400)), (rect(640, 401, 960, 520), (630, 410))], legs=([(500, 690), (800, 690), (820, 1080), (660, 1080)], (600, 650))),
}
# the cloth: y from where to where, folds (how many in sight), how far it swings, folds, puffs out and lifts at the hem, how much light it catches; not: the hair that hangs over it
CLOTH = {n: dict(dict(y=(560, 1000), folds=3.6, swing=17, fold=13, puff=9, lift=15, light=.11), **q) for n, q in dict(
    tink=dict(y=(520, 720), folds=4.4, swing=9, fold=9, puff=7, lift=11, light=.08), belle={}, tiana=dict(folds=3.2, fold=11), jasmine=dict(y=(560, 960), swing=9, fold=9, puff=11, lift=5, light=.10),
    rapunzel=dict(**{'not': [0]}), ariel=dict(y=(640, 1040), swing=0, fold=0, puff=0, lift=0, light=.0), ella={}, aurora=dict(folds=3.3)).items()}
class Figure:
    def __init__(s, name, side):
        s.name, s.side = name, side; s.p = p = dict(waist=560, feet=None, piece=None, tail=None, arm2=None, wings=[], legs=None); p.update(P[f'{name}-{side}']); full = load(f'{name}-{side}')
        s.eyes = EYES[name] if side == 'front' else []; s.way = 1 if side == 'front' else -1
        s.thing = None
        if p['piece']:                                    # what it holds, cut out of the drawing
            m = cv2.GaussianBlur(cv2.fillPoly(np.zeros(full.shape[:2], np.float32), [np.int32(p['piece'][0])], 1), (0, 0), 1)[..., None]; hand = m
            s.thing = half(full * hand); full = full * (1 - hand)
        s.art = [half(blink(full, s.eyes, k)) if k else half(full) for k in (0, .55, 1)] if s.eyes else [half(full)]
        s.M = dict(head=mask(p['head'][0], 26), hair=[mask(h[0], 20) for h in p['hair']], arm=mask(p['arm'][0], 16) if p['arm'] else None, arm2=mask(p['arm2'][0], 16) if p['arm2'] else None, feet=mask(p['feet'], 10) if p['feet'] else 0, wings=[mask(w[0], 14, [(p['arm'][0], 9)] if p['arm'] and i < 2 else []) for i, w in enumerate(p['wings'])], legs=mask(p['legs'][0], 24) if p['legs'] else None)
        w = np.clip((YY - p['waist']) / (1000 - p['waist']), 0, 1.1); s.M['gown'] = w ** 1.35 * (1 - s.M['feet'])
        s.cloth(name, side)
    def cloth(s, name, side):                             # where the cloth is, how far down, and how far round: folds run round it as round a cone
        c = CLOTH[name]; al = s.art[0][..., 3]; n = AH; mid, wide = np.full(n, 600., np.float32), np.full(n, 200., np.float32); top, end = c['y']
        for y in range(top // 2, min(n, end // 2 + 20)):
            on = np.nonzero(al[y] > .5)[0]
            if len(on): mid[y], wide[y] = on[0] + on[-1], max(60, on[-1] - on[0])
        mid, wide = (np.convolve(np.pad(z, 30, 'edge'), np.ones(61) / 61, 'same')[30:-30] for z in (mid, wide))
        v = np.clip((YY - top) / (end - top), 0, 1); u = np.clip((XX - mid[:, None]) / wide[:, None], -1, 1); m = v ** 1.2
        if s.M['legs'] is not None: m = m * np.clip((end + 60 - YY) / 90, 0, 1)
        else: m = m * (1 - s.M['feet'])
        for h in c.get('not', []): m = m * (1 - mask(s.p['hair'][h][0], 26))
        s.C = dict(c, v=v, u=u, th=np.arcsin(u * .96), m=m)
    def flow(s, b, ph, k):                                # a breath of air: folds that wander round, a hem that lifts and sinks, and a swing that comes down late
        c, v, th = s.C, s.C['v'], s.C['th']; m = c['m'] * k; w = np.sin(c['folds'] * th - ph + 1.3 * v); w2 = np.sin((c['folds'] + 1.6) * th + 2 * ph + 2.1 * v + 1)
        b.dx += m * (c['swing'] * (np.sin(ph - 1.9 * v) + .22 * np.sin(2 * ph - 2.6 * v + .7)) + c['fold'] * np.cos(th) * (w + .3 * w2) + c['puff'] * s.C['u'] * np.sin(ph - 2.6 * v + 1.2))
        b.dy -= m * c['lift'] * (.5 + .5 * np.sin(c['folds'] * th - ph + 1.3 * v + .9) + .2 * w2)
    def lit(s, art, ph, k):                               # the folds catch the light as they pass
        c = s.C; l = c['m'] * min(k, 1.3) * c['light'] * np.cos(c['folds'] * c['th'] - ph + 1.3 * c['v']); o = art.copy(); o[..., :3] = np.minimum(o[..., :3] * (1 + l[..., None]), 255 * o[..., 3:]); return o
    def bend(s, ph, head=0., arm=0., gown=0., hair=1., swell=0., wing=0., legs=0., tail=0., nod=0., arm2=0., gownph=None, breathe=0., flow=1., flowph=None):
        b, p, M = Bend(), s.p, s.M; s.fph = ph if flowph is None else flowph; s.flow(b, s.fph, flow)
        for h, m in zip(p['hair'], M['hair']): b.sway(m, h[1], h[2], h[3] * hair, ph, up=.25)
        if M['arm2'] is not None: b.turn(M['arm2'], p['arm2'][1], arm2)
        if M['arm'] is not None: b.turn(M['arm'], p['arm'][1], arm * s.way)
        for i, (w, m) in enumerate(zip(p['wings'], M['wings'])): b.turn(m, w[1], (wing * (5 if i % 2 == 0 else 3.4)) * (1 if i < 2 else -1), sx=1 - .07 * abs(wing))
        b.turn(M['head'], p['head'][1], head * s.way, dy=nod)
        if M['legs'] is not None: b.turn(M['legs'], p['legs'][1], legs * s.way)
        if p['tail']: s.fin(b, tail)
        else:
            g = M['gown'] * (0 if M['legs'] is not None else 1); d = gown * np.sin((ph if gownph is None else gownph) - 1.5 * g - .5 * s.way * (XX - 600) / 300); b.dx += g * d; b.dx += g * (XX - 600) * swell; b.dy -= g * np.abs(XX - 600) * swell * .35
        if breathe: w = np.clip((620 - YY) / 400, 0, 1); b.dy -= w * breathe * 9
        return b
    def fin(s, b, t):                                     # Ariel: her tail's end swings up and down, on a curl
        (cx, cy), way = s.p['tail']; d = np.clip(((XX - cx) * way) / 330, 0, 1.3) * np.clip((YY - 560) / 90, 0, 1); a = t * d ** 1.2 * way * pi / 180; x, y = XX + b.dx - cx, YY + b.dy - cy
        b.dx += x * np.cos(a) - y * np.sin(a) - x; b.dy += x * np.sin(a) + y * np.cos(a) - y
        k = d ** 1.5 * 13; b.dy += k * np.sin(3.4 * d - s.fph + .006 * (YY - cy)); b.dx += k * .5 * np.sin(2.6 * d - s.fph + .009 * (YY - cy) + 1)
    def held(s, arm, own=0., up=0., dx=0., sx=1., sy=1.):  # what it holds goes along with the arm
        b = Bend(); one = np.ones((AH, AW), np.float32); b.turn(one, s.p['piece'][1], own, dx=dx, dy=-up, sx=sx, sy=sy); b.turn(one, s.p['arm'][1], arm * s.way); return b
    def lids(s, f, at):                                   # shut at these frames
        if not s.eyes: return s.art[0]
        d = min(abs(f - q) for q in at); return s.art[2 if d == 0 else 1 if d == 1 else 0]

def scene(F, f, n, show):                                 # one moment: behind, the toy, before it
    N, name, side, way = f / n, F.name, F.side, F.way; ph = 2 * pi * N; tall = show; S = sin; H = 206; a = np.zeros((int(CELL * (1.25 if tall else 1)) * K, CELL * K, 4), np.float32); front = a.copy(); q = dict(head=2.2 * S(ph), gown=7, breathe=S(ph) * .6); lift = dx = lean = sq = 0.; thing = None; shadow = 1.; post = []; lids = [int(n * .62)] if not show else [4, int(n * .9)]
    T = lambda *k: told(k, f)
    def rise(k, size, spread, hi, c, at, fall=False, r0=5): # sparks that keep coming from a point
        for i in range(k):
            t = (N + i / k + R_(i) * .05) % 1; x, y = at; yield i, x + (R_(i, 1) - .5) * 2 * spread * (.35 + t) + 9 * S(t * 7 + i), y - hi * t * (.6 + .6 * R_(i, 2)) if not fall else y + hi * t * t, r0 + size * R_(i, 3), S(pi * min(1, t * 1.02)) ** .8
    if name == 'tink':
        H = 190; flap = S(ph * (5 if not show else 7)); lift = 62 + 15 * S(ph); q.update(wing=flap, legs=2.6 * S(ph - .6), gown=0, hair=1); arm = 3 * S(ph)
        if show: up = T((0, 0), (7, -26), (20, 150), (28, 158), (40, 0), (50, 0)); lift += up; dx = T((0, 0), (8, 14), (17, -70), (27, 60), (38, 0), (50, 0)) * way; lean = T((0, 0), (8, .05), (15, -.12), (24, .12), (34, -.05), (42, 0), (50, 0)) * way; arm = T((0, 0), (8, -7), (20, 9), (30, 7), (42, 0), (50, 0)); q.update(legs=T((0, 0), (8, -6), (20, 11), (30, -4), (42, 2), (50, 0)), head=T((0, 0), (10, -4), (24, 7), (38, 0), (50, 0)), hair=1.7)
        q['arm'] = arm; shadow = .8 - max(0, lift - 62) / 420
    elif name == 'belle':
        q.update(head=2.6 * S(ph) + 1, arm=1.1 * S(ph - .5)); 
        if show: lift = T((0, 0), (8, -6), (20, 26), (36, 22), (46, 0), (50, 0)); q.update(head=T((0, 0), (10, 5), (24, -7), (36, -5), (46, 0), (50, 0)), arm=T((0, 0), (10, 2), (20, -6), (36, -5), (46, 0), (50, 0)), gown=13, hair=1.6, swell=T((0, 0), (10, -.02), (22, .05), (38, .03), (48, 0), (50, 0)))
    elif name == 'tiana':
        arm = 2.5 * S(ph); q.update(arm=arm, head=2.4 * S(ph - .4)); croak = max(0, S(ph * 2)) ** 3; kw = dict(own=2 * S(ph), sx=1 + .05 * croak, sy=1 - .05 * croak)
        if show:
            up = T((0, 0), (7, 0), (8, 6)); t = (f - 9) / 20; up = 4 * t * (1 - t) * 265 if 0 < t < 1 else 0; t2 = (f - 31) / 9; up = 4 * t2 * (1 - t2) * 46 if 0 < t2 < 1 else up; sq_ = T((0, 0), (7, .26), (9, -.16), (18, 0), (28, -.1), (30, .24), (33, -.08), (36, 0), (40, .14), (44, 0), (50, 0)); arm = T((0, 0), (7, -8), (10, 9), (18, 3), (27, 5), (31, -7), (36, 2), (42, 0), (50, 0))
            q.update(arm=arm, head=T((0, 0), (8, 3), (17, 9), (24, 8), (32, -2), (42, 0), (50, 0)), gown=10); kw = dict(up=up, sx=1 + sq_ * .8, sy=1 - sq_, own=T((0, 0), (10, -10), (19, 0), (28, 12), (32, 0), (50, 0)) * way)
        thing = (arm, kw)
    elif name == 'jasmine':
        arm = 2.4 * S(ph); q.update(arm=arm, head=2.4 * S(ph - .4), gown=5); kw = dict(own=2.5 * S(ph - .8))
        if show: arm = T((0, 0), (8, -5), (18, 11), (38, 9), (47, 0), (50, 0)); q.update(arm=arm, head=T((0, 0), (10, -3), (20, 5), (38, 4), (47, 0), (50, 0)), gown=9, hair=1.5); lift = T((0, 0), (8, -5), (18, 16), (38, 12), (47, 0), (50, 0)); kw = dict(own=T((0, 0), (9, 12), (16, -9), (24, -5), (38, -6), (47, 0), (50, 0)) * way)
        thing = (arm, kw)
    elif name == 'rapunzel':
        arm = 2. * S(ph); q.update(arm=arm, head=2.4 * S(ph - .4)); kw = dict(own=6.5 * S(ph - 1.1))
        if show: arm = T((0, 0), (8, -5), (20, 13), (38, 11), (47, 0), (50, 0)); q.update(arm=arm, head=T((0, 0), (10, 2), (22, -7), (38, -5), (47, 0), (50, 0)), gown=11, hair=1.5); lift = T((0, 0), (20, 14), (38, 12), (47, 0), (50, 0)); kw = dict(own=T((0, 0), (8, 9), (17, -12), (25, 8), (33, -5), (41, 4), (47, 0), (50, 0)) - arm)
        thing = (arm, kw)
    elif name == 'ariel':
        H = 192; lift = 22 + 10 * S(ph); q.update(gown=0, tail=7.5 * S(ph - .7), arm=2.5 * S(ph), arm2=3 * S(ph - .9) * way, hair=1.2); lean = .018 * S(ph) * way; shadow = .85
        if show: up = T((0, 0), (8, -24), (21, 190), (26, 192), (37, -10), (42, 6), (48, 0), (50, 0)); lift = 22 + up; sq = T((0, 0), (8, .07), (14, -.06), (24, 0), (34, -.05), (38, .07), (43, 0), (50, 0)); lean = T((0, 0), (8, .05), (18, -.13), (29, .12), (38, .02), (44, 0), (50, 0)) * way; q.update(tail=T((0, 0), (8, -13), (16, 15), (24, -10), (31, 12), (38, -8), (45, 3), (50, 0)), arm=T((0, 0), (8, -6), (20, 9), (34, -5), (44, 0), (50, 0)), arm2=T((0, 0), (8, 3), (18, -5), (30, 3), (42, 0), (50, 0)) * way, head=T((0, 0), (10, -4), (22, 5), (36, -3), (46, 0), (50, 0)), hair=2.1); shadow = .85 - max(0, up) / 420
    elif name == 'ella':
        arm = 2.4 * S(ph); q.update(arm=arm, head=2.4 * S(ph - .4)); kw = dict(own=2 * S(ph - .7))
        if show: arm = T((0, 0), (8, -6), (24, 13), (38, 10), (47, 0), (50, 0)); q.update(arm=arm, head=T((0, 0), (10, -3), (24, 7), (38, 5), (47, 0), (50, 0)), gown=14, swell=T((0, 0), (8, -.03), (24, .055), (38, .03), (47, 0), (50, 0)), hair=1.5); lift = T((0, 0), (8, -6), (24, 40), (36, 34), (46, 0), (50, 0)); kw = dict(own=T((0, 0), (9, 7), (24, -7), (38, -4), (47, 0), (50, 0)) * way)
        thing = (arm, kw)
    elif name == 'aurora':
        q.update(head=-2.4 * S(ph) * way * way, arm=1.3 * S(ph - .6))
        if show: sq = T((0, 0), (11, .065), (16, .06), (26, -.015), (34, 0), (50, 0)); q.update(head=T((0, 0), (11, 7), (16, 7), (27, -5), (38, -3), (47, 0), (50, 0)), nod=T((0, 0), (11, 9), (16, 9), (26, 0), (50, 0)), arm=T((0, 0), (11, 3), (24, -5), (38, -4), (47, 0), (50, 0)), gown=12, swell=T((0, 0), (11, .06), (17, .055), (28, .01), (40, .02), (50, 0)), hair=1.6); lift = T((0, 0), (16, 0), (27, 16), (38, 12), (47, 0), (50, 0))
    fph, fk = (ph * 2, T((0, 1), (12, 1.55), (34, 1.55), (50, 1))) if show else (ph, 1.); q.update(flow=fk, flowph=fph); q['gown'] = q.get('gown', 7) * .6 if not show else 4.2 + (q.get('gown', 7) - 4.2) * ease(min(f, 50 - f) / 10)
    if name in ('tink', 'ariel'): q['gown'] = 0
    body = Body(tall, H, lift, dx, lean, sq); bend = F.bend(ph, **q); toy = drawn(F.lit(F.lids(f, lids), fph, fk), bend, body); px = lambda p: body.to(bend.to(p)); u = body.k / K * 1000 / 186  # (about 1)
    hold = None
    if thing: hb = F.held(thing[0], **thing[1]); hold = drawn(F.thing, hb, body); hx = lambda p: body.to(hb.to(p))
    sil = toy[..., 3] if hold is None else np.maximum(toy[..., 3], hold[..., 3]); shade(a, sil, body, shadow, (.62 if name in ('tink', 'ariel') else .95 if name != 'jasmine' else .8, 0))
    fx = px(F.p['fx']) if not thing else hx(F.p['fx']); CX = CELL * K / 2; gy = body.gy
    # behind it, and in front
    def both(z): return front if z > 0 else a
    if name == 'tink':
        for i, x, y, r, k in rise(11, 11, 34, 84, GOLD, fx): star(front, x, y - 6, r + 5, k)
        for i in range(9): t = (N + i / 9) % 1; x, y = px((500 + 200 * R_(i, 5), 640)); star(front if i % 2 else a, x + 8 * S(t * 6 + i), y + 30 + (gy - y - 20) * t, 5 + 5 * R_(i, 6), .8 * S(pi * t))
        if show:
            for i in range(46):                           # the dust that is left along the way
                b = 5 + i * .72; g = f - b
                if 0 < g < 15: L = told([(0, 0), (7, -26), (20, 150), (28, 158), (40, 0), (50, 0)], b) + 70; D = told([(0, 0), (8, 14), (17, -70), (27, 60), (38, 0), (50, 0)], b) * way; star(front if i % 3 else a, CX + (D + (R_(i) - .5) * 210) * body.k, gy - (L + 260 + 300 * (R_(i, 1) - .5)) * body.k + g * g * .42, 7 + 11 * R_(i, 2), S(pi * g / 15))
            k = T((0, 0), (16, 0), (21, 1), (27, .6), (34, 0), (50, 0)); glow(front, fx[0], fx[1] - 8, 30, GOLD, k); star(front, fx[0], fx[1] - 10, 44 * k + 1, k)
    if name == 'belle':
        for i, x, y, r, k in rise(6, 7, 16, 62, GOLD, (fx[0], fx[1] - 4)): star(front, x, y, r + 4, k * .9)
        if show:
            k = T((0, 0), (8, 0), (18, 1), (36, .8), (46, 0), (50, 0)); glow(front, fx[0], fx[1] - 4, 26, GOLD, k * .8)
            for i in range(26):                           # what the story is about comes out of the book: stars and rose petals, in a wide curl
                b = 9 + i * .95; g = (f - b) / 17
                if 0 < g < 1: w = g * 5.2 + i * .5; x, y = fx[0] + 20 * g + S(w) * (8 + 40 * g), fx[1] - 205 * g ** .9 + 8 * cos(w); d = front if x > fx[0] - 6 else a; (petal(d, x, y, 9 + 3 * R_(i), w * 1.3, .5 + .5 * abs(cos(w * 1.4)), min(1, 4 * g, 4 * (1 - g)), (92, 74, 226)) if i % 3 == 0 else star(d, x, y, 9 + 11 * R_(i, 1), min(1, 4 * g, 3 * (1 - g))))
    if name == 'tiana':
        if show:
            for i in range(14):
                g = (f - 9 - i * .28) / 13
                if 0 < g < 1: w = R_(i) * 2 * pi; star(front, px(F.p['piece'][1])[0] + cos(w) * (14 + 50 * g), px(F.p['piece'][1])[1] - 14 - 30 * g + S(w) * (8 + 30 * g) + 26 * g * g, 6 + 6 * R_(i, 1), S(pi * g) * .9, (150, 250, 205))
            for i in range(9):                            # the water lily's petals
                g = (f - 30 - i * .35) / 15
                if 0 < g < 1: w = R_(i, 4) * 2 * pi; h0 = px(F.p['piece'][1]); petal(a, h0[0] + cos(w) * (18 + 62 * g), h0[1] - (60 + 90 * R_(i, 6)) * g * (1 - g) * 1.8 + 70 * g * g - 10, 5.5 + 2 * R_(i, 5), w + g * 3, .55 + .4 * abs(S(g * 7 + i)), min(1, 6 * g, 3 * (1 - g)), (196, 178, 250) if i % 2 else (215, 232, 250))
        else:
            for i, x, y, r, k in rise(5, 6, 24, 56, GOLD, (fx[0], fx[1] - 22)): star(front, x, y, r + 4, k * .85, (130, 250, 200))
    if name == 'jasmine':
        TEAL = [(214, 196, 60), (236, 222, 120), (226, 150, 120), (232, 120, 176)]
        k = .8 if not show else T((0, .8), (9, .8), (18, 1), (50, .8)); glint = max(0, S(ph * 2 + .6)) ** 5; 
        if show:
            for i in range(64):                           # the smoke of the genie: a ribbon that winds up out of the spout
                b = 9 + i * .42; g = (f - b) / 20
                if 0 < g < 1: w = g * 6.9; x, y = fx[0] - way * (46 * g + S(w * .95) * 34 * g ** .7), fx[1] - 205 * g ** .92; blob(front if cos(w * .9) > -.3 else a, x, y, (4 + 15 * g) * (1.1 - .25 * R_(i)), TEAL[i % 4] if i % 4 < 3 or g > .3 else TEAL[1], .6 * min(1, 12 * g, 2.6 * (1 - g)))
            for i in range(16):
                b = 13 + i * 1.5; g = (f - b) / 15
                if 0 < g < 1: w = g * 6.9; star(front, fx[0] - way * (46 * g + S(w * .95) * 36 * g) + (R_(i, 1) - .5) * 44, fx[1] - 200 * g, 8 + 11 * R_(i, 2), S(pi * g), GOLD if i % 2 else (246, 240, 170))
        else:
            for i in range(20): t = (N + i / 20) % 1; w = t * 5.5; blob(front, fx[0] - way * (12 * t + S(w) * 11 * t), fx[1] - 72 * t, 3 + 8 * t, TEAL[i % 3], .42 * min(1, 5 * t, 1.7 * (1 - t)))
        g0 = hx(((425 if side == 'front' else 765), 290)); post.append(lambda c: star(c, g0[0] - 10 * way, g0[1] - 6, 20 * glint + .1, glint))
    if name == 'rapunzel':
        g0 = hx(F.p['fx']); k = .62 + .2 * S(ph * 2) + .1 * S(ph * 5) + (T((0, 0), (16, .35), (38, .3), (48, 0), (50, 0)) if show else 0); post.append(lambda c: (glow(c, g0[0], g0[1] - 4, 34, (70, 180, 255), k * .55), blob(c, g0[0], g0[1] - 2, 13, (190, 240, 255), k * .5)))
        if show:
            for i in range(11):                           # the night of the lights
                b = 3 + i * 2.3; g = (f - b) / 24
                if 0 < g < 1: s_ = [-1, 1, -.45, .7, -.8, .3, 1.05, -.2, .55, -1.05, .05][i]; x = CX + s_ * 92 + 11 * S(g * 5 + i); y = gy - 30 - 318 * g ** 1.1; lantern(a if i % 3 else front, x, y, (11 if i % 3 else 14) * (1 - .15 * g), min(1, 5 * g, 6 * (1 - g)), .12 * S(g * 6 + i))
        else:
            for i, x, y, r, k2 in rise(5, 5, 20, 50, GOLD, (g0[0], g0[1] - 26)): star(front, x, y, r + 4, k2 * .85)
    if name == 'ariel':
        for i, x, y, r, k in rise(7, 8, 30, 92, WHITE, fx, r0=4): bubble(front if i % 2 else a, x - 4 * way, y - 6, r * (1 if i % 3 else 1.25), min(1, k * 1.3))
        if show:
            for s_, at, pw in ((1, 9, 1.), (2, 36, 1.2)):  # out of the water and in again
                for i in range(34):
                    g = (f - at - R_(i, s_) * 3.5) / 13
                    if 0 < g < 1: w = (R_(i, s_ + 2) - .5) * 2; vx = w * 96 * pw; y = gy - 8 - (90 + 420 * R_(i, s_ + 3) ** 1.3) * pw * g * (1 - g) * (1 - .5 * abs(w)) * 1.5 + 6 * S(i); drop(front if i % 3 else a, CX + vx * g + w * 34, y, 4.5 + 5 * R_(i, s_ + 4), min(1, 3 * (1 - g)), -.5 * w * (1 - 2 * g))
                g = (f - at) / 11
                if 0 < g < 1: e = np.zeros(a.shape[:2], np.float32); cv2.ellipse(e, (int(CX), int(gy - 6)), (int(40 + 84 * g), int(9 + 17 * g)), 0, 0, 360, 1, int(7 * (1 - g)) + 1, cv2.LINE_AA); e = (cv2.GaussianBlur(e, (0, 0), 1.4) * (1 - g) * .85)[..., None]; a *= 1 - e; a += e * np.float32([250, 232, 190, 1])
    if name == 'ella':
        g0 = hx(F.p['fx']); tw = max(0, S(ph * 2 - .5)) ** 3; big = T((0, 0), (20, 0), (27, 1), (36, .5), (44, 0), (50, 0)) if show else 0; post.append(lambda c: (glow(c, g0[0], g0[1], 30, (255, 226, 190), .25 + .6 * big), star(c, g0[0], g0[1], 18 + 10 * tw + 34 * big, .55 + .45 * max(tw, big), (255, 236, 214))))
        if show:
            for i in range(70):                           # the good fairy's magic winds up round her
                b = 5 + i * .36; g = (f - b) / 9
                if 0 < g < 1: t = i / 70; w = t * 2 * pi * 2.3 + .4; rad = (108 - 58 * t) * (1 + .12 * g); d = both(S(w)); star(d, CX + cos(w) * rad * way, gy - 14 - 196 * t - lift * body.k * t + S(w) * rad * .2 + 7 * g, (8 + 10 * R_(i)) * (1 + .25 * S(w)), S(pi * g ** .7), (255, 222, 170) if i % 3 else WHITE)
        else:
            for i in range(7): t = (N + i / 7) % 1; x = CX + (R_(i, 7) - .5) * 175; star(front, x, gy - 20 - 62 * R_(i, 8) - 10 * t, 6 + 6 * R_(i, 9), .85 * S(pi * t) ** 2, (255, 232, 200))
    if name == 'aurora':
        rose = [(120, 78, 232), (150, 110, 244), (100, 60, 214)]
        if show:
            k = T((0, 0), (14, 0), (23, 1), (36, .6), (46, 0), (50, 0)); glow(front, fx[0], fx[1], 26, (190, 150, 255), k * .6)
            for i in range(40):                           # rose petals, up round her and down again
                b = 9 + R_(i) * 17; g = (f - b) / 22
                if 0 < g < 1: w = R_(i, 1) * 2 * pi + g * 3.6; rad = 20 + (62 + 48 * R_(i, 5)) * ease(g * 1.5); d = both(S(w)); petal(d, CX + cos(w) * rad, gy - 20 - (110 + 330 * R_(i, 2)) * (1.9 * g - 1.75 * g * g) + S(w) * 16, 8.5 + 4 * R_(i, 3), w * 1.5 + i, .45 + .55 * abs(S(g * 9 + i)), min(1, 5 * g, 4 * (1 - g)), rose[i % 3])
            post.append(lambda c: star(c, *px((642 if side == 'front' else 612, 72)), 34 * k + .1, k, (226, 214, 255)))
        else:
            for i in range(5): t = (N + i / 5) % 1; x, y = fx[0] + way * 6 + 22 * S(t * 5 + i * 2) + (R_(i) - .5) * 40, fx[1] + 4 + (gy - fx[1] - 18) * t; petal(front, x, y, 7 + 3 * R_(i, 1), t * 5 + i, .5 + .5 * abs(cos(t * 8 + i)), min(1, 6 * t, 5 * (1 - t)), rose[i % 3])
            tw = max(0, S(ph * 2)) ** 5; post.append(lambda c: star(c, *px((642 if side == 'front' else 612, 72)), 20 * tw + .1, tw, (226, 214, 255)))
    over(a, toy)
    if hold is not None: over(a, hold)
    for p in post: p(a)
    over(a, front); a = np.clip(a, 0, [255, 255, 255, 1]); s = cv2.resize(a, (CELL, a.shape[0] // K), interpolation=cv2.INTER_AREA); al = s[..., 3:]
    solid = cv2.resize(np.maximum(sil, 0), (CELL, a.shape[0] // K), interpolation=cv2.INTER_AREA)
    return np.dstack([np.clip(s[..., :3] / np.maximum(al, 1e-3), 0, 255), al * 255]).astype(np.uint8), solid
def badge(sil, tall):                                     # the nearest place to its left shoulder that is clear of it whatever it does (in the board's measure, as js/looks.js wants it)
    m = (sil > .35).astype(np.uint8); top = 64 if tall else 0; u = 220 / 256; best = None; r = 28.5 / u - 5; pad = cv2.copyMakeBorder(m, 60, 60, 60, 60, cv2.BORDER_CONSTANT); d = cv2.distanceTransform(1 - pad, cv2.DIST_L2, 5)
    for by in range(-176, -96, 2):
        for ox in range(-112, -36, 2):
            f = (28.5 - 22.75) / np.hypot(ox, by + 80); x, y = ox + ox * f, by + (by + 80) * f; cx, cy = x / u + 128, (y + 186) / u + top
            if d[int(np.clip(cy + 60, 0, d.shape[0] - 1)), int(np.clip(cx + 60, 0, d.shape[1] - 1))] >= r:
                s = np.hypot(ox + 52, (by + 142) * 1.1)
                if best is None or s < best[0]: best = (s, ox, by)
    return best and [int(best[1]), int(best[2])]
def make(q):
    name, side, show, out = q; F = Figure(name, side); n = 50 if show else 40; fs, sil = [], 0
    for f in range(n): i, s = scene(F, f, n, show); fs.append(i); sil = np.maximum(sil, s)
    file = f"{out}/{name}{'-b' if show else ''}{'-back' if side == 'back' else ''}-anim.webp"; Image.fromarray(cv2.cvtColor(np.hstack(fs), cv2.COLOR_BGRA2RGBA)).save(file, quality=74, alpha_quality=75, method=6)
    if not show and side == 'front': cv2.imwrite(f'{out}/{name}.webp', fs[0], [cv2.IMWRITE_WEBP_QUALITY, 88])
    return name, side, show, n, badge(sil, show), os.path.getsize(file) // 1024
CARD = dict(tink=(232, 30, 968, 790), belle=(300, 30, 900, 720), tiana=(290, 30, 890, 720), jasmine=(320, 30, 920, 760), rapunzel=(290, 30, 890, 720), ariel=(270, 30, 930, 760), ella=(290, 30, 890, 720), aurora=(330, 30, 930, 720))
def card(name):
    i = cv2.imread(f'{HERE}/cast/{name}-front.webp', -1).astype(np.float32); x0, y0, x1, y1 = CARD[name]; i[..., :3] *= i[..., 3:] / 255; i = i[y0:y1, x0:x1]; k = 420 / (y1 - y0); i = cv2.resize(i, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    a = i[..., 3:]; cv2.imwrite(f'{ROOT}/assets/cards/{name}.webp', np.dstack([np.clip(i[..., :3] / np.maximum(a, 1) * 255, 0, 255), a]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 92])
if __name__ == '__main__':
    if 'cards' in sys.argv: [card(n) for n in EYES]; sys.exit()     # (then toon.py 1 for the painted ones)
    out = next((x[4:] for x in sys.argv if x.startswith('out=')), f'{ROOT}/assets/troops/princess2'); os.makedirs(out, exist_ok=True); names = [x for x in sys.argv[1:] if x in EYES] or list(EYES)
    jobs = [(n, s, b, out) for n in names for s in ('front', 'back') for b in (False, True) if f"--{'back' if s == 'front' else 'front'}" not in sys.argv and not (b and '--idle' in sys.argv) and not (not b and '--act' in sys.argv)]
    with ProcessPoolExecutor(4) as p:
        for r in p.map(make, jobs): print(*r, flush=True)
