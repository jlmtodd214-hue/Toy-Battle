"""The electricity on the Death Star's 2D board: python3 tools/render/flow2d.py
Reads the finished board (rocket2d-r.webp; both views share its paths) and makes rocket2d-flow.webp (the glow of its
paths), rocket2d-lights.webp (the force fields, rocket flames and every lamp, each as a small cut-out: "off" darkens the
painted light, "on" adds to it) and js/flow.js (where it all goes). Things named for what they are; see .flow in style.css."""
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
full = np.vstack([i, cv2.imread('assets/boards/rocket2d-r-bot.webp').astype(np.float32)[40:560]]); tiles = []  # x, y, picture with alpha, kind, seconds, delay
def add(x, y, col, a, kind, sec, delay): tiles.append((x, y, np.dstack([np.broadcast_to(np.float32(col), (*a.shape, 3)) if np.ndim(col) < 3 else col, np.clip(a, 0, 1) * 255]).astype(np.uint8), kind, sec, delay))
def white(a, col): a = np.clip(a, 0, 1)[..., None]; return np.float32(col) * (1 - a) + np.float32([255, 250, 235]) * a
for (x, y), sx, dl in zip(FIELDS, (77, 76, 64), (0, 1.4, 2.8)):
    c = (slice(y - 130, y + 130), slice(x - 130, x + 130)); lum = np.minimum(G, B)[c]; r = R[c]; bx = box[c].astype(np.float32)
    crack = np.clip((r - blur(r, 9) - 6) / 45, 0, 1); body = blur(bx, 4); rim = np.clip(blur(bx, 17) * 1.5 - body * .6, 0, 1); fade = np.clip((130 - np.hypot(*np.mgrid[-130:130, -130:130])) / 26, 0, 1)
    sign = np.ones((260, 260), np.float32); cv2.circle(sign, (130 + sx, 130 + 51), 37, 0, -1); sign = blur(sign, 1.5)
    add(x - 130, y - 130, [112, 40, 6], (body * .74 * (1 - .75 * crack) + np.clip(blur(bx, 14) - body, 0, 1) * .5) * sign * fade, 'dim', 4.2, dl)
    a = ((crack + blur(crack, 4) * .8) * body + body * .14 + rim * (1 - body) * .95) * sign * fade; add(x - 130, y - 130, white((a - .3) * 1.5, [255, 205, 90]), a, 'surge', 4.2, dl)
def lamp(x, y, w, h, kind, sec, delay, deep=.82, halo=11):
    """Darkness that fits over one painted light and its glow."""
    m = 34; X, Y = max(0, x - m), max(0, y - m); c = full[Y:y + h + m, X:x + w + m]; r = np.zeros(c.shape[:2], np.float32); r[y - Y - 3:y - Y + h + 3, max(0, x - X - 3):x - X + w + 3] = 1
    lit = np.clip((c.max(2) - 105) / 70, 0, 1) * blur(r, 1.5); core = c[(lit > .8)]; mean = core.mean(0) if len(core) else np.float32([1, 1, 0]); tint = np.float32([105, 42, 12] if mean[0] > mean[2] else [24, 14, 88] if mean[1] < mean[2] * .6 else [18, 40, 96])
    hh, ww = r.shape; edge = np.minimum.outer(np.minimum(np.arange(hh) + (99 if Y == 0 else 0), np.arange(hh)[::-1]), np.full(ww, 99)); edge = np.minimum(edge, np.minimum(np.arange(ww) + (99 if X == 0 else 0), np.arange(ww)[::-1])[None]) / 12
    add(X, Y, tint, np.maximum(lit * deep, blur(r, halo) * .5 * deep) * np.clip(edge, 0, 1), kind, sec, delay)
