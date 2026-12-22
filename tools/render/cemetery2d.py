"""The Cemetery's 2D boards, attic2d-r/b.webp, from the two supplied pictures.
  python3 tools/render/cemetery2d.py <red view picture> <blue view picture>
The blue view is used as supplied. The red view's far side did not match the map's rules, so it is taken from the other
picture (same place, right paths) and joined across the middle. Both get the missing path along the near fence."""
import sys, cv2, numpy as np
R, B = (cv2.imread(p)[:, :1240] for p in sys.argv[1:3])
R, B = R[:1267], B[:1268]
path_src = B[106:150, 492:896].copy()

def grass(img):
    h = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    m = ((h[..., 0] > 34) & (h[..., 0] < 54) & (h[..., 1] > 150) & (h[..., 2] > 120)).astype(np.uint8)
    return cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5)))

def erase(img, box):
    """Cover an ornament with the piece of clean grass whose edges fit best."""
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0; ok = grass(img)
    ring = np.zeros((h, w), np.uint8); ring[:6] = ring[-6:] = 1; ring[:, :6] = ring[:, -6:] = 1
    ring &= ok[y0:y1, x0:x1]
    frac = cv2.boxFilter(ok.astype(np.float32), -1, (w, h), anchor=(0, 0), borderType=cv2.BORDER_CONSTANT)[:img.shape[0]-h+1, :img.shape[1]-w+1]
    d = cv2.matchTemplate(img, img[y0:y1, x0:x1], cv2.TM_SQDIFF, mask=ring * 255)
    d[frac < .995] = np.inf; _, _, (sx, sy), _ = cv2.minMaxLoc(np.where(np.isfinite(d), d, 1e30).astype(np.float32)); print('erase', box, 'from', sx, sy, frac.max())
    a = np.zeros((h, w), np.float32); a[5:-5, 5:-5] = 1; a = cv2.GaussianBlur(a, (0, 0), 2.5)[..., None]
    img[y0:y1, x0:x1] = img[y0:y1, x0:x1] * (1 - a) + img[sy:sy+h, sx:sx+w] * a

def near_path(img, x0, x1, y, boxes, fire, to):
    """The path from the home base to the corner base, with the ornaments in its way cleared and the fire moved aside."""
    keep = img.copy(); f = keep[fire[1]:fire[3], fire[0]:fire[2]].copy()
    for b in boxes + [fire]: erase(img, b)
    fm = (grass(f) == 0).astype(np.uint8); fm = cv2.morphologyEx(fm, cv2.MORPH_OPEN, np.ones((5, 5)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(fm); fm = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8); fm = cv2.morphologyEx(fm, cv2.MORPH_CLOSE, np.ones((9, 9)))
    fm = cv2.GaussianBlur(cv2.erode(fm, np.ones((2, 2))).astype(np.float32), (0, 0), .8)[..., None]
    h = path_src.shape[0]; p = cv2.resize(path_src, (x1 - x0, h), interpolation=cv2.INTER_CUBIC)
    hs = cv2.cvtColor(p, cv2.COLOR_BGR2HSV); m = ((hs[..., 0] < 27) & (hs[..., 1] > 120)).astype(np.uint8)  # sand only
    m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9))), cv2.MORPH_OPEN, np.ones((9, 9)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = cv2.dilate((lab == 1 + st[1:, 4].argmax()).astype(np.uint8), np.ones((3, 3)))
    m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.2)[..., None]
    near = img[y:y+h, x0:x1]; near[:] = near * (1 - m) + p * m
    # the buildings and the corner base stay in front of the path's ends
    fx, fy = to; t = img[fy:fy+f.shape[0], fx:fx+f.shape[1]]; t[:] = t * (1 - fm) + f * fm
    return keep

def front(img, keep, poly):
    m = np.zeros(img.shape[:2], np.float32); cv2.fillPoly(m, [np.array(poly)], 1); m = cv2.GaussianBlur(m, (0, 0), .8)[..., None]
    img[:] = img * (1 - m) + keep * m

