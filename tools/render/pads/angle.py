# The ring round a base that can be played on, drawn lying on the ground: python3 -B tools/render/pads/angle.py [how thick, 1 = as drawn] [the picture to make]
# angle.png (green behind it) -> assets/ui/pad-toy2.webp, 10 cells of 256 px: its four lengths, its four clasps (each from the top, clockwise), its shadow, the light that runs round it
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
THICK = float(sys.argv[1]) if len(sys.argv) > 1 else .78; OUT = sys.argv[2] if len(sys.argv) > 2 else 'assets/ui/pad-toy2.webp'
C = 256; TALL = 1.25 # drawn a little taller than the picture: most boards are seen from higher up
a = np.asarray(Image.open('tools/render/pads/angle.png').convert('RGB')).astype(float); H, W = a.shape[:2]; r, g, b = a[..., 0], a[..., 1], a[..., 2]
al = np.clip(1 - (g - np.maximum(r, b) - 10) / 150, 0, 1); hard = nd.binary_erosion(al > .97, iterations=2)
near = nd.distance_transform_edt(~hard, return_distances=False, return_indices=True); p = np.dstack([np.where(hard[..., None], a, a[near[0], near[1]]), al * 255]) # no green on the rim
CLASPS = [
    [(640, 140), (790, 140), (781, 172), (774, 190), (766, 235), (766, 287), (770, 302), (658, 302), (663, 287), (663, 230), (656, 190), (649, 172)],
    [(1291, 433), (1250, 436), (1210, 441), (1185, 449), (1170, 460), (1163, 475), (1150, 480), (1150, 570), (1168, 583), (1174, 578), (1178, 560), (1182, 545), (1190, 533), (1205, 532), (1240, 535), (1280, 541), (1305, 547), (1317, 553), (1320, 570), (1317, 604), (1335, 615), (1355, 600), (1355, 425), (1295, 425)],
    [(646, 772), (640, 800), (629, 850), (625, 885), (624, 930), (615, 965), (815, 965), (805, 930), (804, 885), (801, 860), (795, 820), (788, 790), (785, 772), (790, 748), (640, 748)],
    [(135, 433), (160, 434), (200, 438), (235, 445), (250, 451), (260, 460), (266, 475), (280, 480), (280, 570), (260, 583), (255, 577), (250, 550), (246, 540), (240, 533), (225, 532), (190, 534), (150, 539), (125, 545), (112, 549), (107, 556), (109, 575), (111, 604), (95, 615), (75, 600), (75, 425), (131, 425)]]
def mask(poly):
    m = Image.new('L', (W * 2, H * 2)); ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in poly], fill=255); return nd.gaussian_filter(np.asarray(m.resize((W, H), Image.BOX)) / 255., .6)
masks = [mask(q) for q in CLASPS]
# the lengths: round the ring in steps, the wood that the clasps hide drawn on from both sides
CX, CY, SY = 715, 548, .62
Y, X = np.mgrid[0:H, 0:W]; dx, dy = X - CX, (Y - CY) / SY; ang = (np.degrees(np.arctan2(dy, dx)) + 90) % 360; rad = np.hypot(dx, dy)
def look(im, an, ra):
    t = np.radians(an - 90); return np.dstack([nd.map_coordinates(im[..., k], [CY + SY * ra * np.sin(t), CX + ra * np.cos(t)], order=1) for k in range(im.shape[2])])
def edges(an):
    ra = np.arange(330, 680, .5); v = look(p, np.full((1, ra.size), an), ra[None])[0, :, 3] > 128; w = np.where(v)[0]; return ra[w[0]], ra[w[-1]]
band = p.copy()
for k, m in enumerate(masks):
    d = (ang - 90 * k + 180) % 360 - 180; hid = (m > .02) & (al > .1); lo, hi = d[hid].min() - 1.5, d[hid].max() + 1.5; e0, e1 = edges(90 * k + lo), edges(90 * k + hi); print(k, round(lo, 1), round(hi, 1), e0, e1)
    z = (d > lo) & (d < hi); f = (d[z] - lo) / (hi - lo); i, o = e0[0] + (e1[0] - e0[0]) * f, e0[1] + (e1[1] - e0[1]) * f; u = (rad[z] - i) / (o - i); uu = u.clip(.006, .994)
    A, B = (look(p, np.full((1, u.size), 90. * k + s), (e[0] + uu * (e[1] - e[0]))[None])[0] for s, e in ((lo, e0), (hi, e1)))
    s = (f * f * (3 - 2 * f))[:, None]; c = A * (1 - s) + B * s; c[:, 3] = 255 * np.clip(np.minimum(rad[z] - i, o - rad[z]) * .8 + .5, 0, 1); band[z] = c
