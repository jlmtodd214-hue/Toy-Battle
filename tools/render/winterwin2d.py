"""Winter Wonderland's win animation (js/win.js): python3 tools/render/winterwin2d.py, from the pictures in winterwin/.
winter2d-sleigh-away.webp / -toward.webp  6 frames side by side of the sleigh, the reindeer galloping (and Santa waving).
winter2d-present-<colour>.webp  3 cells: left half of the box, right half, lid. winter2d-gifts.webp  4 small presents.
winter2d-cabin-<viewer><f|n>.webp  the far / near cabin of the OTHER colour, to lie over the board where the two boards differ."""
import cv2, numpy as np
OUT = 'assets/boards/winter2d-'; load = lambda n: cv2.imread(f'tools/render/winterwin/{n}.webp', -1).astype(np.float32)
def save(n, p, q=84): a = p[..., 3:]; cv2.imwrite(OUT + n + '.webp', np.dstack([p[..., :3] * 255 / np.maximum(a, 1), a]).clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, q])
pre = lambda i, a: np.dstack([i[..., :3] * a[..., None], a * 255])
def film(im, crop, size, legs, bodies, n=6):  # legs: pivot, hoof, swing in degrees, phase; bodies: centre, radius, phase
    H, W = im.shape[:2]; yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); out = []; x0, y0, x1, y1 = crop
    for f in range(n):
        dx, dy = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32)
        for (px, py), (hx, hy), deg, ph in legs:
            vx, vy = hx - px, hy - py; L = np.hypot(vx, vy); u = ((xx - px) * vx + (yy - py) * vy) / L / L; s = np.abs((xx - px) * vy - (yy - py) * vx) / L
            w = np.clip(u, 0, 1.0) ** 1.0 * np.clip((1.75 - u) / .4, 0, 1) * np.clip((46 - s) / 20, 0, 1); w = np.where(u > 0, np.minimum(w, 1), 0); t = np.radians(deg) * np.sin(2 * np.pi * (f / n + ph))
            dx += w * (-(yy - py) * t); dy += w * ((xx - px) * t)
        for (cx, cy), r, ph in bodies: g = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / r ** 2) ** 2); dy += g * 7 * np.sin(2 * np.pi * (f / n + ph)); dx += g * 3 * np.cos(2 * np.pi * (f / n + ph))
        out.append(cv2.resize(cv2.remap(im, xx - dx, yy - dy, cv2.INTER_CUBIC, borderValue=0)[y0:y1, x0:x1], size, interpolation=cv2.INTER_AREA))
    return np.hstack(out).clip(0, 255)
i = load('away'); away = pre(i, np.clip((i[..., 3] - 40) / 190, 0, 1))
save('sleigh-away', film(away, (160, 10, 1494, 1010), (560, 420), [((262, 262), (275, 350), 13, 0), ((350, 330), (408, 440), 13, .5), ((430, 290), (445, 385), 11, .62), ((820, 440), (848, 570), 12, .3), ((700, 440), (738, 490), 9, .8), ((550, 560), (585, 640), 13, .15), ((680, 610), (748, 720), 13, .65), ((765, 560), (790, 650), 11, .78)], [((330, 230), 120, 0), ((530, 220), 110, .25), ((770, 340), 120, .5), ((640, 500), 120, .12)]))
# the white behind the other one goes: from the outside in, and in the gaps between reins, legs and antlers (Santa's own white stays)
i = load('toward')[..., :3]; white = (i.min(2) > 246).astype(np.uint8); n, lab, st, ce = cv2.connectedComponentsWithStats(white, connectivity=4); bg = np.zeros(white.shape, np.uint8); edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
for k in range(1, n):
    if k in edge or (st[k, 4] > 40 and not (740 < ce[k][0] < 1005 and 90 < ce[k][1] < 372)): bg[lab == k] = 1
