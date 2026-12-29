"""The force field round a base that can be played on: python3 -B tools/render/field/make.py -> assets/ui/field.webp
Columns: the field, its laser edge, a spark that runs round the edge (not squashed), the wall of light, the gold corners. Rows: gold, green, red, blue."""
import numpy as np
from PIL import Image
N, SS, Q = 256, 3, .73
M = N * SS; R, C = 88 * SS, 105 * SS                      # how far out the edge and the corners are
yy, xx = np.mgrid[0:M, 0:M].astype(float); X = xx + .5 - M / 2; Y0 = yy + .5 - M / 2; Y = Y0 / Q
r, rr = np.hypot(X, Y), np.hypot(X, Y0)
def smooth(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def small(rgba): 
    a = rgba[..., 3:]; p = np.concatenate([rgba[..., :3] * a, a], 2).reshape(N, SS, N, SS, 4).mean((1, 3))
    p[..., :3] /= np.maximum(p[..., 3:], 1e-6); return (np.clip(p, 0, 1) * 255 + .5).astype('uint8')
def light(core, col):                                      # brighter light turns white, like a laser
    c = np.clip(core, 0, None); w = np.clip(c - .62, 0, 1)[..., None] * 1.9; w = np.clip(w, 0, 1)
    return np.concatenate([np.array(col) * (1 - w) + w, np.clip(c, 0, 1)[..., None]], 2)
def hexes(x, y, s):                                        # distance to the nearest edge of a honeycomb
    k = np.array([1, 3 ** .5]) * s; a = np.stack([np.mod(x, k[0]) - k[0] / 2, np.mod(y, k[1]) - k[1] / 2]); b = np.stack([np.mod(x - k[0] / 2, k[0]) - k[0] / 2, np.mod(y - k[1] / 2, k[1]) - k[1] / 2])
    g = np.where((a ** 2).sum(0) < (b ** 2).sum(0), a, b); g = abs(g); return s / 2 - np.maximum(g[0], g[0] * .5 + g[1] * 3 ** .5 / 2)
def field():
    d = hexes(X, Y, 42 * SS); u = np.clip(r / R, 0, 1); inside = 1 - smooth(R - 2 * SS, R, r)
    line = np.exp(-(d / (2.2 * SS)) ** 2) + .32 * np.exp(-(d / (5 * SS)) ** 2)
    return inside * (.10 + .42 * u ** 4 + line * (.62 + .3 * u ** 2))
def edge():
    d = abs(r - R); return .92 * np.exp(-(d / (2.4 * SS)) ** 2) + .8 * np.exp(-(d / (6 * SS)) ** 4) + .4 * np.exp(-(d / (14 * SS)) ** 2)
def spark():
    d = abs(rr - R); t = np.mod(np.arctan2(Y0, X) / (2 * np.pi), 1); f = np.maximum(np.clip((t - .72) / .28, 0, 1) ** 2.2, np.exp(-(t / .012) ** 2))
    return f * (1.9 * np.exp(-(d / (3.6 * SS)) ** 2) + .5 * np.exp(-(d / (9 * SS)) ** 2))
def wall():                                                # light that stands up from the far edge
    x = np.clip(abs(X) / R, 0, 1); foot = -np.sqrt(1 - x ** 2) * R * Q; h = 62 * SS; up = foot - Y0
    v = np.where((up > 0) & (abs(X) < R), np.clip(1 - up / h, 0, 1) ** 1.6, 0); rays = .62 + .38 * np.cos(np.arcsin(np.clip(X / R, -1, 1)) * 22)
    return v * rays * .8 * (1 - smooth(.86, 1, x))
def corners():
    out = np.zeros((M, M, 4))
    def body(dy, grow):
        y = (Y0 - dy * SS) / Q; a = np.degrees(np.arctan2(y, X)); a = np.mod(a, 90) - 45; rad = np.hypot(X, y)
        along = np.radians(np.clip(a, -15, 15)); ex = rad * np.cos(np.radians(a) - along) - C - 2 * SS; ey = rad * np.sin(np.radians(a) - along)
        return np.hypot(ex, ey) - (8 + grow) * SS, ex, ey
    def lay(m, col): out[...] = np.concatenate([out[..., :3] * (1 - m[..., None]) + np.array(col) * m[..., None], np.maximum(out[..., 3:], m[..., None])], 2) if np.ndim(col) == 1 else np.concatenate([out[..., :3] * (1 - m[..., None]) + col * m[..., None], np.maximum(out[..., 3:], m[..., None])], 2)
    cov = lambda d: np.clip(.5 - d, 0, 1)
    for dy in (5, 3, 1, 0): lay(cov(body(dy, 1.8)[0]), (.24, .10, .02))
    for dy in (4, 3, 2, 1): lay(cov(body(dy, 0)[0]), (.72, .38, .05))
    d, ex, ey = body(0, 0); t = np.clip(-(Y0 - np.sign(Y0) * 0) * 0 + (-ex * np.sign(-Y0)) / (8 * SS) * .5 + .5, 0, 1)[..., None]
    lay(cov(d), np.array([.93, .60, .10]) * t + np.array([1, .86, .36]) * (1 - t))
    lay(cov(np.hypot(ex, ey) - 2.1 * SS) * .95, (1, .98, .82))
    return out
def under(rgba, col):                                      # the ground goes a little darker behind the light, so that it glows on snow and pale stone too
    a = rgba[..., 3:]; b = (.40 * (1 - smooth(R - 2 * SS, R, r)))[..., None]; o = a + b * (1 - a)
    return np.concatenate([(rgba[..., :3] * a + np.array(col) * .34 * b * (1 - a)) / np.maximum(o, 1e-6), o], 2)
rows = {'gold': (1, .66, .04), 'green': (.08, .88, .30), 'red': (1, .22, .20), 'blue': (.16, .82, 1)}
sheet = np.zeros((N * 4, N * 5, 4), 'uint8'); parts = [field(), edge(), spark(), wall()]
for j, col in enumerate(rows.values()):
    for i, p in enumerate(parts): sheet[j * N:(j + 1) * N, i * N:(i + 1) * N] = small(under(light(p, col), col) if i == 0 else light(p, col))
    sheet[j * N:(j + 1) * N, 4 * N:] = small(corners())
Image.fromarray(sheet).save('assets/ui/field.webp', quality=90, method=6)
