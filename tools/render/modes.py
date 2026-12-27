# The three pictures in the home screen's slider, from the player's own: <phone> <bubbles> <robot> → assets/ui/mode-*.webp
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ni
def tidy(f): # crumbs round the edge go
    a=np.array(Image.open(f).convert('RGBA'));l,n=ni.label(ni.binary_opening(a[...,3]>120,iterations=3));z=ni.sum(l>0,l,range(n+1));z[0]=0
    m=ni.gaussian_filter(ni.binary_dilation(z[l]>5000,iterations=3).astype(float),1.2);a[...,3]=np.minimum(a[...,3],(np.clip(m*2-.6,0,1)*255)).astype('uint8');return Image.fromarray(a)
def save(im,name,tall=1):
    im=im.crop(im.getchannel('A').point(lambda v:255*(v>60)).getbbox());W,H=224,176;k=min(W/im.width,H*tall/im.height);im=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
    c=Image.new('RGBA',(W,H));c.paste(im,((W-im.width)//2,(H-im.height)//2));c.save(f'assets/ui/mode-{name}.webp',quality=90,method=6)
save(tidy(sys.argv[1]),'local');save(tidy(sys.argv[2]),'msg',.92)
r=tidy(sys.argv[3])
# the head alone, down to its neck
k=Image.new('L',r.size);ImageDraw.Draw(k).polygon([(300,0),(1297,0),(1297,640),(1035,650),(1030,705),(872,762),(866,772),(740,800),(612,806),(600,800),(520,792),(470,770),(448,735),(395,716),(345,640),(330,480)],fill=255)
a=np.array(r);a[...,3]=np.minimum(a[...,3],np.array(k.filter(ImageFilter.GaussianBlur(1.5))));r=Image.fromarray(a);# its aerial shorter, so the head can be larger: the ball comes down along the rod
a=np.array(r);yy,xx=np.mgrid[:a.shape[0],:a.shape[1]];along=(xx-1050)*-.39+(yy-200)*.92;up=along<0;up&=xx>960;L=118;dx,dy=round(-.39*L),round(.92*L)
top=a.copy();top[~up]=0;rest=a.copy();rest[(along<L)&(xx>960)&(yy<330)]=0;o=Image.fromarray(rest);t=Image.new('RGBA',o.size);t.paste(Image.fromarray(top),(dx,dy));o.alpha_composite(t);save(o,'bot',.97)
