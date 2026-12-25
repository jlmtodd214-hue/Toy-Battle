# The team rings under the toys: assets/ring-r.webp and ring-b.webp from tools/render/ui/ring-*.webp
# (python3 tools/render/rings.py [red.png blue.png]). Each is trimmed to the ring's own outline.
import sys
import numpy as np
from PIL import Image
W, H = 256, 220
OUT, IN = (627.5, 611.5, 536.5, 461.5), (626.5, 601, 416, 329)  # cx cy rx ry, just inside the outline: the specks round it stay behind
for c, src in zip('rb', sys.argv[1:]): Image.open(src).convert('RGBA').save(f'tools/render/ui/ring-{c}.webp', lossless=True)
for c in 'rb':
    a = np.array(Image.open(f'tools/render/ui/ring-{c}.webp').convert('RGBA')).astype(float)
    y, x = np.mgrid[:a.shape[0], :a.shape[1]]
    far = lambda e: (np.hypot((x - e[0]) / e[2], (y - e[1]) / e[3]) - 1) * e[3]
    a[..., 3] = np.minimum(a[..., 3], np.minimum(np.clip(.5 - far(OUT), 0, 1), np.clip(.5 + far(IN), 0, 1)) * 255)
    cx, cy, rx, ry = OUT
    im = Image.fromarray(a.astype('uint8')).crop((round(cx - rx - 2), round(cy - ry - 2), round(cx + rx + 2), round(cy + ry + 2)))
    im.resize((W, H), Image.LANCZOS, reducing_gap=3).save(f'assets/ring-{c}.webp', quality=92, method=6)
