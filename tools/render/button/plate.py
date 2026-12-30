# The Deploy plate on the chest's lid: python3 tools/render/button/plate.py -> assets/ui/deploy-{plate2,gem2,lid}, ask-{g,r,p,c}, gem-{r,p,c}, slim, slim-mid .webp
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as nd
K=4;X0,Y0,W,H=0,428,430,140
yy,xx=np.mgrid[0:H*K,0:W*K]/K;yy=yy+Y0
def rrect(x0,y0,x1,y1,r):
    dx=np.maximum(np.maximum(x0+r-xx,xx-(x1-r)),0);dy=np.maximum(np.maximum(y0+r-yy,yy-(y1-r)),0)
    return (np.hypot(dx,dy)<=r)&(xx>=x0)&(xx<=x1)&(yy>=y0)&(yy<=y1)
def octa(cx,cy,r):
    dx,dy=np.abs(xx-cx),np.abs(yy-cy);return (np.maximum(dx,dy)<=r)&(dx+dy<=r*1.43)
circ=lambda cx,cy,r:np.hypot(xx-cx,yy-cy)<=r
PD=80
dil=lambda m,r:(nd.distance_transform_edt(~np.pad(m,PD))<=r*K)[PD:-PD,PD:-PD]
ero=lambda m,r:nd.distance_transform_edt(m)>r*K
soft=lambda m,s=.35:nd.gaussian_filter(m.astype(float),s*K)
def over(b,rgb,a):
    a=np.clip(a,0,1)[...,None];oa=a+b[...,3:]*(1-a);b[...,:3]=np.where(oa>0,(rgb*a+b[...,:3]*b[...,3:]*(1-a))/np.maximum(oa,1e-6),b[...,:3]);b[...,3:]=oa
col=lambda h:np.array([int(h[i:i+2],16) for i in (1,3,5)])/255.
def wood(path,y0,y1,x0,x1,box,gain=1.):
    im=Image.open(path).convert('RGB').crop(box).resize((int((x1-x0)*K),int((y1-y0)*K)),Image.LANCZOS)
    o=np.zeros((H*K,W*K,3));a,b=int((y0-Y0)*K),int(x0*K);n=np.asarray(im)/255.*gain;o[a:a+n.shape[0],b:b+n.shape[1]]=n[:o.shape[0]-a,:o.shape[1]-b];return o.clip(0,1)
# the jewel's yellow border in the chest's own gold: dark to bright, as measured on the chest's corners
def chestgold(rgb):
    L=rgb@np.array([.3,.59,.11])*255;P=[(0,(20,8,0)),(60,(95,42,5)),(93,(160,78,10)),(148,(208,124,26)),(170,(229,144,36)),(186,(236,158,46)),(205,(246,190,70)),(224,(252,222,104)),(255,(255,242,160))]
    return np.stack([np.interp(L,[p[0] for p in P],[p[1][i] for p in P]) for i in range(3)],-1)/255.
def jewel(name):
    g_=np.asarray(Image.open('tools/render/button/'+name+'.webp').convert('RGBA'))/255.
    n_=g_.shape[0];yy_,xx_=np.mgrid[0:n_,0:n_];u_,v_=np.abs(xx_/n_*2-1),np.abs(yy_/n_*2-.985)
    w_=nd.gaussian_filter(((np.maximum(u_,v_)>.8)|(u_+v_>1.15)).astype(float),1)*np.clip((g_[...,0]-g_[...,1])*9+.6,0,1)*np.clip((g_[...,0]-g_[...,2])*5,0,1)*np.clip((g_[...,1]/np.maximum(g_[...,0],.01)-.3)*8,0,1)
    gr_=nd.gaussian_filter(np.random.default_rng(4).normal(size=(n_,n_)),2.2);gr_=1+.014*gr_/gr_.std()
    return Image.fromarray((np.dstack([g_[...,:3]*(1-w_[...,None])+chestgold(g_[...,:3])*gr_[...,None]*w_[...,None],g_[...,3]]).clip(0,1)*255).round().astype('uint8'))
