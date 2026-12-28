"""Where paint is missing from the lettering, and the bare board behind the pictures: python3 tools/render/cardpaint.py <out folder>
(chip-big for the +2, chip for names and numbers, card-board)"""
import sys, cv2, numpy as np
def N(R, h, w, s, sy=None): n = cv2.resize(R.standard_normal((int(h / (sy or s)) + 3, int(w / s) + 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); return n / n.std()
def save(name, col, a): cv2.imwrite(f'{sys.argv[1]}/{name}.webp', np.dstack([np.clip(col, 0, 255), a * 255]).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 80])
n = 320; white = np.full((n, n, 3), 255.); R = np.random.default_rng(4); save('chip-big', white, np.clip(2.05 - .62 * N(R, n, n, 11) - .55 * N(R, n, n, 4) - .35 * N(R, n, n, 2), .05, 1))
R = np.random.default_rng(9); save('chip', white, np.clip(1.75 - .3 * N(R, n, n, 12) - .35 * N(R, n, n, 5) - .3 * N(R, n, n, 2.5), .35, 1))
h, w, r = 480, 370, 34; y, x = np.mgrid[0:h, 0:w].astype(np.float32); d = r - np.hypot(np.maximum(np.abs(x - w / 2) - (w / 2 - 12 - r), 0), np.maximum(np.abs(y - h / 2) - (h / 2 - 12 - r), 0))
e = np.clip((d + 3.5 * (.6 * N(R, h, w, 22) + .5 * N(R, h, w, 7) + .35 * N(R, h, w, 3))) / 2.2, 0, 1); col = np.float32((140, 184, 217)) * (1 + .04 * N(R, h, w, 60) + .03 * N(R, h, w, 90, 3) + .05 * N(R, h, w, 2) + .035 * N(R, h, w, 1.2))[..., None]
save('card-board', col * (1 - .13 * np.clip(1 - d / 26, 0, 1))[..., None], e)
