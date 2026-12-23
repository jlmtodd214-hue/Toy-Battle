"""Wind over the 2D battlefield: python3 tools/render/wind2d.py [preview dir]
From the finished boards (x 0..1600, y -320..1960) it makes, as trenches2d-*.webp: dust1, dust2 (veils of blowing sand), {r,b}-over
(towers and castles, which the sand blows behind), plants (each plant, and the ground without it), flags (one ripple, 24
frames; red above blue), weed (a tumbleweed) and puff (its dust), and js/wind.js (where the plants stand)."""
import sys, json, cv2, numpy as np
from PIL import Image
PREVIEW = sys.argv[1] if len(sys.argv) > 1 else ''; Y0 = -320; blur = lambda a, s, t=0: cv2.GaussianBlur(a, (0, 0), s, sigmaY=t or s); rng = np.random.default_rng(3)
def save(n, bgra, q=84): Image.fromarray(np.where(bgra[..., 3:] > .5, bgra, 0)[..., [2, 1, 0, 3]].clip(0, 255).astype(np.uint8)).save(f'assets/boards/trenches2d-{n}.webp', quality=q, alpha_quality=80, method=6)
def full(v):
    a, t, b = [cv2.imread(f'assets/boards/trenches2d-{v}{x}.webp', -1).astype(np.float32) for x in ('', '-top', '-bot')]; o = np.zeros((2600 - 2 * Y0 - 640 + 320, 1600, 3), np.float32)[:1960 - Y0]; o[-Y0:1600 - Y0] = a[..., :3]
    for p, y in ((t[500 + Y0:], 0), (b[:400], 1560 - Y0)): k = p[..., 3:] / 255; z = o[y:y + len(p)]; z[:] = z * (1 - k) + p[..., :3] * k
    return o.clip(0, 255).astype(np.uint8)
pics = {v: full(v) for v in 'rb'}
# --- veils of sand: noise drawn out along the wind, denser at the front, fading at every edge ---
for k in (1, 2):
    h, w = 300, 1000; norm = lambda a: (a - a.mean()) / a.std(); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); bend = (np.sin(xx / 170 + k * 2) * 16 + np.sin(xx / 71 + k) * 5)
    n = norm(blur(rng.random((h, w), dtype=np.float32), 46, 5)) * .6 + norm(blur(rng.random((h, w), dtype=np.float32), 22, 2.2)) * .42 + norm(blur(rng.random((h, w), dtype=np.float32), 80, 26)) * .6
    n = cv2.remap(n, xx, yy + bend, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); u, t = xx / w, (yy - h / 2 + bend * .6) / (h / 2)
    env = np.clip(u / .45, 0, 1) ** 1.3 * np.clip((1 - u) / .2, 0, 1) * np.clip(1 - np.abs(t) ** 1.7, 0, 1); a = np.clip(n * .3 + .36, 0, .95) * env
    save(f'dust{k}', np.dstack([np.broadcast_to(np.float32([196, 231, 255]), (h, w, 3)), a * 255]), 70)
