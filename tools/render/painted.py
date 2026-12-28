"""The card pictures as if they were painted on the board: python3 tools/render/painted.py <out folder> [brush print bold]
brush: real brush strokes and a dark painted line; print: an old faded print; bold: flat poster paint."""
import sys, glob, os, cv2, numpy as np
from concurrent.futures import ProcessPoolExecutor
BOARD = np.float32((128, 176, 214))
def noise(R, h, w, s, sy=None): n = cv2.resize(R.standard_normal((int(h / (sy or s)) + 3, int(w / s) + 3)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); return n / n.std()
def strokes(img, a, R, sizes, jit):
    """Paint the picture over with short strokes along its shapes, large ones first."""
    h, w = a.shape; g = cv2.GaussianBlur(cv2.cvtColor(img.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 4); gx, gy = cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)
    jxx, jyy, jxy = (cv2.GaussianBlur(q, (0, 0), 6) for q in (gx * gx, gy * gy, gx * gy)); ang = .5 * np.arctan2(2 * jxy, jxx - jyy) + np.pi / 2; out = cv2.GaussianBlur(img, (0, 0), 3)
    for wide, long, step, tol in sizes:
        ref = cv2.GaussianBlur(img, (0, 0), wide * .32); err = np.abs(out - ref).mean(2); pts = [(x, y) for y in range(0, h, step) for x in range(0, w, step)]; R.shuffle(pts)
        for x, y in pts:
            x = int(np.clip(x + R.normal(0, step * .4), 0, w - 1)); y = int(np.clip(y + R.normal(0, step * .4), 0, h - 1))
            if a[y, x] < 40 or err[y, x] < tol: continue
            t = ang[y, x] + R.normal(0, .15); L = long * R.uniform(.6, 1.2) / 2; q = ref[y, x] + R.normal(0, jit); dx, dy = np.cos(t) * L, np.sin(t) * L
            cv2.line(out, (int((x - dx) * 16), int((y - dy) * 16)), (int((x + dx) * 16), int((y + dy) * 16)), [float(v) for v in q], wide, cv2.LINE_AA, 4)
    return out
def paint(f, how):
    m = cv2.imread(f, cv2.IMREAD_UNCHANGED); k = 2; H, W = m.shape[:2]; q = .965; m[..., :3] = np.where(m[..., 3:] > 0, m[..., :3], 0); m = cv2.warpAffine(m, np.float32([[q, 0, W * (1 - q) / 2], [0, q, H * (1 - q)]]), (W, H), flags=cv2.INTER_AREA)  # a little room round it for the edge
    m = cv2.resize(m, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); a = m[..., 3].astype(np.float32); R = np.random.default_rng(sum(map(ord, os.path.basename(f)[:4]))); h, w = a.shape
    pre = m[..., :3].astype(np.float32) * (a / 255)[..., None]; img = cv2.GaussianBlur(pre, (0, 0), 6) / np.maximum(cv2.GaussianBlur(a / 255, (0, 0), 6), .02)[..., None]; img = np.where((a > 250)[..., None], m[..., :3], img).astype(np.float32)
    grain = noise(R, h, w, 2.4)
    if how == 'print':
        img = cv2.bilateralFilter(img, 9, 22, 5); lum = img.mean(2, keepdims=True); img = lum + (img - lum) * .86; img = 34 + img * .80; img = img * np.float32((.93, .99, 1.03)); img *= (1 + .045 * grain + .03 * noise(R, h, w, 14))[..., None]; chip = np.clip(.62 * noise(R, h, w, 9) + .5 * noise(R, h, w, 3.2) + .3 * grain - 1.75, 0, 1) * 1.1
    elif how == 'brush':
        x = strokes(img, a, R, ((22, 50, 9, 0), (11, 30, 6, 7), (6, 17, 4, 8), (3, 9, 3, 11)), 5); lum = x.mean(2, keepdims=True); x = lum + (x - lum) * 1.02; hi = np.clip((lum - 205) / 50, 0, 1); x = x * (1 - .10 * hi); x = 16 + x * .90
        relief = cv2.cvtColor(x.clip(0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32); relief = cv2.GaussianBlur(relief, (0, 0), .8) - cv2.GaussianBlur(relief, (0, 0), 3); img = x + np.clip(relief, -12, 12)[..., None] * .5; img *= (1 + .03 * grain)[..., None]
        chip = np.clip(.6 * noise(R, h, w, 10) + .5 * noise(R, h, w, 3.4) + .3 * grain - 1.8, 0, 1) * 1.1
    else:
        x = strokes(img, a, R, ((26, 60, 10, 0), (12, 34, 6, 9), (6, 18, 4, 14)), 2); x = cv2.pyrMeanShiftFiltering(x.clip(0, 255).astype(np.uint8), 10, 26).astype(np.float32); lum = x.mean(2, keepdims=True); st = (np.floor(lum / 32) + .5) * 32; x = x * (.25 + .75 * st / np.maximum(lum, 1)); img = 14 + x * .92; img *= (1 + .025 * grain + .03 * noise(R, h, w, 3, 40))[..., None]
        chip = np.clip(.6 * noise(R, h, w, 11) + .5 * noise(R, h, w, 3.4) + .3 * grain - 1.8, 0, 1) * 1.1
    al = cv2.GaussianBlur(a, (0, 0), 1.2); al = np.clip((al / 255 - .5 + .10 * noise(R, h, w, 7)) * 2.6 + .5, 0, 1) * (cv2.dilate(a, np.ones((9, 9))) > 20)                         # an edge done by hand
    if how != 'print':                                                                                                              # the dark line round it, thick and thin
        d = cv2.distanceTransform((al > .5).astype(np.uint8), cv2.DIST_L2, 5); ln = np.clip((4.2 + 1.5 * noise(R, h, w, 26) - d) / 2, 0, 1) * (.72 if how == 'brush' else .9); img = img * (1 - ln)[..., None] + np.float32((34, 30, 48)) * ln[..., None]
    chip = np.clip(chip * 1.6, 0, 1)[..., None] * (.75 if how != 'print' else .85); img = img * (1 - chip) + BOARD * (1 + .05 * grain)[..., None] * chip
    o = np.dstack([img.clip(0, 255), al * 255]).astype(np.uint8); return cv2.resize(o, (w // k, h // k), interpolation=cv2.INTER_AREA)
def job(q): f, how, out = q; cv2.imwrite(f'{out}/{os.path.basename(f)[:-5]}-{how}.webp', paint(f, how), [cv2.IMWRITE_WEBP_QUALITY, 88])
if __name__ == '__main__':
    fs = [f for f in glob.glob('assets/cards/*.webp') if 'robot-' not in f and not any(f.endswith(f'-{h}.webp') for h in ('brush', 'print', 'bold', 'toon', 'toon2'))]
    with ProcessPoolExecutor(2) as p: list(p.map(job, [(f, how, sys.argv[1]) for f in fs for how in sys.argv[2:] or ('brush', 'print', 'bold')]))
