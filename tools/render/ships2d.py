# Blue light on the two parked ships (in the cockpit of the left one, in the vents and along the front edge of the right one) of the Death Star's 2D board: assets/boards/rocket2d-ships.webp (both
# views share them). One row for each ship (its box on the board below); first the light itself, laser blue like
# the board's paths, with its glow on the hull, then the surge that runs through it. (python3 tools/render/ships2d.py)
import numpy as np, cv2
BOX, BW, BH, K, SS = [(60, 620), (1380, 700)], 230, 190, 2, 5  # also in shipLights (js/board.js)
SHIPS = [[[(146, 687), (156, 681.5), (174.5, 696), (165, 701.5)], [(144.5, 692.5), (159.5, 704), (165, 714), (165, 717), (145.5, 706)], [(167.5, 705.5), (177.5, 700.5), (203, 723.5), (192.5, 729), (170.5, 714.5)]],
    [[(1392, 853.5), (1420, 856), (1460, 861), (1492, 865.5), (1490, 875.5), (1460, 870.5), (1418, 863.5), (1392, 859)], *[[(x + rx * np.cos(a), y + ry * np.sin(a)) for a in np.linspace(0, 6.283, 24, False)] for x, y, rx, ry in ((1520, 725.5, 11, 5), (1561, 725, 11, 5), (1598, 739.5, 12, 8))]]]
EDGE, MID, HOT = (np.array(c, np.float32) for c in ((225, 85, 0), (255, 185, 16), (255, 255, 240)))  # b g r, as across one of the board's paths
w, h, f = BW * K, BH * K, K * SS
soft = lambda m, s: cv2.GaussianBlur(m, (0, 0), s * f)
def done(col, al):
    al, col = (cv2.resize(v, (w, h), interpolation=cv2.INTER_AREA) for v in (al, col))
    x, y = np.meshgrid(np.arange(w), np.arange(h)); edge = np.minimum.reduce([x, y, w - 1 - x, h - 1 - y]) / 14
    return np.dstack([col.clip(0, 255), (al * edge.clip(0, 1)).clip(0, 1) * 255])
rows = []
for (ox, oy), panes in zip(BOX, SHIPS):
    m, deep = np.zeros((2, h * SS, w * SS), np.float32)  # what is lit, and how far in from its edge (0 the rim .. 1 the middle)
    for p in panes:
        q = np.round((np.array(p) - (ox, oy)) * f).astype(np.int32); one = np.zeros(m.shape, np.uint8); cv2.fillPoly(one, [q], 1)
        if len(p) == 24: cv2.polylines(one := np.zeros_like(one), [q], True, 1, round(3.6 * f))  # a vent: a ring of light
        d = cv2.distanceTransform(one, cv2.DIST_L2, 5); m = np.maximum(m, one); deep = np.maximum(deep, d / d.max())
    m, deep = soft(m, .45), soft(deep, .5)[..., None]
    col = np.where(deep < .4, EDGE + (MID - EDGE) * (deep / .4), MID + (HOT - MID) * ((deep - .55) / .3).clip(0, 1))
    far, near = soft(m, 9), soft(m, 3.2); halo = np.maximum(far * .8 / far.max(), near * .85 / near.max()); lit = m[..., None]
    rows.append(np.hstack([done(np.where(lit > .5, col, (255, 120, 0)), np.maximum(m * .97, halo * .85)), done(np.where(lit > .5, col + (HOT - col) * (deep / .6).clip(0, 1) ** 1.5, (255, 165, 20)), np.maximum(m * (deep[..., 0] / .5).clip(.2, 1), halo))]))
cv2.imwrite('assets/boards/rocket2d-ships.webp', np.vstack(rows).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