# --- towers and castles ---
B = lambda pts: np.float32(pts) / .62 + [0, Y0]
tower = B([(465,740),(540,740),(569,753),(571,800),(563,815),(574,865),(570,908),(546,921),(520,920),(478,919),(440,907),(426,880),(429,845),(436,812),(426,805),(429,768),(440,753)]); lo, hi = tower.min(0), tower.max(0)
boxes = [B([(x0, y0), (x1, y1)]) for x0, y0, x1, y1 in ((426,740,574,921), (114,489,266,663), (741,489,872,665), (440,317,558,448))]
near = B([(418,961),(453,1000),(456,1012),(470,1004),(522,1004),(539,1012),(541,1000),(574,961),(608,1000),(610,1020),(601,1040),(605,1110),(615,1135),(606,1156),(567,1171),(540,1159),(455,1159),(428,1171),(385,1152),(379,1130),(389,1110),(385,1020),(386,1000)])
far = B([(440,178),(466,205),(471,215),(480,206),(512,206),(524,215),(527,205),(552,178),(579,205),(581,222),(577,250),(586,270),(579,326),(545,335),(415,326),(406,270),(414,250),(410,222),(413,205)])
C0, C1 = -40, 1600; m = np.zeros((C1 - C0, 1600), np.uint8)
for q in [near, far] + [(tower - lo) / (hi - lo) * (b[1] - b[0]) + b[0] for b in boxes]: cv2.fillPoly(m, [np.int32(np.round(q - [0, C0]))], 255, cv2.LINE_AA)
for v in 'rb': save(f'{v}-over', np.dstack([pics[v][C0 - Y0:C1 - Y0].astype(np.float32), blur(m.astype(np.float32), 1.2)]), 82)
# --- plants: cut out by their green, with the ground painted in behind ---
i = pics['r']; hsv = cv2.cvtColor(i, cv2.COLOR_BGR2HSV); g = ((hsv[..., 0] > 26) & (hsv[..., 0] < 78) & (hsv[..., 1] > 85)).astype(np.uint8)
spots, tiles = [], []
for x, y, w, h in ((1346,-236,73,77), (55,-136,103,176), (1403,-94,84,86), (1475,129,85,76), (0,310,53,83), (0,776,59,78), (0,945,106,96), (60,1299,65,55), (8,1481,101,89), (1414,1501,90,101), (142,1568,106,107)):
    p = 14; x0, y0, x1, y1 = max(0, x - p), y - p - Y0, min(1600, x + w + p), y + h + p - Y0; c = i[y0:y1, x0:x1]; z = cv2.morphologyEx(g[y0:y1, x0:x1], cv2.MORPH_CLOSE, np.ones((5, 5)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(z); z = np.isin(lab, [1 + int(st[1:, 4].argmax())]).astype(np.uint8); z = cv2.dilate(z, np.ones((3, 3)))
    ground = cv2.inpaint(c, cv2.dilate(z, np.ones((7, 7))), 7, cv2.INPAINT_TELEA); edge = np.zeros(z.shape, np.float32); edge[3 if y0 else 0:-3, (3 if x0 else 0):(-3 if x1 < 1600 else None)] = 1
    tiles.append((np.dstack([ground.astype(np.float32), blur(cv2.dilate(z, np.ones((9, 9))).astype(np.float32), 1.5) * edge * 255]), np.dstack([c.astype(np.float32), np.clip(blur(z.astype(np.float32), .8) * 1.1, 0, 1) * 255]))); spots.append([x0, y0 + Y0, x1 - x0, y1 - y0])
sw = 1024; X = Y = line = 0; sheet = np.zeros((900, sw, 4), np.float32)
for s, pair in zip(spots, tiles):
    for t in pair:
        h, w = t.shape[:2]
        if X + w > sw: X, Y, line = 0, Y + line + 2, 0
        sheet[Y:Y + h, X:X + w] = t; s += [X, Y]; X += w + 2; line = max(line, h)
sheet = sheet[:Y + line]; save('plants', sheet, 86)
# --- a pennant in the wind: every frame drawn four times as large ---
N, fw, fh, Z = 24, 110, 100, 4; flags = np.zeros((2 * fh, N * fw, 4), np.float32)
for r, colour in enumerate(([44, 30, 214], [224, 104, 44])):
    for f in range(N):
        ph = 2 * np.pi * f / N; o = np.zeros((fh * Z, fw * Z, 4), np.float32); yy, xx = np.mgrid[0:fh * Z, 0:fw * Z].astype(np.float32) / Z; u = (xx - 14) / 86
        wave = lambda u: np.clip(u, 0, 1) ** .8 * (6.5 * np.sin(u * 6.6 - ph) + 1.8 * np.sin(u * 11 - 2 * ph + 1)) + 3 * np.clip(u, 0, 1) ** 2
        mid = 31 + wave(u); half = 21 * (1 - u * .72); tail = 1 - .2 * np.clip(1 - np.abs(yy - mid) / np.maximum(half, 1), 0, 1); d = np.minimum(np.minimum(half - np.abs(yy - mid), (tail - u) * 80), u * 90 + 1)
        slope = (wave(u + .01) - wave(u - .01)) / .02; light = 1 - np.clip(slope / 95, -.34, .34) - .1 * (yy - mid) / 21; body = np.float32(colour)[None, None] * light[..., None] + np.clip(light - 1.12, 0, 1)[..., None] * 160
        a = np.clip(d * Z / 2 + .5, 0, 1); ink = np.clip((d - 1.1) / 1.1, 0, 1)[..., None]; o[..., :3] = body * (.42 + .58 * ink); o[..., 3] = a
        pole = np.clip((3 - np.abs(xx - 11)) * Z / 2, 0, 1) * (yy > 8) * (yy < 98); pc = np.float32([62, 104, 150])[None, None] * (1.25 - np.abs(xx - 10)[..., None] * .22); o[..., :3] = o[..., :3] * (1 - pole[..., None]) + pc * pole[..., None]; o[..., 3] = np.maximum(o[..., 3], pole)
        q = np.hypot(xx - 11, yy - 7); knob = np.clip((5.6 - q) * Z / 2, 0, 1); kc = np.float32([70, 190, 245])[None, None] * np.clip(1.15 - np.hypot(xx - 9.5, yy - 5.5) / 11, .5, 1.15)[..., None]; o[..., :3] = o[..., :3] * (1 - knob[..., None]) + kc * knob[..., None]; o[..., 3] = np.maximum(o[..., 3], knob)
        o[..., :3] *= o[..., 3:]; o = cv2.resize(o, (fw, fh), interpolation=cv2.INTER_AREA); o[..., :3] /= np.maximum(o[..., 3:], 1e-3); o[..., 3] *= 255; flags[r * fh:(r + 1) * fh, f * fw:(f + 1) * fw] = o
save('flags', flags, 86)
# --- a tumbleweed: thin twigs wound round a ball, the far ones darker ---
R, Z = 60, 4; o = np.zeros((2 * R * Z, 2 * R * Z, 4), np.float32); twigs = []
for k in range(150):
    ax = rng.normal(size=3); ax /= np.linalg.norm(ax); e = np.cross(ax, rng.normal(size=3)); e /= np.linalg.norm(e); q = np.cross(ax, e); t0, ln = rng.uniform(0, 6.28), rng.uniform(1, 2.6); t = np.linspace(t0, t0 + ln, 26); rad = (R - 7) * rng.uniform(.62, 1) * (1 + .1 * np.sin(t * rng.uniform(2, 5) + k)); p = (np.cos(t)[:, None] * e + np.sin(t)[:, None] * q + ax * rng.uniform(-.35, .35)) * rad[:, None]; twigs.append((p[:, 2].mean(), p))
for depth, p in sorted(twigs, key=lambda q: q[0]):
    k = np.clip((depth / R + 1) / 2, 0, 1); c = np.float32([48, 78, 112]) * (1 - k) + np.float32([112, 172, 214]) * k; c = c * rng.uniform(.82, 1.15); pts = np.int32((p[:, :2] + R) * Z * 8)
    for wide, col in ((3.1, c * .5), (1.9, c)): cv2.polylines(o, [pts.reshape(-1, 1, 2)], False, (*[float(v) for v in np.clip(col, 0, 255)], 1.0), int(wide * Z / 1.3), cv2.LINE_AA, 3)
o[..., :3] *= o[..., 3:]; o = cv2.resize(o, (2 * R, 2 * R), interpolation=cv2.INTER_AREA); o[..., :3] /= np.maximum(o[..., 3:], 1e-3); o[..., 3] *= 255; save('weed', o, 84)
h, w = 90, 240; yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); n = blur(rng.random((h, w), dtype=np.float32), 11, 7); n = (n - n.mean()) / n.std(); a = np.clip(.55 + n * .28, 0, 1) * np.clip(1 - ((xx - w * .56) / (w * .43)) ** 2 - ((yy - h * .56) / (h * .4)) ** 2, 0, 1)
save('puff', np.dstack([np.broadcast_to(np.float32([190, 226, 252]), (h, w, 3)), a * 235]), 70)
open('js/wind.js', 'w').write('// Made by tools/render/wind2d.py: the battlefield\'s plants (x, y, width, height; the bare ground\'s place on the sheet, the plant\'s).\n' + f'export const PLANTS = {{ sheet: {json.dumps([sw, sheet.shape[0]])}, at: {json.dumps(spots)} }};\n')
if PREVIEW:
    def on(z, p, x, y): h, w = p.shape[:2]; a = p[..., 3:] / 255; z[y:y + h, x:x + w] = z[y:y + h, x:x + w] * (1 - a) + p[..., :3] * a
    z = np.full((sheet.shape[0] + 460, 1100, 3), [120, 180, 235], np.float32); on(z, sheet, 0, 0); y = sheet.shape[0] + 8; on(z, flags[:, ::1][:, :1100], 0, y); on(z, o, 10, y + 215); d = cv2.imread('assets/boards/trenches2d-dust1.webp', -1).astype(np.float32); on(z, d[:230], 100, y + 210); cv2.imwrite(PREVIEW + '/z.png', z)
