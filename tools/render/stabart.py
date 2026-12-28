"""Hook's two drawings of the stab, cut out of their green paper: python3 tools/render/stabart.py <front picture> <back picture>
The back one gets the curved blade, the buckle and the little cape of the standing Hook (toys2d/hook-back.webp)."""
import sys, cv2, numpy as np
def cut(path):
    i = cv2.imread(path)[..., :3].astype(np.float32); b, g, r = i[..., 0], i[..., 1], i[..., 2]; e = g - np.maximum(r, b)
    return np.dstack([b, np.where(e > 0, np.maximum(r, b), g), r]), np.clip(1 - (e - 12) / 110, 0, 1)
save = lambda s, c, a: cv2.imwrite(f'tools/render/toys2d/hook-stab-{s}.webp', np.dstack([c, a * 255]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 95])
save('front', *cut(sys.argv[1])); c, a = cut(sys.argv[2]); H, W = a.shape
poly = lambda p, s, n=1.: cv2.GaussianBlur(cv2.fillPoly(np.zeros(s, np.float32), [(np.float32(p) * n).astype(np.int32)], 1), (0, 0), 1.2)
o = cv2.imread('tools/render/toys2d/hook-back.webp', -1).astype(np.float32); k = o.shape[0] / 1000; oa = o[..., 3] / 255  # its points are in a drawing 1000 high
def piece(outline, src, dst):                             # the part of the standing Hook inside the outline, moved so that three points fall on three others
    m = poly(outline, oa.shape, k) * oa; M = cv2.getAffineTransform(np.float32(src) * k, np.float32(dst))
    q = cv2.warpAffine(np.dstack([o[..., :3] * m[..., None], m]), M, (W, H), flags=cv2.INTER_LINEAR if abs(np.linalg.det(M[:, :2])) > .8 else cv2.INTER_AREA); return q[..., :3], q[..., 3]
def lay(c, a, q, w, top=None):                            # over the drawing, or under what 'top' keeps in front
    w = w if top is None else w * (1 - top); n = w[..., None] if q is None else w[..., None]
    col = c * a[..., None] * (1 - n) + q * (1 if top is None else (1 - top)[..., None]); al = a * (1 - w) + w; return col / np.maximum(al, 1e-3)[..., None], al
# the blade: the straight one goes, the curved one comes out from under the guard
edge = [(948, 437), (962, 445), (980, 464), (996, 487), (1005, 503)]  # the guard's rim, where the blade comes out
old = poly(edge + [(1020, 512), (1166, 420), (1166, 270), (1110, 270), (985, 375)], (H, W)); a2 = a * (1 - old)
q, w = piece([(707, 447), (703, 440), (720, 395), (760, 100), (890, 100), (890, 330), (766, 469), (763, 474)], [(707, 448), (764, 474), (790, 137)], [(943, 451), (992, 509), (1108, 280)])
guard = poly(edge + [(1015, 560), (900, 645), (815, 640), (815, 415), (900, 415)], (H, W)) * a
c, a = lay(c, a2, q, w, guard)
# the cape and its buckle, under the tail and the sleeve
q, w = piece([(410, 487), (424, 492), (448, 521), (440, 536), (405, 570), (401, 600), (395, 638), (383, 655), (362, 659), (338, 651), (300, 630), (276, 614), (262, 621), (240, 639), (231, 651), (215, 645), (200, 630), (195, 611), (206, 591), (222, 578), (250, 560), (300, 542), (345, 520), (368, 511), (388, 500), (402, 487)], [(405, 527), (198, 600), (385, 662)], [(566, 648), (338, 668), (512, 800)])
hsv = cv2.cvtColor(c.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV); tail = poly([(200, 660), (330, 660), (385, 700), (385, 760), (340, 790), (200, 900)], (H, W)); sleeve = poly([(360, 520), (430, 520), (505, 555), (500, 610), (470, 672), (440, 680), (360, 655)], (H, W))
c, a = lay(c, a, q, w, np.maximum(tail, sleeve) * a)
save('back', c, a)
