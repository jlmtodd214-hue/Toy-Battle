"""Ground beyond the flat (picture) boards: <id>-<view>-bot/top.webp, matching renderBoardExt in boards.js.
Run from the repo root: python3 tools/render/flat_ext.py [board...]"""
import cv2, numpy as np
from PIL import Image
EXT = {'bot': 1000, 'top': 500}; LAP = 40
rng = np.random.default_rng(4)

def quilt(src, ok, seed, h, P=96, O=32):
    """Grow `h` more rows below `seed` (O rows) out of patches of `src` whose pixels are all in mask `ok`."""
    w = seed.shape[1]; out = np.zeros((h + O + P, w + P, 3), np.float32); done = np.zeros(out.shape[:2], np.float32)
    out[:O, :w] = seed; done[:O, :w] = 1
    valid = cv2.erode(ok.astype(np.uint8), np.ones((P, P)), anchor=(0, 0), borderValue=0)[:src.shape[0]-P+1, :src.shape[1]-P+1]
    pos = np.argwhere(valid); pos = pos[rng.choice(len(pos), min(len(pos), 500), replace=False)]
    print('clean patches', len(pos))
    lib = np.stack([src[a:a+P, b:b+P] for a, b in pos]); small = lib[:, ::4, ::4]
    for y in range(0, h + O, P - O):
        for x in range(0, w, P - O):
            cur, m = out[y:y+P, x:x+P], done[y:y+P, x:x+P]
            cur, m = cv2.copyMakeBorder(cur, 0, P-cur.shape[0], 0, P-cur.shape[1], cv2.BORDER_CONSTANT), cv2.copyMakeBorder(m, 0, P-m.shape[0], 0, P-m.shape[1], cv2.BORDER_CONSTANT)
            d = (((small - cur[None, ::4, ::4]) ** 2) * m[None, ::4, ::4, None]).sum((1, 2, 3))
            pick = lib[int(rng.choice(np.argsort(d)[:4]))]
            a = np.ones((P, P), np.float32)
            if m[O//2, P-1] or m[0, P//2]: a = np.minimum(a, np.where(m > 0, np.minimum(1, np.arange(P)[:, None] / O), 1))
            if x: a = np.minimum(a, np.minimum(1, np.arange(P)[None, :] / O)) if y or x else a
            a = np.where(m > 0, a, 1)[:out.shape[0]-y, :out.shape[1]-x, None]
            t = out[y:y+P, x:x+P]; t[:] = t * (1 - a) + pick[:t.shape[0], :t.shape[1]] * a
            done[y:y+P, x:x+P] = 1
    return out[O:O+h, :w]

def column(img, x0, x1, h, top=980):
    """Continue a tree-lined side by repeating it, joined where two rows of the picture match best."""
    c = img[:, x0:x1]; H = len(c); F = 60
    tail = c[-F:]
    # top: 980 = below the river
    d = cv2.matchTemplate(c[top:H-280], tail, cv2.TM_SQDIFF)[:, 0]; s = top + int(d.argmin())
    out = c.copy(); a = np.linspace(0, 1, F, dtype=np.float32)[:, None, None]
    while len(out) < H + h:
        out[-F:] = out[-F:] * (1 - a) + c[s:s+F] * a
        out = np.concatenate([out, c[s+F:]])
    return out[H-LAP:H+h]

def graves(img, h): return castle(img, h, 128, 1120)

def castle(img, h, n=205, top=980):
    W = img.shape[1]
    hsv = cv2.cvtColor(img.astype(np.uint8), cv2.COLOR_RGB2HSV)
    ok = (hsv[..., 0] > 36) & (hsv[..., 0] < 52) & (hsv[..., 1] > 150) & (hsv[..., 2] > 150)
    ok = cv2.morphologyEx(ok.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3)))
    ok[:, :160] = 0; ok[:, -160:] = 0
    grass = quilt(img, ok, img[-32:, 100:W-100], h)
    grass = np.concatenate([img[-LAP:, 100:W-100], grass])
    out = np.zeros((h + LAP, W, 3), np.float32); out[:, 100:W-100] = grass
    a = np.minimum(1, np.maximum(0, (n - np.arange(n)) / min(50.0, n - 102))).astype(np.float32)[None, :, None]
    L = column(img, 0, n, h, top); R = column(img, W-n, W, h, top)
    out[:, :n] = out[:, :n] * (1-a) + L * a; out[:, W-n:] = out[:, W-n:] * (1-a[:, ::-1]) + R * a[:, ::-1]
    return out

def night(img, h):
    out = np.concatenate([img[-LAP:], img[::-1][:h]])
    soft = cv2.GaussianBlur(out, (0, 0), 26); t = np.clip((np.arange(len(out)) - LAP / 2) / 60, 0, 1).astype(np.float32)[:, None, None]
    return (out * (1-t) + soft * t) * (1 - .4 * t)

import sys
for name, fn in (('fort2d', castle), ('village', night), ('attic2d', graves)):
    if sys.argv[1:] and name not in sys.argv[1:]: continue
    for v in 'rb':
        img = np.asarray(Image.open(f'assets/boards/{name}-{v}.webp').convert('RGB')).astype(np.float32)
        for side, h in EXT.items():
            o = fn(img if side == 'bot' else img[::-1].copy(), h)
            al = np.clip(np.arange(len(o)) / LAP, 0, 1)[:, None] * np.ones((1, o.shape[1])) * 255
            o = np.dstack([np.clip(o, 0, 255), al]).astype(np.uint8)
            if side == 'top': o = o[::-1]
            Image.fromarray(o.copy(), 'RGBA').save(f'assets/boards/{name}-{v}-{side}.webp', quality=80)
