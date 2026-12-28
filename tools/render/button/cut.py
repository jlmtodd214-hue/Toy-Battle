# Cuts a button picture out of its plain background: python3 cut.py <picture> <out.webp> [size]
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); size = int(sys.argv[3]) if len(sys.argv) > 3 else 400
bg = np.median(np.concatenate([a[:8].reshape(-1, 3), a[-8:].reshape(-1, 3)]), 0); d = np.abs(a - bg).max(2)
lab, _ = nd.label(d < 110); edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
solid = nd.binary_erosion(nd.binary_fill_holes(~np.isin(lab, list(edge))), iterations=3)
lab, n = nd.label(solid); solid = lab == 1 + np.argmax(nd.sum(solid, lab, range(1, n + 1)))
near = nd.distance_transform_edt(~nd.binary_erosion(solid, iterations=2), return_distances=False, return_indices=True)
rgb = a[near[0], near[1]]  # the colour of the rim goes on outwards, so none of the background shows
al = nd.gaussian_filter(solid.astype(float), 1)
ys, xs = np.where(solid); cx, cy = (xs.min() + xs.max()) // 2, (ys.min() + ys.max()) // 2; h = max(np.ptp(xs), np.ptp(ys)) // 2 + 6
im = Image.fromarray(np.dstack([rgb, al * 255]).round().astype('uint8')); im = im.crop((cx - h, cy - h, cx + h, cy + h))
p = np.asarray(im).astype(float); p[..., :3] *= p[..., 3:] / 255
ch = [Image.fromarray(p[..., k].astype('float32')).resize((size, size), Image.LANCZOS) for k in range(4)]; p = np.dstack([np.asarray(c) for c in ch]).clip(0, 255)
p[..., :3] = (p[..., :3] / np.maximum(p[..., 3:], 1) * 255).clip(0, 255)
Image.fromarray(p.round().astype('uint8')).save(sys.argv[2], quality=92, method=6); print(sys.argv[2], xs.min(), xs.max(), ys.min(), ys.max())
