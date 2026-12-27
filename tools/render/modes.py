# The three pictures in the home screen's slider, from the player's own: <phone> <bubbles> <robot> → assets/ui/mode-*.webp
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ni
def tidy(f): # crumbs round the edge go
    a=np.array(Image.open(f).convert('RGBA'));l,n=ni.label(ni.binary_opening(a[...,3]>120,iterations=3));z=ni.sum(l>0,l,range(n+1));z[0]=0
    m=ni.gaussian_filter(ni.binary_dilation(z[l]>5000,iterations=3).astype(float),1.2);a[...,3]=np.minimum(a[...,3],(np.clip(m*2-.6,0,1)*255)).astype('uint8');return Image.fromarray(a)
def save(im,name,tall=1):
    im=im.crop(im.getchannel('A').point(lambda v:255*(v>60)).getbbox());W,H=224,176;k=min(W/im.width,H*tall/im.height);im=im.resize((round(im.width*k),round(im.height*k)),Image.LANCZOS)
    c=Image.new('RGBA',(W,H));c.paste(im,((W-im.width)//2,(H-im.height)//2));c.save(f'assets/ui/mode-{name}.webp',quality=90,method=6)
save(tidy(sys.argv[1]),'local');save(tidy(sys.argv[2]),'msg',.92)
save(tidy(sys.argv[3]),'bot')
