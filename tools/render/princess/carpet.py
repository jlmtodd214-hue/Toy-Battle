"""The palace's flying carpet, from the player's picture (its glow cut away): python3 tools/render/princess/carpet.py <picture>"""
import sys, cv2, numpy as np
a = cv2.imread(sys.argv[1], -1).astype(np.float32); al = a[..., 3]; rgb = a[..., :3]
hard = (al > 244).astype(np.uint8); hard = cv2.morphologyEx(hard, cv2.MORPH_OPEN, np.ones((5, 5)))
n, l, st, _ = cv2.connectedComponentsWithStats(hard); m = (l == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
inv, li, si, _ = cv2.connectedComponentsWithStats(1 - m); m[np.isin(li, [i for i in range(1, inv) if si[i, 4] < 4000])] = 1   # no holes in the cloth
soft = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.2); ys, xs = np.where(m); x0, x1, y0, y1 = xs.min() - 6, xs.max() + 7, ys.min() - 6, ys.max() + 7
p = np.dstack([rgb * soft[..., None], soft * 255])[y0:y1, x0:x1]; W = 480; H = round(W * p.shape[0] / p.shape[1]); p = cv2.resize(p, (W, H), interpolation=cv2.INTER_AREA)
o = np.dstack([(p[..., :3] / np.maximum(p[..., 3:] / 255, 1e-3)).clip(0, 255), p[..., 3]]); cv2.imwrite('assets/boards/princess2d-carpet.webp', o.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(W, H, st[1:, 4].max())
