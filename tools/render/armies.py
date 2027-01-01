"""The armies in more colours: everything of one side that is painted red or blue, painted green, purple, gold and brown.
python3 tools/render/armies.py [colour ...] [only=part of a name] [out=folder]   makes assets/armies/<colour>/... and js/armies.js (which picture stands for which).
Red and Blue can be worn by the other side too (two friends each choose their colour). A whole board has the far base painted; the near one is a cut-out to lay over it. Most pictures come from Blue's (its colour is nowhere else on the toys, skin or wood);
where Red's and Blue's pictures are the same but for the colour, the difference between the two tells what is to be painted."""
import sys, os, json, re, cv2, numpy as np
from concurrent.futures import ProcessPoolExecutor
B, T, C = 'boards/', 'troops/', 'cards/'
# hue (0-180), how much of the source's saturation, brightness; from Blue's own, h 108 s .73 v .85
PAINT = dict(green=(61, .86, .80), purple=(136, .92, .96), gold3='metal', brown=(13, .90, .74), red=(178.5, 1.02, 1.06), blue=(108, 1., 1.05))
RED = (178.5, .95)          # Red's hue; what is as bright as Blue's
def read(n): im = cv2.imread(f'assets/{n}.webp', cv2.IMREAD_UNCHANGED); assert im is not None, n; return im
def hsv(im): return cv2.cvtColor(im[..., :3].astype(np.float32) / 255, cv2.COLOR_BGR2HSV) * np.float32((.5, 1, 1))
ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
# gold is not one colour: bronze in the shade, warm in the middle, pale where it shines
GOLD = np.float32([(0, 22, 9, 1), (.15, 74, 38, 5), (.3, 140, 84, 14), (.44, 196, 130, 22), (.55, 224, 160, 34), (.68, 243, 194, 70), (.82, 253, 227, 140), (1, 255, 250, 228)])
def metal(im, m):
    h = hsv(im); L = 1.16 * h[..., 2] * (1 - .55 * h[..., 1]); L = np.where(L > .7, .7 + (L - .7) * .53, L); w = m + 1e-3; r = max(3, min(im.shape[:2]) / 60)
    soft = cv2.GaussianBlur(L * w, (0, 0), r) / cv2.GaussianBlur(w, (0, 0), r); L = np.clip(L + .7 * (L - soft), 0, 1)          # (more shine and shade than cloth or plastic has)
    new = np.dstack([np.interp(L, GOLD[:, 0], GOLD[:, i]) for i in (3, 2, 1)]); out = im.astype(np.float32).copy()
    out[..., :3] = out[..., :3] * (1 - m[..., None]) + new * m[..., None]; return out.clip(0, 255).astype(np.uint8)
def crown(im, m):
    """the crown on a gold banner in dark bronze, or it would hardly be seen: what lies inside the banner and was not painted"""
    on = (m > .5).astype(np.uint8); cs, _ = cv2.findContours(on, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); full = cv2.drawContours(np.zeros_like(on), [q for q in cs if cv2.contourArea(q) > 2500], -1, 1, -1)
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(full & (1 - on), cv2.MORPH_CLOSE, np.ones((3, 3))), connectivity=8); k = np.zeros(m.shape, np.float32)
    for i in range(1, n):
        x, y, w, h, a = st[i]
        if a > 350 and w > 24 and .4 < h / w < 1.4: k[lab == i] = 1
    k = np.maximum(k, cv2.dilate(k, np.ones((3, 3))) * full); k = cv2.GaussianBlur(k, (0, 0), .8)[..., None]; Y = (im[..., :3].astype(np.float32) @ np.float32((.114, .587, .299)) / 255)
    dark = np.dstack([np.interp(Y, (0, .45, .75, 1), v) for v in ((3, 8, 18, 60), (14, 34, 62, 120), (34, 74, 118, 186))]); out = im.copy(); out[..., :3] = (im[..., :3] * (1 - k) + dark * k).clip(0, 255); return out