# red strips: a slow warning beat, the two sides in turn
for k, b in enumerate([(343,112,21,34), (17,520,15,40), (155,1124,36,113), (598,1463,22,42), (1133,1468,27,44), (182,1778,32,96)]): lamp(*b, 'warn', 3.6, [0, 1.3, .3, 1.3, 0, 1.6][k])
# blue strips: runway lights, one after the other down each side
for k, b in enumerate([(1337,166,28,46), (1308,269,28,82), (1322,760,25,65), (1427,1144,31,82), (1377,1871,33,96)]): lamp(*b, 'runway', 3.2, k * .4)
for b, d in (((675,143,34,16), .2), ((671,213,43,13), .4), ((56,1253,30,15), 1.4)): lamp(*b, 'runway', 3.2, d)
for b in ((338,672,98,30), (1190,672,104,30)): lamp(*b, 'runway', 3, 0 if b[0] < 800 else 1.9, .7)  # the beam past the force fields
# lights under the bases
for b, d in (((279,1058,45,14), 0), ((722,1322,48,18), .9), ((1331,1494,83,16), 1.8)): lamp(*b, 'runway', 3.6, d, .7, 16)
# amber floor lamps: a blink each, in turn
for k, b in enumerate([(131,467,40,21), (1367,681,24,13), (592,135,12,20), (985,126,18,14), (375,297,12,28), (404,1503,42,24), (1246,1553,41,18), (831,1452,37,11), (1479,1431,18,24), (104,1020,33,21), (8,1195,20,12), (292,1688,41,19), (1256,1735,42,19), (224,2023,42,19), (1318,2068,42,18)]): lamp(*b, 'blink', 3.4 + (k % 4) * .5, (k * 1.27) % 3.4)
# people at home: the dome's and the tower's windows, the screen on a crate
for k, b in enumerate([(160,244,66,56), (24,278,24,20), (66,290,50,21), (217,308,26,20), (145,328,18,26), (1482,368,26,38), (1564,368,26,46), (1553,449,30,15), (1533,482,28,15), (1566,486,29,14), (285,624,37,26)]): lamp(*b, 'home', 4.4 + (k % 3) * .9, (k * 1.7) % 5, .62)
lamp(58, 218, 18, 18, 'warn', 3.2, .4)  # the lamp on the dome
# the rockets: flames, the light they throw on the pad, and the bar on the pad's front
def glow(x, y, rx, ry, col, kind, sec, delay, k=1.):
    yy, xx = np.mgrid[-ry:ry, -rx:rx].astype(np.float32); d = np.hypot(xx / rx, yy / ry); a = np.clip(1 - d, 0, 1) ** 1.5 * k; add(x - rx, y - ry, white((a - .45) * 2, col), a * 1.25, kind, sec, delay)
glow(256, 1424, 92, 62, [30, 150, 255], 'flame', 2.2, 0); glow(172, 1396, 46, 42, [30, 150, 255], 'flame', 2.6, .3, .85); glow(338, 1393, 46, 42, [30, 150, 255], 'flame', 2.4, .6, .85)
glow(1211, 183, 58, 40, [255, 200, 60], 'flame', 2.2, .2); glow(1149, 188, 30, 24, [255, 200, 60], 'flame', 2.6, .5, .8); glow(1263, 189, 30, 24, [60, 175, 255], 'flame', 2.4, .7, .8)
lamp(187, 1501, 117, 16, 'bar', 3.4, 0, .75, 16); lamp(1178, 243, 67, 13, 'bar', 3.4, .9, .75, 14)
SW, x, y, row, put = 1040, 0, 0, 0, []
for t in sorted(range(len(tiles)), key=lambda t: -tiles[t][2].shape[0]):
    h, w = tiles[t][2].shape[:2]
    if x + w > SW: x, y, row = 0, y + row, 0
    put.append((t, x, y)); x += w + 2; row = max(row, h + 2)
sheet = np.zeros((y + row, SW, 4), np.uint8); lights = [None] * len(tiles)
for t, x, y in put: X, Y, pic, kind, sec, dl = tiles[t]; h, w = pic.shape[:2]; sheet[y:y + h, x:x + w] = pic; lights[t] = [int(X), int(Y), w, h, x, y, kind, round(sec, 2), round(dl, 2)]
cv2.imwrite('assets/boards/rocket2d-lights.webp', sheet, [cv2.IMWRITE_WEBP_QUALITY, 82])
open('js/flow.js', 'w').write('// Made by tools/render/flow2d.py: where electricity and light move on a 2D board (1600 x 1600). runs: lines from x, y to x, y.\n// lights: x, y, width, height, x and y on the sheet, kind, seconds, delay.\nexport const FLOW = ' + json.dumps({'rocket2d': {'runs': runs, 'sheet': [SW, sheet.shape[0]], 'lights': lights}}) + ';\n')
print(len(runs), 'paths', len(lights), 'lights', sheet.shape)