a = 1 - cv2.GaussianBlur(cv2.dilate(bg, np.ones((3, 3))).astype(np.float32), (0, 0), .8); a = np.clip(a * 1.25 - .12, 0, 1); c = np.where(a[..., None] > .05, (i - 255 * (1 - a[..., None])) / np.maximum(a[..., None], .05), 0).clip(0, 255)
save('sleigh-toward', film(pre(c, a), (66, 90, 1102, 800), (612, 420), [((125, 590), (130, 675), 13, 0), ((205, 600), (190, 690), 13, .4), ((312, 650), (300, 750), 13, .55), ((375, 680), (340, 780), 13, .15), ((555, 610), (580, 685), 12, .7), ((505, 640), (518, 682), 10, .9), ((465, 480), (455, 512), 10, .3), ((625, 520), (618, 600), 13, .75), ((662, 550), (655, 625), 13, .2), ((798, 490), (825, 560), 12, .45), ((752, 500), (768, 555), 10, .6), ((822, 215), (772, 160), 13, .25)], [((190, 480), 115, 0), ((400, 540), 130, .55), ((520, 390), 90, .25), ((690, 440), 105, .8)]))
# the presents: white paper takes the colour, gold stays
i = load('box'); a = np.clip((cv2.erode(i[..., 3], np.ones((3, 3))) - 60) / 180, 0, 1); n, lab, st, _ = cv2.connectedComponentsWithStats((a > .3).astype(np.uint8)); a = a * (lab == 1 + st[1:, 4].argmax()); b = i[..., :3]; paper = np.clip((70 - (b.max(2) - b.min(2))) / 30, 0, 1)[..., None]; paper = cv2.GaussianBlur(np.minimum(paper[..., 0], cv2.dilate(cv2.morphologyEx((paper[..., 0] > .5).astype(np.float32), cv2.MORPH_OPEN, np.ones((23, 23))), np.ones((9, 9)))), (0, 0), 1)[..., None] # (not the glints on the bow)
def wrap(col): g = b.mean(2, keepdims=True) / 255; t = np.float32(col) * g * 1.02 + 255 * np.clip(g - .93, 0, 1) * 3.2; return pre(b * (1 - paper) + t.clip(0, 255) * paper, a)[60:1110, 155:1170]
C = dict(red=(48, 38, 226), blue=(240, 108, 34), green=(74, 160, 40), purple=(196, 60, 140))
for n in ('red', 'blue'):
    p = cv2.resize(wrap(C[n]), (420, 434), interpolation=cv2.INTER_AREA); y, x = np.mgrid[0:434, 0:420]; cut = 264; lid = np.clip(cut + .5 - y, 0, 1)[..., None]; body = p * (1 - lid); L = np.clip(210 - x, 0, 1)[..., None]; save(f'present-{n}', np.hstack([body * L, body * (1 - L), p * lid]), 88)
save('gifts', np.hstack([cv2.resize(wrap(C[n]), (150, 155), interpolation=cv2.INTER_AREA) for n in ('red', 'blue', 'green', 'purple')]), 88)
# the cabins: wherever the two boards differ round the house
def board(v): t, m = [cv2.imread(f'{OUT}{v}{s}.webp').astype(np.float32) for s in ('-top', '')]; return np.vstack([t[:500], m])
R, B = board('r'), board('b')
for k, (x, y, w, h) in dict(f=(950, -120, 370, 330), n=(76, 1190, 420, 404)).items():
    r, u = [q[y + 500:y + 500 + h, x:x + w] for q in (R, B)]; d = (cv2.GaussianBlur(np.abs(r - u).max(2), (0, 0), 2) > 9).astype(np.uint8); d = cv2.morphologyEx(cv2.dilate(d, np.ones((9, 9))), cv2.MORPH_CLOSE, np.ones((41, 41))); m = cv2.GaussianBlur(d.astype(np.float32), (0, 0), 4)
    yy, xx = np.mgrid[0:h, 0:w]; m *= np.clip(np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) / 14, 0, 1)
    save(f'cabin-r{k}', pre(u, m), 88); save(f'cabin-b{k}', pre(r, m), 88)
