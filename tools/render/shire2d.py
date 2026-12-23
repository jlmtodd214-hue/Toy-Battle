"""Life on the 2D Shire board: python3 tools/render/shire2d.py [preview dir]
From the finished boards it makes, as hills2d-*.webp: fall and glint (falling water, repeat downwards), ripple (the pool, repeats
sideways), falls (what stands round the water, with the water cut out and the painted wheel's hub and spokes gone), bits (the turning
wheel, the beam and water before it, the ground behind the two painted flags, a butterfly's wing in three colours) and flags (one
ripple, 24 frames; red above blue). Places are in renderShire, js/board.js."""
import sys, cv2, numpy as np
from PIL import Image
PREVIEW = sys.argv[1] if len(sys.argv) > 1 else ''; rng = np.random.default_rng(8); blur = lambda a, s, t=0: cv2.GaussianBlur(a, (0, 0), s, sigmaY=t or s)
def save(n, bgra, q=88): Image.fromarray(np.where(bgra[..., 3:] > .5, bgra, 0)[..., [2, 1, 0, 3]].clip(0, 255).astype(np.uint8)).save(f'assets/boards/hills2d-{n}.webp', quality=q, alpha_quality=88, method=6)
def full(v):
    a, t = [cv2.imread(f'assets/boards/hills2d-{v}{x}.webp', -1).astype(np.float32) for x in ('', '-top')]; o = np.zeros((1800, 1600, 3), np.float32); o[200:] = a[..., :3]; t = t[300:]; k = t[..., 3:] / 255; o[:240] = o[:240] * (1 - k) + t[..., :3] * k
    return o.clip(0, 255).astype(np.uint8)
pic = full('r'); at = lambda x, y, w, h: pic[y + 200:y + 200 + h, x:x + w].copy()
def poly(pts, x, y, w, h, s=1.): m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32((np.float32(pts) - [x, y]) * 16)], 255, cv2.LINE_AA, 4); return blur(m.astype(np.float32) / 255, s)
def wrap(h, w, sx, sy): n = np.tile(rng.random((h, w), dtype=np.float32), (3, 3)); n = blur(n, sx, sy)[h:2 * h, w:2 * w]; return (n - n.mean()) / n.std()
# --- the fall and the pool ---
X, Y, BW, BH = 60, 0, 250, 205; box = at(X, Y, BW, BH); hsv = cv2.cvtColor(box, cv2.COLOR_BGR2HSV); blue = (((hsv[..., 0] > 86) & (hsv[..., 0] < 125) & (hsv[..., 2] > 110)) | ((hsv[..., 2] > 205) & (hsv[..., 1] < 90))).astype(np.uint8); blue = cv2.morphologyEx(blue, cv2.MORPH_CLOSE, np.ones((7, 7)))
fall = poly([(124,13),(150,12),(172,19),(177,45),(181,80),(186,115),(190,137),(112,140),(109,110),(110,76),(121,62),(129,46),(123,28)], X, Y, BW, BH, 1.2) * blur(blue.astype(np.float32), .8) * np.clip((139 - np.arange(BH)) / 20, 0, 1)[:, None].astype(np.float32)
pool = poly([(88,152),(110,149),(190,147),(214,147),(228,153),(274,142),(274,186),(262,196),(226,192),(200,178),(180,168),(150,166),(130,166),(88,166)], X, Y, BW, BH, 1.2) * blur(blue.astype(np.float32), .8)
px = box[fall > .9].astype(np.float32); lum = px.sum(1); band = lambda a, b: px[(lum >= np.quantile(lum, a)) & (lum <= np.quantile(lum, b))].mean(0); deep, mid, pale = band(.02, .2), band(.4, .6), band(.85, .98)
n = np.clip(wrap(200, 84, 1.3, 17) * .24 + wrap(200, 84, 4, 26) * .2 + .5, 0, 1)[..., None]; t = np.where(n < .5, deep + (mid - deep) * n * 2, mid + (pale - mid) * (n * 2 - 1)); save('fall', np.dstack([t, np.full((200, 84), 255., np.float32)]))
g = np.clip(wrap(240, 84, .9, 12) * .5 - .45, 0, 1) * np.clip(wrap(240, 84, 9, 20) * .4 + .7, 0, 1); save('glint', np.dstack([np.full((240, 84, 3), 255., np.float32), g * 235]), 75)
g = np.clip(1 - np.abs(wrap(56, 260, 13, 2.2)) / .32, 0, 1) * np.clip(wrap(56, 260, 14, 6) * .5 + .45, 0, 1); save('ripple', np.dstack([np.full((56, 260, 3), (255., 250, 225), np.float32), g * 215]), 75)
# --- the wheel: drawn new, round, since the painted one is partly hidden; the page squeezes it to the painted slant ---
CX, CY, RX, RY = 258.5, 104, 44.5, 49.5; yy, xx = np.mgrid[0:BH, 0:BW].astype(np.float32); e = np.hypot((xx + X - CX) / RX, (yy + Y - CY) / RY)
beam = poly([(257,17),(268,17),(272,36),(292,72),(314,121),(306,125),(286,85),(262,42)], X, Y, BW, BH, .7); low = np.clip((yy + Y - 141) / 5, 0, 1) * np.clip((1.12 - e) / .06, 0, 1)
inside = np.clip((1.0 - e) / .04, 0, 1); dark = np.float32([40, 58, 52]) * (1 - .35 * (yy / BH))[..., None] + np.float32([26, 22, 6]) * np.clip(1 - np.abs(yy + Y - 112) / 60, 0, 1)[..., None] + wrap(256, 256, 3, 3)[:BH, :BW, None] * 5
gx, gy = np.meshgrid(np.arange(BW), np.arange(BH)); rim = np.clip(np.minimum(np.minimum(gx, BW - 1 - gx), np.minimum(gy, BH - 1 - gy)) / 5, 0, 1).astype(np.float32)
k = (inside * (1 - beam) * (1 - low))[..., None]; body = box.astype(np.float32) * (1 - k) + dark * k; save('falls', np.dstack([body, (1 - np.maximum(fall, pool) * (1 - np.clip((1.04 - e) / .04, 0, 1))) * rim * 255]), 90)
R, Z = 50, 4; q = 2 * R * Z; yy, xx = (np.mgrid[0:q, 0:q].astype(np.float32) + .5) / Z - R; r = np.hypot(xx, yy); th = np.arctan2(yy, xx); w = np.zeros((q, q, 4), np.float32)
def paint(d, colour): a = np.clip(d * Z + .5, 0, 1); ink = np.clip((d - 1.2) / .9, 0, 1)[..., None]; c = colour * (.3 + .7 * ink); w[..., :3] = w[..., :3] * (1 - a[..., None]) + c * a[..., None]; w[..., 3] = np.maximum(w[..., 3], a)
wood = lambda v: np.float32([38, 98, 168]) * v[..., None]
for s in range(8):
    ang = s * np.pi / 4; u, v = xx * np.cos(ang) + yy * np.sin(ang), -xx * np.sin(ang) + yy * np.cos(ang); paint(np.minimum(np.minimum(3.6 - np.abs(v), u), 43 - u), wood(1.02 - v * .07 + .06 * np.sin(u * .9 + np.sin(v * 3 + s))))