# thinner: everything is drawn in towards the ring's outer edge, and the clasps are made narrower too
an = np.arange(0, 360, 1.); rim_at = np.array([(lambda v, ra: ra[np.where(v)[0][-1]])(look(band, np.full((1, 600), q), np.linspace(380, 680, 600)[None])[0, :, 3] > 128, np.linspace(380, 680, 600)) for q in an])
rim_at = nd.gaussian_filter1d(rim_at, 2, mode='wrap'); ro = np.interp(ang, np.r_[an, 360], np.r_[rim_at, rim_at[0]]) - 6
def thin(e):
    q = e.copy(); q[..., :3] *= q[..., 3:] / 255; ra = ro - (ro - rad) / THICK; q = np.where((ra > 60)[..., None], look(q, ang, ra), 0); q[..., :3] = (q[..., :3] / np.maximum(q[..., 3:], 1) * 255).clip(0, 255); return q
def narrow(e, k, w): # k: which clasp; across the band it is thin() that makes it smaller
    v = e[..., 3] > 128; cy, cx = (np.where(v.any(1))[0][[0, -1]].mean(), np.where(v.any(0))[0][[0, -1]].mean()); q = e.copy(); q[..., :3] *= q[..., 3:] / 255
    yy, xx = (Y, cx + (X - cx) / w) if k % 2 == 0 else (cy + (Y - cy) / w, X); q = np.dstack([nd.map_coordinates(q[..., j], [yy, xx], order=1) for j in range(4)]); q[..., :3] = (q[..., :3] / np.maximum(q[..., 3:], 1) * 255).clip(0, 255); return q
S = 232 / 1253; N = 256 / S # the ring's width on a cell
def rim(e, w=5.5, col=(58, 24, 4)): # a thin dark outline, so that it stands off any ground
    a = e[..., 3] / 255; t = np.maximum(a, np.clip(w - nd.distance_transform_edt(a < .5) + .5, 0, 1)); return np.dstack([(e[..., :3] * a[..., None] + np.array(col) * (t - a)[..., None]) / np.maximum(t, 1e-6)[..., None], t * 255])
def cell(e): # the ring's middle on the ground comes to the middle of the cell
    q = e.copy(); q[..., :3] *= q[..., 3:] / 255; half = N / 2; top = CY - half / TALL
    im = [np.asarray(Image.fromarray(np.pad(q[..., k], 300).astype('float32')).resize((C, C), Image.LANCZOS, (CX - half + 300, top + 300, CX + half + 300, top + N / TALL + 300))) for k in range(4)]
    q = np.dstack(im).clip(0, 255); q[..., :3] = (q[..., :3] / np.maximum(q[..., 3:], 1) * 255).clip(0, 255); return q
cells = []; whole = np.zeros((C, C))
for k in range(4):
    e = thin(band) if THICK < 1 else band.copy(); d = (ang - 90 * k) % 360; e[..., 3] *= np.where(d < 180, np.clip(np.minimum(d, 90 - d) * np.pi / 180 * rad, 0, 1), 0); cells.append(cell(rim(e, 4)))
for k, m in enumerate(masks):
    e = p.copy(); e[..., 3] *= m; e = narrow(thin(e), k, 1 - (1 - THICK) * .8) if THICK < 1 else e; cells.append(cell(rim(e)))
for e in cells: whole = np.maximum(whole, e[..., 3] / 255)
y, x = np.mgrid[0:C, 0:C] + .5 - C / 2
sh = np.zeros((C, C, 4)); sh[..., :3] = (20, 8, 2); sh[..., 3] = np.clip(nd.gaussian_filter(np.roll(whole, 6, 0), 3.5) * .8, 0, .7) * 255; cells.append(sh)
rr = np.hypot(x, y); an = (np.degrees(np.arctan2(y, x)) + 90) % 360; t = np.where(an > 270, (np.maximum(an - 270, 0) / 90) ** 2.2, np.clip(1 - an / 7, 0, 1))
li = np.zeros((C, C, 4)); li[..., :3] = (255, 246, 205); li[..., 3] = t * np.clip(np.minimum(rr - 90, 111 - rr) + .5, 0, 1) * 225; cells.append(li) # a round one: the page lays it down
Image.fromarray(np.hstack(cells).round().clip(0, 255).astype('uint8')).save(OUT, quality=92, method=6)
