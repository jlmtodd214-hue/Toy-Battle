"""Final step after render.cjs: make the shipped pictures light. Same look, far less to download and decode.
  sheets  20 x 384px frames -> 20 x 256px (about the size they are shown at on a 3x phone)
  stills  512px PNG -> 512px WebP
  cards   each board's picture for the map selector
  boards  a tiny blurred copy of each, for the backdrop behind the board (was a live CSS blur)
Run from the repo root: python3 tools/render/shrink.py   (already shrunk files are skipped)"""
import glob, os
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageEnhance, ImageFilter
N, F = 20, 256
def sheet(p):
    i = Image.open(p).convert('RGBA')
    f = i.height
    if f <= F: return
    o = Image.new('RGBA', (F * N, F))
    for k in range(N): o.paste(i.crop((k * f, 0, k * f + f, f)).resize((F, F), Image.LANCZOS), (k * F, 0))
    o.save(p, quality=80, method=6, alpha_quality=88)
def still(p):
    Image.open(p).convert('RGBA').save(p[:-4] + '.webp', quality=92, method=6); os.remove(p)
def backdrop(p):
    i = Image.open(p).convert('RGB'); w = round(128 * i.width / i.height)
    i = i.resize((w, 128), Image.LANCZOS).filter(ImageFilter.GaussianBlur(128 * 22 / 580))
    ImageEnhance.Brightness(i).enhance(.8).save(p[:-5] + '-blur.webp', quality=88, method=6)
def card(p):
    # the map selector's picture: the middle square of the board (Holiday Village: without its blurred sides)
    i = Image.open(p).convert('RGB'); h = i.height; s = round(h * .755) if 'village' in p else h
    x, y = (i.width - s) // 2, (h - s) // 2
    i = i.crop((x, y, x + s, y + s)).resize((680, 680), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 60, 2))
    i.save(p[:-7] + '-card.webp', quality=82, method=6)
def run(job): job[0](job[1])
if __name__ == '__main__':
    jobs = [(sheet, p) for p in glob.glob('assets/troops/*-anim.webp')] + [(still, p) for p in glob.glob('assets/troops/*.png')]
    jobs += [(backdrop, p) for s in 'rb' for p in glob.glob(f'assets/boards/*-{s}.webp')]
    jobs += [(card, p) for p in glob.glob('assets/boards/*-r.webp')]
    with ProcessPoolExecutor() as ex: list(ex.map(run, jobs))