gem=jewel('gem2')
# rect: the plate; g: the jewel's middle and size; x: the knob for the cancel button; pill: a tab on the frame; both: bolts right too; two: split in halves
def build(name,rect,g,x,inner_gain,out_shadow,light='#4dff5e',pill=None,both=False,two=False,crop=None,hollow=False):
    b=np.zeros((H*K,W*K,4));x0,y0,x1,y1=rect;gx,gy,gr=g or (-999,-999,1);cx,cy=x or (-999,-999)
    base=rrect(x0,y0,x1,y1,13);corners=[(x0+9,y0+9),(x0+9,y1-9)]+([(x1-9,y0+9),(x1-9,y1-9)] if both else [])
    U=base|octa(gx,gy,gr+4.5)|circ(cx,cy,15.5)
    if pill:U|=rrect(*pill)
    P=np.pad(U,PD);P=nd.distance_transform_edt(~P)<=12*K;P=nd.distance_transform_edt(P)>12*K;U=P[PD:-PD,PD:-PD]|U
    I=ero(rrect(x0,y0,x1,y1,13),4.6)&~octa(gx,gy,gr+5)&~circ(cx,cy,17)
    if pill:I&=~rrect(pill[0]-1,pill[1]-1,pill[2]+1,pill[3]+1,pill[4])
    if two:I&=~(np.abs(xx-215)<3.2)
    for c in corners:I&=~circ(*c,8.5)
    I=dil(ero(I,7),7);G=U&~I
    over(b,col('#120500'),soft(np.roll(U,int(3*K),0),1.7 if out_shadow else 1.2)*.75)
    over(b,col('#4a1c02'),soft(dil(U,1.6)))
    if hollow:b*=1-soft(I)[...,None]
    else:over(b,wood('assets/ui/menu-wood.webp',y0,y1,x0,x1,(60,10,900,145),inner_gain),soft(I))
    e=nd.distance_transform_edt(I)/K  # carved in: dark under the top edge
    up=np.zeros_like(e);run=np.zeros(W*K)
    for r in range(H*K):run=np.where(I[r],run+1/K,0);up[r]=run
    over(b,col('#120400'),soft(I)*np.maximum(.75*np.exp(-up/4.5),.5*np.exp(-e/3)))
    d=nd.distance_transform_edt(G)/K;h=np.sqrt(np.clip(1-(1-np.clip(d/3.2,0,1))**2,0,1))*3.2;h=nd.gaussian_filter(h,.45*K)
    ny,nx=np.gradient(h*K);
    t=((yy-y0+8)/(y1-y0+16)).clip(0,1)[...,None];mid=col('#eda032')*(1-t)+col('#df8d24')*t
    n=np.random.default_rng(2).normal(size=(H*K,W*K));m1=nd.gaussian_filter(n,(5,7));m2=nd.gaussian_filter(n,(1.6,3));mid=mid*(1+.012*(m1/m1.std())+.014*(m2/m2.std()))[...,None]
    s=(ny*.9+nx*.35)/np.sqrt(1+nx*nx+ny*ny)  # lit from above
    rgb=mid+(col('#ffe680')-mid)*np.clip(s*1.25,0,1)[...,None]*.95;rgb=rgb+(col('#a5520c')-rgb)*np.clip(-s,0,1)[...,None]*.85
    over(b,rgb.clip(0,1),soft(G,.22));edge=dil(I,.9)&~I;over(b,col('#4a1c02'),soft(edge,.2)*.9)
    # the jewel's light on what is near
    dd=np.maximum(np.maximum(np.abs(xx-gx),np.abs(yy-gy)),(np.abs(xx-gx)+np.abs(yy-gy))/1.43)-gr
    k=(np.exp(-np.clip(dd,0,99)/8)*.34*soft(U))[...,None];b[...,:3]=1-(1-b[...,:3])*(1-k*col(light))
    over(b,col('#2a0c00'),soft(np.roll(octa(gx,gy,gr),int(1.8*K),0),1)*.6)
    im=Image.fromarray((b.clip(0,1)*255).round().astype('uint8'))
    bolt=gem.crop((52,53,84,85)).resize((int(9*K),)*2,Image.LANCZOS);m=Image.new('L',bolt.size);ImageDraw.Draw(m).ellipse((2,2,9*K-3,9*K-3),fill=255);bolt.putalpha(m)
    for c in corners:im.alpha_composite(bolt,(int((c[0]-4)*K),int((c[1]-4-Y0)*K)))
    im=im.resize((W*3,H*3),Image.LANCZOS)
    if crop:im=im.crop([int((v-(Y0 if q%2 else 0))*3) for q,v in enumerate(crop)])
    im.save(name,quality=92,method=6)
build('assets/ui/deploy-plate2.webp',(13,474,417,535),(365,501,46),(301,475),1.05,False)
gem.resize((330,330),Image.LANCZOS).save('assets/ui/deploy-gem2.webp',quality=92,method=6)
for k,n,light in(('g',None,'#4dff5e'),('r','ruby','#ff4a3a'),('p','amethyst','#b45cff'),('c','sapphire','#4de2ff')):
    build(f'assets/ui/ask-{k}.webp',(13,474,417,535),(365,501,46),None,1.05,False,light,(236,521,310,547,12))
    if n:jewel(n).resize((330,330),Image.LANCZOS).save(f'assets/ui/gem-{k}.webp',quality=92,method=6)
build('assets/ui/ask-r2.webp',(13,474,417,535),(365,501,46),None,1.05,False,'#ff4a3a') # (nothing to skip)
build('assets/ui/draw-plate.webp',(13,474,417,535),(365,501,46),(301,475),1.05,False,'#b45cff')
build('assets/ui/carved.webp',(9,440,421,560),None,None,1.05,True,both=True,crop=(5,436,425,567),hollow=True)
build('assets/ui/slim.webp',(9,472,421,542),None,None,1.05,True,both=True,crop=(5,468,425,549))
build('assets/ui/slim-mid.webp',(9,472,421,542),None,None,1.05,True,pill=(142,452,288,479,12),both=True,two=True,crop=(115,448,315,549))
# the lid itself, taller and without its clasp
t=Image.open('assets/ui/chest-top.webp').convert('RGBA');p=t.crop((300,0,510,200));
t.paste(p,(515,0));t2=Image.new('RGBA',(1229,356));t2.paste(t.crop((0,0,1229,96)),(0,0));t2.paste(t.crop((0,96,1229,200)).resize((1229,260),Image.LANCZOS),(0,96));t2.resize((1229,356)).save('assets/ui/deploy-lid.webp',quality=90,method=6)
