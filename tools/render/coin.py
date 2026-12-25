# The star coin: assets/coin.webp from the picture in tools/render/ui/coin.webp (python3 tools/render/coin.py [source.png])
import sys
import numpy as np
from PIL import Image
SRC, N, D = 'tools/render/ui/coin.webp', 256, 214  # finished size; the coin's width in it (as wide as the coin it replaces)
if len(sys.argv) > 1: Image.open(sys.argv[1]).convert('RGBA').save(SRC, lossless=True)
a = np.array(Image.open(SRC).convert('RGBA')).astype(float)
cx, cy, rx, ry = 626, 615, 519, 521  # just inside the edge, leaving the red specks of the old cut-out behind
y, x = np.mgrid[:a.shape[0], :a.shape[1]]
a[..., 3] = np.minimum(a[..., 3], np.clip((1 - np.hypot((x - cx) / rx, (y - cy) / ry)) * rx + .5, 0, 1) * 255)
r = round(521 * N / D)
im = Image.fromarray(a.astype('uint8')).crop((cx - r, cy - r, cx + r, cy + r))
im.resize((N, N), Image.LANCZOS, reducing_gap=3).save('assets/coin.webp', quality=92, method=6)
