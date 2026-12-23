"""The dragon of Castle Field's win (js/win.js): python3 tools/render/dragon2d.py <dragon picture> [preview dir]
Cuts the supplied top view (1536 x 1024, on white) into a body and a wing, so the wings can beat, and makes a blue one:
fort2d-dragon-{r,b}.webp = body (left half) and left wing (right half) on 640-wide cells; fort2d-dragon-shade.webp = its shadow."""
import sys, cv2, numpy as np
src = cv2.imread(sys.argv[1]).astype(np.float32); H, W = src.shape[:2]; y, x = np.mgrid[0:H, 0:W].astype(np.float32); blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
# see-through where it is white: flood in from the edges, then a soft rim whose white is taken out again
near = (src.min(2) > 236).astype(np.uint8); n, lab = cv2.connectedComponents(near); edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); out = np.isin(lab, edge[edge > 0])
core = cv2.erode((~out).astype(np.uint8), np.ones((3, 3))) > 0; inner = cv2.erode(core.astype(np.uint8), np.ones((3, 3))) > 0
w = blur(inner.astype(np.float32), 2.2)[..., None]; fill = blur(src * inner[..., None], 2.2) / np.maximum(w, 1e-3); col = np.where(inner[..., None], src, np.where(w > .02, fill, src)); a = np.clip(blur(core.astype(np.float32), .9) * 1.15 - .08, 0, 1)
# blue: only the red turns, gold and wing skin stay
def blue(c):
    h = cv2.cvtColor((c / 255).astype(np.float32), cv2.COLOR_BGR2HSV); hue = np.where(h[..., 0] > 180, h[..., 0] - 360, h[..., 0]); k = np.clip((15 - hue) / 6, 0, 1)[..., None]
    h2 = h.copy(); h2[..., 0] = 214 + hue * .5; h2[..., 1] = np.clip(h[..., 1] * .98, 0, 1); h2[..., 2] = np.clip(h[..., 2] * 1.02, 0, 1); return c * (1 - k) + cv2.cvtColor(h2, cv2.COLOR_HSV2BGR) * 255 * k
# the body: its trunk, the shoulders in front of the wings and the legs behind them; the wing runs on beneath it to x = 730
SEAM, C = 694, 768.5; d = np.abs(x - C); trunk = np.clip((C - SEAM - d) / 5 + .5, 0, 1); front = (y < 309) & (d < 135); back = (y > 481) & (d < 150)
body = a * np.maximum(trunk, (front | back).astype(np.float32)); wing = a * np.where(x < 560, 1, (x < 730) & (y > 307) & (y < 483)); wing[(y < 300) & (x < 640)] = a[(y < 300) & (x < 640)]
cell = lambda c, m, x0: np.dstack([c, m * 255])[:, x0:x0 + 768]
for v, c in (('r', col), ('b', blue(col))):
    s = np.hstack([cell(c, body, 384), cell(c, wing, 0)]); s = cv2.resize(s, (1280, 853), interpolation=cv2.INTER_AREA); cv2.imwrite(f'assets/boards/fort2d-dragon-{v}.webp', s.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88])
