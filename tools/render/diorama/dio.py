# Shared helpers for the little models of the maps on the home screen. To make them again: copy this folder somewhere empty with lilita.ttf (Lilita One as TTF), copy ship_r.png and ship_b.png to boat_r.png and boat_b.png after poly.py, and run cut, poly, dio, poly2, full, poly3, m4, back and out in that order.
import numpy as np,cv2,sys
from PIL import Image,ImageFilter
A='/home/user/Toy-Battle/assets/';W,HH=1400,1400
PITCH=np.radians(47);DIST=4.2;F=None
rng=np.random.default_rng(4)
SC=830;CX,CY=700,800
def proj(x,y,z): # x right, y away, z up; board 1 wide, centred at 0,0
    x,y,z=[np.asarray(v,float) for v in(x,y,z)]
    d=DIST+y*np.cos(PITCH)-z*np.sin(PITCH)*1; s=DIST/d*SC
    return CX+x*s, CY-(y*np.sin(PITCH)+z*np.cos(PITCH))*s, s
def outline(w,h,r,n=26):
    p=[];
    for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)):
        for t in np.radians(np.linspace(a,a+90,n)):p.append((cx+r*np.cos(t),cy+r*np.sin(t)))
    p=np.array(p+[p[0]]);L=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];N=5200;u=np.linspace(0,L[-1],N)
    return np.c_[np.interp(u,L,p[:,0]),np.interp(u,L,p[:,1])],L[-1]
class C:
    def __init__(s):s.a=np.zeros((HH,W,4),np.float32) # premultiplied
    def over(s,rgb,al):
        al=np.clip(al,0,1)[...,None];s.a[...,:3]=s.a[...,:3]*(1-al)+rgb*al;s.a[...,3:]=s.a[...,3:]*(1-al)+al
    def side(s,w,h,r,z0,z1,tex): # tex(U arclen units, V 0 top..1 bottom)->rgb 0..255
        o,L=outline(w,h,r);n=len(o);t=np.roll(o,-1,0)-o;nx,ny=t[:,1],-t[:,0];l=np.hypot(nx,ny)+1e-9;nx/=l;ny/=l
        V=int(abs(z1-z0)*900)+8;v=np.linspace(0,1,V);keep=ny<.25
        rgb=tex(np.linspace(0,L,n)[keep],v);sh=(.80+.24*(-ny[keep])-.16*nx[keep])[None,:,None];rgb=np.clip(rgb*sh,0,255)
        z=z1+(z0-z1)*v;X,Y,_=proj(o[keep,0][None],o[keep,1][None],z[:,None]);X=np.broadcast_to(X,rgb.shape[:2]);
        img=np.zeros((HH,W,3),np.float32);m=np.zeros((HH,W),np.float32)
        for dx in(0,1):
            for dy in(0,1):
                xi=np.clip(X.astype(int)+dx,0,W-1);yi=np.clip(Y.astype(int)+dy,0,HH-1);img[yi,xi]=rgb;m[yi,xi]=1
        s.over(img,m)
    def top(s,w,h,r,z,im): # im PIL RGB mapped on the slab
        im=im.convert('RGBA');k=4;q=[(-w/2,h/2),(w/2,h/2),(w/2,-h/2),(-w/2,-h/2)];dst=np.float32([proj(x,y,z)[:2] for x,y in q]);iw,ih=im.size
        a=Image.new('L',(iw,ih));from PIL import ImageDraw;ImageDraw.Draw(a).rounded_rectangle([0,0,iw-1,ih-1],r/w*iw,fill=255);b=np.array(im).astype(np.float32);b[...,3]=np.array(a)
        M=cv2.getPerspectiveTransform(np.float32([(0,0),(iw,0),(iw,ih),(0,ih)]),dst);SS=2
        S2=np.diag([SS,SS,1.]);o=cv2.warpPerspective(b,S2@M,(W*SS,HH*SS),flags=cv2.INTER_AREA);o=cv2.resize(o,(W,HH),interpolation=cv2.INTER_AREA);s.over(o[...,:3],o[...,3]/255)
    def shade(s,x,y,z,rx,ry,al,soft=10):
        X,Y,k=proj(x,y,z);m=np.zeros((HH,W),np.float32);cv2.ellipse(m,(int(X),int(Y)),(int(rx*k),int(ry*k*.72)),0,0,360,1,-1);m=cv2.GaussianBlur(m,(0,0),soft)*al*np.minimum(1,s.a[...,3]);s.over(np.array([18,14,34],np.float32),m)
    def put(s,f,x,y,w,z=0,flip=False,foot=.96,sh=.45,rot=0,rim=True): # a standing piece: its foot at x,y,z
        im=Image.open(f+'.png').convert('RGBA');bb=im.getchannel('A').point(lambda v:255*(v>30)).getbbox();im=im.crop(bb)
        if flip:im=im.transpose(Image.FLIP_LEFT_RIGHT)
        X,Y,k=proj(x,y,z);pw=int(w*k);ph=int(pw*im.height/im.width)
        if sh:s.shade(x+w*.06,y-w*.02,SHZ if z else 0,w*.46,w*.2,sh)
        p=np.array(im).astype(np.float32);p[...,:3]*=p[...,3:]/255;im=cv2.resize(p,(pw,ph),interpolation=cv2.INTER_CUBIC if pw>im.width else cv2.INTER_AREA)
        if pw>p.shape[1]:im=im+.55*(im-cv2.GaussianBlur(im,(0,0),1.6))
        im=np.clip(im,0,255)
        if rot:pad=max(pw,ph)//3;im=cv2.copyMakeBorder(im,pad,pad,pad,pad,cv2.BORDER_CONSTANT);hh,ww=im.shape[:2];im=cv2.warpAffine(im,cv2.getRotationMatrix2D((ww/2,hh/2),rot,1),(ww,hh));Y+=pad;ph,pw=hh,ww
        x0=int(X-pw/2);y0=int(Y-ph*(foot if not rot else 1));xs,ys=max(0,x0),max(0,y0);xe,ye=min(W,x0+pw),min(HH,y0+ph);c=im[ys-y0:ye-y0,xs-x0:xe-x0];al=c[...,3:]/255;r=s.a[ys:ye,xs:xe]
        r[...,:3]=r[...,:3]*(1-al)+np.minimum(c[...,:3],255*al);r[...,3:]=r[...,3:]*(1-al)+al
    def save(s,f):
        a=np.clip(s.a[...,3:],0,1);rgb=np.where(a>0,s.a[...,:3]/np.maximum(a,1e-4),0);Image.fromarray(np.concatenate([np.clip(rgb,0,255),a*255],2).astype(np.uint8)).save(f)
