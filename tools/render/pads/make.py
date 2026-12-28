# The ring round a base that can be played on: python3 -B tools/render/pads/make.py
# <name>.png (green behind it) -> assets/ui/pad-<name>.webp: its four pieces, its shadow and the light that runs round it, 256 px each; train.png -> pad-train.webp
import numpy as np
from PIL import Image
from scipy import ndimage as nd
C = 256; D = 'tools/render/pads/'
def cut(f):
    a = np.asarray(Image.open(f).convert('RGB')).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    al = np.clip(1 - (g - np.maximum(r, b) - 10) / 150, 0, 1); hard = nd.binary_erosion(al > .97, iterations=2)
    near = nd.distance_transform_edt(~hard, return_distances=False, return_indices=True); c = np.where(hard[..., None], a, a[near[0], near[1]]) # no green on the rim
    return np.dstack([c, al * 255])
def small(p, w, h):
    q = p.copy(); q[..., :3] *= q[..., 3:] / 255; ch = [np.asarray(Image.fromarray(q[..., k].astype('float32')).resize((w, h), Image.LANCZOS)) for k in range(4)]; q = np.dstack(ch).clip(0, 255)
    q[..., :3] = (q[..., :3] / np.maximum(q[..., 3:], 1) * 255).clip(0, 255); return q
