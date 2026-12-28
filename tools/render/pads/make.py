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