SHZ=0
def noise(u,v,su,sv,seed=0):
    r=np.random.default_rng(seed);g=r.random((int(60*sv)+4,int(60*su)+4)).astype(np.float32);return cv2.resize(g,(len(u),len(v)),interpolation=cv2.INTER_CUBIC)
wood=np.array(Image.open(A+'ui/menu-wood.webp').convert('RGB')).astype(np.float32)
def mix(a,b,t):return a*(1-t)+b*t
col=lambda *c:np.array(c,np.float32)
def base_tex(u,v):
    t=cv2.resize(wood,(900,300));ui=(u*620).astype(int)%900;vi=(v*180+40).astype(int);o=t[vi][:,ui]*1.55+10
    V=v[:,None,None]
    for a,b in((0,.17),(.86,1)):
        q=np.clip((V-a)/(b-a),0,1);g=mix(col(255,226,130),col(196,118,28),q);k=((V>=a)&(V<=b));o=np.where(k,g,o)
    o=o*np.where((V>.17)&(V<.24),.55,1);return o
def plinth(c,w,h,z=-.30,hgt=.15):
    # its shadow on the ground
    X,Y,k=proj(0,-h*.06,z-hgt);m=np.zeros((HH,W),np.float32);cv2.ellipse(m,(int(X)+0,int(Y)+30),(int(w*k*.56),int(h*k*.47)),0,0,360,1,-1);c.over(col(8,6,20),cv2.GaussianBlur(m,(0,0),26)*.5)
    c.side(w,h,.12,z-hgt,z,base_tex);t=Image.fromarray(np.clip(cv2.resize(wood,(1000,1000))*.62,0,255).astype(np.uint8));c.top(w,h,.12,z,t)
    # gold lip round the top
    o,_=outline(w-.02,h-.02,.11);X,Y,_=proj(o[:,0],o[:,1],z);m=np.zeros((HH,W),np.float32);cv2.polylines(m,[np.int32(np.c_[X,Y])],True,1,13,cv2.LINE_AA);c.over(col(250,196,84),m);m[:]=0;cv2.polylines(m,[np.int32(np.c_[X,Y-3])],True,1,4,cv2.LINE_AA);c.over(col(255,238,170),m)
