"""Random's home screen model, out of four of the player's own map pictures: python3 tools/render/diorama/lucky.py [preview dir]
lucky.webp  one land: snow and grassland with the castle's river between them, the sea and the jungle's lava rocks in front.
lucky-1 the coin, lucky-2 the "?". Prints the line for js/models.js."""
import sys,io,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy import ndimage as ni
from fontTools.ttLib import TTFont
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
castle,snow,sea,jungle,sand,shire=[op(n) for n in ('castle','noel','lagoon','jungle','sands','shire')]
ip=lambda n,pts,amp=0,step=30,s=4:ni.gaussian_filter1d(np.interp(np.arange(n),*zip(*pts))+(wob(n,amp,step) if amp else 0),s)
PALM=poly([(1010,760),(1012,722),(1036,713),(1050,716),(1043,702),(1056,695),(1069,697),(1076,706),(1073,716),(1100,709),(1116,718),(1126,712),(1112,700),(1100,705),(1088,699),(1096,684),(1120,675),(1139,677),(1138,664),(1150,657),(1164,660),(1175,672),(1177,686),(1196,678),(1214,682),(1230,703),(1206,703),(1226,716),(1238,740),(1238,775),(1200,790),(1100,800)])
ISLE=poly([(40,860),(46,800),(70,760),(51,735),(60,700),(54,703),(62,688),(84,676),(108,672),(75,664),(82,652),(100,648),(122,654),(134,666),(138,652),(150,642),(170,644),(177,650),(160,664),(156,672),(185,668),(203,678),(211,697),(196,692),(200,712),(206,716),(214,708),(232,708),(240,716),(252,714),(253,728),(275,745),(282,775),(262,800),(262,830),(200,870),(120,875)])
f0=ni.gaussian_filter1d(wob(W,1,30),6)[None,:];grain=ni.gaussian_filter(rng.normal(0,1,(HT,W)),4);grain/=grain.std()
def tinter(o,where):
    def t(rgb,m): m=(m*where)[...,None];o[...,:3]=o[...,:3]*(1-m)+np.array(rgb)*m
    return t
def four(): # battlefield, shire, sea, jungle: the castle's river between sand and grass runs out beside the sea
    o=np.zeros((HT,W,4));over(o,castle,soft(xx-np.where(yy>826,577,540),2)*(xx<800)*~((yy<690)&(xx>735))*~((yy<452)&((xx<576)|(xx>704))))
    r=ip(HT,[(0,704),(470,704),(600,690),(800,690),(1190,690)],3)[:,None]
    j=ip(W,[(0,1300),(690,1300),(722,790),(860,792),(960,775),(1060,752),(1280,742)],5,40,12)[None,:]
    over(o,shire,soft(xx-r,3)*soft(j+26-yy,3)*soft(832-yy,2))
    over(o,jungle,soft(yy-j,12)*soft(xx-722-ip(HT,[(0,0),(1190,0)],8,22,2)[:,None],5));over(o,jungle,PALM)
    k=ip(HT,[(0,640),(452,640),(500,592),(600,576),(1190,566)],4,26)[:,None];s=ip(W,[(0,742),(200,748),(350,744),(410,712),(560,706),(1280,706)],6,46,6)[None,:]
    q=sand.copy();q[...,3]*=np.clip(586-26*(1-np.sqrt(np.clip(1-((452-yy)/30).clip(0,1)**2,0,1)))-xx+.5,0,1)*(yy<452)+(yy>=452);e=((yy-690)/54).clip(0,1);q[...,3]*=np.clip(xx-(48+46*(1-np.sqrt(1-e**2)))+.5,0,1);over(o,sea,soft(yy-s+8,3)*soft(584-xx,14))
    d=np.minimum(k-xx,s-yy);over(o,q,soft(d,2.5));t=tinter(o,(o[...,3]>.9)&(yy>470))
    wet=(s-yy<k-xx);t((214,160,92),np.where(wet&(d>0),np.clip(1-d/16,0,1)*.55,0));w=(o[...,2]>o[...,1]*1.05)&(o[...,2]>o[...,0]*1.2)
    t((120,226,240),np.where((yy>s)&(xx<575)&w,np.clip(1-(yy-s)/34,0,1)*.6,0));t((250,255,255),np.where((yy>s-5)&(xx<575)&(w|(yy<s+2)),np.clip(1-abs(yy-s-3-grain*1.6)/5.5,0,1)**.6,0));t((236,252,255),np.where((yy>s)&(xx<575)&w,np.clip(1-abs(yy-s-15-grain*2.4)/2.6,0,1)*.7,0))
    t((150,98,48),np.where(~wet,np.clip(1-abs(d+1)/3,0,1)*.6,0))
    leaf=ni.gaussian_filter(((sea[...,2]<np.maximum(sea[...,0],sea[...,1])+4)|(yy>748)).astype(float),.8);over(o,sea,leaf*ISLE);return o
