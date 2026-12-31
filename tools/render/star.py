"""Star's horn and harness in the colours that go best with each army (Blue's are red): python3 tools/render/star.py [acts] [colour ...]
Paints Blue's pictures like armies.py does, then the red parts too; makes assets/armies/<colour>-star/... (js/army.js: BETTER says whose are used)."""
import sys, os, cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); A = sys.argv[1:]; import armies
from armies import ramp
# hue (0-360), saturation and brightness against the red's
TRIM = dict(green=(272, .88, .92), gold3='black', brown=(214, .95, 1.), purple=(122, .92, .82))
def reds(ref, ear):
    """the horn and harness in Blue's own picture, their shine and soft edges too; not the inside of the ear, which is within 'ear' (up to y, from x)"""
    big = ref.shape[0] > 300; q = cv2.cvtColor(ref[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2HSV); h = (q[..., 0] + 180) % 360 - 180; s = q[..., 1]
    m = ramp(h, -40, -28) * (1 - ramp(h, 11, 19)) * ramp(s, .52, .68); m[:ear[0], ear[1]:] = 0; k = (m > .5).astype(np.uint8); n = 13 if big else 5
    near = cv2.dilate(cv2.morphologyEx(k, cv2.MORPH_CLOSE, np.ones((n, n))), np.ones((9, 9) if big else (5, 5))); m = np.maximum(m, near * ramp(h, -48, -34) * (1 - ramp(h, 16, 25)) * ramp(s, .16, .3)); m[:ear[0], ear[1]:] = 0; return m, h
grey = lambda ref: ref[..., :3].astype(np.float32) @ np.float32((.25, .45, .3)) / 255
def levels(ref, ear): L = grey(ref); return np.percentile(L[reds(ref, ear)[0] > .6], [4, 97])          # the darkest and lightest of the red
def black(im, ref, ear, span=None):
    """glossy black: the red's light and shade spread out over the darks, with a white shine where it is brightest (plainly darkened, all detail was lost)"""
    m, _ = reds(ref, ear); big = ref.shape[0] > 300; sc = 1 if big else .45; n, lab, st, _ = cv2.connectedComponentsWithStats((m > .5).astype(np.uint8))
    k = np.isin(lab, [i for i in range(1, n) if st[i][4] > (150 if big else 25)]).astype(np.uint8); L = grey(ref); w = m + 1e-3
    soft = lambda q, s: cv2.GaussianBlur(q * w, (0, 0), s) / cv2.GaussianBlur(w, (0, 0), s); a, c = levels(ref, ear) if span is None else span; t = np.clip(np.clip((L - a) / (c - a), 0, 1) + (L - soft(L, 9 * sc)) * 2.2, 0, 1)
    m = m * cv2.dilate(k, np.ones((5, 5) if big else (3, 3))); t = np.minimum(t, .3 + .7 * ramp(cv2.distanceTransform(k, cv2.DIST_L2, 5), 1.2 * sc, 4.5 * sc)); t = soft(t.astype(np.float32), .9 * sc)      # (no shine on the very edge)
    new = cv2.cvtColor(np.dstack([np.full_like(t, 235), .2 * (1 - .75 * ramp(t, .6, 1)), np.clip(.08 + .34 * t ** 1.25 + .45 * ramp(t, .66, 1), 0, 1)]).astype(np.float32), cv2.COLOR_HSV2BGR) * 255
    m = m[..., None]; out = im.copy(); out[..., :3] = (im[..., :3] * (1 - m) + new * m).clip(0, 255); return out
def trim(im, ref, how, ear, span=None):
    if how == 'black': return black(im, ref, ear, span)
    m, h = reds(ref, ear); H, S, V = how; p = cv2.cvtColor(im[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2HSV)
    n = np.dstack([(H + h * .5) % 360, np.clip(p[..., 1] * S, 0, 1), np.clip(p[..., 2] * V, 0, 1)]).astype(np.float32); m = m[..., None]
    out = im.copy(); out[..., :3] = (im[..., :3] * (1 - m) + cv2.cvtColor(n, cv2.COLOR_HSV2BGR) * 255 * m).clip(0, 255); return out
def act(q):                                               # gallop and horn magic (acts.py), in every colour: here her drawing is painted, before it moves
    import acts; name, side, c = q; cv2.setNumThreads(1); both = {}
    for s in ('front', 'back'):
        o, a = acts.t.drawing(acts.t.TOYS['star'], s, 'blue'); ref = o.clip(0, 255).astype(np.uint8)
        im = armies.paint(ref, c, armies.mask(ref, dict(src='star', side='b', toy='star'), {}), 'b'); both[s] = trim(im, ref, TRIM[c], (300, 990 - 520 + acts.t.PX) if s == 'front' else (0, 9999)).astype(np.float32), a
    acts.save(acts.draw(name, side, *both[side], both['back' if side == 'front' else 'front'], 'blue'), f'assets/armies/{c}-star{"3" if c == "gold3" else ""}/troops/{name}-blue{"-back" if side == "back" else ""}-anim.webp')
A2 = [a for a in A if a != 'acts']
if __name__ == '__main__' and 'acts' in A:
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor(4) as p: list(p.map(act, [(n, b, c) for n in ('star-b', 'star-c') for b in ('front', 'back') for c in A2 or TRIM]))
elif __name__ == '__main__':
    for c in A or TRIM:
        for name in ('cards/unicorn-blue', 'cards/unicorn-blue-toon2', 'troops/star-blue', 'troops/star-blue-anim', 'troops/star-blue-back-anim'):
            ref = armies.read(name); im = armies.paint(ref, c, armies.mask(ref, dict(src=name, side='b', toy='star'), {}), 'b'); H, W = ref.shape[:2]
            if 'cards' in name: im = trim(im, ref, TRIM[c], (int(H * .32), int(W * .46)))
            else:
                ear = (0, 256) if 'back' in name else (80, 100); span = levels(ref[:, :256], ear)      # (the first frame's for all, or the shine would flicker)
                im = np.hstack([trim(im[:, x:x + 256], ref[:, x:x + 256], TRIM[c], ear, span) for x in range(0, W, 256)])
            f = f'assets/armies/{c}-star{'3' if c == 'gold3' else ''}/{name}.webp'; os.makedirs(os.path.dirname(f), exist_ok=True); cv2.imwrite(f, im, [cv2.IMWRITE_WEBP_QUALITY, 86]); print(f, os.path.getsize(f))
