"""Winter Wonderland's 2D boards (winter2d-*.webp) and their layout, from the two supplied pictures.
  python3 tools/render/winter2d.py <red view picture> <blue view picture>
The pictures show the board at the 3D map's own angle, so they are laid exactly over it: same places, same toy sizes.
What reaches past the square board goes on in the -top and -bot strips."""
import sys, json, cv2, numpy as np
sys.path.insert(0, 'tools/render')
import shrink
K, X0, Y0 = 1.3673, 43.5, -96.0  # picture pixel -> board
TOP, BOT, LAP = 500, 1000, 40
def ground(p):
    i = cv2.imread(p); h, w = i.shape[:2]; P = 520  # mirrored scenery beyond the picture, blurred away from its edge
    b = cv2.copyMakeBorder(i, P, P, P, P, cv2.BORDER_REFLECT_101)
    M = np.float32([[K, 0, X0 - P * K], [0, K, Y0 - P * K + TOP]]); size = (1600, TOP + 1600 + BOT)
    o = cv2.warpAffine(b, M, size, flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101)
    top, end = Y0 + TOP, Y0 + TOP + h * K; y = np.arange(size[1], dtype=np.float32)
    t = np.clip(np.maximum(top - y, y - end) / 90, 0, 1)[:, None, None]
    o = o * (1 - t) + cv2.GaussianBlur(o, (0, 0), 24) * t
    s = cv2.GaussianBlur(o.astype(np.float32), (0, 0), 1.3)
    return np.clip(o * 1.4 - s * .4, 0, 255).astype(np.uint8)
def save(n, i): cv2.imwrite(f'assets/boards/winter2d-{n}.webp', i, [cv2.IMWRITE_WEBP_QUALITY, 84])
for v, p in zip('rb', sys.argv[1:3]):
    g = ground(p); save(v, g[TOP:TOP + 1600])
    a = np.clip(np.arange(BOT + LAP) / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-bot', np.dstack([g[TOP + 1600 - LAP:], a]).astype(np.uint8))
    a = np.clip(np.arange(TOP + LAP)[::-1] / LAP, 0, 1)[:, None] * np.ones((1, 1600)) * 255
    save(v + '-top', np.dstack([g[:TOP + LAP], a]).astype(np.uint8))
    shrink.backdrop(f'assets/boards/winter2d-{v}.webp')
shrink.card('assets/boards/winter2d-r.webp')
# base centres measured on the pictures (far row first, named for the red view); sizes come from the 3D layout
at = dict(a=(404, 184), b=(581, 294), p1=(254, 299), p2=(833, 299), c=(401, 420), d=(705, 416), L=(213, 563), M=(552, 563), R=(878, 563),
          e=(371, 729), f=(714, 725), p3=(189, 906), p4=(923, 906), g=(509, 904), j=(761, 1114), HB=(793, 158), HR=(190, 1122))
twin = dict(a='j', b='g', p1='p4', p2='p3', c='f', d='e', L='R', M='M', HB='HR'); twin.update({b: a for a, b in twin.items()})
read = lambda f: (lambda t: (t[:t.index('{')], json.loads(t[t.index('{'):t.rindex('}') + 1]), t[t.rindex('}') + 1:]))(open(f).read())
base = read('js/layout.js')[1]['winter']; pre, flat, post = read('js/layout-flat.js')
flat['winter2d'] = {v: {'nodes': {n: [round(at[n if v == 'r' else twin[n]][0] * K + X0, 1), round(at[n if v == 'r' else twin[n]][1] * K + Y0, 1), *q[2:4]] for n, q in base[v]['nodes'].items()}, 'medals': base[v]['medals']} for v in 'rb'}
for v, i in (('r', 8), ('b', 1)):  # these two coins would touch the base beside them
    m = json.loads(json.dumps(flat['winter2d'][v]['medals'])); m[i][0][0] += 42; m[i][1][0] += 42; flat['winter2d'][v]['medals'] = m
open('js/layout-flat.js', 'w').write(pre + json.dumps(flat) + post)
for v in 'rb': print(v, 'furthest from the 3D map:', max((round(np.hypot(p[0] - base[v]['nodes'][n][0], p[1] - base[v]['nodes'][n][1])), n) for n, p in flat['winter2d'][v]['nodes'].items()))
