"""Random's home screen model, out of two of the player's own map pictures: python3 tools/render/diorama/lucky.py [<coin and ? picture> [preview dir]]
(without the picture only the land is made, and the coin and "?" stay as they are)
lucky2.webp  ice and fire: Winter Wonderland and the Volcanic Jungle, the lava between them.
lucky2-1 the coin, lucky2-2 the "?". Prints the line for js/models.js."""
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as ni
H='assets/home/';W,HT=1280,1190;Y=735;Z=4
op=lambda n:np.array(Image.open(f'{H}{n}.webp').convert('RGBA')).astype(float)
yy,xx=np.mgrid[0:HT,0:W].astype(float);rng=np.random.default_rng(7)
def wob(n,amp,step): x=np.arange(0,n+step,step);return np.interp(np.arange(n),x,ni.gaussian_filter1d(rng.normal(0,1,len(x)),.7)*amp)
def poly(*ps):
    m=Image.new('L',(W*Z,HT*Z));d=ImageDraw.Draw(m)
    for p in ps: d.polygon([(x*Z,y*Z) for x,y in p],fill=255)
    return np.array(m.resize((W,HT),Image.LANCZOS))/255.
soft=lambda d,w:np.clip(d/w+.5,0,1) # 1 where the distance d is positive, w wide
def over(o,p,m): a=(p[...,3]/255*m)[...,None];o[...,:3]=p[...,:3]*a+o[...,:3]*(1-a);o[...,3:]=a+o[...,3:]*(1-a)
snow,jungle=op('noel2'),op('jungle')
ip=lambda n,pts,amp=0,step=30,s=4:ni.gaussian_filter1d(np.interp(np.arange(n),*zip(*pts))+(wob(n,amp,step) if amp else 0),s)
grain=ni.gaussian_filter(rng.normal(0,1,(HT,W)),4);grain/=grain.std()
def tinter(o,where):
    def t(rgb,m): m=(m*where)[...,None];o[...,:3]=o[...,:3]*(1-m)+np.array(rgb)*m
    return t
def two(): # ice and fire: winter up to the lava, with a crust of dark rock between them
    q=snow.copy();q[...,:3]=np.clip(q[...,:3]*1.05+4,0,255);q[...,3]*=~(((yy<415)&(xx>585))|((yy<470)&(xx>583+20*np.sqrt(np.clip((yy-411)/40,0,1)))))
    k=ip(HT,[(0,604),(520,604),(540,592),(556,570),(580,556),(605,540),(640,524),(694,522),(712,552),(726,598),(1190,600)],3.5,24)[:,None];d=k-xx
    j=jungle.copy();red=ni.gaussian_filter(((xx>515)&(xx<592)&(yy>676)&(yy<722)).astype(float),3)[...,None];j=j*(1-red)+np.roll(jungle,(52,-46),(0,1))*red # lava where the left platform's corner was
    o=np.zeros((HT,W,4));over(o,j,soft(24-d,2)*(yy>452)+soft(xx-560,2)*(yy<=452))
    over(o,q,soft(d,2.5));t=tinter(o,(o[...,3]>.9)&(yy>476));top=yy<900
    rock=np.array((66,46,58))+grain[...,None]*7+np.where(d>-7,16,0)[...,None];m=np.clip((9-abs(d+9+grain*1.5))/2,0,1);t(rock,m);t((255,176,60),np.clip(1-abs(d+20+grain*1.5)/3.5,0,1)*.9)
    t((250,253,255),np.where(top,np.clip(1-abs(d-6)/6.5,0,1)**.6*.96,0));t((255,170,90),np.where(top&(d>0),np.exp(-(np.clip(d,0,999)/26)**2)*.22,0));return o
pack=lambda o:Image.fromarray(np.dstack([o[...,:3],o[...,3]*255]).clip(0,255).astype('uint8'))
LAND=pack(two());LAND.save(H+'lucky2.webp',quality=88,method=6)
if len(sys.argv)<2:sys.exit()
# the player's coin and "?" (a see-through picture): the coin without its inner ring and the bars to it
A=np.array(Image.open(sys.argv[1]).convert('RGBA')).astype(float);N=A.shape[0];Yy,Xx=np.mgrid[0:N,0:N].astype(float)
ex,ey,ea,eb=512,755.5,261,132 # the red face
rho=np.hypot((Xx-ex)/ea,(Yy-ey)/eb);th=np.degrees(np.arctan2((Yy-ey)/eb,(Xx-ex)/ea))%360
T=np.arange(0,360,.25);RH=np.arange(.9,1.3,.004);tt,rr=np.meshgrid(np.radians(T),RH);px,py=ex+ea*rr*np.cos(tt),ey+eb*rr*np.sin(tt)
ring=np.stack([ni.map_coordinates(A[...,k],[py,px],order=1) for k in range(4)],-1)
for lo,hi,top in ((28,60,1.035),(120,152,1.035),(208,238,1.10),(302,332,1.10),(238,302,1.3)): # behind the bars and the dot the rim goes on from its neighbours
    m=(T>=lo)&(T<=hi);q=((T[m]-lo)/(hi-lo))[None,:,None];l=ring[:,np.where(m)[0][0]-2][:,None];h=ring[:,np.where(m)[0][-1]+2][:,None];new=l*(1-q)+h*q;k=np.clip((top-RH)/.03+1,0,1)[:,None,None] if top<1.3 else 1.;ring[:,m]=new*k+ring[:,m]*(1-k)