def paint(im, colour, m, side):
    """im with what m (0..1) marks in the new colour; light stays light and shade stays shade"""
    if PAINT[colour] == 'metal': return metal(im, m)
    H, S, V = PAINT[colour]; h = hsv(im); s, v = h[..., 1], h[..., 2]; d = h[..., 0] - (108 if side == 'b' else RED[0]); d = (d + 90) % 180 - 90
    k = ramp(s, .1, .6); vv = V if side == 'b' else V * RED[1]
    nv = v * (1 + (vv - 1) * k); over = np.clip(nv - 1, 0, 1)                                      # what would be brighter than white pales instead
    n = np.dstack([(H + np.clip(d, -12, 12) * (.12 if side == 'r' else .35 if colour[:4] != 'gold' else .3) - (4 * ramp(.62 - v, 0, .5) if colour[:4] == 'gold' else 0)) % 180 * 2, np.clip(s * S - over * .8, 0, 1), np.clip(nv, 0, 1)]).astype(np.float32)
    out = im.astype(np.float32).copy(); new = cv2.cvtColor(n, cv2.COLOR_HSV2BGR) * 255; out[..., :3] = out[..., :3] * (1 - m[..., None]) + new * m[..., None]; return out.clip(0, 255).astype(np.uint8)
def hue(im, side, lo=.22, hi=.42, warm=8, cool=99):
    h = hsv(im); H, s, v = h[..., 0], h[..., 1], h[..., 2]
    w = ramp(H, cool - 3, cool + 2) * (1 - ramp(H, 124, 131)) if side == 'b' else np.maximum(ramp(H, 163, 169), 1 - ramp(H, warm - 3, warm))
    w = w * ramp(s, lo, hi) * ramp(v, .05, .14)
    return w
def boxes(m, at):
    if not at: return m
    k = np.zeros_like(m)
    for x0, y0, x1, y1 in at: k[max(0, y0):y1, max(0, x0):x1] = 1
    return m * k
def differ(a, b): d = np.abs(a[..., :3].astype(np.float32) - b[..., :3]).max(2); return ramp(cv2.GaussianBlur(d, (0, 0), .7), 16, 46)

J = []   # (names it stands for: [(side, name)], how)
one = lambda name, side, **k: J.append(([(side, name)], dict(src=name, side=side, **k)))
def pair(x, y, **k): J.append(([('b', x), ('r', y)], dict(src=x, side='b', other=y, **k)))                      # the same picture in blue and red
def far(r, b, **k): J.append(([('b', r)], dict(src=r, side='b', other=b, **k))); J.append(([('r', b)], dict(src=r, side='b', other=b, onto=b, **k)))   # the board from either end: its far base, painted from the blue one
def both(name, **k): one(name, 'b', **k); one(name, 'r', **k)                                                         # a sheet with both sides' things
# toys as they face you, their cards, rings and badges
# (XB-42's pictures, robot4, are made by robots.py)
for n in 'kwak skully2 capn2 jumbo hook robot4 star roxy'.split():
    for f in ('-anim', ''): J.append(([(s, f'{T}{n}-{c}{f}') for s, c in (('b', 'blue'), ('r', 'red'))], dict(src=f'{T}{n}-blue{f}', side='b', toy=n)))
for n in 'kwak skully2 capn2 jumbo hook robot4 star roxy'.split(): J.append(([(s, f'{T}{n}-{c}-back-anim') for s, c in (('b', 'blue'), ('r', 'red'))], dict(src=f'{T}{n}-blue-back-anim', side='b', toy=n)))
# what else they do (acts.py; Roxy is the same in every army, XB-42's are made there)
for n, k in dict(kwak='kwak', skully='skully2', capn='capn2', jumbo='jumbo', hook='hook', robot='robot4', star='star').items():
    for v in 'bd' if n in ('kwak', 'skully') else 'dc' if n == 'star' else 'bc':
        for f in ('-anim', '-back-anim'): J.append(([(s, f'{T}{n}-{v}-{c}{f}') for s, c in (('b', 'blue'), ('r', 'red'))], dict(src=f'{T}{n}-{v}-blue{f}', side='b', toy=k)))
for n in 'skull knight monkey duck capn robot4 unicorn'.split():
    for f in ('', '-toon2'): J.append(([('b', f'{C}{n}-blue{f}'), ('r', f'{C}{n}-red{f}' if n != 'unicorn' else f'{C}{n}{f}')], dict(src=f'{C}{n}-blue{f}', side='b', toy=n)))