seam = np.abs(((th / (np.pi / 4) + .5) % 1) - .5) * (np.pi / 4) * r; paint(np.minimum(R - .5 - r, r - 39.5), wood((1.12 - np.abs(r - 44) * .05) * (.78 + .22 * np.clip(seam / 1.2, 0, 1)) + .05 * np.sin(th * 40)))
paint(11.5 - r, wood(1.05 - r * .02)); paint(5.5 - r, wood(.78 + .02 * (xx + yy)))
w[..., :3] *= w[..., 3:]; w = cv2.resize(w, (2 * R, 2 * R), interpolation=cv2.INTER_AREA); w[..., :3] /= np.maximum(w[..., 3:], 1e-3); w[..., 3] *= 255
front = np.dstack([box.astype(np.float32), np.maximum(beam, low) * 255])[15:160, 140:250]  # x 200..310, y 15..160
# --- the ground behind the painted flags ---
def bare(x, y, w, h, pts):
    c = at(x, y, w, h); m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32(np.float32(pts) - [x, y])], 1); hide = m.copy(); hide[:, :int(pts[0][0]) - x + 1] = 1; g = cv2.inpaint(c, hide, 5,  # (nor may the pole's brown run in)
        cv2.INPAINT_TELEA).astype(np.float32); g += (wrap(256, 256, 1.2, 1.2)[:h, :w, None] * 5) * m[..., None]
    return np.dstack([g, blur(m.astype(np.float32), .9) * 255])
