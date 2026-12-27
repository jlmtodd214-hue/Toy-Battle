# The home screen's die: a glossy red die with gold pips, drawn turning once round, 24 pictures side by side (the first is how it rests).
# python3 tools/render/die.py [preview.png]  -> assets/ui/die.webp
import sys,numpy as np
from PIL import Image
P,SS,N=138,3,24;R=.34;H=1.;n=P*SS
unit=lambda v:v/np.linalg.norm(v,axis=-1,keepdims=True)
def turn(axis,a):
    x,y,z=np.array(axis)/np.linalg.norm(axis);K=np.array(((0,-z,y),(z,0,-x),(-y,x,0)));return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
REST=turn((1,0,0),np.radians(27))@turn((0,1,0),np.radians(-36))
sd=lambda p:np.linalg.norm(np.maximum(abs(p)-(H-R),0),axis=-1)+np.minimum((abs(p)-(H-R)).max(-1),0)-R
g=.43;PIPS={1:[(0,0)],2:[(-g,-g),(g,g)],3:[(-g,-g),(0,0),(g,g)],4:[(-g,-g),(g,-g),(-g,g),(g,g)],5:[(-g,-g),(g,-g),(0,0),(-g,g),(g,g)],6:[(-g,-g),(-g,0),(-g,g),(g,-g),(g,0),(g,g)]}
FACE={(2,1):5,(2,-1):2,(1,1):3,(1,-1):4,(0,1):1,(0,-1):6}
def frame(k):
    M=turn((.86,.5,.12),2*np.pi*k/N)@REST;half=1.8
    y,x=np.mgrid[0:n,0:n];x=(x+.5)/n*2*half-half;y=half-(y+.5)/n*2*half
    cam=np.array((0,0,9.));d=unit(np.stack([x,y,np.full_like(x,-9.)],-1));p=np.broadcast_to(cam,d.shape).copy();near=np.full(x.shape,9.)
    o=p@M;d_=d@M;t=np.full(x.shape,6.5)
    for _ in range(46): s=sd(o+d_*t[...,None]);near=np.minimum(near,s);t+=np.minimum(s,1)
    q=o+d_*t[...,None];hit=near<.004;e=1e-3
    nl=unit(np.stack([sd(q+e*np.eye(3)[i])-sd(q-e*np.eye(3)[i]) for i in range(3)],-1))
    ax=abs(q).argmax(-1);sg=np.sign(np.take_along_axis(q,ax[...,None],-1))[...,0];pip=np.zeros(x.shape);rim=np.zeros(x.shape);bend=np.zeros_like(q)
    for (a,s),num in FACE.items():
        w=(ax==a)&(sg==s);u,v=[i for i in range(3) if i!=a];r=.33 if num==1 else .235
        for c in PIPS[num]:
            D=np.hypot(q[...,u]-c[0],q[...,v]-c[1]);pip=np.maximum(pip,np.clip((r-D)/.02,0,1)*w);rim=np.maximum(rim,np.clip((r+.055-D)/.03,0,1)*w)
            m=(D<r)&w;bend[...,u]+=m*(c[0]-q[...,u])/r*.55;bend[...,v]+=m*(c[1]-q[...,v])/r*.55
    N_=unit(nl+bend)@M.T;L=unit(np.array((-.45,.85,.62)));V=np.array((0,0,1.));dif=np.clip(N_@L,0,1);up=N_[...,1]*.5+.5
    hv=unit(L+V);spec=np.clip(N_@hv,0,1);fres=(1-np.clip(N_[...,2],0,1))**3
    col=lambda lo,hi:np.array(lo)*(1-(b:=np.clip(.16+.62*dif+.3*up,0,1))[...,None])+np.array(hi)*b[...,None]
    red=col((118,6,24),(255,66,54));gold=col((236,150,24),(255,236,138));edge=np.array((112,8,14.))
    c=red*(1-rim[...,None]*.75)+edge*rim[...,None]*.75;c=c*(1-pip[...,None])+gold*pip[...,None]
    c+=255*(np.clip((spec-.955)/.03,0,1)*.55*(1-pip*.6)+spec**14*.16+fres*.10)[...,None]
    a=np.clip((.095-near)/.012,0,1)*(t<14);h=np.clip((.004-near)/.004+.5,0,1)[...,None]*hit[...,None];c=c.clip(0,255)*h+np.array((58,14,6.))*(1-h)
    im=np.dstack([c*a[...,None],a*255]).reshape(P,SS,P,SS,4).mean((1,3));al=im[...,3:]/255
    return np.dstack([im[...,:3]/np.maximum(al,1e-3),im[...,3]]).clip(0,255).astype('uint8')
F=[frame(k) for k in range(N)];Image.fromarray(np.hstack(F)).save('assets/ui/die.webp',quality=90,method=6)
if len(sys.argv)>1:
    s=Image.new('RGB',(8*P,3*P+460),(40,44,100))
    for k,f in enumerate(F): i=Image.fromarray(f);s.paste(i,(k%8*P,k//8*P),i)
    i=Image.fromarray(F[0]);b=i.resize((440,440),3);s.paste(b,(10,3*P+10),b);b=i.resize((42,42),1);s.paste(b,(560,3*P+100),b);s.save(sys.argv[1])