def save(p, f): Image.fromarray(p.round().clip(0, 255).astype('uint8')).save(f, quality=92, method=6); print(f, p.shape)
y, x = np.mgrid[0:C, 0:C] + .5 - C / 2; ang = np.degrees(np.arctan2(y, x)); rad = np.hypot(x, y)
for name, edge in (('ring', 11), ('track', 6)):
    p = cut(D + name + '.png'); ys, xs = np.where(p[..., 3] > 128); p = p[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    s = 224; q = np.zeros((C, C, 4)); o = (C - s) // 2; q[o:o + s, o:o + s] = small(p, s, s)
    q[..., :3] = ((q[..., :3] / 255 - .5) * 1.08 + .53).clip(0, 1) * 255
    cells = []
    for k in range(4): # each piece takes the gold clasp at its start with it
        d = (ang - (-90 - edge + 90 * k) + 720) % 360; f = np.clip(np.minimum(d if k < 9 else d, 90 - d) * np.maximum(rad, 1) * np.pi / 180 + 1, 0, 1); e = q.copy(); e[..., 3] *= np.where(d < 180, f, np.clip((d - 360) * rad * np.pi / 180 + 1, 0, 1)); cells.append(e)
    a = q[..., 3] / 255; sh = np.zeros((C, C, 4)); sh[..., :3] = (20, 8, 2); sh[..., 3] = np.clip(nd.gaussian_filter(np.roll(a, 7, 0), 4) * .62 + nd.gaussian_filter(a, 2.2) * .55, 0, .8) * 255; cells.append(sh)
    tail = ((ang + 90 + 720) % 360); t = np.where(tail > 270, ((tail - 270) / 90) ** 2.2, np.clip(1 - tail / 7, 0, 1)); li = np.zeros((C, C, 4)); li[..., :3] = (255, 246, 205); li[..., 3] = t * a * 225; cells.append(li)
    save(np.hstack(cells), f'assets/ui/pad-{name}.webp')
    print(name, 'inner radius', rad[(a < .5) & (rad < 80)].max() if name == 'x' else round(float(np.min(rad[a > .5])) / (s / 2), 3))
p = cut(D + 'train.png'); ys, xs = np.where(p[..., 3] > 128); p = p[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; w = 120; save(small(p, w, round(w * p.shape[0] / p.shape[1])), 'assets/ui/pad-train.webp')
# The thin one: the same ring with its band drawn in and its wood as dark as the chest's; four lengths and four clasps, each on its own -> assets/ui/pad-clasp.webp (10 cells)
p = cut(D + 'ring.png'); H = p.shape[0]; ys, xs = np.where(p[..., 3] > 128); cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
R = 552; IN = 362; BAND = .195; r1 = 104.; r0 = r1 * (1 - BAND) # the band on the drawing (outer, inner), and on the cell
S = 4; N = C * S; Y, X = (np.mgrid[0:N, 0:N] + .5) / S - C / 2; rr = np.hypot(X, Y); an = np.arctan2(Y, X)
def look(x, y): return np.dstack([nd.map_coordinates(p[..., k], [y, x], order=1, mode='nearest') for k in range(4)])
# between the clasps the drawing gives 90 degrees less what a clasp covers: drawn out to the full quarter
q = np.floor((np.degrees(an) + 90) / 90) % 4; f = ((np.degrees(an) + 90) % 90) / 90; th = np.radians(-90 + 90 * q + 13 + f * 64)
u = (rr - r0) / (r1 - r0); src = IN + u * (R - IN)
band = look(cx + src * np.cos(th), cy + src * np.sin(th)); band[..., 3] = np.clip(np.minimum(rr - r0, r1 - rr) * S + .5, 0, 1) * 255
hue = band[..., 1] / np.maximum(band[..., 0], 1); wood = np.clip((.62 - hue) / .1, 0, 1) * np.clip(np.minimum(u - .1, .9 - u) / .04, 0, 1)
gold = np.array((255, 196, 58)); trim = np.clip((.155 - np.minimum(u, 1 - u)) / .03, 0, 1)[..., None] # the gold edging, kept wide enough to be seen
v = np.minimum(u, 1 - u) / .155; shine = np.clip(1.12 - np.abs(v - .42) * 1.25, .42, 1.12)[..., None] * np.clip(1.02 - .16 * Y / r1, .8, 1.2)[..., None]
grain = band[..., :3] * np.array((.66, .56, .62)) * np.clip(1.16 - ((u - .5) * 1.7) ** 2, .6, 1.2)[..., None]
band[..., :3] = grain * (1 - trim) + gold * shine * trim
line = np.clip(1 - np.abs(np.minimum(u, 1 - u) - .17) / .02, 0, 1)[..., None] * .75; band[..., :3] = band[..., :3] * (1 - line) + np.array((50, 18, 4)) * line
def rim(e, w=1.5, col=(58, 24, 4)): # a thin dark outline, so that it stands off any ground
    a = e[..., 3] / 255; o = np.clip((w * S - nd.distance_transform_edt(a < .5)) / S + .5, 0, 1); t = o + 0; c = (e[..., :3] * a[..., None] + np.array(col) * ((t - a).clip(0))[..., None]) / np.maximum(np.maximum(t, a), 1e-6)[..., None]
    return np.dstack([c, np.maximum(t, a) * 255])
cells = []; whole = np.zeros((N, N))
for k in range(4):
    e = band.copy(); d = np.where(q == k, np.minimum(f, 1 - f) * np.pi / 2 * rr, -1); e[..., 3] *= np.clip((d - .5) * S + .5, 0, 1); e = rim(e, 1.1); whole = np.maximum(whole, e[..., 3]); cells.append(small(e, C, C))
TALL = 14.5; K = 38 / 256 # half as tall as it ends up (just over the band); a clasp's height on the drawing -> on the cell
for k in range(4):
    t = np.radians(-90 + 90 * k); ox, oy = (r0 + r1) / 2 * np.cos(t), (r0 + r1) / 2 * np.sin(t); mid = 455
    lx, ly = X - ox, Y - oy; al = lx * np.cos(t) + ly * np.sin(t); sd = -lx * np.sin(t) + ly * np.cos(t); side = np.abs(sd)
    along = np.sign(al) * np.where(np.abs(al) < 5, np.abs(al), 5 + (np.abs(al) - 5) * (19.4 - 5) / (TALL - 5)) # the rivet keeps its shape, the ends are drawn in
    e = look(cx + (mid + along / K) * np.cos(t) - sd / K * np.sin(t), cy + (mid + along / K) * np.sin(t) + sd / K * np.cos(t))
    half = (61 + (along / K + 128) / 256 * 20) * K; e[..., 3] *= np.clip((half - side) * S + .5, 0, 1) * np.clip((TALL - np.abs(al)) * S + .5, 0, 1); e[..., :3] = ((e[..., :3] / 255 - .5) * 1.12 + .56).clip(0, 1) * 255; e = rim(e, 1.5); whole = np.maximum(whole, e[..., 3]); cells.append(small(e, C, C))
a = small(np.dstack([whole] * 4), C, C)[..., 3] / 255; sh = np.zeros((C, C, 4)); sh[..., :3] = (20, 8, 2); sh[..., 3] = np.clip(nd.gaussian_filter(np.roll(a, 6, 0), 3.5) * .75, 0, .7) * 255; cells.append(sh)
tail = (ang + 90 + 720) % 360; t = np.where(tail > 270, (np.maximum(tail - 270, 0) / 90) ** 2.2, np.clip(1 - tail / 7, 0, 1)); li = np.zeros((C, C, 4)); li[..., :3] = (255, 246, 205); li[..., 3] = t * np.clip(np.minimum(rad - r0, r1 - rad) + .5, 0, 1) * 235; cells.append(li)
save(np.hstack(cells), 'assets/ui/pad-clasp.webp')
