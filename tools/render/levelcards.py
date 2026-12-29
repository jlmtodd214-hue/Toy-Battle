"""The bots' cards on the home screen, made like the hand cards (backs.py, then toon.py's finish): python3 tools/render/levelcards.py <out folder>
With "armies" after it: whole decks, <out folder>/<colour>/cards.webp and wear.webp, for the bots' armies (then armies.py).
level-cards.webp and level-wear.webp: green, purple, gold and plain brown board side by side, each with its own top; robot3-purple-toon2.webp and capn-brown-toon2.webp"""
import sys, os
out, ARMIES = sys.argv[1], 'armies' in sys.argv; sys.argv = sys.argv[:1]; sys.path.insert(0, os.path.dirname(__file__))
import cv2, numpy as np, backs, toon
from concurrent.futures import ProcessPoolExecutor
backs.TOP.update(green=((104, 188, 96), (66, 156, 66), (38, 106, 48)), purple=((168, 112, 226), (138, 78, 208), (92, 46, 152)), gold=((252, 208, 92), (240, 178, 40), (190, 122, 16)), brown=((176, 124, 82), (150, 100, 62), (104, 66, 38)))
arc = lambda x, y, rx, ry: [(x - rx * np.cos(t), y - ry * np.sin(t)) for t in np.linspace(0, np.pi, 30)]
backs.TABS.update(green=lambda q: [(2, 30)] + arc(30, 21, 28, 19.5) + [(58, 30)],                                       # a dome
                  purple=lambda q: [(2, 30), (2, 14)] + q((2, 14), (22, 12.5), (30, -.5)) + q((30, -.5), (38, 12.5), (58, 14)) + [(58, 30)],  # a spire
                  gold=lambda q: [(3, 30), (0, 3), (15, 11.5), (30, -1), (45, 11.5), (60, 3), (57, 30)],                 # a crown
                  brown=lambda q: [(2, 30), (2, 12), (13, 3), (47, 3), (58, 12), (58, 30)])                             # cut corners
RIM = dict(green=(22, 62, 14), purple=(86, 22, 44), gold=(10, 60, 118), brown=(16, 34, 62)); KIND = dict(green=0, purple=3, gold=2, brown=4); SIZE = (336, 530)
def piece(q):
    t, wear, n = q; SIZE = (448, 706) if ARMIES else globals()['SIZE']; backs.WEAR = wear; m = cv2.resize(backs.make(t, KIND[t] if n is None else n), (448, 706), interpolation=cv2.INTER_AREA)
    if wear: return cv2.resize(m, SIZE if ARMIES else (240, 378), interpolation=cv2.INTER_AREA)
    s = .8; big, _ = backs.shape(t, 4); sh = cv2.resize(big, (448, 706), interpolation=cv2.INTER_AREA).astype(np.float32) / 255                       # from here on as toon.sheet does it
    x = toon.colour(m[..., :3].astype(np.float32), s, .4); x = toon.light(x, sh, s, 9, .8, 1.05); x = toon.light(x, sh, s, 3, .55, .5)
    d = cv2.distanceTransform((sh > .5).astype(np.uint8), cv2.DIST_L2, 5); rim = np.clip((3.4 * s + .4 - d) / 1.4, 0, 1)[..., None] * s * .8 * (sh > .02)[..., None]; x = x * (1 - rim) + np.float32(RIM[t]) * rim
    x = x * (1 + s * (.13 - .26 * np.linspace(0, 1, 706, dtype=np.float32)[:, None, None])); return cv2.resize(np.dstack([x.clip(0, 255), m[..., 3]]).astype(np.uint8), SIZE, interpolation=cv2.INTER_AREA)
if __name__ == '__main__':
    if ARMIES:
        with ProcessPoolExecutor(4) as p: l = list(p.map(piece, [(t, w, n) for t in RIM for w in (False, True) for n in range(6)]))
        for i, t in enumerate(RIM):
            os.makedirs(f'{out}/{t}', exist_ok=True)
            for j, (n, q) in enumerate((('cards', 88), ('wear', 80))): cv2.imwrite(f'{out}/{t}/{n}.webp', np.hstack(l[12 * i + 6 * j:12 * i + 6 * j + 6]), [cv2.IMWRITE_WEBP_QUALITY, q])
        sys.exit()
    with ProcessPoolExecutor(4) as p: l = list(p.map(piece, [(t, w, None) for w in (False, True) for t in RIM]))
    cv2.imwrite(f'{out}/level-cards.webp', np.hstack(l[:4]), [cv2.IMWRITE_WEBP_QUALITY, 88]); cv2.imwrite(f'{out}/level-wear.webp', np.hstack(l[4:]), [cv2.IMWRITE_WEBP_QUALITY, 80])
    m = cv2.imread('assets/cards/robot3-blue-toon2.webp', cv2.IMREAD_UNCHANGED); h = cv2.cvtColor(m[..., :3], cv2.COLOR_BGR2HSV_FULL).astype(np.float32); on = np.clip((h[..., 1] - 60) / 60, 0, 1) * ((h[..., 0] > 135) & (h[..., 0] < 185))
    h[..., 0] += 36 * on; m[..., :3] = cv2.cvtColor(h.clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR_FULL); cv2.imwrite(f'{out}/robot3-purple-toon2.webp', m, [cv2.IMWRITE_WEBP_QUALITY, 88])
    m = cv2.imread('assets/cards/capn-blue-toon2.webp', cv2.IMREAD_UNCHANGED); h = cv2.cvtColor(m[..., :3], cv2.COLOR_BGR2HSV_FULL).astype(np.float32); on = cv2.GaussianBlur((np.clip((h[..., 1] - 12) / 30, 0, 1) * ((h[..., 0] > 115) & (h[..., 0] < 205))).astype(np.float32), (0, 0), .7)[..., None]
    b = h.copy(); b[..., 0] = 17; b[..., 1] = h[..., 1] * .82; b[..., 2] = h[..., 2] * .84; b = cv2.cvtColor(b.clip(0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR_FULL); m[..., :3] = m[..., :3] * (1 - on) + b * on; cv2.imwrite(f'{out}/capn-brown-toon2.webp', m, [cv2.IMWRITE_WEBP_QUALITY, 88])
