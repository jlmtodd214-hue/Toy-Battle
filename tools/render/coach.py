"""The Coach's pictures out of the player's own drawing: python3 tools/render/coach.py <drawing.png>
assets/cards/coach.webp (messages, round portrait) and coach-toon2.webp (painted like the other cards; painted.py, then toon.py's finish)"""
import sys, os, tempfile; F = sys.argv[1]; sys.argv = sys.argv[:1]; sys.path.insert(0, os.path.dirname(__file__))
import cv2, numpy as np, painted, toon
im = cv2.imread(F, cv2.IMREAD_UNCHANGED); im[..., 3] = np.where(im[..., 3] > 245, 255, im[..., 3]); im[im[..., 3] < 8] = 0
def small(im, h, f):
    a = im[..., 3:] / 255.; p = cv2.resize(np.dstack([im[..., :3] * a, im[..., 3]]).astype(np.float32), (round(im.shape[1] * h / im.shape[0]), h), interpolation=cv2.INTER_AREA)
    p[..., :3] /= np.maximum(p[..., 3:] / 255, .004); cv2.imwrite(f, p.clip(0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])
small(im[0:1296, 118:1199], 460, 'assets/cards/coach.webp')
with tempfile.TemporaryDirectory() as t:
    small(im[0:1200, 118:1199], 420, f'{t}/coach.webp')                                                                 # the shoes stay behind the card's lower edge
    painted.job((f'{t}/coach.webp', 'brush', t)); toon.art((f'{t}/coach-brush.webp', .45, t, 1)); open('assets/cards/coach-toon2.webp', 'wb').write(open(f'{t}/coach-brush-1.webp', 'rb').read())