def board(n,box):return Image.open(A+f'boards/{n}.webp').convert('RGB').crop(box)
def sea(u,v):
    V=v[:,None,None];o=mix(col(60,214,246),col(8,92,176),np.clip(V*1.25,0,1)**.8)
    st=noise(u,v,1.1,.12,2)[...,None];o=o+(st-.5)*70*(1-V)
    fl=(.80+.05*np.sin(u*9)+.03*np.sin(u*23+1))[None,:,None];s=np.clip((V-fl)*40,0,1);sand=mix(col(244,206,128),col(190,138,74),np.clip((V-fl)*5,0,1))+(noise(u,v,8,1,5)[...,None]-.5)*36;o=mix(o,sand,s)
    fo=(.06+.03*np.sin(u*31)+.02*np.sin(u*67+2))[None,:,None];o=mix(o,col(238,252,255),np.clip((fo-V)*60,0,1));return o
def rock(u,v,a=(150,122,112),b=(92,74,86)):
    V=v[:,None,None];rows=5;o=np.zeros((len(v),len(u),3),np.float32);r=np.random.default_rng(3)
    for i in range(rows):
        q=(v>=i/rows)&(v<(i+1)/rows);e=np.cumsum(r.uniform(.07,.15,90))-r.uniform(0,.1);id=np.searchsorted(e,u);s=r.uniform(.82,1.14,95)[id];lo=np.r_[0,e][id];hi=np.r_[e,99][np.minimum(id,len(e))]
        du=np.minimum(u-lo,hi-u);dv=np.minimum(v[q]-i/rows,(i+1)/rows-v[q])*.3;E=np.minimum(du[None],dv[:,None]);t=np.clip(E/.011,0,1)
        c=mix(col(*a),col(*b),v[q][:,None,None])*s[None,:,None];li=np.clip((dv[:,None]<.02)*((v[q]-i/rows)<.06)[:,None],0,1);o[q]=c*(.45+.55*t[...,None])+li[...,None]*26
    return o
def snow(u,v):
    V=v[:,None,None];n=noise(u,v,3,1.2,7)[...,None];f=noise(u,v,14,5,8)[...,None];cr=np.clip(1-np.abs(noise(u,v,2.2,.9,9)-.5)*16,0,1)[...,None]
    o=mix(col(176,160,170),col(92,80,112),np.clip(V*.9+(n-.5)*.9,0,1))+(f-.5)*30;o=o*(1-.38*cr);d=.25+.10*np.sin(u*17)+.07*np.sin(u*41+1)+.05*np.sin(u*73+4)
    ic=np.abs(((u*13)%1)-.5)*2;d=d+.34*np.clip(1-ic*3.2,0,1)*(np.sin(np.floor(u*13)*2.3)>-.2);d=d[None,:,None]
    k=np.clip((d-V)*45,0,1);s=mix(col(252,253,255),col(170,190,240),np.clip(V/d,0,1)**1.5);sh=np.clip(1-(V-d)*9,0,1)*(1-k);o=o*(1-.45*sh);return mix(o,s,k)
def marble(u,v):
    o=rock(u,v,(240,224,212),(178,164,196));V=v[:,None,None]
    for a,b in((0,.11),(.5,.56)):
        q=np.clip((V-a)/(b-a),0,1);o=np.where((V>=a)&(V<=b),mix(col(255,226,130),col(206,132,40),q),o)
    return o
H=.84
def bay():
    c=C();plinth(c,1.19,H+.15)
    c.put('arm1',-.13,.52,.23,z=-.12,sh=0,foot=.93);c.put('arm2',.16,.52,.24,z=-.12,sh=0,foot=.93);c.put('arm2',-.50,.44,.17,z=-.1,sh=0,flip=True)
    c.side(1.06,H,.09,-.30,0,sea);c.top(1.06,H,.09,0,board('bay2d-r',(150,20,1500,1560)))
    # the ground plan: picture 150..1500 x 20..1560 on 1.06 x H
    at=lambda px,py:(((px-150)/1350-.5)*1.06,(.5-(py-20)/1540)*H)
    c.put('ship_b',*at(425,250),.25);c.put('ship_b',*at(1165,250),.25,flip=True)
    c.put('palm2x',.49,.13,.30,sh=.3);c.put('palm1',-.50,.12,.27,sh=.3)
    c.put('buoy2',.44,-.06,.075,sh=.3);c.put('ship_r',*at(930,1500),.37,foot=.95)
    c.put('palm1',-.43,-.42,.36,sh=.3,foot=.93);c.put('buoy',-.17,-.42,.09,sh=.3);c.put('rock1',.47,-.44,.17,sh=.3)
    c.save('d-bay.png')