C=A.copy();w=rho>.97
for k in range(4): v=ni.map_coordinates(np.c_[ring[...,k],ring[:,:1,k]],[(rho-.9)/.004,th/.25],order=1,mode='nearest');C[...,k]=np.where(w&(rho<1.28)&((Yy<700)|(rho<1.05)),v,C[...,k])
C[...,3]*=(Yy>606)
u=np.clip((Xx-ex)/ea*.5+.5,0,1)[...,None];v=np.clip((Yy-ey)/eb*.5+.5,0,1)[...,None] # the face: lit from the front left, as before
face=(np.array((240,56,50))*(1-u)+np.array((186,20,42))*u)*(.86+.17*v);gl=np.exp(-(((Xx+.45*Yy-ex-.45*ey+150)/46)**2)**2)[...,None]*.13*v;face=face*(1-gl)+255*gl
line=np.clip(1-abs(rho-.945)/.011,0,1)*np.clip((Yy-ey)/eb*1.4,0,1);face=face*(1-line[...,None]*.45)+np.array((255,120,108))*line[...,None]*.45
sh=np.exp(-(((Xx-530)/74)**2+((Yy-742)/24)**2)*1.1)*.72+np.exp(-(((Xx-590)/110)**2+((Yy-715)/34)**2))*.25;face=face*(1-sh.clip(0,.8)[...,None])+np.array((60,4,8))*sh.clip(0,.8)[...,None]
edge=np.clip((rho-.965)/.012,0,1)[...,None];face=face*(1-edge)+np.array((146,18,12))*edge;m=np.clip((1.004-rho)/.01,0,1)[...,None];C[...,:3]=face*m+C[...,:3]*(1-m);C[...,3]=np.maximum(C[...,3],m[...,0]*255)
hook=Yy<572;dot=np.zeros((N,N))
for q in np.linspace(0,1,40): dot=np.maximum(dot,np.clip(71.6-np.hypot(Xx-(495.5+31*q),Yy-(665.5-16*q))+.5,0,1))
Q=A.copy();Q[...,3]=np.where(hook,A[...,3],np.minimum(A[...,3],dot*255))
SC=.47;pre=lambda a:Image.fromarray(a.clip(0,255).astype('uint8')).convert('RGBa')
def small(a,box): i=pre(a).crop(box);return i.resize((round(i.width*SC),round(i.height*SC)),Image.LANCZOS).convert('RGBA')
c=small(C,(190,590,846,990));s_=Image.new('L',(c.width*2,c.height*2));ImageDraw.Draw(s_).ellipse([v*2 for v in (22,34,298,170)],fill=120);s_=s_.resize(c.size,Image.LANCZOS).filter(ImageFilter.GaussianBlur(7));shd=Image.new('RGBA',c.size,(20,8,30,0));shd.putalpha(s_);shd.alpha_composite(c);c=shd;c.save(H+'lucky2-1.webp',quality=92,method=6)
q=small(Q,(270,78,776,772));k=np.array(q.getchannel('A')).astype(float);k=np.maximum(ni.gaussian_filter(k,5)*.62,ni.gaussian_filter(k,1.6)*.6);w_=Image.new('RGBA',q.size,(58,12,6,0));w_.putalpha(Image.fromarray(k.clip(0,255).astype('uint8')));w_.alpha_composite(q);q=w_;q.save(H+'lucky2-2.webp',quality=92,method=6)
ox,oy=round(640-ex*SC),round(846-940*SC);cx,cy=ox+round(190*SC),oy+round(590*SC);qx,qy=ox+round(270*SC),oy+round(78*SC)
PP=lambda x,y,i:f"{x/12.8:.2f}, {y/11.9:.2f}, {i.width/12.8:.2f}, {i.width}, {i.height}"
print(f"  random: [['still', {PP(cx,cy,c)}], ['bob', {PP(qx,qy,q)}]],")
if len(sys.argv)>2:
    pre(C).crop((190,590,846,990)).convert('RGBA').save(sys.argv[2]+'/coin.png');o=Image.new('RGB',(2570,900),(60,70,130))
    for j in (0,1):
        b=LAND.copy();b.alpha_composite(c,(cx,cy))
        if j: b.alpha_composite(q,(qx,qy))
        b=b.crop((0,190,1280,1085));o.paste(b,(j*1290,0),b)
    o.save(sys.argv[2]+'/lucky.png')
