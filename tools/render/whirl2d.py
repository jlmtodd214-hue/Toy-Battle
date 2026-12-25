"""The whirlpool that ends a game on the Kiddie Pool's 2D board: python3 tools/render/whirl2d.py
From pool/whirlpool.webp (supplied, seen from straight above) it makes four round pictures that share one centre and turn at
their own speeds: pool2d-w-{outer,mid,core}.webp, and pool2d-w-foam.webp, only the foam, which is drawn inward."""
import cv2, numpy as np
i = cv2.imread('tools/render/pool/whirlpool.webp', -1).astype(np.float32); n = i.shape[0]; i[i[..., 3] < 14] = 0; pm = np.dstack([i[..., :3] * i[..., 3:] / 255, i[..., 3]])
# the hole lies a little off the middle: each ring of the picture is moved so that all turn about the same point
N = 1000; yy, xx = np.mgrid[:N, :N].astype(np.float32); k = n / N; dx, dy = (xx + .5 - N / 2) * k, (yy + .5 - N / 2) * k; r = np.hypot(dx, dy); R = [0, 85, 113, 146, 400, 546]
cx, cy = np.interp(r, R, [626, 627, 634, 636, 630, 629]).astype(np.float32), np.interp(r, R, [639, 625, 614, 604, 618, 622]).astype(np.float32)
o = cv2.remap(pm, cx + dx, cy + dy, cv2.INTER_AREA if k > 2 else cv2.INTER_CUBIC); q = r / k; soft = lambda a, b: np.clip((b - q) / (b - a), 0, 1) ** 1
def save(name, p, half):
    a = np.clip(p[..., 3:], 0, 255); p = np.dstack([p[..., :3] / np.maximum(a, 1) * 255, a]).clip(0, 255); p = p[N // 2 - half:N // 2 + half, N // 2 - half:N // 2 + half]; cv2.imwrite(f'assets/boards/pool2d-w-{name}.webp', p.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); print(name, p.shape)
S = lambda t: t * t * (3 - 2 * t)
save('outer', o, 500); save('mid', o * S(soft(215, 315))[..., None], 320); save('core', o * S(soft(105, 175))[..., None], 180)
white = np.clip((o[..., 2] - 120) / 100, 0, 1) * np.clip(o[..., 3] / 255, 0, 1) * np.clip((q - 90) / 60, 0, 1); f = np.dstack([np.full((N, N, 3), 1, np.float32) * [255, 252, 240], np.full((N, N), 255)]) * white[..., None]; f = cv2.resize(f, (700, 700), interpolation=cv2.INTER_AREA); N = 700; save('foam', f, 350)
# the Caribbean's splash and ring of foam, in the pool's own clear blue
for n in ('splash', 'foam'):
    p = cv2.imread(f'assets/boards/bay2d-{n}.webp', -1).astype(np.float32); g = p[..., :3].mean(2) / 255; ramp = lambda c: np.interp(g, [0, .3, .55, .8, 1], c)
    a = p[..., 3] * (1 if n == 'splash' else 1.25); cv2.imwrite(f'assets/boards/pool2d-w-{n if n == "splash" else "ring"}.webp', np.dstack([ramp([190, 225, 250, 255, 255]), ramp([90, 165, 222, 246, 255]), ramp([0, 20, 120, 226, 255]), a]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86, ])
# the submarine and its torpedo (both supplied)
for n, w in (('submarine', 460), ('torpedo', 320)):
    p = cv2.imread(f'tools/render/pool/{n}.webp', -1).astype(np.float32); p = np.dstack([p[..., :3] * p[..., 3:] / 255, p[..., 3]]); p = cv2.resize(p, (w, round(w * p.shape[0] / p.shape[1])), interpolation=cv2.INTER_AREA); a = p[..., 3:]
    p = np.dstack([p[..., :3] / np.maximum(a, 1) * 255, a]); cv2.imwrite(f'assets/boards/pool2d-w-{n}.webp', p.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(n, p.shape)
