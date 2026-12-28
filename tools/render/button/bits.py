# Chain for the "Your turn!" sign, dust for a smashed base: python3 tools/render/button/bits.py -> assets/ui/chain.webp, dust.webp
import numpy as np
from PIL import Image
from scipy import ndimage as nd
# two links, one seen from the front and one edge-on, repeating every 32 px (drawn 12 wide)
K=16;W,H=12*K,32*K;yy,xx=np.mgrid[0:H,0:W]/K+.5/K
def tube(cx,cy,rx,L,t): # a stadium-shaped ring of round wire: how high each point of it is
    dy=np.maximum(np.abs(yy-cy)-L,0);d=np.abs(np.hypot((xx-cx)*(4/rx) if rx<4 else xx-cx,dy)-(4 if rx<4 else rx));return np.sqrt(np.clip(1-(d/t)**2,0,1))*t
def rod(cx,cy,L,t):
    d=np.hypot(xx-cx,np.maximum(np.abs(yy-cy)-L,0));return np.sqrt(np.clip(1-(d/t)**2,0,1))*t
img=np.zeros((H,W,4))
def put(h):
    ny,nx=np.gradient(h*K);n=np.sqrt(1+nx*nx+ny*ny);l=np.clip((-nx*-.45+ny*.65+.65)/n,0,1)[...,None]
    lo,mid,hi=(np.array(c)/255 for c in((120,58,8),(229,146,36),(255,240,170)))
    rgb=np.where(l<.6,lo+(mid-lo)*l/.6,mid+(hi-mid)*(l-.6)/.4)
    for m,c in((nd.binary_dilation(h>0,iterations=int(.8*K)),np.array((58,22,2))/255),(h>0,rgb)):
        a=nd.gaussian_filter(m.astype(float),.18*K)[...,None];o=a+img[...,3:]*(1-a);img[...,:3]=np.where(o>0,(c*a+img[...,:3]*img[...,3:]*(1-a))/np.maximum(o,1e-6),0);img[...,3:]=o
for y in(0,32):put(rod(6,y,6.3,1.5))
put(tube(6,16,3.6,5.2,1.35))
Image.fromarray((img.clip(0,1)*255).astype('uint8')).resize((48,128),Image.LANCZOS).save('assets/ui/chain.webp',quality=92,method=6)
# three puffs side by side, 128 px each
r=np.random.default_rng(8);out=[]
for k in range(3):
    n=sum(nd.gaussian_filter(r.normal(size=(128,128)),s,mode='wrap')*s*w for s,w in((3,.5),(7,.9),(15,1.3)));n=(n-n.min())/(n.max()-n.min())
    y,x=np.mgrid[0:128,0:128]/63.5-1;d=np.hypot(x,y);a=np.clip((1-d-.55*(n-.5)*1.6)*2.1,0,1)**1.2*np.clip((1-d)*5,0,1)
    g=np.clip(.62+.55*(n-.5)-.28*y,0,1)[...,None];c=np.array((158,130,94))/255+(np.array((252,238,212))-np.array((158,130,94)))/255*g
    out.append(np.dstack([c,a]))
Image.fromarray((np.hstack(out).clip(0,1)*255).astype('uint8')).save('assets/ui/dust.webp',quality=88,method=6)
