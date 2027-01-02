"""The castle's rose under its glass, from the player's three pictures: python3 tools/render/princess/rose.py <rose> <petals> <bare rose>
Writes assets/boards/princess2d-rose.webp, one sheet of parts, and prints where each is on it ([x, y, w, h], and where it belongs in the
whole picture, which is 512 x 768): the wood, the plant without its flower, the sepals left open, the glass, the flower in 8 petals, its
sepals closed, and the 8 loose petals."""
import sys, cv2, json, numpy as np
full, loose, bare = (cv2.imread(p, -1).astype(np.float32) for p in sys.argv[1:4]); HALF = .5
b, g, r, al = (bare[..., i] for i in range(4)); Y, X = np.mgrid[:1536, :1024]; K = np.ones((3, 3), np.uint8)
def biggest(m, n=1):
    k, l, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8)); o = 1 + np.argsort(-st[1:, 4])[:n]; return np.isin(l, o)
green = biggest(cv2.morphologyEx(((al > 120) & (g > b + 22) & (g > r - 4)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((5, 5))) * (Y < 1292))
green |= (Y > 448) & (Y < 475) & (X > 468) & (X < 550) & (al > 120)                     # the cut end of the stem
green = cv2.dilate(green.astype(np.uint8), K) > 0
wood = (Y > 1188) & ~green; cup = green & (Y < 536); stem = green & ~cup; glass = ~green & ~wood
parts = []
def part(name, img, mask, scale, feather=.7):
    a = img.copy(); m = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), feather) if feather else mask.astype(np.float32); a[..., 3] *= m; a[..., 3][a[..., 3] < 3] = 0
    ys, xs = np.where(a[..., 3] > 3); s = round(1 / scale); x0, y0 = xs.min() // 4 * 4, ys.min() // 4 * 4; x1, y1 = (xs.max() + 4) // 4 * 4, (ys.max() + 4) // 4 * 4; a = a[y0:y1, x0:x1]
    w, h = round((x1 - x0) * scale), round((y1 - y0) * scale); p = np.dstack([a[..., :3] * a[..., 3:] / 255, a[..., 3]]); p = cv2.resize(p, (w, h), interpolation=cv2.INTER_AREA)
    p[..., :3] = (p[..., :3] / np.maximum(p[..., 3:] / 255, 1e-3)).clip(0, 255); parts.append((name, p, x0 * HALF, y0 * HALF))
part('wood', bare, wood, .5, 0); part('stem', bare, stem, .5, 0); part('cup', bare, cup, .5, 0); part('glass', bare, glass, .5, 0)
# the flower: every pixel of it goes to one of its petals, outlined by hand on the picture (270, 180 and three times as large)
fb, fg, fr, fa = (full[..., i] for i in range(4)); red = biggest((fa > 244) & (fr > fg + 40) & (Y < 560)); leaf = biggest((fa > 200) & (fg > fb + 22) & (fg > fr - 4) & (Y > 440) & (Y < 568))
OUT = [[(60,270),(270,312),(270,352),(310,385),(345,420),(388,535),(450,605),(500,740),(545,830),(584,895),(600,930),(530,1040),(300,960),(190,700),(180,500)],
 [(1194,270),(1300,250),(1410,290),(1360,450),(1270,600),(1250,760),(1160,940),(900,1060),(830,1060),(812,990),(848,900),(862,775),(935,690),(1048,512),(1100,455),(1190,412)],
 [(340,350),(450,362),(670,410),(1048,512),(935,690),(862,775),(848,900),(812,990),(830,1060),(530,1060),(600,930),(584,895),(545,830),(500,740),(450,605),(388,535),(345,420)],
 [(268,352),(262,250),(300,140),(360,110),(525,183),(578,207),(540,232),(505,282),(430,252),(408,280),(382,350),(340,350),(343,400),(310,385)],
 [(525,183),(700,45),(770,45),(872,103),(780,148),(740,170),(655,230),(578,207)],
 [(872,103),(1050,55),(1135,65),(1200,290),(1190,412),(1100,455),(1048,512),(1020,310),(1022,200),(990,175),(900,148),(780,148)],
 [(430,252),(505,282),(540,232),(580,207),(655,230),(840,300),(670,410),(450,362),(382,350),(408,280)],
 [(655,230),(740,170),(780,148),(900,148),(990,175),(1022,200),(1020,310),(1048,450),(1048,512),(670,410),(840,300)]]
lab = np.zeros(red.shape, np.int32)
for i, p in enumerate(OUT): cv2.fillPoly(lab, [np.array([(round(270 + x / 3), round(180 + y / 3)) for x, y in p], np.int32)], i + 1)
lab[~red] = 0; d, near = cv2.distanceTransformWithLabels((lab == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ids = np.zeros(near.max() + 1, np.int32); ids[near[lab > 0]] = lab[lab > 0]; who = np.where(red, ids[near], 0)
edge = cv2.erode((fa > 200).astype(np.uint8), K)
for i in range(8): part(f'p{i}', full, (cv2.dilate((who == i + 1).astype(np.uint8), K, iterations=2) > 0) & (edge > 0) & (red | leaf), .5)
part('leaf', full, cv2.dilate(leaf.astype(np.uint8), K) * edge, .5)
n, l, st, _ = cv2.connectedComponentsWithStats((loose[..., 3] > 120).astype(np.uint8)); big = [i for i in range(1, n) if st[i, 4] > 9000]; big.sort(key=lambda i: (st[i, 1] > 500, st[i, 0])); assert len(big) == 8, len(big)
for j, i in enumerate(big): part(f'l{j}', loose, l == i, .4)
W = 1032; x = y = row = 0; at = {}; place = []
for name, p, ox, oy in sorted(parts, key=lambda q: -q[1].shape[0]):
    h, w = p.shape[:2]
    if x + w > W: x = 0; y += row + 4; row = 0
    place.append((p, x, y)); at[name] = [x, y, w, h] + ([] if name[0] == 'l' and name[1:].isdigit() else [int(ox), int(oy)]); x += w + 4; row = max(row, h)
o = np.zeros((y + row, W, 4), np.float32)
for p, x, y in place: o[y:y + p.shape[0], x:x + p.shape[1]] = p
cv2.imwrite('assets/boards/princess2d-rose.webp', o.round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(o.shape); print(json.dumps(at).replace('"', '').replace('], ', '],\n  '))
