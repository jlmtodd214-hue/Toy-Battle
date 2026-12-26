# The home screen's backdrops: each map's own country without its bases, out of focus, 430 x 800 units (assets/boards/<map>-home3.webp). Needs full-<map>.png (full.py)
import numpy as np
from PIL import Image,ImageFilter
A='/home/user/Toy-Battle/assets/boards/';W,H=860,1600
TOP={'hills2d':(0,500),'stadium2d':(0,440)} # sky and hills above the field
def fit(im):return im.resize((W,round(im.height*W/im.width)),Image.LANCZOS)
def fade(h,n=60):return Image.fromarray(np.repeat((np.clip(np.arange(h)/n,0,1)*255).astype('uint8')[:,None],W,1))
for n in('fort2d','winter2d','stadium2d','clouds2d','rocket2d','lava2d','attic2d','bay2d','trenches2d','hills2d','pool2d'):
    o=Image.new('RGB',(W,H+700));y=0
    if n=='rocket2d': # space, with the planet's glow
        Y,X=np.mgrid[0:H+700,0:W].astype(np.float32);r=np.random.default_rng(7);a=np.array([9,13,40],np.float32)+(Y/H)[...,None]*np.array([10,22,60],np.float32)
        for _ in range(420):x,y,q=int(r.integers(4,W-4)),int(r.integers(4,H-4)),r.random()**3;R=2+int(q*5);a[y-R:y+R+1,max(0,x-R):x+R+1]+=np.array([170,195,255],np.float32)*(.35+q)
        d=np.hypot(X-W*.5,Y-H*1.30)-1050;a+=np.exp(-np.abs(d)/np.where(d<0,190,70))[...,None]*np.array([40,120,255],np.float32)*.8+np.exp(-np.abs(d)/9)[...,None]*np.array([150,200,255],np.float32)*.7;o=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    else:
        b=Image.open(A+n+'-r-bot.webp').convert('RGB');b=fit(b.crop((0,340 if n=='pool2d' else 150,b.width,b.height-30)));
        if n=='attic2d': # more of its dark pines at the sides, and evening
            g=b.resize((int(W*1.7),int(b.height*1.7)),Image.LANCZOS);b=Image.new('RGB',(W,g.height));b.paste(g.crop((0,0,W//2,g.height)),(0,0));b.paste(g.crop((g.width-W//2,0,g.width,g.height)),(W//2,0));b=b.point([int(v*s) for s in(.62,.70,.86) for v in range(256)])
        f=b.transpose(Image.FLIP_LEFT_RIGHT)
        if n in TOP:t=fit(Image.open(A+n+('-r-top.webp')).convert('RGB').crop((0,TOP[n][0],1600,TOP[n][1])));o.paste(t,(0,0));y=t.height-70
        k=0
        while y<H+100:
            s=b if k%2==0 else f
            if y==0:o.paste(s,(0,0))
            else:o.paste(s,(0,y),fade(s.height))
            y+=s.height-60;k+=1
    o.crop((0,0,W,H)).filter(ImageFilter.GaussianBlur(5)).point(lambda v:v*(1 if n=='rocket2d' else .88)).save(A+n+'-home3.webp',quality=74,method=6)
s=Image.new('RGB',(11*215,400))
for i,n in enumerate(('fort2d','winter2d','stadium2d','clouds2d','rocket2d','lava2d','attic2d','bay2d','trenches2d','hills2d','pool2d')):s.paste(Image.open(A+n+'-home3.webp').resize((215,400)),(i*215,0))
s.save('backs.png')