def winter():
    c=C();plinth(c,1.19,H+.15)
    for x,w in((-.44,.27),(-.27,.24),(-.10,.22),(.08,.24)):c.put('fir',x,.50,w,z=-.04,sh=0)
    c.put('fir',.50,.50,.28,z=-.04,sh=0,flip=True)
    c.side(1.06,H,.09,-.30,0,snow);b=(130,60,1450,1560);c.top(1.06,H,.09,0,board('winter2d-r',b))
    at=lambda px,py:(((px-b[0])/(b[2]-b[0])-.5)*1.06,(.5-(py-b[1])/(b[3]-b[1]))*H)
    c.put('cabin_b',.30,.33,.36,foot=.93);c.put('fir',-.50,.27,.25);c.put('xtree',*at(395,350),.19,foot=.9,sh=.25)
    c.put('fir',.52,.12,.24,flip=True);c.put('fir',-.52,.03,.25,flip=True);c.put('snowman',.45,-.08,.17)
    c.put('xtree',*at(290,1200),.23,foot=.9,sh=.25);c.put('xtree',*at(1320,1205),.24,foot=.9,sh=.25,flip=True)
    c.put('fir',.51,-.40,.27);c.put('fir',-.55,-.28,.22)
    c.put('cabin',-.32,-.475,.46,foot=.95)
    c.shade(-.02,.12,0,.26,.09,.30,16);c.put('santa',-.10,.42,.60,z=.25,sh=0)
    c.save('d-winter.png')
def clouds():
    c=C();plinth(c,1.19,H+.15)
    # a rainbow standing behind it
    yy,xx=np.mgrid[0:HH,0:W].astype(np.float32);cx,cy,_=proj(0,.5,-.1);r=np.hypot((xx-cx),(yy-cy)*1.0);t=(r-310)/85;hs=np.clip(t,0,1);hsv=np.stack([(1-hs)*140,np.full_like(hs,150),np.full_like(hs,255)],2).astype(np.uint8);rb=cv2.cvtColor(hsv,cv2.COLOR_HSV2RGB).astype(np.float32)
    al=np.clip(t*7,0,1)*np.clip((1-t)*7,0,1)*(yy<cy)*.88;c.over(rb,al)
    c.put('isle',-.50,.60,.34,z=.10,sh=0);c.put('isle',.50,.60,.30,z=.22,sh=0,flip=True)
    c.put('puff1',-.36,.52,.5,z=-.16,sh=0);c.put('puff2',.38,.52,.5,z=-.16,sh=0,flip=True)
    c.side(1.06,H,.09,-.30,0,marble);b=(110,150,1490,1560);c.top(1.06,H,.09,0,board('clouds2d-r3',b))
    c.put('castle_b',0,.33,.56,foot=.93);c.put('castle',0,-.44,.60,foot=.93)
    c.put('isle',-.60,.0,.30,z=.06,sh=0,flip=True);c.put('isle',.62,-.05,.33,z=.02,sh=0)
    for x,y,w,z,f,n in((-.52,-.50,.40,-.27,0,1),(.50,-.52,.42,-.27,1,1),(-.18,-.56,.34,-.31,1,2),(.17,-.56,.36,-.31,0,2),(-.62,-.2,.26,-.25,0,2),(.63,-.24,.26,-.25,1,2)):[c.put(f'puff{n}',x,y,w,z=z,sh=0,flip=bool(f)) for _ in(0,1,2)]
    c.save('d-clouds.png')
B=A+'boards/'
for i,o in(('reach','arm1'),('coil','arm2')):Image.open(B+f'bay2d-arm-{i}.webp').convert('RGBA').save(o+'.png')
Image.open('palm1.png').transpose(Image.FLIP_LEFT_RIGHT).save('palm2x.png')
from concurrent.futures import ProcessPoolExecutor as X
if __name__=='__main__':
    with X(3) as e:[f.result() for f in[e.submit(k) for k in(bay,winter,clouds)]]
    for n in ('bay','winter','clouds'):
        im=Image.open(f'd-{n}.png');x0,y0,x1,y1=im.getchannel('A').point(lambda v:255*(v>130)).getbbox();im.crop((max(0,x0-60),y0,min(1400,x1+60),min(1400,y1+75))).save(f'd-{n}.png')
    s=Image.new('RGB',(2700,900),(70,110,120))
    for i,n in enumerate(('bay','winter','clouds')):t=Image.open(f'd-{n}.png').resize((900,900),Image.LANCZOS);s.paste(t,(i*900,0),t)
    s.save('out.png')
