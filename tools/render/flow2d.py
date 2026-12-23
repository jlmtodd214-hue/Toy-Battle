"""The electricity on the Death Star's 2D board: python3 tools/render/flow2d.py
Reads the finished board (rocket2d-r.webp; both views share its paths) and makes rocket2d-flow.webp (the glow of its
paths), rocket2d-fields.webp (the three force fields' glow, side by side) and js/flow.js (where sparks run)."""
import json, re, cv2, numpy as np
i = cv2.imread('assets/boards/rocket2d-r.webp').astype(np.float32); H, W = i.shape[:2]; B, G, R = i[..., 0], i[..., 1], i[..., 2]
t = open('js/layout-flat.js').read(); at = {n: q[:2] for n, q in json.loads(t[t.index('{'):t.rindex('}') + 1])['rocket2d']['r']['nodes'].items()}
m = open('js/maps.js').read(); m = m[m.index("id: 'rocket'"):]; m = m[m.index('edges: ['):]; edges = re.findall(r"\['(\w+)', '(\w+)'\]", m[:m.index('regions')])
hot = np.clip((np.minimum(G, B) - 150) / 70, 0, 1) * np.clip((B - R - 55) / 40, 0, 1); core = np.clip((np.minimum(G, B) - 175) / 60, 0, 1) * np.clip((B - R + 20) / 30, 0, 1)
FIELDS = [(542, 672), (807, 672), (1080, 672)]; box = np.zeros((H, W), np.uint8)
for x, y in FIELDS: cv2.rectangle(box, (x - 92, y - 78), (x + 92, y + 84), 1, -1)
val = cv2.GaussianBlur(np.maximum(hot, core), (0, 0), 2) * (1 - box); near = np.zeros((H, W), np.uint8); runs = []
for a, b in edges:
    p, q = np.float32(at[a]), np.float32(at[b])
    for _ in range(3):  # settle on the middle of the painted line
        L = np.hypot(*(q - p)); u = (q - p) / L; n = np.float32([-u[1], u[0]]); pts = []
        for s in np.arange(.2, .81, .02):
            c = p + (q - p) * s; o = np.arange(-24, 25); xy = c + o[:, None] * n; v = np.float32([val[int(round(y)), int(round(x))] for x, y in xy])
            if v.max() > .5: pts.append((s, (v * o).sum() / v.sum()))
        k = np.polyfit(*zip(*pts), 1); p, q = p + n * np.polyval(k, 0), q + n * np.polyval(k, 1)
    L = np.hypot(*(q - p)); s = np.arange(0, 1, 2 / L); lit = np.array([val[int(round(y)), int(round(x))] > .45 for x, y in p + (q - p) * s[:, None]])
    mid = len(s) // 2; ends = []
    for d in (-1, 1):  # out from the middle until a base covers it
        j, dark = mid, 0
        while 0 < j < len(s) - 1 and dark < 9: j += d; dark = 0 if lit[j] else dark + 1
        ends.append(s[j - d * dark])
    p, q = p + (q - p) * ends[0], p + (q - p) * ends[1]; cv2.line(near, [int(v) for v in p], [int(v) for v in q], 1, 34)
    runs.append([round(float(v), 1) for v in (*p, *q)])
def out(name, a, size, q=80):
    """A glow: white where strongest, blue where it fades."""
    a = np.clip(a, 0, 1)[..., None]; c = np.float32([255, 150, 30]) * (1 - a) + np.float32([255, 245, 215]) * a
    cv2.imwrite(f'assets/boards/{name}.webp', cv2.resize(np.dstack([c, a * 255]).astype(np.uint8), size, interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, q])
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s)
line = val * near; out('rocket2d-flow', (line * .75 + blur(line, 7) * .75 + blur(line, 20) * .95) * (1 - .85 * blur(box.astype(np.float32), 3)), (800, 800))
sheet = []
for (x, y), sx in zip(FIELDS, (77, 76, 64)):
    c = (slice(y - 130, y + 130), slice(x - 130, x + 130)); lum = np.minimum(G, B)[c]; r = R[c]
    crack = np.clip((r - blur(r, 9) - 6) / 45, 0, 1); body = blur(box[c].astype(np.float32), 5); rim = np.clip(blur(box[c].astype(np.float32), 16) - body * .55, 0, 1)
    sign = np.ones((260, 260), np.float32); cv2.circle(sign, (130 + sx, 130 + 51), 37, 0, -1); a = (crack * .95 + blur(crack, 5) * .9) * body + body * .16 + rim * .75; a *= blur(sign, 1.5); a *= np.clip((130 - np.hypot(*np.mgrid[-130:130, -130:130])) / 26, 0, 1); sheet.append(a)
out('rocket2d-fields', np.hstack(sheet), (780, 260))
open('js/flow.js', 'w').write('// Made by tools/render/flow2d.py: where electricity runs on a 2D board (1600 x 1600): lines from x, y to x, y, and force fields.\nexport const FLOW = ' + json.dumps({'rocket2d': {'runs': runs, 'fields': FIELDS}}) + ';\n')
v = i.copy(); [cv2.arrowedLine(v, (int(a), int(b)), (int(c), int(d)), (0, 0, 255), 4) for a, b, c, d in runs]
f = cv2.resize(cv2.imread('assets/boards/rocket2d-flow.webp', -1), (W, H)).astype(np.float32); z = i * (1 - f[..., 3:] / 255) + f[..., :3] * f[..., 3:] / 255
f = cv2.imread('assets/boards/rocket2d-fields.webp', -1).astype(np.float32)
for k, (x, y) in enumerate(FIELDS): g = f[:, k*260:k*260+260]; s = z[y-130:y+130, x-130:x+130]; s[:] = s * (1 - g[..., 3:] / 255) + g[..., :3] * g[..., 3:] / 255
import sys
if len(sys.argv) > 1: cv2.imwrite(sys.argv[1], cv2.resize(np.hstack([v, z]), None, fx=.6, fy=.6, interpolation=cv2.INTER_AREA).astype(np.uint8))
print(len(runs), 'paths')
