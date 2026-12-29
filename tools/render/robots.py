"""XB-42 in all six colours: its shot has the army's colour, its eyes and the light in its blaster a lighter one (LAMP in toy2d.py).
python3 tools/render/robots.py [colour ...]   makes assets/troops/robot4-{red,blue}..., assets/armies/<colour>/troops/robot4-blue... and the cards robot4-...(-toon2).webp"""
import sys, os, shutil, tempfile, cv2, numpy as np
from concurrent.futures import ProcessPoolExecutor
A = sys.argv[1:]; sys.argv = sys.argv[:1]; sys.path.insert(0, os.path.dirname(__file__))
import toy2d as t, armies, painted, toon
from PIL import Image
T, NEW = t.TOYS['robot4'], ('green', 'purple', 'gold3', 'brown')
def dress(colour):
    def f(col, al):
        im = np.dstack([col, al * 255]).clip(0, 255).astype(np.uint8); m = armies.hue(im, 'b', **armies.TOY['robot4']); return armies.paint(im, colour, m, 'b')[..., :3].astype(np.float32)
    return f
def lights(im, colour):                                   # the painted lights of a card picture
    q = cv2.cvtColor(im[..., :3], cv2.COLOR_BGR2HSV).astype(np.float32); r = armies.ramp; w = r(q[..., 0], 72, 79) * (1 - r(q[..., 0], 100, 106)) * r(q[..., 1], 14, 40) * r(q[..., 2], 40, 90)
    k = np.zeros(w.shape, np.float32); k[58:116, 140:232] = 1; k[168:240, 306:] = 1; w = cv2.GaussianBlur(w * k, (0, 0), .6)[..., None]; w = w * k[..., None]
    out = im.copy(); out[..., :3] = (im[..., :3] * (1 - w) + t.lamp(im[..., :3], colour) * w).clip(0, 255); return out
def make(q):
    colour, side = q; team = 'red' if colour == 'red' else 'blue'; art = T['art'][side]; i = cv2.imread(art.format(team), -1); red = cv2.imread(art.format('red'), -1)
    if side == 'front': i = lights(i, colour)
    if '{}' in art and team == 'blue': i = cv2.resize(i, (red.shape[1] * i.shape[0] // 420, i.shape[0]))
    c, a = t.clean(i, []); c = t.red(c, T['paint']) if side == 'back' and team == 'red' else c
    how = dict(T[side], hair=None, team=team, shot=colour, **(dict(dress=dress(colour)) if colour in NEW else {})); f = t.frames(c, a, how)
    to = f'assets/armies/{colour}/troops/robot4-blue' if colour in NEW else f'assets/troops/robot4-{colour}'
    Image.fromarray(cv2.cvtColor(np.hstack(f), cv2.COLOR_BGRA2RGBA)).save(f"{to}{'-back' if side == 'back' else ''}-anim.webp", quality=74, alpha_quality=75, method=6)
    if side == 'front': cv2.imwrite(f'{to}.webp', f[0], [cv2.IMWRITE_WEBP_QUALITY, 88])
def cards():
    save = lambda f, im: cv2.imwrite(f, im, [cv2.IMWRITE_WEBP_QUALITY, 92])
    for n in ('', '-toon2'):
        shutil.copy(f"assets/cards/robot{'3' if n else ''}-blue{n}.webp", f'assets/cards/robot4-blue{n}.webp')
        for c in NEW: save(f'assets/armies/{c}/cards/robot4-blue{n}.webp', lights(cv2.imread(f'assets/armies/{c}/cards/robot3-blue{n}.webp', -1), c))
    save('assets/cards/robot4-purple-toon2.webp', lights(cv2.imread('assets/cards/robot3-purple-toon2.webp', -1), 'purple'))      # (the Expert bot's)
    with tempfile.TemporaryDirectory() as d:                                                # (Red's painted one was made with a red light: again from the drawing)
        shutil.copy('assets/cards/robot-red.webp', f'{d}/robot4-red.webp'); painted.job((f'{d}/robot4-red.webp', 'brush', d)); toon.art((f'{d}/robot4-red-brush.webp', .45, d, 1)); save('assets/cards/robot4-red-toon2.webp', lights(cv2.imread(f'{d}/robot4-red-brush-1.webp', -1), 'red'))
    save('assets/cards/robot4-red.webp', lights(cv2.imread('assets/cards/robot-red.webp', -1), 'red'))
if __name__ == '__main__':
    cards()
    if 'cards' in A: sys.exit()
    with ProcessPoolExecutor(4) as p: list(p.map(make, [(c, s) for c in A or ('red', 'blue', *NEW) for s in ('front', 'back')]))