def two(): # ice and fire: winter up to the lava, with a crust of dark rock between them
    o=np.zeros((HT,W,4));over(o,jungle,soft(xx-520,2)*(yy>452)+soft(xx-560,2)*(yy<=452))
    q=snow.copy();q[...,:3]=np.clip(q[...,:3]*1.05+4,0,255);q[...,3]*=~(((yy<415)&(xx>585))|((yy<470)&(xx>606)))
    k=ip(HT,[(0,640),(470,640),(520,601),(545,599),(562,574),(600,560),(618,538),(735,538),(765,574),(800,586),(1190,586)],3.5,24)[:,None];d=k-xx
    over(o,q,soft(d,2.5));t=tinter(o,(o[...,3]>.9)&(yy>476));top=yy<900+f0*0
    rock=np.array((66,46,58))+grain[...,None]*7+np.where(d>-7,16,0)[...,None];m=np.clip((9-abs(d+9+grain*1.5))/2,0,1);t(rock,m);t((255,176,60),np.clip(1-abs(d+20+grain*1.5)/3.5,0,1)*.9)
    t((250,253,255),np.where(top,np.clip(1-abs(d-6)/6.5,0,1)**.6*.96,0));t((255,170,90),np.where(top&(d>0),np.exp(-(np.clip(d,0,999)/26)**2)*.22,0));return o
pack=lambda o:Image.fromarray(np.dstack([o[...,:3],o[...,3]*255]).clip(0,255).astype('uint8'))
LANDS=[pack(four()),pack(two())]
LAND=LANDS[0];LAND.save(H+'lucky.webp',quality=88,method=6)
# the coin
s=Z;w,h=300,240;c=Image.new('RGBA',(w*s,h*s));d=ImageDraw.Draw(c);E=lambda cx,cy,a,b,f:d.ellipse(((cx-a)*s,(cy-b)*s,(cx+a)*s,(cy+b)*s),fill=f)
E(157,132,130,86,(20,8,30,120));c=c.filter(ImageFilter.GaussianBlur(9*s));d=ImageDraw.Draw(c)
for j in range(30*s): q=j/(30*s);d.ellipse(((150-122)*s,(128-78)*s-j,(150+122)*s,(128+78)*s-j),fill=tuple(int(u+(v-u)*q) for u,v in zip((150,84,16),(226,152,40)))+(255,))
E(150,98,122,78,(255,226,128,255));E(150,98,113,71,(214,140,34,255));E(150,99,108,67,(255,206,84,255));E(150,99,95,58,(146,24,30,255));E(150,102,93,55,(214,54,48,255))
c=c.resize((w,h),Image.LANCZOS);c.save(H+'lucky-1.webp',quality=90,method=6)
# the "?" in the game's own letters
b=io.BytesIO();f=TTFont('assets/fonts/lilita-one-latin-400-normal.woff2');f.flavor=None;f.save(b);b.seek(0);F=ImageFont.truetype(b,330*3);qw,qh=300,400;s=3
def ink(dx,dy,st): i=Image.new('L',(qw*s,qh*s));ImageDraw.Draw(i).text((qw*s/2+dx,qh*s/2+dy),'?',font=F,fill=255,anchor='mm',stroke_width=st);return np.array(i)/255.
o=np.zeros((qh*s,qw*s,4))
def lay(rgb,a): o[...,:3]=np.array(rgb)*a[...,None]+o[...,:3]*(1-a[...,None]);o[...,3]=a+o[...,3]*(1-a)
for j in range(22*s,-1,-s//2 or -1): lay((104-j*.5,44-j*.2,6),ink(j*.45,j*.75,11*s))
lay((255,244,196),ink(0,0,8*s));g=np.linspace(0,1,qh*s)[:,None,None];lay(np.array((255,226,110))*(1-g)+np.array((252,164,30))*g,ink(0,0,0))
sh=np.clip(ink(0,0,-0)-ni.shift(ink(0,0,0),(5*s,4*s)),0,1);lay((255,250,214),sh*.55)
q=Image.fromarray(np.dstack([o[...,:3]/np.maximum(o[...,3:],1e-3),o[...,3]*255]).clip(0,255).astype('uint8')).resize((qw,qh),Image.LANCZOS);bb=q.getbbox();q=q.crop(bb);q.save(H+'lucky-2.webp',quality=92,method=6)
cx,cy=490,Y-112;qx,qy=round(640-q.width/2+3),round(Y-2-q.height)
P=lambda x,y,i:f"{x/12.8:.2f}, {y/11.9:.2f}, {i.width/12.8:.2f}, {i.width}, {i.height}"
print(f"  random: [['still', {P(cx,cy,c)}], ['bob', {P(qx,qy,q)}]],")
if len(sys.argv)>1:
    o=Image.new('RGB',(2570,1800),(60,70,130))
    for n,L in enumerate(LANDS):
        L.save(sys.argv[1]+f'/land{n}.png')
        for j in (0,1):
            b=L.copy()
            if j: b.alpha_composite(c,(cx,cy));b.alpha_composite(q,(qx,qy))
            b=b.crop((0,190,1280,1085));o.paste(b,(j*1290,n*900),b)
    o.save(sys.argv[1]+'/lucky.png')