for n in ('ring', 'badge'): J.append(([('b', f'{n}-b'), ('r', f'{n}-r')], dict(src=f'{n}-b', side='b')))
W = lambda m, *names: [pair(f'{B}{m}-{n}-b', f'{B}{m}-{n}-r') for n in names]
# Castle Field
one(f'{B}fort2d-r', 'b', at=[(200, 0, 1400, 590)], lo=.35, hi=.5, cool=85); one(f'{B}fort2d-b', 'r', at=[(200, 0, 1400, 590)], lo=.5, hi=.62)
both(f'{B}fort2d-banners', cool=85); J.append(([('b', f'{B}fort2d-dragon-b')], dict(src=f'{B}fort2d-dragon-b', side='b', cool=85))); one(f'{B}fort2d-dragon-r', 'r', warm=9)
# Winter Wonderland
far(f'{B}winter2d-r', f'{B}winter2d-b', at=[(960, 0, 1330, 200)], hue=1); far(f'{B}winter2d-r-top', f'{B}winter2d-b-top', at=[(960, 440, 1330, 540)], hue=1); pair(f'{B}winter2d-present-blue', f'{B}winter2d-present-red'); pair(f'{B}winter2d-cabin-bf2', f'{B}winter2d-cabin-rf2', hue=1); pair(f'{B}winter2d-cabin-rn2', f'{B}winter2d-cabin-bn2', hue=1)
# Quidditch pitch
far(f'{B}stadium2d-r2', f'{B}stadium2d-b2', at=[(0, 0, 1600, 668)]); far(f'{B}stadium2d-r-top', f'{B}stadium2d-b-top'); both(f'{B}stadium2d-r-flags2'); both(f'{B}stadium2d-b-flags2')
for v in 'rb': J.extend((([(s, f'{B}stadium2d-{v}-crowd')], dict(crowd=(v, s))) for s in 'br'))
for n in ('ride-{}', 'ride-{}2', 'catch2-{}', 'turn2-{}'): one(B + 'stadium2d-' + n.format('blue'), 'b', lo=.3, hi=.5); one(B + 'stadium2d-' + n.format('red'), 'r', lo=.56, hi=.68, warm=11)
# Cemetery
one(f'{B}attic2d-r2', 'b', at=[(1140, 0, 1500, 250)], lo=.45, hi=.62); one(f'{B}attic2d-b2', 'r', at=[(1140, 0, 1520, 250)], lo=.5, hi=.65)
for n, s in (('bf', 'r'), ('bn', 'b'), ('rf', 'b'), ('rn', 'r')): one(f'{B}attic2d-crypt-{n}', s, lo=.5, hi=.65)
# City of Clouds: the board shows through its own cut-out, so its castle is painted with the cut-out's
for v, s in (('r', 'b'), ('b', 'r')): one(f'{B}clouds2d-{v}-over', s, at=[(480, 0, 1120, 215), (690, 170, 910, 330)], lo=.42, hi=.58); one(f'{B}clouds2d-{v}3', s, at=[(480, 0, 1120, 215), (690, 170, 910, 330)], lo=.42, hi=.58, over=f'{B}clouds2d-{v}-over'); one(f'{B}clouds2d-{v}-top', s, at=[(540, 470, 1060, 540)], lo=.62, hi=.74)
pair(f'{B}clouds2d-bow-b', f'{B}clouds2d-bow-r'); both(f'{B}clouds2d-flags')
# Volcanic Jungle
far(f'{B}lava2d-r-2', f'{B}lava2d-b-2', at=[(1000, 0, 1420, 300)]); W('lava2d-w', 'far', 'near', 'fall1', 'fall2', 'fall3', 'bits')
# Caribbean Sea
SHIP = [(255, 0, 620, 300), (985, 0, 1320, 300)]
one(f'{B}bay2d-r', 'b', at=SHIP, cool=105, lo=.5, hi=.62); one(f'{B}bay2d-b', 'r', at=[(640, 0, 930, 250)], lo=.5, hi=.65); one(f'{B}bay2d-r-top', 'b', at=[(300, 380, 1320, 540)], cool=105, lo=.5, hi=.62); one(f'{B}bay2d-b-top', 'r', at=[(700, 420, 900, 540)], lo=.5, hi=.62)
SMALL = [(383, 0, 760, 304), (0, 424, 259, 725)]
one(f'{B}bay2d-r-afloat', 'b'); one(f'{B}bay2d-r-afloat', 'r', at=[(0, 0, 380, 420)], lo=.5, hi=.65); one(f'{B}bay2d-b-afloat', 'r', at=[(0, 424, 269, 716)], lo=.5, hi=.65); one(f'{B}bay2d-b-afloat', 'b')
one(f'{B}bay2d-r-turned', 'b'); one(f'{B}bay2d-r-turned', 'r', at=SMALL, lo=.5, hi=.65); one(f'{B}bay2d-b-turned', 'r', at=[(0, 0, 760, 424)], lo=.5, hi=.65); one(f'{B}bay2d-b-turned', 'b')
# Tropical Pool, Death Star, Battlefield, the Shire
far(f'{B}pool2d-r', f'{B}pool2d-b', at=[(0, 0, 2000, 800)]); far(f'{B}pool2d-r-land', f'{B}pool2d-b-land', at=[(0, 0, 1700, 900)]); J.extend(([(s, f'{B}pool2d-w-rafts2')], dict(src=f'{B}pool2d-w-rafts2', side='b', rows=s)) for s in 'br')  # (rafts2 is rafts again: under the old name the pale seats had kept their red or blue)
far(f'{B}rocket2d-r', f'{B}rocket2d-b', at=[(900, 0, 1600, 400)]); W('rocket2d-w', 'bits', 'ship-near', 'ship-far', 'clean-near', 'clean-far', 'hole-near', 'hole-far')
far(f'{B}trenches2d-r', f'{B}trenches2d-b', at=[(500, 0, 1100, 300)]); far(f'{B}trenches2d-r-over', f'{B}trenches2d-b-over', at=[(500, 0, 1100, 340)]); far(f'{B}trenches2d-r-top', f'{B}trenches2d-b-top'); both(f'{B}trenches2d-flags'); W('trenches2d-w', 'back', 'front', 'roll', 'chute', 'heap', 'far', 'near')
far(f'{B}hills2d-r', f'{B}hills2d-b', at=[(0, 0, 1600, 420)]); far(f'{B}hills2d-r-top', f'{B}hills2d-b-top'); both(f'{B}hills2d-flags'); both(f'{B}hills2d-w-doors'); pair(f'{B}hills2d-w-dragon-b', f'{B}hills2d-w-dragon-r', full=1)

