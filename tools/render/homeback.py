# The home screen's backdrops: the country around each board, made of the scenery painted above (-top), beside and below
# (-bot) it. The board itself hides the middle, so where the pieces meet is never seen. 430 units wide, 800 high; the
# middle of the framed map comes at 283 (js/app.js: --cy).
import sys
import numpy as np
from PIL import Image, ImageFilter
U = 2  # pixels to a unit
W, H = 430, 800
BOARDS = {'fort2d': '', 'winter2d': '', 'stadium2d': '2', 'clouds2d': '3', 'rocket2d': '', 'lava2d': '-2', 'attic2d': '2', 'bay2d': '', 'trenches2d': '', 'hills2d': '', 'pool2d': ''}
START = {'winter2d': 104}  # where the board's own picture begins; Winter's upper piece is out of focus, so its cabins move up
for name, art in BOARDS.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]: continue
    load = lambda part: Image.open(f'assets/boards/{name}-r{part}.webp').convert('RGB')
    def fit(im):  # the pool's pictures are wider: keep the middle 1600
        x = (im.width - 1600) // 2; im = im.crop((x, 0, x + 1600, im.height))
        return im.resize((W * U, round(im.height * W * U / 1600)), Image.LANCZOS)
    top, mid, bot = fit(load('-top')), fit(load(art)), fit(load('-bot'))
    out = Image.new('RGB', (W * U, H * U)); y0 = START.get(name, 145) * U
    out.paste(top, (0, y0 - top.height)); out.paste(mid, (0, y0))
    # beside the map only the country at the board's own edges, larger, so that no half of a base looks out from behind it
    K = 1.45; big = mid.resize((round(mid.width * K), round(mid.height * K)), Image.LANCZOS); a, b = 150 * U, 440 * U; cut = (big.height - (b - a)) // 2
    side = Image.new('RGB', (W * U, b - a)); half = W * U // 2
    side.paste(big.crop((0, cut, half, cut + b - a)), (0, 0)); side.paste(big.crop((big.width - half, cut, big.width, cut + b - a)), (half, 0))
    out.paste(side, (0, a), Image.fromarray(np.repeat((np.clip(np.arange(b - a) / (30 * U), 0, 1) * 255).astype('uint8')[:, None], W * U, 1)))
    end = 393 * U; low = Image.new('RGB', (W * U, H * U - end)); low.paste(bot, (0, 0))
    if low.height > bot.height: low.paste(bot.transpose(Image.FLIP_TOP_BOTTOM), (0, bot.height))
    fade = Image.fromarray(np.repeat((np.clip(np.arange(low.height) / (34 * U), 0, 1) * 255).astype('uint8')[:, None], W * U, 1))
    out.paste(low, (0, end), fade)
    out.filter(ImageFilter.GaussianBlur(1.6)).save(f'assets/boards/{name}-home.webp', quality=74, method=6)
