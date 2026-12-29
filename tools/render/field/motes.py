"""Sparks for a base that can be played on: python3 -B tools/render/field/motes.py -> assets/ui/motes.webp
Columns: four sets of sparks that drift up from the ring, and the burst when a base is picked. Rows: gold, green, red, blue."""
import numpy as np
from PIL import Image
N, SS = 256, 3; M = N * SS; R = 80 * SS; Q = .8
yy, xx = np.mgrid[0:M, 0:M].astype(float); X = xx + .5 - M / 2; Y = yy + .5 - M / 2
rnd = np.random.default_rng(11)
def glint(x, y, s, tall):                                  # a slim four-pointed glint, not a dot
    dx, dy = abs(X - x) / (s * SS), abs(Y - y) / (s * SS * tall)
    return 1.6 * np.exp(-((dx ** .62 + dy ** .62) / .92) ** 2.4 * 1.6) + .55 * np.exp(-(dx ** 2 + dy ** 2) * 5)
def drift(k):
    out = np.zeros((M, M))
    for i in range(7):
        a = 2 * np.pi * (i + .25 * k + rnd.uniform(-.18, .18)) / 7; q = R * rnd.uniform(.82, 1.12)
        out = np.maximum(out, glint(np.cos(a) * q, np.sin(a) * q * Q + 14 * SS, (17, 9, 13, 8, 19, 11, 9)[i], 1.5) * rnd.uniform(.85, 1))
    return out
def burst():
    out = np.zeros((M, M)); Yq = Y / Q; r, t = np.hypot(X, Yq), np.arctan2(Yq, X)
    for i in range(18):
        a = 2 * np.pi * (i + rnd.uniform(-.3, .3)) / 18; r0 = R * rnd.uniform(.98, 1.08); ln = SS * rnd.uniform(18, 40); u = (r - r0) / ln; side = r * abs(np.arctan2(np.sin(t - a), np.cos(t - a)))
        w = SS * 4.6 * np.clip(1 - u, 0, 1) + 1; out = np.maximum(out, np.where((u > 0) & (u < 1), 1.5 * np.exp(-(side / w) ** 2) * np.clip(u * 6, 0, 1) * np.clip(1 - u, 0, 1) ** .5, 0) + np.where((u > -.2) & (u < 1.1), .35 * np.exp(-(side / (w * 2.6)) ** 2), 0))
    return out
def tint(v, col):
    w = np.clip((v - .7) * 1.6, 0, 1)[..., None]; a = np.clip(v, 0, 1)[..., None]; c = np.array(col) * (1 - w) + w
    p = np.concatenate([c * a, a], 2).reshape(N, SS, N, SS, 4).mean((1, 3)); p[..., :3] /= np.maximum(p[..., 3:], 1e-6); return (np.clip(p, 0, 1) * 255 + .5).astype('uint8')
sheet = np.zeros((N * 4, N * 5, 4), 'uint8'); parts = [drift(k) for k in range(4)] + [burst()]
for j, col in enumerate([(1, .62, 0), (.05, .85, .28), (1, .2, .16), (.1, .75, 1)]):
    for i, p in enumerate(parts): sheet[j * N:(j + 1) * N, i * N:(i + 1) * N] = tint(p, col)
Image.fromarray(sheet).save('assets/ui/motes.webp', quality=88, method=6)
