"""The hair that hangs from the tower, as a rope of its own: python3 tools/render/princess/hair.py
Writes the hair laid out straight (assets/boards/princess2d-hair.webp), each side's tower without it (…-bald-r/b.webp) and, for js/hair.js, where it hangs."""
import cv2, json, sys, numpy as np
from scipy.interpolate import splprep, splev
B = {c: cv2.imread(f'assets/boards/princess2d-{c}.webp')[..., :3] for c in 'rb'}
# along its middle, from the window to the tip, on Red's side; Blue's tower is the same picture, smaller
MID = np.float32([(258, 168), (244, 190), (233, 222), (222, 262), (210, 303), (195, 348), (184, 392), (168, 436), (152, 482), (143, 524), (150, 566), (157, 600), (148, 630), (124, 648)]) / 1.45 + [80, 780]
W = 52; N = 360   # the strip: half its width, and its steps
def side(c):
    if c == 'r': return np.eye(2, 3, dtype=np.float32), MID
    a = cv2.cvtColor(B['r'], cv2.COLOR_BGR2GRAY)[800:1240, 150:420]; b = cv2.cvtColor(B['b'], cv2.COLOR_BGR2GRAY)[60:640, 1060:1560]; best = (-1,)
    for k in np.arange(.68, .82, .0025):
        q = cv2.matchTemplate(b, cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA), cv2.TM_CCOEFF_NORMED); _, v, _, p = cv2.minMaxLoc(q)
        if v > best[0]: best = (v, k, p)
    v, k, p = best; print('blue', round(v, 3), round(k, 4), p); M = np.float32([[k, 0, 1060 + p[0] - 150 * k], [0, k, 60 + p[1] - 800 * k]]); return M, cv2.transform(MID[None], M)[0]
def mask(im, mid, k):
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV); gold = ((hsv[..., 0] > 9) & (hsv[..., 0] < 29) & (hsv[..., 1] > 70) & (hsv[..., 2] > 120)).astype(np.uint8)
    near = np.zeros(im.shape[:2], np.uint8); cv2.polylines(near, [np.int32(mid)], False, 1, int(56 * k)); core = np.zeros_like(near); cv2.polylines(core, [np.int32(mid)], False, 1, int(14 * k))
    m = ((gold & near) | core).astype(np.uint8); m = cv2.morphologyEx(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7))), cv2.MORPH_OPEN, np.ones((3, 3)))
    n, l, st, _ = cv2.connectedComponentsWithStats(m); return (l == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
out = {}
for c in 'rb':
    M, mid = side(c); k = float(M[0, 0]); m = mask(B[c], mid, k)
    tck, _ = splprep(mid.T, s=14 * k * k, k=3); fine = np.array(splev(np.linspace(0, 1, 4000), tck)).T; d = np.r_[0, np.cumsum(np.hypot(*np.diff(fine, axis=0).T))]; L = d[-1]
    at = np.array([[np.interp(t, d, fine[:, j]) for j in (0, 1)] for t in np.linspace(0, L, N)]); out[c] = {'k': round(k, 4), 'len': round(float(L), 1), 'at': [[round(float(x), 1), round(float(y), 1)] for x, y in at[::15].tolist() + [at[-1].tolist()]]}
    if c == 'r':
        g = np.gradient(at, axis=0); g /= np.hypot(*g.T)[:, None]; nor = np.c_[-g[:, 1], g[:, 0]]; off = np.linspace(-W / 2, W / 2, W * 2)
        mx = (at[:, 0][None] + off[:, None] * nor[:, 0][None]).astype(np.float32); my = (at[:, 1][None] + off[:, None] * nor[:, 1][None]).astype(np.float32); mx, my = (cv2.resize(v, (int(L * 2), W * 2)) for v in (mx, my))
        al = cv2.GaussianBlur(m.astype(np.float32), (0, 0), .8); rgb = B[c].astype(np.float32); w = al[..., None] * m[..., None]; spread = cv2.GaussianBlur(rgb * w, (0, 0), 2) / np.maximum(cv2.GaussianBlur(w[..., 0], (0, 0), 2)[..., None], 1e-3); rgb = np.where(m[..., None] > 0, rgb, spread)
        n = mx.shape[1]; X = np.arange(n) * 707 / n; lo = np.interp(X, [0, 100, 150, 200, 300, 420, 500, 560, 620, 707], [49, 43, 26, 13, 9, 8, 11, 17, 27, 38]); hi = np.interp(X, [0, 100, 150, 200, 300, 420, 500, 560, 620, 707], [74, 70, 73, 80, 88, 87, 94, 93, 74, 66]); Y = np.arange(W * 2)[:, None]
        keep = np.clip(Y - lo + .5, 0, 1) * np.clip(hi - Y + .5, 0, 1)   # only the hair, nothing of what is behind it
        st = np.dstack([cv2.remap(rgb, mx, my, cv2.INTER_CUBIC), cv2.remap(al, mx, my, cv2.INTER_LINEAR) * keep * 255]).clip(0, 255).astype(np.uint8); cv2.imwrite('assets/boards/princess2d-hair.webp', st, [cv2.IMWRITE_WEBP_QUALITY, 90]); print('strip', st.shape)
    # the tower without it (the first bit, over the window, stays)
    off_ = cv2.dilate(m, np.ones((9, 9))); top = int(at[int(N * .035)][1]); off_[:top] = 0; bald = cv2.inpaint(B[c], off_, 9, cv2.INPAINT_TELEA)
    (ax, ay), = cv2.transform(np.float32([[[285, 992]]]), M)[0]; rim = (off_ > 0) & (np.arange(1600)[:, None] < ay); yy, xx = np.where(rim); bald[yy, xx] = B[c][yy, np.int32(np.round(2 * ax - xx))]   # the balcony: its other half, mirrored
    if c == 'b': yy, xx = np.where((off_ > 0) & ~rim & (np.arange(1600)[:, None] < 480)); bald[yy, xx] = B[c][yy, xx - 40]   # the path goes on behind it   
    ys, xs = np.where(off_); x0, x1, y0, y1 = xs.min() - 8, xs.max() + 9, ys.min() - 8, ys.max() + 9; a = cv2.GaussianBlur(cv2.dilate(off_, np.ones((5, 5))).astype(np.float32), (0, 0), 1.5)[y0:y1, x0:x1] * 255
    cv2.imwrite(f'assets/boards/princess2d-bald-{c}.webp', np.dstack([bald[y0:y1, x0:x1], a]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 88]); out[c]['box'] = [int(v) for v in (x0, y0, x1 - x0, y1 - y0)]
# the stretch of it that can be repeated for a longer rope
st = cv2.imread('assets/boards/princess2d-hair.webp', -1).astype(np.float32); best = min((float(np.abs(st[:, a:a + 24] - st[:, a + n:a + n + 24]).mean()), a, n) for a in range(190, 330, 2) for n in range(150, 330, 2) if a + n + 24 < 600); out['tile'] = best[1:]; _, a_, n_ = best
E_ = 24; w = np.linspace(0, 1, E_)[None, :, None]; rope = st[:, a_:a_ + n_].copy(); rope[:, :E_] = rope[:, :E_] * w + st[:, a_ + n_:a_ + n_ + E_] * (1 - w); gap = np.zeros((104, 8, 4)); cv2.imwrite('assets/boards/princess2d-hair.webp', np.hstack([st, gap, rope[:, :8] * 0, rope, rope[:, :12]]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])   # …, put behind it without its seam; print('tile', best)
print(json.dumps(out))