# ---- red view: far side of B laid over R, stretched to meet it in the middle
xs = np.interp(np.arange(1240), [0, 192, 428, 627, 829, 1050, 1239], [0, 204, 425, 621, 820, 1026, 1239]).astype(np.float32)
ys = np.interp(np.arange(1267), [0, 280, 459, 640, 1266], [0, 304, 484, 665, 1267]).astype(np.float32)
W = cv2.remap(B, *np.meshgrid(xs, ys), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
g = [cv2.cvtColor(i, cv2.COLOR_BGR2GRAY) for i in (R, W)]
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(g[0], g[1], None)
fade = np.interp(np.arange(1267), [400, 540], [0, 1]).astype(np.float32)[:, None]
gx, gy = np.meshgrid(np.arange(1240, dtype=np.float32), np.arange(1267, dtype=np.float32))
flow = cv2.GaussianBlur(np.clip(flow, -14, 14), (0, 0), 5) * np.interp(np.arange(1240), [130, 230, 1000, 1080], [0, 1, 1, 0])[None, :, None].astype(np.float32)
W = cv2.remap(W, gx + flow[..., 0] * fade, gy + flow[..., 1] * fade, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
# least visible seam between the two
c = cv2.GaussianBlur(np.abs(W.astype(np.float32) - R).sum(2), (0, 0), 2); lo, hi = 535, 625; c[:596, :130] += 900; c[:602, 1090:] += 900  # below the side fences
e = c[lo:hi].copy()
for x in range(1, 1240): p = e[:, x-1]; e[:, x] += np.minimum(p, np.minimum(np.r_[p[1:], 1e9], np.r_[1e9, p[:-1]]))
k = int(e[:, -1].argmin()); seam = np.zeros(1240, int)
for x in range(1239, -1, -1):
    seam[x] = lo + k
    if x: s = range(max(0, k-1), min(hi-lo, k+2)); k = min(s, key=lambda q: e[q, x-1])
a = cv2.GaussianBlur((np.arange(1267)[:, None] < seam[None]).astype(np.float32), (0, 0), 3)[..., None]
red = (W * a + R * (1 - a)).astype(np.uint8)
# the blue house from R in place of the red one
bx0, by0, bx1, by1 = 915, 0, 1130, 186; h = R[by0:by1, bx0:bx1]
m = np.full(h.shape[:2], cv2.GC_PR_BGD, np.uint8); m[14:172, 22:172] = cv2.GC_PR_FGD; m[40:160, 40:150] = cv2.GC_FGD; m[-6:] = m[:, :5] = m[:, 178:] = cv2.GC_BGD
m[grass(h) == 1] = cv2.GC_BGD
cv2.grabCut(h, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
m = ((m == 1) | (m == 3)).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3))); n, lab, st, _ = cv2.connectedComponentsWithStats(m); m = (lab == 1 + st[1:, 4].argmax()).astype(np.uint8)
m[:168, 90:] = 1  # with what stands right of it, to cover the red house's edge
HOUSE = (h.copy(), m)
def put_house(img, x, y, k):
    h, m = HOUSE; s = (round(h.shape[1] * k), round(h.shape[0] * k)); h = cv2.resize(h, s, interpolation=cv2.INTER_CUBIC)
    a = cv2.GaussianBlur(cv2.resize(m.astype(np.float32), s), (0, 0), .7); a[:, -8:] *= np.linspace(1, 0, 8); a = a[..., None]; t = img[y:y+s[1], x:x+s[0]]; t[:] = t * (1 - a) + h * a
put_house(red, 893, 0, 1.0)
kr = near_path(red, 270, 780, 1130, [(382, 1080, 452, 1160), (492, 1082, 560, 1165)], (596, 1084, 676, 1170), (556, 1048))
front(red, kr, [(96, 1030), (292, 1050), (294, 1150), (290, 1160), (290, 1245), (96, 1245)])
front(red, kr, [(766, 1100), (780, 1092), (905, 1092), (916, 1110), (916, 1200), (766, 1200)])
blue = B.copy()
kb = near_path(blue, 285, 775, 1136, [(385, 1105, 452, 1178), (490, 1096, 556, 1176)], (582, 1088, 660, 1172), (548, 1062))
front(blue, kb, [(96, 1060), (300, 1120), (306, 1165), (306, 1190), (320, 1190), (320, 1268), (96, 1268)])
front(blue, kb, [(761, 1130), (773, 1121), (890, 1121), (899, 1135), (899, 1200), (761, 1200)])
for v, i in (('r', red), ('b', blue)):
    i = cv2.resize(i, (1600, 1600), interpolation=cv2.INTER_LANCZOS4); i = cv2.addWeighted(i, 1.35, cv2.GaussianBlur(i, (0, 0), 1.2), -.35, 0)
    cv2.imwrite(f'assets/boards/attic2d-{v}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 86])