# Princesses
far(f'{B}princess2d-r', f'{B}princess2d-b', at=[(588, 0, 1016, 222)]); far(f'{B}princess2d-r-top', f'{B}princess2d-b-top', at=[(588, 440, 1016, 540)])

# the near bases, cut out of their boards: (board, side, how), the box in pixels of that picture
N = []
def near(r, b, **k): N.append((r, 'r', dict(src=r, side='b', other=b, onto=r, paintof=b, **k))); N.append((b, 'b', dict(src=b, side='b', other=r, **k)))
def nearby(name, side, **k): N.append((name, side, dict(src=name, side=side, **k)))
b_ = lambda n: B + n
nearby(b_('fort2d-r'), 'r', at=[(200, 900, 1400, 1560)], lo=.5, hi=.62); nearby(b_('fort2d-b'), 'b', at=[(200, 900, 1400, 1560)], lo=.35, hi=.5, cool=85)
nearby(b_('winter2d-r'), 'r', at=[(60, 1190, 470, 1474), (200, 1474, 340, 1580)], lo=.55, hi=.68, warm=7); nearby(b_('winter2d-b'), 'b', at=[(96, 1318, 470, 1460), (190, 1236, 470, 1318), (200, 1440, 330, 1580)], lo=.35, hi=.5, cool=101)
near(b_('stadium2d-r2'), b_('stadium2d-b2'), at=[(0, 668, 1600, 1600)]); near(b_('stadium2d-r-bot'), b_('stadium2d-b-bot'))
nearby(b_('attic2d-r2'), 'r', at=[(110, 1300, 380, 1560)], lo=.5, hi=.65); nearby(b_('attic2d-b2'), 'b', at=[(100, 1330, 430, 1600)], lo=.45, hi=.62)
CITY = [(690, 880, 910, 1040), (480, 1150, 1120, 1600), (130, 1200, 270, 1340), (1330, 1200, 1480, 1340)]
for v in 'rb':
    for x in ('3', '-over'): nearby(b_(f'clouds2d-{v}{x}'), v, at=CITY, lo=.42, hi=.58, **(dict(over=b_(f'clouds2d-{v}-over')) if x == '3' else {}))
