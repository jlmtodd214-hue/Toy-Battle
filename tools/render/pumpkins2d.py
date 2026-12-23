"""The Cemetery's 2D boards: the two pumpkins nearest the player get the far ones' face, turned to the player only.
  python3 tools/render/pumpkins2d.py [preview dir]   (after cemetery2d.py)
The far right pumpkin's body is fitted inside the outline of each near one; ring, ground and whatever stands before it stay.
Writes attic2d-r2, -b2 and -card2 (new names, so phones holding the old pictures fetch them): `art` in js/maps.js."""
import os, shutil, sys, cv2, numpy as np
sys.path.insert(0, 'tools/render')
import shrink
R = 105; FAR = {'r': (1350, 361), 'b': (1326, 389)}; NEAR = {'r': [(268, 1238), (1359, 1238)], 'b': [(271, 1264), (1333, 1268)]}
def body(c):
    """The pumpkin in the middle of a cut-out, its glowing mouth and top included."""
    h = cv2.cvtColor(c, cv2.COLOR_BGR2HSV); m = (((h[..., 0] < 17) | (h[..., 0] > 176)) & (h[..., 1] > 195) & (h[..., 2] > 120)) | ((h[..., 0] < 32) & (h[..., 1] > 60) & (h[..., 2] > 243))
    yy, xx = np.mgrid[-R:R, -R:R]; m = (m & (np.hypot(xx / 98, yy / 88) < 1)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8); m = cv2.morphologyEx(cv2.copyMakeBorder(m, 20, 20, 20, 20, cv2.BORDER_CONSTANT), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))[20:-20, 20:-20]
    o = np.zeros_like(m); cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); cv2.drawContours(o, [max(cs, key=cv2.contourArea)], -1, 1, -1); return o
def box(m): ys, xs = np.where(m); return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
prev = []
for v in 'rb':
    f = f'assets/boards/attic2d-{v}.webp'; i = cv2.imread(f); cut = lambda p: i[p[1] - R:p[1] + R, p[0] - R:p[0] + R]
    src = cut(FAR[v]).copy(); s = body(src); x0, y0, x1, y1 = box(s); mid = (x0 + x1) // 2
    for p in NEAR[v]:
        c = cut(p); m = body(c); X0, Y0, X1, Y1 = box(m); g = 1.5; M = cv2.getAffineTransform(np.float32([(x0, y0), (x1, y0), (x0, y1)]), np.float32([(X0 - g, Y0 - g), (X1 + g, Y0 - g), (X0 - g, Y1 + g)]))
        q = cv2.warpAffine(src, M, (2 * R, 2 * R), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); w = cv2.warpAffine(s, M, (2 * R, 2 * R))
        d, lab = cv2.distanceTransformWithLabels(1 - cv2.erode(w, np.ones((3, 3))), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(d == 0); at = np.zeros((lab.max() + 1, 2), int); at[lab[ys, xs]] = np.stack([ys, xs], 1); k = at[lab]; q = np.where((d > 0)[..., None], q[k[..., 0], k[..., 1]], q)  # its rim carried on to the old outline
        a = np.clip(cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3))).astype(np.float32), (0, 0), 1), 0, 1)[..., None]; c[:] = (c * (1 - a) + q * a).clip(0, 255); prev.append(np.hstack([c, cv2.cvtColor(m * 255, cv2.COLOR_GRAY2BGR)]))
    cv2.imwrite(f[:-5] + '2.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 88])
os.replace('assets/boards/attic2d-card.webp', keep := 'assets/boards/attic2d-card.old'); shutil.copy('assets/boards/attic2d-r2.webp', t := 'assets/boards/attic2d-t.webp')
shrink.card(t); os.replace('assets/boards/attic2d-card.webp', 'assets/boards/attic2d-card2.webp'); os.replace(keep, 'assets/boards/attic2d-card.webp'); os.remove(t)
if len(sys.argv) > 1: cv2.imwrite(sys.argv[1] + '/z.png', cv2.resize(np.vstack([np.hstack(prev[:2]), np.hstack(prev[2:])]), None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC))
