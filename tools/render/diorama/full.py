# Each board with the country above and below it, joined where the pictures agree (writes full-<map>.png)
import numpy as np
from PIL import Image
A='/home/user/Toy-Battle/assets/boards/'
for n,art in {'fort2d':'','attic2d':'2','trenches2d':'','rocket2d':'','hills2d':'','stadium2d':'2','pool2d':'','lava2d':'-2'}.items():
    t,m,b=[np.array(Image.open(f'{A}{n}-r{p}.webp').convert('RGB')).astype(float) for p in('-top',art,'-bot')]
    def ov(a,b):
        r=[(np.abs(a[-o:]-b[:o]).mean() if o>4 else 99,o) for o in range(5,240)];return min(r)
    x,y=ov(t,m),ov(m,b);print(n,x,y)
    o=np.concatenate([t[:-x[1]] if x[0]<30 else t,m,b[y[1]:] if y[0]<30 else b]);Image.fromarray(o.astype(np.uint8)).save(f'full-{n}.png');print(o.shape,'main at',len(t)-(x[1] if x[0]<30 else 0))
