"""The gold cards in metal: assets/armies/gold/cards.webp, wear.webp and the gold ones of level-cards/level-wear, repainted with GOLD of armies.py.
python3 tools/render/goldcards.py <out folder>"""
import cv2, numpy as np, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from armies import GOLD
WARM = GOLD.copy(); WARM[3:7] = [(.44, 200, 126, 16), (.55, 228, 158, 30), (.68, 246, 192, 66), (.82, 254, 225, 132)]   # (a big flat face wants it a little warmer)
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
def metal(im):
    f = im[..., :3].astype(np.float32); Y = (f @ np.float32((.114, .587, .299))) / 255; a = im[..., 3].astype(np.float32) / 255
    mid = np.median(Y[a > .9]); w = a + 1e-3; soft = cv2.GaussianBlur(Y * w, (0, 0), 5) / cv2.GaussianBlur(w, (0, 0), 5)
    L = np.clip(.6 + (soft - mid) * .55 + .75 * (Y - soft), 0, 1)
    n = 6 if im.shape[1] > im.shape[0] else 1; W = im.shape[1] / n; yy, xx = np.mgrid[:im.shape[0], :im.shape[1]].astype(np.float32)
    L = np.clip(L + .13 * np.cos((xx % W / W * .57 + yy / im.shape[0]) * 7.5 - 1.2), 0, 1)                                 # a soft shine across each
    new = np.dstack([np.interp(L, GOLD[:, 0], WARM[:, i]) for i in (3, 2, 1)]); h = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV)
    k = np.clip((h[..., 1].astype(np.float32) - 25) / 40, 0, 1); k = (k * np.clip((a - .75) / .2, 0, 1))[..., None]; return np.dstack([f * (1 - k) + new * k, im[..., 3]]).clip(0, 255).astype(np.uint8)
if __name__ == '__main__':
    for n, q in (('cards', 88), ('wear', 80)):
        cv2.imwrite(f'{out}/{n}.webp', metal(cv2.imread(f'assets/armies/gold/{n}.webp', -1)), [cv2.IMWRITE_WEBP_QUALITY, q])
        l = cv2.imread(f"assets/ui/level-{n}.webp", -1); w = l.shape[1] // 4; l[:, 2 * w:3 * w] = metal(l[:, 2 * w:3 * w].copy()); cv2.imwrite(f'{out}/level-{n}.webp', l, [cv2.IMWRITE_WEBP_QUALITY, q])
