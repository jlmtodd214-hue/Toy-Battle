"""The submarine that passes below the Kiddie Pool while you play: python3 tools/render/deepsub.py
pool2d-deep.webp: 16 frames, four by four, of pool/submarine.webp as seen through moving water, with its shadow on the floor."""
import cv2, numpy as np
blur = lambda a, s: cv2.GaussianBlur(a, (0, 0), s); N, FW, FH, SW = 16, 280, 250, 226
p = cv2.imread('tools/render/pool/submarine.webp', -1).astype(np.float32); p = np.dstack([p[..., :3] * p[..., 3:] / 255, p[..., 3]]); h = round(SW * p.shape[0] / p.shape[1]); p = cv2.resize(p, (SW, h), interpolation=cv2.INTER_AREA)
x0, y0 = (FW - SW) // 2, 16; c = np.zeros((FH, FW, 4), np.float32); c[y0:y0 + h, x0:x0 + SW] = p; a = c[..., 3] / 255; col = c[..., :3] / np.maximum(a, .02)[..., None]
# water swallows red first, and more of everything the deeper it lies
deep = np.clip((np.arange(FH) - y0) / h, 0, 1)[:, None, None]; t = .1 + .17 * deep; grey = col.mean(2, keepdims=True); col = np.clip(grey + (col - grey) * 1.12, 0, 255) * 1.06
col = col * np.float32([1, .98, .93]) * (1 - t) + np.float32([250, 196, 70]) * t
sub = blur(np.dstack([col * a[..., None], a * 255]), 1.0)
sh = blur(cv2.warpAffine(a, np.float32([[.92, 0, FW * .04 + 6], [0, .62, 112]]), (FW, FH)), 7) * .34; sh = np.dstack([np.float32([140, 74, 0]) * sh[..., None], sh * 255])
o = sub + sh * (1 - sub[..., 3:] / 255); yy, xx = np.mgrid[:FH, :FW].astype(np.float32); out = []
for k in range(N):
    w = 2 * np.pi * k / N; dx = 2.7 * np.sin(yy / 13 + w) + 1.3 * np.sin(yy / 6.1 + xx / 40 - w); dy = 1.7 * np.sin(xx / 17 + w) + .8 * np.sin(xx / 8 - w + yy / 30)
    f = cv2.remap(o, xx + dx, yy + dy, cv2.INTER_CUBIC, borderValue=0); out.append(f)
s = np.concatenate([np.concatenate(out[r:r + 4], 1) for r in range(0, N, 4)]).clip(0, 255); q = s[..., 3:]; s = np.dstack([s[..., :3] / np.maximum(q, 1) * 255, q]).clip(0, 255); s[s[..., 3] < 2] = 0; cv2.imwrite('assets/boards/pool2d-deep.webp', s.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 82]); print(s.shape)
