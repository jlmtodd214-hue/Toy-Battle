# Cuts the menu artwork out of the chest pictures: dark planks, velvet and the gold-cornered frame.
#   python3 tools/render/menu-art.py
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np
U = 'assets/ui/'
def flat(im, r):  # take out the picture's own light and shade, keep the grain
    a = np.asarray(im.convert('RGB')).astype(float); b = np.asarray(im.convert('RGB').filter(ImageFilter.GaussianBlur(r))).astype(float)
    return a - b
# planks: two boards of the lid, darkened. Drawn at 175% of the screen's width, so only its height repeats
mid = Image.open(U + 'chest-mid.webp').convert('RGB').crop((135, 0, 1095, 150))
wood = ImageEnhance.Color(ImageEnhance.Brightness(mid).enhance(.62)).enhance(.95)
wood.save(U + 'menu-wood.webp', quality=92)
# velvet: grain only, on one even red, mirrored so it tiles
v = Image.open(U + 'chest-box.webp').convert('RGB').crop((400, 90, 620, 250))
g = flat(v, 14) * 1.2 + np.array([118, 12, 18]); v = Image.fromarray(g.clip(0, 255).astype('uint8'))
w, h = v.size; t = Image.new('RGB', (w * 2, h * 2))
f = v.transpose(Image.FLIP_LEFT_RIGHT)
for x, i in ((0, v), (w, f)): t.paste(i, (x, 0)); t.paste(i.transpose(Image.FLIP_TOP_BOTTOM), (x, h))
t.save(U + 'menu-velvet.webp', quality=78)
# frame: the rim (bottom) and its mirror image (top), with the board in the middle cut out
r = Image.open(U + 'hud-rim.webp').convert('RGBA'); W, H = r.size
a = np.asarray(r).copy(); n = 112  # the gold arms lean; stand them up straight so the sides can stretch
edge = [int(np.argmax(a[y, :60, 3] > 128)) for y in range(n)]; to = min(edge)
for y in range(n):
    k = edge[y] - to
    if k: a[y, :W // 2 - k] = a[y, k:W // 2].copy(); a[y, W // 2 + k:] = a[y, W // 2:W - k].copy()
r = Image.fromarray(a)
m = Image.new('L', (W * 2, H * 2), 255); d = ImageDraw.Draw(m)
d.rounded_rectangle((47 * 2, -200, (W - 48) * 2, 103 * 2), 26 * 2, fill=0)
m = m.resize((W, H), Image.LANCZOS)
a = np.asarray(r).copy(); a[..., 3] = (a[..., 3].astype(float) * np.asarray(m) / 255).astype('uint8')
r = Image.fromarray(a); o = Image.new('RGBA', (W, H * 2)); o.paste(r, (0, H)); o.paste(r.transpose(Image.FLIP_TOP_BOTTOM), (0, 0))
# the long plain stretch between the brackets is not needed: keep 500 px of each side
q = Image.new('RGBA', (1000, H * 2)); q.paste(o.crop((0, 0, 500, H * 2)), (0, 0)); q.paste(o.crop((W - 500, 0, W, H * 2)), (500, 0))
q.save(U + 'menu-frame.webp', quality=88)
