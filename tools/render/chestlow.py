# The chest's box with its lock small enough for the upper plank, so the lower plank can lie below the screen: assets/ui/chest-box2.webp
from PIL import Image, ImageFilter, ImageDraw
im = Image.open('assets/ui/chest-box.webp').convert('RGBA')
X0, Y0, X1, Y1 = 512, 298, 716, 434
# the lock, cut out along its own outline
w, h = X1 - X0, Y1 - Y0
m = Image.new('L', (w * 4, h * 4), 0); d = ImageDraw.Draw(m)
def p(*a): return [((x - X0) * 4, (y - Y0) * 4) for x, y in a]
import math
r = 94; cx, cy = 614, 331
arc = [(cx + r * math.cos(t), cy + r * math.sin(t)) for t in [math.pi * i / 60 for i in range(61)]]
d.polygon(p((520, 314), (526, 307), (580, 307), (586, 312), (643, 312), (649, 307), (702, 307), (708, 314), *arc), fill=255)
lock = im.crop((X0, Y0, X1, Y1)); lock.putalpha(m.resize((w, h), Image.LANCZOS))
# plain wood where it was
src = im.crop((190, 292, 190 + 320, 449)); mask = Image.new('L', src.size, 0)
ImageDraw.Draw(mask).rectangle((30, -40, 290, src.size[1] + 40), fill=255); mask = mask.filter(ImageFilter.GaussianBlur(12))
out = im.copy(); out.paste(src, (454, 292), mask)
k = .70; s = lock.resize((round(w * k), round(h * k)), Image.LANCZOS); x = round(614 - s.width / 2); y = 291
sh = Image.new('RGBA', out.size); sh.paste((30, 8, 0, 190), (x, y + 4), s.getchannel('A')); sh = sh.filter(ImageFilter.GaussianBlur(4))
out.alpha_composite(sh); out.alpha_composite(s, (x, y)); out.save('assets/ui/chest-box2.webp', quality=92, method=6)
