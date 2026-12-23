"""One flag on the Quidditch pitch's far left tower, as on the right one: python3 tools/render/flag2d.py
Takes the two tangled flags out of stadium2d-{r,b}.webp, flies the right tower's flag there instead, and writes
stadium2d-{r,b}2.webp and the map picker's stadium2d-card2.webp. Then run pitch2d.py."""
import cv2, numpy as np
im = {v: cv2.imread(f'assets/boards/stadium2d-{v}.webp') for v in 'rb'}
P = lambda *a: np.array(a, np.int32)
soft = lambda m, s: cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)[..., None]
def poly(*q, grow=0):
    m = np.zeros((1600, 1600), np.uint8); cv2.fillPoly(m, [P(*q)], 1); return cv2.dilate(m, np.ones((2 * grow + 1,) * 2, np.uint8)) if grow else m
# the ground: bushes from just left of the pole for the upper flag, the meadow drawn on for the lower one
upper = poly((143, 66), (165, 66), (205, 76), (226, 86), (232, 116), (230, 139), (143, 139)) ; tip = poly((147, 47), (160, 47), (161, 72), (147, 72))
lower = poly((146, 126), (178, 128), (202, 144), (196, 154), (200, 180), (184, 178), (170, 168), (146, 168))
pole = poly((133, 111), (144, 111), (145, 184), (133, 184))
g = im['r'].copy(); bare = cv2.inpaint(g, poly((130, 108), (149, 108), (149, 180), (130, 180)), 5, cv2.INPAINT_TELEA)  # without the pole
bare[60:111, 143:150] = bare[60:111, 142:135:-1]
bush = np.roll(bare[:, ::-1], 2 * 143 - 1600 + 1, 1)   # mirrored about x = 143, so it meets the bush at the pole
a = soft(upper, 2.2); g = (g * (1 - a) + bush * a).astype(np.uint8)
g = cv2.inpaint(g, tip, 4, cv2.INPAINT_TELEA)
mead = np.roll(bare, 62, 1); a = soft(lower & ~cv2.dilate(upper, np.ones((3, 3), np.uint8)), 1.8); g = (g * (1 - a) + mead * a).astype(np.uint8)
cover = soft(cv2.dilate(upper | lower | tip, np.ones((5, 5), np.uint8)), 1.2) * (1 - soft(pole, .5))
# the right tower's flag: where the two views differ, with its pale trim
flag = poly((1493, 126), (1512, 134), (1540, 142), (1577, 143), (1576, 150), (1560, 160), (1540, 168), (1515, 170), (1492, 167))
q = cv2.cvtColor(im['r'], cv2.COLOR_BGR2HSV); green = (q[..., 0] > 26) & (q[..., 0] < 95) & (q[..., 1] > 60)
flag &= (~green).astype(np.uint8); flag = cv2.morphologyEx(cv2.morphologyEx(flag, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
D = -1348
for v in 'rb':
    o = im[v] * (1 - cover) + g * cover
    a = np.roll(soft(flag, .6), D, 1); o = o * (1 - a) + np.roll(im[v], D, 1) * a
    im[v] = o.clip(0, 255).astype(np.uint8); cv2.imwrite(f'assets/boards/stadium2d-{v}2.webp', im[v], [cv2.IMWRITE_WEBP_QUALITY, 90])
from PIL import Image, ImageFilter
Image.open('assets/boards/stadium2d-r2.webp').convert('RGB').resize((680, 680), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2)).save('assets/boards/stadium2d-card2.webp', quality=82, method=6)
