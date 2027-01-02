"""The jewels of the princesses' castles, from the player's pictures on pink: python3 tools/render/princess/gem.py <picture> y (gold: the lasso) | f (red: the rose)"""
import sys, cv2, numpy as np
a = cv2.imread(sys.argv[1])[..., :3].astype(np.float32); key = np.clip((np.minimum(a[..., 2], a[..., 0]) - a[..., 1]) / 250, 0, 1); al = np.clip((1 - key - .12) / .76, 0, 1)
n, l, st, _ = cv2.connectedComponentsWithStats((key > .5).astype(np.uint8)); out = np.isin(l, [i for i in range(1, n) if st[i, 4] > 4000]); near = cv2.dilate(out.astype(np.uint8), np.ones((9, 9))) > 0; al = np.where(near, al, 1)
c = np.where(near[..., None], a - (1 - al[..., None]) * np.float32([255, 0, 255]), a) / np.maximum(al, .2)[..., None]; c[..., 0] = np.where(near, np.minimum(c[..., 0], c[..., 1]), c[..., 0])
g = cv2.imread('assets/ui/gem-c.webp', -1)[..., 3]; ys, xs = np.where(g > 128); y2, x2 = np.where(al > .5); k = (xs.max() - xs.min()) / (x2.max() - x2.min()), (ys.max() - ys.min()) / (y2.max() - y2.min())
M = np.float32([[k[0], 0, xs.min() - k[0] * x2.min()], [0, k[1], ys.min() - k[1] * y2.min()]]); big = np.dstack([c.clip(0, 255) * al[..., None], al * 255]); big = cv2.GaussianBlur(big, (0, 0), .35 / k[0])
p = cv2.warpAffine(big, M, g.shape[::-1], flags=cv2.INTER_LINEAR); o = np.dstack([(p[..., :3] / np.maximum(p[..., 3:] / 255, 1e-3)).clip(0, 255), p[..., 3]]); cv2.imwrite(f'assets/ui/gem-{sys.argv[2]}.webp', o.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(k)