sh = cv2.resize(a, (384, 256), interpolation=cv2.INTER_AREA); sh = blur(cv2.copyMakeBorder(sh, 16, 16, 24, 24, cv2.BORDER_CONSTANT), 4); cv2.imwrite('assets/boards/fort2d-dragon-shade.webp', np.dstack([np.full(sh.shape, 26.), np.full(sh.shape, 40.), np.full(sh.shape, 14.), sh * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])

# the banners that unroll on the loser's castle and cannon towers: the same cloths, cut out of the other player's picture.
# fort2d-banners.webp, cells of 200: row 1 red, row 2 blue; far castle, far left, far right, near castle, near left, near right, long drape.
pics = {v: cv2.imread(f'assets/boards/fort2d-{v}.webp').astype(np.float32) for v in 'rb'}; AT = [(796, 105), (322, 445), (1277, 445), (798, 1385), (322, 1082), (1277, 1082)]
def cloth(i, red, cx, cy):
    c = i[cy - 100 if cy >= 100 else 0:cy + 100, cx - 100:cx + 100]; c = cv2.copyMakeBorder(c, 200 - c.shape[0], 0, 0, 0, cv2.BORDER_REPLICATE); h = cv2.cvtColor(c.astype(np.uint8), cv2.COLOR_BGR2HSV); hue, sat, val = [h[..., k].astype(int) for k in range(3)]
    m = (((hue < 6) | (hue > 172)) if red else ((hue > 98) & (hue < 116))) & (sat > 165) & (val > 90); m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m); k = 1 + np.argmax(st[1:, 4]); m = (lab == k).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5)))
    ct, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); m = cv2.drawContours(np.zeros_like(m), ct, -1, 1, -1); ys, xs = np.nonzero(m); return c, m, (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
sheet = np.zeros((400, 1400, 4), np.float32)
for row, (v, red) in enumerate((('r', True), ('b', False))):
    for k, (cx, cy) in enumerate(AT):
        src2 = ('b' if k < 3 else 'r') if red else ('r' if k < 3 else 'b')   # far = the opponent's: red stands far in Blue's picture
        c, m, bx = cloth(pics[src2], red, cx, cy); cell = np.dstack([c, blur(cv2.dilate(m, np.ones((3, 3))).astype(np.float32), .7) * 255])
        # laid over the old cloth in the picture it is shown on, a touch larger so none of that shows
        _, _, old = cloth(pics['rb'[src2 == 'r']], not red, cx, cy); sx, sy = (old[2] - old[0] + 5) / (bx[2] - bx[0]), (old[3] - old[1] + 5) / (bx[3] - bx[1]); M = np.float32([[sx, 0, old[0] - 2.5 - bx[0] * sx], [0, sy, old[1] - 2.5 - bx[1] * sy]])
        pre = cell.copy(); pre[..., :3] *= cell[..., 3:] / 255; o = cv2.warpAffine(pre, M, (200, 200), flags=cv2.INTER_LINEAR); o[..., :3] /= np.maximum(o[..., 3:] / 255, 1e-3); sheet[row * 200:row * 200 + 200, k * 200:k * 200 + 200] = o
    # the long drape: 56 x 190, folds, gold edge and point
    s = 4; h, w = 200 * s, 200 * s; Y, X = np.mgrid[0:h, 0:w].astype(np.float32) / s; u = (X - 100) / 27; end = 176 + 16 * (1 - np.abs(u)); m = (np.abs(u) < 1) & (Y > 4) & (Y < end); g = (np.abs(u) > .8) & m | (m & (Y > end - 6))
    lit = 1 + .13 * np.sin(u * 5.2 + .7) - .1 * u + .1 * (1 - Y / 190); base = np.float32([42, 34, 226] if red else [250, 112, 14]); c = np.where(g[..., None], np.float32([60, 178, 246]), base) * lit[..., None]
    crown = np.array([[-15, 10], [-18, -9], [-8, -2], [0, -14], [8, -2], [18, -9], [15, 10]], np.float32); p = ((crown * .95 + [100, 74]) * s).astype(np.int32); cr = cv2.fillPoly(np.zeros((h, w), np.uint8), [p], 1) > 0; c[cr] = np.float32([52, 186, 252]) * np.clip(lit[cr], .9, 1.1)[:, None]
    o = np.dstack([c, m * 255.]).astype(np.float32); o[..., :3] *= o[..., 3:] / 255; o = cv2.resize(o, (200, 200), interpolation=cv2.INTER_AREA); o[..., :3] /= np.maximum(o[..., 3:] / 255, 1e-3); sheet[row * 200:row * 200 + 200, 1200:] = o
cv2.imwrite('assets/boards/fort2d-banners.webp', sheet.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
# fire and smoke: fort2d-fire.webp, cells of 160: two flames, two puffs of smoke
rng = np.random.default_rng(5); N = 160; Y, X = np.mgrid[0:N, 0:N].astype(np.float32); X, Y = (X - 79.5) / 80, (Y - 79.5) / 80
def cloud(k, seed):
    q = np.random.default_rng(seed); return sum(cv2.resize(q.random((c, c), dtype=np.float32), (N, N), interpolation=cv2.INTER_CUBIC) * a for c, a in ((4, .5), (8, .3), (16, .2))) * k
def ramp(t, stops): t = np.clip(t, 0, 1); return np.dstack([np.interp(t, [s[0] for s in stops], [s[1][j] for s in stops]) for j in range(4)])
fire = [ramp(1.25 - np.hypot(X, Y) * 1.15 - cloud(.75, sd) + .1, [(0, (20, 30, 190, 0)), (.16, (22, 52, 226, 150)), (.36, (30, 120, 252, 225)), (.62, (70, 205, 255, 245)), (.95, (215, 250, 255, 255))]) for sd in (3, 8)]
smoke = []
for sd in (21, 34):
    n = cloud(1, sd); d = np.clip((1.02 - np.hypot(X, Y) - n * .55) * 2.6, 0, 1); lum = 118 + 95 * np.clip(.55 - Y * .6 - X * .25 + (n - .5) * .8, 0, 1); smoke.append(np.dstack([lum * 1.0, lum * .98, lum * .96, d * 215]))
cv2.imwrite('assets/boards/fort2d-fire.webp', np.hstack(fire + smoke).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
