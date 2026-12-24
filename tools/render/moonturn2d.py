"""The Death Star of the rocket2d board, turning its dish to face us (js/win.js, SHOWS.rocket2d, seen by the loser).
The painted moon is laid round a ball: its light stays where it is, its plating turns. What the painting does not show is filled
from its left half. Makes assets/boards/rocket2d-w-turn.webp, 8 x 4 frames; the first is the painting itself."""
import cv2, numpy as np
from rocketwin2d import board, A
CX, CY, RX, RY, BOX, N, COLS, ROWS = 276.2, 37.3, 80.2, 77.6, 168, 208, 8, 4 # BOX board units in N pixels
DISH = np.float64([.604, -.584, 0]); DISH[2] = np.sqrt(1 - (DISH ** 2).sum()); YAW = 45 # degrees, about its own upright axis
F = board('r'); src = F[500 - 60:500 + 135, 180:375]; K = 4; big = cv2.resize(src, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC); big = cv2.bilateralFilter(big, 9, 14, 3); big += (big - cv2.GaussianBlur(big, (0, 0), 3)) * .7
at = lambda x, y, i: cv2.remap(i, ((x * RX + CX - 180 + .5) * K - .5).astype(np.float32), ((y * RY + CY + 60 + .5) * K - .5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
G = np.arange(-.995, 1, .01); gx, gy = np.meshgrid(G, G); ok = np.hypot(gx, gy) < .985
def basis(x, y):
    r = np.minimum(np.hypot(x, y), 1); z = np.sqrt(1 - r * r); e = np.exp(-(1 - r) / .035); return np.stack([np.ones_like(x), x, y, z, x * y, x * x, y * y, x * z, y * z, x ** 3, y ** 3, e, e * x, e * y], -1)
off = lambda x, y, z, n: np.degrees(np.arccos(np.clip(x * n[0] + y * n[1] + z * n[2], -1, 1)))
gz = np.sqrt(np.maximum(0, 1 - gx * gx - gy * gy)); fit = ok & (off(gx, gy, gz, DISH) > 21); L = np.log(np.maximum(at(gx, gy, big), 6)); C = np.linalg.lstsq(basis(gx, gy)[fit], L[fit], rcond=None)[0]
light = lambda x, y: basis(x, y) @ C
T = np.radians(6.5) # the ball is seen a little from below
def plating(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; r = np.hypot(x, y)
    def det(x, y): q = np.maximum(np.hypot(x, y) / .93, 1); x, y = x / q, y / q; return np.log(np.maximum(at(x, y, big), 6)) - light(x, y)
    Y, Z = y * np.cos(T) + z * np.sin(T), z * np.cos(T) - y * np.sin(T); lat, lon = np.arcsin(np.clip(Y, -1, 1)), np.degrees(np.arctan2(x, Z)); M = 46; f = np.radians(-np.abs((lon + M) % (2 * M) - M)) ; la = np.degrees(lat); lat = np.clip(lat, -.84, .84)
    X, Y, Z = np.cos(lat) * np.sin(f), np.sin(lat), np.cos(lat) * np.cos(f); y2 = Y * np.cos(T) - Z * np.sin(T); fill = np.clip(det(X, y2), -.3, .3) * np.clip((56 - np.abs(la)) / 10, 0, 1)[..., None]
    line = lambda d, w=.55: np.clip(w + .5 - np.abs(d), 0, 1); cap = np.clip((np.abs(la) - 47) / 4, 0, 1); mer = lambda k: ((lon + k / 2) % k - k / 2) * np.cos(np.radians(la)) # the caps: plates between a few rings and ribs
    ink = np.maximum.reduce([line(np.abs(la) - 50, .8), line(np.abs(la) - 64), line(np.abs(la) - 78), line(mer(30)) * (np.abs(la) < 64), line(mer(60)) * (np.abs(la) < 78)]) * cap; tone = (np.sin(np.floor(lon / 30 + .5) * 12.9 + np.floor((np.abs(la) - 50) / 14) * 7.3) * .07) * cap; fill = fill + (tone + ink * .22)[..., None]
    w = np.clip((z - .3) / .2, 0, 1) * np.clip((off(x, y, z, DISH) - 19) / 3, 0, 1); return fill * (1 - w[..., None]) + det(x, y) * w[..., None]
def rot(t):
    k = np.float64([0, np.cos(T), np.sin(T)]); an = -np.radians(YAW) * t; H = np.float64([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]]); return np.eye(3) + np.sin(an) * H + (1 - np.cos(an)) * H @ H
AIM = rot(1) @ DISH
SS = 2; n = N * SS; v = ((np.arange(n) + .5) / n - .5) * BOX; X, Y = np.meshgrid(v / RX, v / RY); r = np.hypot(X, Y); alpha = np.clip((1.0 - r) * RX / 1.2, 0, 1); q = np.maximum(r / .999, 1); X, Y = X / q, Y / q; P = np.dstack([X, Y, np.sqrt(np.maximum(0, 1 - X * X - Y * Y))]); lit = light(X, Y)
def frame(t):
    R = rot(t); p = P @ R; c = np.exp(np.clip(plating(p), -.9, .8) + lit) # p: where each spot was in the painting
    n = R @ DISH; d = off(P[..., 0], P[..., 1], P[..., 2], n); u = np.cross([0, 0, 1.], n); u = np.cross(n, u / np.linalg.norm(u)); side = ((P - n * (P @ n)[..., None]) @ np.float64([.62, -.62, .48])) / np.sin(np.radians(15)) # towards the light
    band = lambda lo, hi, s=.7: (np.clip((d - lo) / s + .5, 0, 1) * np.clip((hi - d) / s + .5, 0, 1))[..., None]; far = side[..., None]
    paint = lambda c, m, col: c * (1 - m) + col * m
    c = paint(c, band(16.6, 17.8) * .55, np.float32([52, 34, 34])); c = paint(c, band(-9, 13.4), np.float32([86, 62, 62]) * np.clip(1 - .62 * far, .45, 1.7)); c = paint(c, band(8.2, 8.9) * .5, np.float32([44, 30, 32])); c = paint(c, band(3.6, 4.3) * .5, np.float32([44, 30, 32])); c = paint(c, band(-9, 2.2) * .75, np.float32([46, 32, 36]))
    c = paint(c, band(13.4, 16.6), np.float32([196, 198, 232]) * np.clip(.93 + .16 * far, .6, 1.12))
    return np.dstack([c, alpha * 255]).clip(0, 255).astype(np.float32)
fr = []
base = at(X, Y, cv2.resize(src, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)); m = COLS * ROWS
for i in range(m):
    t = i / (m - 1); f = frame(t * t * (3 - 2 * t)); w = max(0, 1 - i / 4); f[..., :3] = f[..., :3] * (1 - w) + base * w; fr.append(cv2.resize(f, (N, N), interpolation=cv2.INTER_AREA))
if __name__ == '__main__':
    s = np.vstack([np.hstack(fr[k:k+COLS]) for k in range(0, m, COLS)]).clip(0, 255).astype(np.uint8); cv2.imwrite(f'{A}rocket2d-w-turn.webp', s, [cv2.IMWRITE_WEBP_QUALITY, 86]); print(s.shape, AIM.round(3), 'dish ends at', CX + AIM[0] * RX * .96, CY + AIM[1] * RY * .96)
    b = s[..., 3:] / 255; cv2.imwrite('/tmp/claude-0/s/429118098718/scratchpad/m1.png', s[..., :3] * b + np.float32([50, 20, 10]) * (1 - b))