near(b_('lava2d-r-2'), b_('lava2d-b-2'), at=[(80, 1280, 520, 1600)]); near(b_('lava2d-r-bot'), b_('lava2d-b-bot'), at=[(80, 0, 520, 400)])
nearby(b_('bay2d-r'), 'r', at=[(725, 1090, 1130, 1540)], lo=.5, hi=.65); nearby(b_('bay2d-b'), 'b', at=[(0, 1080, 370, 1490), (1205, 1080, 1600, 1520)], cool=105, lo=.5, hi=.62)
near(b_('pool2d-r'), b_('pool2d-b'), at=[(0, 1000, 2000, 1600)]); near(b_('pool2d-r-land'), b_('pool2d-b-land'), at=[(0, 1000, 2000, 2240)])
near(b_('rocket2d-r'), b_('rocket2d-b'), at=[(60, 1140, 460, 1580)])
near(b_('trenches2d-r'), b_('trenches2d-b'), at=[(540, 1160, 1080, 1600)]); near(b_('trenches2d-r-over'), b_('trenches2d-b-over'), at=[(540, 1160, 1080, 1640)])
near(b_('hills2d-r'), b_('hills2d-b'), at=[(500, 1200, 1100, 1600)])
near(b_('princess2d-r'), b_('princess2d-b'), at=[(567, 1012, 1027, 1600)])

TOY = dict(robot4=dict(cool=100, lo=.3, hi=.5), jumbo=dict(lo=.3, hi=.5), knight=dict(lo=.3, hi=.5), skully2=dict(lo=.32, hi=.5), skull=dict(lo=.32, hi=.5))
def file_of(j):
    names, k = j; n = names[0][1]; twice = sum(n == m for q, _ in J for _, m in q) > 1; return n + (f'@{names[0][0]}' if twice else '')
def mask(im, k, opt):
    if 'other' in k:
        m = differ(im, read(k['other']))
        if k.get('hue'): m = m * hue(im, 'b', .2, .4)
        if im.shape[2] == 4: m = m * (im[..., 3] > 0)
        if k.get('full'): m = np.ones(im.shape[:2], np.float32)
    else: m = hue(im, k['side'], **{**(dict(cool=80) if 'toy' in k else {}), **TOY.get(k.get('toy'), {}), **opt})
    return boxes(m, k.get('at'))
opts = lambda k: {x: k[x] for x in ('lo', 'hi', 'warm', 'cool') if x in k}
def cut(q):
    """a near base: painted, and only what was painted, as (file, its box in parts of the picture)"""
    (name, side, k), colour, out = q; src = k.get('paintof', k['src']); im = read(src); kk = {**k, 'other': name} if 'paintof' in k else k; m = mask(im, kk, opts(k))
    if k.get('over'): m = m * (read(k['over'])[..., 3] > 200)
    new = paint(im, colour, m, k['side'])
    if PAINT[colour] == 'metal' and 'fort2d' in name: new = crown(new, m)
    if 'paintof' in k: base = read(name); a = m[..., None]; new = np.dstack([(base[..., :3] * (1 - a) + new[..., :3] * a).clip(0, 255), base[..., 3:]]).astype(np.uint8) if base.shape[2] == 4 else (base[..., :3] * (1 - a) + new[..., :3] * a).clip(0, 255).astype(np.uint8)
    seen = m > .02; g = 6 if 'fort2d' in name else 2; al = cv2.GaussianBlur(cv2.dilate(seen.astype(np.float32), np.ones((2 * g + 1,) * 2)), (0, 0), .8)
    if new.shape[2] == 4: al = al * (new[..., 3] / 255.)
    ys, xs = np.nonzero(al > .01); H, W_ = m.shape; x0, y0, x1, y1 = max(0, xs.min() - 2) & ~1, max(0, ys.min() - 2) & ~1, min(W_, xs.max() + 3), min(H, ys.max() + 3)
    f = f'{out}/{colour}/{name}-near.webp'; os.makedirs(os.path.dirname(f), exist_ok=True); cv2.imwrite(f, np.dstack([new[..., :3], (al * 255).astype(np.uint8)])[y0:y1, x0:x1], [cv2.IMWRITE_WEBP_QUALITY, 86]); return os.path.getsize(f), name, [round(v, 5) for v in (x0 / W_, y0 / H, (x1 - x0) / W_, (y1 - y0) / H)]
