"""Star's horn and harness in the colours that go best with each army (Blue's are red): python3 tools/render/star.py [colour ...]
Paints Blue's pictures like armies.py does, then the red parts too; makes assets/armies/<colour>-star/... (js/army.js: BETTER says whose are used)."""
import sys, os, cv2, numpy as np
sys.path.insert(0, os.path.dirname(__file__)); A = sys.argv[1:]; import armies
from armies import ramp
# hue (0-360), saturation and brightness against the red's
TRIM = dict(green=(272, .88, .92), gold3=(240, .18, .34), brown=(214, .95, 1.), purple=(122, .92, .82))
def reds(ref, ear):
    """the horn and harness in Blue's own picture, their shine and soft edges too; not the inside of the ear, which is within 'ear' (up to y, from x)"""
    big = ref.shape[0] > 300; q = cv2.cvtColor(ref[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2HSV); h = (q[..., 0] + 180) % 360 - 180; s = q[..., 1]
    m = ramp(h, -40, -28) * (1 - ramp(h, 11, 19)) * ramp(s, .52, .68); m[:ear[0], ear[1]:] = 0; k = (m > .5).astype(np.uint8); n = 13 if big else 5
    near = cv2.dilate(cv2.morphologyEx(k, cv2.MORPH_CLOSE, np.ones((n, n))), np.ones((9, 9) if big else (5, 5))); m = np.maximum(m, near * ramp(h, -48, -34) * (1 - ramp(h, 16, 25)) * ramp(s, .16, .3)); m[:ear[0], ear[1]:] = 0; return m, h
def trim(im, ref, how, ear):
    m, h = reds(ref, ear); H, S, V = how; p = cv2.cvtColor(im[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2HSV)
    n = np.dstack([(H + h * .5) % 360, np.clip(p[..., 1] * S, 0, 1), np.clip(p[..., 2] * V, 0, 1)]).astype(np.float32); m = m[..., None]
    out = im.copy(); out[..., :3] = (im[..., :3] * (1 - m) + cv2.cvtColor(n, cv2.COLOR_HSV2BGR) * 255 * m).clip(0, 255); return out
if __name__ == '__main__':
    for c in A or TRIM:
        for name in ('cards/unicorn-blue', 'cards/unicorn-blue-toon2', 'troops/star-blue', 'troops/star-blue-anim', 'troops/star-blue-back-anim'):
            ref = armies.read(name); im = armies.paint(ref, c, armies.mask(ref, dict(src=name, side='b', toy='star'), {}), 'b'); H, W = ref.shape[:2]
            if 'cards' in name: im = trim(im, ref, TRIM[c], (int(H * .32), int(W * .46)))
            else: im = np.hstack([trim(im[:, x:x + 256], ref[:, x:x + 256], TRIM[c], (0, 256) if 'back' in name else (80, 100)) for x in range(0, W, 256)])
            f = f'assets/armies/{c}-star/{name}.webp'; os.makedirs(os.path.dirname(f), exist_ok=True); cv2.imwrite(f, im, [cv2.IMWRITE_WEBP_QUALITY, 86]); print(f, os.path.getsize(f))
