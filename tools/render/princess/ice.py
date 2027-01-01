"""The ice over a frozen card (assets/ui/ice.webp), and the cyan jewel's plate without room for Skip (ask-c2.webp): python3 tools/render/princess/ice.py"""
import cv2, numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter as blur
W, H = 448, 706; rng = np.random.default_rng(11); yy, xx = np.mgrid[:H, :W].astype(np.float32)
# the card in its picture: the tab and the body; ice is thickest along its edge
m = np.zeros((H, W), np.uint8); cv2.rectangle(m, (24, 148), (424, 690), 255, -1); cv2.rectangle(m, (110, 42), (340, 160), 255, -1)
inn = cv2.distanceTransform(m, cv2.DIST_L2, 5)
def facets(n, seed):
    r = np.random.default_rng(seed); p = np.c_[r.uniform(0, W, n), r.uniform(0, H, n)]; d, i = cKDTree(p).query(np.c_[xx.ravel(), yy.ravel()], k=2)
    a = r.uniform(0, 2 * np.pi, n); tone = r.uniform(.25, .9, n); i0 = i[:, 0]; slope = ((xx.ravel() - p[i0, 0]) * np.cos(a[i0]) + (yy.ravel() - p[i0, 1]) * np.sin(a[i0])) / 90
    return (tone[i0] + slope * .35).reshape(H, W).clip(0, 1), (d[:, 1] - d[:, 0]).reshape(H, W)
big, be = facets(26, 3); small, se = facets(120, 5)
wob = blur(rng.normal(size=(H, W)), 9); wob /= abs(wob).max(); near = np.clip(1 - (inn + wob * 26) / 92, 0, 1)
tone = big * .6 + small * .4; line = np.exp(-(be / 2.6) ** 2) * .9; fine = np.exp(-(se / 1.7) ** 2) * near ** .7 * .7
deep, mid, pale = np.float32([22, 120, 214]), np.float32([96, 206, 252]), np.float32([232, 251, 255])
c = np.where(tone[..., None] < .5, deep + (mid - deep) * (tone[..., None] * 2), mid + (pale - mid) * (tone[..., None] * 2 - 1))
al = .40 + .18 * tone + .42 * near ** 1.2
white = np.clip(line * .75 + fine + np.exp(-((inn - 9) / 5) ** 2) * .9 + np.clip(near - .55, 0, 1) * 1.1 * (.5 + .5 * small), 0, 1)
band = np.exp(-(((xx + yy * .55 - 300) / 26) ** 2)) * .5 + np.exp(-(((xx + yy * .55 - 366) / 9) ** 2)) * .4; white = np.clip(white + band * (.5 + .5 * big), 0, 1)   # the light on it
c = c + (255 - c) * white[..., None]; al = np.clip(np.maximum(al, white * .93), 0, .96)
al *= 1 - .62 * np.exp(-(((xx - 225) / 62) ** 4 + ((yy - 112) / 48) ** 4))   # thin over the number
o = np.dstack([c[..., ::-1], al * 255]).clip(0, 255).astype(np.uint8); cv2.imwrite('assets/ui/ice.webp', cv2.resize(o, (336, 530), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 82])
r = lambda n: cv2.imread(f'assets/ui/{n}.webp', cv2.IMREAD_UNCHANGED).astype(np.float32)
c, d, e = r('ask-c'), r('ask-r'), r('ask-r2'); q = e.copy(); q[..., :3] = e[..., :3] + cv2.GaussianBlur((c - d)[..., :3] * (d[..., 3:] > 200), (0, 0), 6); cv2.imwrite('assets/ui/ask-c2.webp', q.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