def make(q):
    j, colour, out = q; names, k = j; opt = opts(k)
    if 'crowd' in k:                                                                     # the fans, cut again from the painted board
        v, o = k['crowd']; im = read(f'{B}stadium2d-{v}-crowd').copy(); was = read(f'{B}stadium2d-{v}2'); board = cv2.imread(f'{out}/{colour}/{B}stadium2d-{v}2.webp') if v != o else was[..., :3].copy()
        if v == o: p = cv2.imread(f'{out}/{colour}/{B}stadium2d-{v}2-near.webp', -1); x, y = (round(q * z) for q, z in zip(NB[f'{B}stadium2d-{v}2'][:2], was.shape[1::-1])); at = board[y:y + p.shape[0], x:x + p.shape[1]]; a = p[..., 3:] / 255.; at[:] = at * (1 - a) + p[..., :3] * a
        at = json.load(open(os.path.join(os.path.dirname(__file__), 'crowd.json')))
        for x, y, w, h, u, t in (p for c in at for p in c):
            x, y, w, h, u, t = map(int, (x, y, w, h, u, t)); a, b = board[y:y + h, x:x + w], was[y:y + h, x:x + w, :3]; g = im[t:t + h, u:u + w]; hh, ww = min(len(a), len(g)), min(a.shape[1], g.shape[1]); m = np.abs(a[:hh, :ww].astype(int) - b[:hh, :ww]).max(2) > 26; g[:hh, :ww, :3][m] = a[:hh, :ww][m]
    elif 'rows' in k:                                                                    # the same things in red above and in blue below: painted from the blue ones
        im = read(k['src']).copy(); h = len(im) // 2; red, blue = im[:h].copy(), im[h:].copy(); new = paint(blue, colour, differ(blue, red), 'b');
        im[slice(0, h) if k['rows'] == 'r' else slice(h, None)] = new
    else:
        im = read(k['src']); side = k['side']
        m = mask(im, k, opt); new = paint(im, colour, m, side)
        if PAINT[colour] == 'metal' and re.search('fort2d-(r|b|banners)$', k['src']): new = crown(new, m)
        if k.get('over'):
            o = read(k['over']); a = (o[..., 3] > 200).astype(np.float32) * boxes(np.ones(o.shape[:2], np.float32), k['at']); new = np.where((a * m > 0)[..., None], new, im)
        if k.get('onto'): im = read(k['onto']); m = differ(im, read(k['src'])); m = boxes(m, k.get('at')); a = m[..., None]; keep = im.copy(); im[..., :3] = (im[..., :3] * (1 - a) + new[..., :3] * a).clip(0, 255)
        else: im = new
    f = f'{out}/{colour}/{file_of(j)}.webp'; os.makedirs(os.path.dirname(f), exist_ok=True); cv2.imwrite(f, im, [cv2.IMWRITE_WEBP_QUALITY, 86]); return os.path.getsize(f)
NB = {}
def start(nb): NB.update(nb)
if __name__ == '__main__':
    A = sys.argv[1:]; get = lambda n, d: next((a.split('=', 1)[1] for a in A if a.startswith(n + '=')), d); out = get('out', 'assets/armies'); only = get('only', ''); cs = [a for a in A if '=' not in a] or list(PAINT)
    own = lambda j, c: c in ('red', 'blue') and len(j[0]) == 2                          # (Blue worn by Red: the picture there is of Blue's)
    q = [(j, c, out) for c in cs for j in J if re.search(only, j[0][0][1]) and not own(j, c) and j[1].get('toy') != 'robot4']; size = 0
    with ProcessPoolExecutor(4) as p:
        for z, n, box in p.map(cut, [(n, c, out) for c in cs for n in N if re.search(only, n[0] + '-near') or re.search(only, 'crowd') and 'stadium2d-' in n[0]]): size += z; NB[n] = box
        size += sum(p.map(make, [x for x in q if 'crowd' not in x[0][1]]))
    with ProcessPoolExecutor(4, initializer=start, initargs=(NB,)) as p: size += sum(p.map(make, [x for x in q if 'crowd' in x[0][1]]))
    print(len(q), 'pictures', round(size / 1e6, 1), 'MB')
    M = {'b': {}, 'r': {}}
    for j in J:
        for s, n in j[0]: M[s][n] = file_of(j)
    if only: s = open('js/armies.js').read(); a = s.index('PICTURES = ') + 11; open('js/armies.js', 'w').write(s[:a] + json.dumps(M, separators=(',', ':')) + s[s.index(';', a):])
    else: open('js/armies.js', 'w').write('// Made by tools/render/armies.py: which of the pictures in assets/armies/<colour>/ stands for which, for Blue\'s (b) and Red\'s (r) army in another\n// colour; and the near bases, cut-outs to lay over their boards: x, y, width and height as parts of the board.\nexport const PICTURES = ' + json.dumps(M, separators=(',', ':')) + ';\nexport const NEAR = ' + json.dumps(NB, separators=(',', ':')) + ';\n')
