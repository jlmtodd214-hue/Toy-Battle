"""The painted cards with a cartoon finish to go with the toy chest: python3 tools/render/toon.py <out folder> [1 2 3: how strong]
Richer, warmer colour, smoother paint, and light from above that rounds the edges. Reads the pictures in assets."""
import sys, os, glob, cv2, numpy as np
sys.argv, args = sys.argv[:1], sys.argv[1:]
sys.path.insert(0, os.path.dirname(__file__)); import backs
from concurrent.futures import ProcessPoolExecutor
G = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
def colour(rgb, s, warm=1):
    x = rgb.clip(0, 255).astype(np.uint8); soft = cv2.bilateralFilter(cv2.bilateralFilter(x, 7, 34, 4), 7, 26, 4).astype(np.float32); x = x * (1 - .75 * s) + soft * .75 * s
    lum = (x @ np.float32((.114, .587, .299)))[..., None]; x = lum + (x - lum) * (1 + .42 * s); t = np.clip(x / 255, 0, 1); x = 255 * (t + s * .55 * (t * t * (3 - 2 * t) - t)); return x * np.float32((1 - .07 * s * warm, 1, 1 + .04 * s * warm))
def light(x, m, s, wide, up=1., down=1.):
    """m: the shape, 0..1. A bright rounded upper edge, a deep lower one, and a soft sheen over the top half."""
    f = np.pad(m, 40, constant_values=0); b = G(f, wide); gy = cv2.Sobel(b, cv2.CV_32F, 0, 1)[40:-40, 40:-40] * wide * .33; gx = cv2.Sobel(b, cv2.CV_32F, 1, 0)[40:-40, 40:-40] * wide * .33; l = gy * .92 + gx * .4
    hi = np.clip(l, 0, 1)[..., None] * s * up; lo = np.clip(-l, 0, 1)[..., None] * s * down; x = x + (255 - x) * hi * .62; return x * (1 - lo * np.float32((.52, .66, .50)))
def sheet(q):
    t, s, out = q[:3]; m = cv2.imread(f'assets/ui/cards-{t}.webp', cv2.IMREAD_UNCHANGED); a = m[..., 3].astype(np.float32) / 255; big, _ = backs.shape(t, 4); one = cv2.resize(big, (448, 706), interpolation=cv2.INTER_AREA).astype(np.float32) / 255; sh = np.hstack([one] * 6)
    x = colour(m[..., :3].astype(np.float32), s, .4); x = light(x, sh, s, 9, .8, 1.05); x = light(x, sh, s, 3, .55, .5)
    d = cv2.distanceTransform((sh > .5).astype(np.uint8), cv2.DIST_L2, 5); rim = np.clip((3.4 * s + .4 - d) / 1.4, 0, 1)[..., None] * s * .8 * (sh > .02)[..., None]; x = x * (1 - rim) + np.float32((40, 20, 92) if t == 'red' else (96, 38, 18)) * rim   # a deep line in the card's own colour
    yy = np.linspace(0, 1, 706, dtype=np.float32)[:, None, None]; x = x * (1 + s * (.13 - .26 * yy)); cv2.imwrite(f'{out}/cards-{t}-{q[3]}.webp', np.dstack([x.clip(0, 255), m[..., 3]]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
def art(q):
    f, s, out, n = q; m = cv2.imread(f, cv2.IMREAD_UNCHANGED); a = m[..., 3].astype(np.float32) / 255; h, w = a.shape; g = G(a, 3); fill = G(m[..., :3].astype(np.float32) * a[..., None], 3) / np.maximum(g, .02)[..., None]; x = np.where(a[..., None] > .9, m[..., :3], fill).astype(np.float32)
    x = colour(x, s); x = light(x, a, s, 11, .55, .75); x = light(x, a, s, 3.5, .5, .35)
    lum = x.mean(2); x = x + (np.clip((G(lum, 1.2) - G(lum, 9)) / 60, 0, 1) * 46 * s)[..., None]                                         # shine on what is already bright
    o = np.clip(G(cv2.dilate(a, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3 + 2 * round(1.6 * s),) * 2)), .8), 0, 1); x = x * a[..., None] + np.float32((22, 18, 44)) * (1 - a)[..., None]   # an even dark line round the toy
    cv2.imwrite(f'{out}/{os.path.basename(f)[:-5]}-{n}.webp', np.dstack([x.clip(0, 255), np.maximum(o, a) * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
def board(q):
    s, out, n = q; m = cv2.imread('assets/ui/card-board.webp', cv2.IMREAD_UNCHANGED); a = m[..., 3].astype(np.float32) / 255; h, w = a.shape; x = colour(m[..., :3].astype(np.float32), s, 1.6); y, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    r = np.hypot((xx - w / 2) / w, (y - h * .42) / h); x = x * (1 + s * (.16 - .62 * np.clip(r, 0, .7) ** 1.5))[..., None]; x = light(x, a, s, 9, .0, .0); inn = 1 - np.clip(G(a, 9) * 1.0, 0, 1); x = x * (1 - np.clip(inn * 1.1, 0, .6) * s)[..., None]
    cv2.imwrite(f'{out}/card-board-{n}.webp', np.dstack([x.clip(0, 255), m[..., 3]]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 85])
if __name__ == '__main__':
    with ProcessPoolExecutor(2) as p:
        for n in [int(v) for v in args[1:]] or (1, 2, 3):
            s = (0, .45, .8, 1.15)[n]; list(p.map(art, [(f, s, args[0], n) for f in glob.glob('assets/cards/*-brush.webp')])); list(p.map(sheet, [(t, s, args[0], n) for t in ('red', 'blue')])); board((s, args[0], n))
