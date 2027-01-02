# The toybox frame around the board as it shrinks into the menu (assets/ui/rim2.webp): the wood of menu-frame.webp on all four sides
# and bent round the corners, so that the grain runs on. No gold on it.
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
K, N, R, T = 3, 760, 136, 64  # drawn larger, then made smaller; size, corner, thickness
a = Image.open('assets/ui/menu-frame.webp').convert('RGB').crop((190, 42, 810, 70))  # only the face of the rail
L = N - 2 * R; arc = int((R - T / 2) * np.pi / 2)
g = np.array(a.resize(((L // 2 + arc) * 2 * K, T * K), Image.LANCZOS), float); g -= g.mean((0, 1)); g = g.mean(2, keepdims=True) * 1.5  # the grain alone
W = g.shape[1]
d = (np.arange(T * K) + .5) / (T * K)  # across the rail, from the outer edge to the inner one
light = np.interp(d, [0, .035, .07, .13, .24, .78, .88, .95, 1], [.3, .42, 1.3, 1.36, 1.06, .96, .8, .46, .3])[:, None, None]
rail = np.clip((np.array([126, 60, 22.]) + g * np.array([1, .6, .35])) * light, 0, 255)
n = N * K; out = np.zeros((n, n, 4), np.uint8); y, x = np.mgrid[0:n, 0:n] + .5
# by symmetry: every point folded into the upper left quarter; u = how far along the rail from the middle of a side, v = how deep into it
X, Y = np.minimum(x, n - x), np.minimum(y, n - y); r = R * K; half = n / 2
round_ = (X < r) & (Y < r); ang = np.arctan2(r - Y, r - X); dist = np.hypot(r - X, r - Y)
v = np.where(round_, r - dist, np.minimum(X, Y)); m = (R - T / 2) * K
side = (x < half).astype(int) + 2 * (y < half)
u = np.where(round_, half - r + np.where(ang > np.pi / 4, np.pi / 2 - ang, ang) * m, half - np.where(Y < X, X, Y))
flip = np.where(Y < X, x < half, y < half); off = np.where(Y < X, 0, W // 3) + np.where(Y < X, y < half, x < half) * 211
# at the diagonal two rails meet in a mitre joint
col = (np.where(flip, u, W - 1 - u) + off).astype(int) % W; row = np.clip(v, 0, T * K - 1).astype(int)
on = (v < T * K) & (~round_ | (v > -4 * K)); pic = rail[row, col]
seam = np.where(round_, np.abs(ang - np.pi / 4) * dist, 1e9); pic *= np.interp(seam, [0, 1.1 * K, 2.2 * K, 3.6 * K], [.42, .5, 1.12, 1])[..., None]
out[..., :3] = np.clip(pic, 0, 255) * on[..., None]; out[..., 3] = on * 255; full = Image.fromarray(out)
mask = Image.new('L', (n, n), 0); ImageDraw.Draw(mask).rounded_rectangle((T * K, T * K, n - T * K, n - T * K), (R - T) * K, fill=255)  # a soft shadow inwards, on the board
sh = mask.point(lambda q: 255 - q).filter(ImageFilter.GaussianBlur(9 * K)); base = Image.new('RGBA', (n, n), (20, 6, 0, 0)); base.putalpha(sh.point(lambda q: int(q * .8)))
base.alpha_composite(full)
edge = Image.new('L', (n, n), 0); ImageDraw.Draw(edge).rounded_rectangle((0, 0, n - 1, n - 1), R * K, fill=255)  # nothing outside the round corners
base.putalpha(Image.fromarray(np.minimum(np.array(base.getchannel('A')), np.array(edge))))
base.resize((N, N), Image.LANCZOS).save('assets/ui/rim2.webp', quality=86, method=6)
