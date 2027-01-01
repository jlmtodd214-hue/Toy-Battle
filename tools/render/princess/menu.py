"""The menu's model of Princesses from the player's own picture on pink: python3 tools/render/princess/menu.py <picture>"""
import sys, cv2, numpy as np
a = cv2.imread(sys.argv[1])[..., :3].astype(np.float32); B, G, R = a[..., 0], a[..., 1], a[..., 2]
key = np.clip((np.minimum(R, B) - G) / 250, 0, 1)
bg = ((key > .86).astype(np.uint8)); n, l, st, _ = cv2.connectedComponentsWithStats(bg); bg = np.isin(l, [k for k in range(1, n) if st[k, 4] > 40])  # the cherry trees are pink too, but never this pink
near = cv2.dilate(bg.astype(np.uint8), np.ones((7, 7))) > 0
al = np.where(bg, 0, np.where(near, np.clip((1 - key - .1) / .8, 0, 1), 1)).astype(np.float32); q = np.maximum(al, .2)[..., None]
c = np.where(near[..., None], (a - (1 - q) * np.float32([255, 0, 255])) / q, a)
over = np.where(near, np.clip(np.minimum(c[..., 0], c[..., 2]) - c[..., 1], 0, None) * .8, 0); c[..., 0] -= over; c[..., 2] -= over   # no pink left at the rim
# (its towers stay clear of the buttons above it)
ys, xs = np.where(al > .5); k = 975 / (ys.max() - ys.min()); M = np.float32([[k, 0, 640 - k * (xs.min() + xs.max()) / 2], [0, k, 1126 - k * ys.max()]])
p = cv2.warpAffine(np.dstack([c.clip(0, 255) * al[..., None], al * 255]), M, (1280, 1190), flags=cv2.INTER_AREA)
o = np.dstack([(p[..., :3] / np.maximum(p[..., 3:] / 255, 1e-3)).clip(0, 255), p[..., 3]]).astype(np.uint8); print(k, np.where(o[..., 3] > 128)[0].min())
cv2.imwrite('assets/home/princess2d.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 86])
