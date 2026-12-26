"""The sign on the Volcanic Jungle's two stones beside its special bases: the supplied icon in place of the painted arrow.
  python3 tools/render/lavasign.py <picture of the board> <icon>
Writes lava2d-{r,b,card,rocks}-2.webp. The rest of the board (lava2d.py, lavaflow2d.py) stays as it is."""
import sys, cv2, numpy as np
from multiprocessing import Pool
from PIL import Image, ImageFilter
sys.path.insert(0, 'tools/render')
import lava2d as J, lavaflow2d as F
SPOTS, WIDE, FLAT = ((616.5, 359), (1032, 1325)), 96, .8  # middle of each stone's top on the board; width; how much it lies down
def sign(g, icon):
    """g = the board with J.TOP rows above it."""
    q = cv2.cvtColor(g.astype(np.float32) / 255, cv2.COLOR_BGR2HSV); gold = ((q[..., 0] > 36) & (q[..., 0] < 62) & (q[..., 1] > .55) & (q[..., 2] > .55)).astype(np.uint8)
    face = np.zeros(g.shape[:2], np.uint8)
    for x, y in SPOTS: cv2.ellipse(face, (round(x), round(y + J.TOP)), (50, 38), 0, 0, 360, 1, -1)
    g = cv2.inpaint(g, cv2.dilate(gold & face, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)), anchor=(7, 5)), 9, cv2.INPAINT_TELEA).astype(np.float32)
    i = cv2.imread(icon, -1).astype(np.float32); a = i[..., 3:] / 255; ys, xs = np.where(a[..., 0] > .5); s = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; i, a = i[s][..., :3] * a[s], a[s]
    size = (WIDE, round(WIDE * a.shape[0] / a.shape[1] * FLAT)); i = cv2.resize(i, size, interpolation=cv2.INTER_AREA); a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)[..., None]
    for x, y in SPOTS:
        x0, y0 = round(x - size[0] / 2), round(y - size[1] / 2) + J.TOP; p = 12; box = np.s_[y0 - p:y0 + size[1] + p, x0 - p:x0 + size[0] + p]
        shade = cv2.GaussianBlur(np.pad(a[..., 0], ((p + 4, p - 4), (p + 1, p - 1))), (0, 0), 3)[..., None] * .5; g[box] *= 1 - shade
        at = np.s_[y0:y0 + size[1], x0:x0 + size[0]]; g[at] = g[at] * (1 - a) + i
    return g.clip(0, 255).astype(np.uint8)
def job(v):
    g = J.ground(sys.argv[1], 'b' if v == 'rocks' else v); s = sign(g, sys.argv[2])
    if v == 'rocks':
        # the lava's outline is found on the board as it was painted: only what is drawn there changes
        lava, save = F.lava(g), F.save; F.lava = lambda _: lava; F.save = lambda n, i, q=84: save('rocks-2', i, q) if n == 'rocks' else None; F.pools(s); return
    J.save(v + '-2', s[J.TOP:J.TOP + 1600])
    if v == 'r': Image.fromarray(s[J.TOP:J.TOP + 1600, :, ::-1]).resize((680, 680), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2)).save('assets/boards/lava2d-card-2.webp', quality=82, method=6)
if __name__ == '__main__':
    with Pool(3) as p: p.map(job, ('r', 'b', 'rocks'), 1)