near, far = bare(890, 1296, 80, 56, [(902,1303),(963,1303),(963,1342),(902,1342)]), bare(840, -36, 80, 60, [(851,-30),(913,-30),(913,16),(851,16)])
# --- butterflies: one wing pair each, hinged at the left edge ---
def wing(c):
    z = 6; h, w_ = 44 * z, 26 * z; o = np.zeros((h, w_, 4), np.float32); c = np.float32(c)
    for pts, sh in (([(0,24),(9,23),(19,27),(20,34),(13,41),(6,38),(0,29)], .86), ([(0,22),(4,12),(13,3),(22,2),(25,9),(21,19),(10,25),(0,25)], 1.)):
        def lay(scale, col, s): m = np.float32(pts); m = (m - m.mean(0)) * scale + m.mean(0); q = np.zeros((h, w_), np.uint8); cv2.fillPoly(q, [np.int32(m * z)], 255, cv2.LINE_AA); a = blur(q.astype(np.float32) / 255, s); o[..., :3] = o[..., :3] * (1 - a[..., None]) + np.float32(col) * a[..., None]; o[..., 3] = np.maximum(o[..., 3], a)
        lay(1, (36, 26, 30), 4); lay(.76, c * sh, 5); lay(.4, np.minimum(c * sh + 75, 255), 9)
    o[..., :3] *= o[..., 3:]; o = cv2.resize(o, (26, 44), interpolation=cv2.INTER_AREA); o[..., :3] /= np.maximum(o[..., 3:], 1e-3); o[..., 3] *= 255; return o
wings = [wing(c) for c in ((40, 150, 255), (250, 170, 70), (110, 225, 255))]
sheet = np.zeros((160, 440, 4), np.float32)
for p, x, y in ((w, 0, 0), (front, 104, 0), (near, 218, 0), (far, 302, 0), *((g, 218 + 30 * k, 64) for k, g in enumerate(wings))): sheet[y:y + p.shape[0], x:x + p.shape[1]] = p
save('bits', sheet, 90)
# --- a flag in the breeze, as the painted one is cut: every frame drawn four times as large ---
N, fw, fh, Z = 24, 66, 50, 4; flags = np.zeros((2 * fh, N * fw, 4), np.float32); yy, xx = np.mgrid[0:fh * Z, 0:fw * Z].astype(np.float32) / Z; xx -= 3; u = xx / 58  # (three units clear, so that no frame shows beside its neighbour)
for r_, colour in enumerate(([52, 28, 208], [222, 122, 34])):
    for f in range(N):
        ph = 2 * np.pi * f / N; wave = lambda u: np.clip(u, 0, 1) ** .8 * (3.6 * np.sin(u * 6 - ph) + 1. * np.sin(u * 10 - 2 * ph + 1)) + 1.5 * np.clip(u, 0, 1) ** 2
        mid_ = 23 + wave(u); d = np.minimum(np.minimum(15.5 - np.abs(yy - mid_), (1 - .2 * np.clip(1 - np.abs(yy - mid_) / 15.5, 0, 1) - u) * 48), xx + .8); slope = (wave(u + .01) - wave(u - .01)) / .02; light = 1 - np.clip(slope / 58, -.32, .32) - .08 * (yy - mid_) / 15
        ink = np.clip((d - .9) / 1., 0, 1)[..., None]; o = np.dstack([(np.float32(colour) * light[..., None] + np.clip(light - 1.1, 0, 1)[..., None] * 150) * (.5 + .5 * ink), np.clip(d * Z / 2 + .5, 0, 1)]).astype(np.float32); o[..., :3] *= o[..., 3:]; o = cv2.resize(o, (fw, fh), interpolation=cv2.INTER_AREA); o[..., :3] /= np.maximum(o[..., 3:], 1e-3); o[..., 3] *= 255; flags[r_ * fh:(r_ + 1) * fh, f * fw:(f + 1) * fw] = o
save('flags', flags, 86)
if PREVIEW:
    def on(z, n, x, y): p = cv2.imread(f'assets/boards/hills2d-{n}.webp', -1).astype(np.float32); p = p if p.shape[2] == 4 else np.dstack([p, np.full(p.shape[:2], 255.)]); p = p[:, :700 - x]; a = p[..., 3:] / 255; h, w = p.shape[:2]; z[y:y + h, x:x + w] = z[y:y + h, x:x + w] * (1 - a) + p[..., :3] * a
    z = np.full((530, 700, 3), [200, 60, 200], np.float32); on(z, 'falls', 0, 0); on(z, 'bits', 255, 0); on(z, 'fall', 0, 215); on(z, 'glint', 90, 215); on(z, 'ripple', 180, 215); on(z, 'flags', 180, 300); cv2.imwrite(PREVIEW + '/z.png', cv2.resize(z, None, fx=2.4, fy=2.4, interpolation=cv2.INTER_CUBIC))
