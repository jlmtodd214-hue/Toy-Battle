# Blue light on the two parked ships (in the cockpit of the left one, in the vents and along the front edge of the right one) of the Death Star's 2D board: assets/boards/rocket2d-ships.webp (both
# views share them). One row for each ship (its box on the board below); first the lit glass with its glow on the hull, then
# the brighter light low in the cockpit. (python3 tools/render/ships2d.py)
import numpy as np, cv2
BOX, BW, BH, K, SS = [(60, 620), (1380, 700)], 230, 190, 2, 5  # also in shipLights (js/board.js)
SHIPS = [[[(146, 687), (156, 681.5), (174.5, 696), (165, 701.5)], [(144.5, 692.5), (159.5, 704), (165, 714), (165, 717), (145.5, 706)], [(167.5, 705.5), (177.5, 700.5), (203, 723.5), (192.5, 729), (170.5, 714.5)]],
    [[(1392, 853.5), (1420, 856), (1460, 861), (1492, 865.5), (1490, 875.5), (1460, 870.5), (1418, 863.5), (1392, 859)], *[[(x + rx * np.cos(a), y + ry * np.sin(a)) for a in np.linspace(0, 6.283, 24, False)] for x, y, rx, ry in ((1520, 725.5, 11, 5), (1561, 725, 11, 5), (1598, 739.5, 12, 8))]]]
DEEP, BRIGHT = np.array((255, 135, 20), np.float32), np.array((255, 235, 165), np.float32)  # b g r
w, h, f = BW * K, BH * K, K * SS
soft = lambda m, s: cv2.GaussianBlur(m, (0, 0), s * f)
def done(col, al):
    al, col = (cv2.resize(v, (w, h), interpolation=cv2.INTER_AREA) for v in (al, col))
    x, y = np.meshgrid(np.arange(w), np.arange(h)); edge = np.minimum.reduce([x, y, w - 1 - x, h - 1 - y]) / 14
    return np.dstack([col.clip(0, 255), (al * edge.clip(0, 1)).clip(0, 1) * 255])
rows = []
for (ox, oy), panes in zip(BOX, SHIPS):
    m, up = np.zeros((2, h * SS, w * SS), np.float32)  # the glass, and how far up it each point lies (0..1)
    for p in panes:
        q = np.round((np.array(p) - (ox, oy)) * f).astype(np.int32); one = np.zeros_like(m); cv2.fillPoly(one, [q], 1.); m = np.maximum(m, one)
        t, b = q[:, 1].min(), q[:, 1].max(); up = np.where(one > 0, (b - np.arange(h * SS)[:, None]) / (b - t), up)
    m = soft(m, .5); low = 1 - soft(up.astype(np.float32), .8); mix = lambda k: DEEP + (BRIGHT - DEEP) * k[..., None]
    spill = soft(m, 8); spill *= .6 / spill.max(); near = soft(m, 3); near *= .5 / near.max()
    rows.append(np.hstack([done(mix(.45 * low * m), np.maximum(m * (.5 + .35 * low), spill)), done(mix(low ** 1.3 * m), np.maximum(m * low ** 1.5 * .95, near * .8))]))
cv2.imwrite('assets/boards/rocket2d-ships.webp', np.vstack(rows).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
