import numpy as np,cv2,json,sys
from PIL import Image,ImageDraw,ImageFilter
from dio import noise,mix,col,outline
A='/home/user/Toy-Battle/assets/boards/';BX=(20,60,2580,2440) # the part of the canvas that every model is saved from
W,HH=2600,2600;SC=1850;CX,CY=1300,1420;P=np.radians(46);D=4.4
BW,BH,T=1.12,.64,.25 # the slab: width, depth, thickness
# only the idea of each map: a few large bases between the two headquarters (x to the right, y away)
E4=[['HR','a'],['HR','c'],['a','b'],['c','d'],['b','HB'],['d','HB']]
M={'bay2d':{'nodes':{'HR':(-.34,-.03),'HB':(.35,.05),'a':(-.12,.17),'b':(.13,.18),'c':(-.13,-.17),'d':(.14,-.14)},'edges':E4+[['a','d']]},
 'winter2d':{'nodes':{'HR':(-.35,-.02),'HB':(.35,.02),'a':(-.13,.17),'b':(.13,.17),'c':(-.14,-.19),'d':(.14,-.19),'p':(0,-.01)},'edges':E4+[[k,'p'] for k in 'abcd']},
 'clouds2d':{'nodes':{'HR':(-.36,-.03),'HB':(.36,-.03),'La':(-.20,.2),'Lb':(.20,.2),'Lc':(-.17,-.2),'Ld':(.17,-.2),'S2':(0,.215)},'edges':[['HR','La'],['HR','Lc'],['La','S2'],['S2','Lb'],['Lc','Ld'],['Lb','HB'],['Ld','HB']]}}
def proj(x,y,z):
    x,y,z=[np.asarray(v,float) for v in(x,y,z)];d=D+y*np.cos(P)-z*np.sin(P);s=D/d*SC;return CX+x*s,CY-(y*np.sin(P)+z*np.cos(P))*s,s
def at(n):return n
class C:
    def __init__(s):s.mv=[];s.a=np.zeros((HH,W,4),np.float32)
    def win(s,x0,y0,rgb,al):
        h,w=al.shape;X0,Y0=max(0,x0),max(0,y0);X1,Y1=min(W,x0+w),min(HH,y0+h)
        if X1<=X0 or Y1<=Y0:return
        al=np.clip(al[Y0-y0:Y1-y0,X0-x0:X1-x0],0,1)[...,None];r=s.a[Y0:Y1,X0:X1]
        if rgb.ndim==3:rgb=rgb[Y0-y0:Y1-y0,X0-x0:X1-x0]
        r[...,:3]=r[...,:3]*(1-al)+rgb*al;r[...,3:]=r[...,3:]*(1-al)+al
    def quad(s,tex,q): # tex RGBA float, q: 4 points (x,y,z) for tl,tr,br,bl
        X,Y,_=proj(*np.array(q).T);d=np.float32(np.c_[X,Y]);x0,y0=np.floor(d.min(0)).astype(int)-2;x1,y1=np.ceil(d.max(0)).astype(int)+3;h,w=tex.shape[:2]
        t=tex.copy();t[...,:3]*=t[...,3:]/255;big=cv2.getPerspectiveTransform(np.float32([(0,0),(w,0),(w,h),(0,h)]),d-np.float32([x0,y0]))
        k=max(1,int(max(w/max(4,x1-x0),h/max(4,y1-y0))));
        if k>1:t=cv2.resize(t,(w//k,h//k),interpolation=cv2.INTER_AREA);big=cv2.getPerspectiveTransform(np.float32([(0,0),(w//k,0),(w//k,h//k),(0,h//k)]),d-np.float32([x0,y0]))
        o=cv2.warpPerspective(t,big,(int(x1-x0),int(y1-y0)),flags=cv2.INTER_LINEAR);al=o[...,3]/255;s.win(x0,y0,o[...,:3]/np.maximum(al[...,None],1e-3),al)
    def side(s,cx,cy,w,h,r,z0,z1,tex):
        o,L=outline(w,h,r);n=int(L*2500);i=np.linspace(0,len(o)-1,n).astype(int) if n<len(o) else None
        u0=np.linspace(0,1,len(o));u=np.linspace(0,1,n);o=np.c_[np.interp(u,u0,o[:,0]),np.interp(u,u0,o[:,1])];t=np.roll(o,-3,0)-np.roll(o,3,0);nx,ny=t[:,1],-t[:,0];l=np.hypot(nx,ny)+1e-9;nx/=l;ny/=l;k=ny<.3;o=o[k];nx=nx[k];ny=ny[k];U=u[k]*L
        V=int(abs(z1-z0)*2000)+8;v=np.linspace(0,1,V);rgb=np.clip(tex(U,v)*(.80+.26*(-ny)-.18*nx)[None,:,None],0,255);X,Y,_=proj(o[:,0][None]+cx,o[:,1][None]+cy,(z1+(z0-z1)*v)[:,None]);X=np.broadcast_to(X,rgb.shape[:2])
        x0,y0=int(X.min())-2,int(Y.min())-2;w_,h_=int(X.max())-x0+4,int(Y.max())-y0+4;im=np.zeros((h_,w_,3),np.float32);m=np.zeros((h_,w_),np.float32)
        for a in(0,1):
            for b in(0,1):xi=X.astype(int)-x0+a;yi=Y.astype(int)-y0+b;im[yi,xi]=rgb;m[yi,xi]=1
        s.win(x0,y0,im,m)
    def slab(s,cx,cy,w,h,r,z0,z1,top,side):
        s.side(cx,cy,w,h,r,z0,z1,side);t=np.array(top.convert('RGBA')).astype(np.float32);a=Image.new('L',(top.width*2,top.height*2));ImageDraw.Draw(a).rounded_rectangle([1,1,a.width-2,a.height-2],r/w*a.width,fill=255);t[...,3]=np.array(a.resize(top.size,Image.LANCZOS))
        s.quad(t,[(cx-w/2,cy+h/2,z1),(cx+w/2,cy+h/2,z1),(cx+w/2,cy-h/2,z1),(cx-w/2,cy-h/2,z1)])
    def shade(s,x,y,z,rx,ry,al,soft=9,c=(14,14,44),ground=False):
        X,Y,k=proj(x,y,z);a,b=int(rx*k),int(ry*k*.72);pd=int(soft*3.2);m=np.zeros((2*b+2*pd,2*a+2*pd),np.float32);cv2.ellipse(m,(a+pd,b+pd),(a,b),0,0,360,1,-1,cv2.LINE_AA);m=cv2.GaussianBlur(m,(0,0),soft)*al;x0,y0=int(X)-a-pd,int(Y)-b-pd
        if not ground:
            f=np.zeros_like(m);X0,Y0=max(0,x0),max(0,y0);X1,Y1=min(W,x0+m.shape[1]),min(HH,y0+m.shape[0]);f[Y0-y0:Y1-y0,X0-x0:X1-x0]=s.a[Y0:Y1,X0:X1,3];m=m*f
        s.win(x0,y0,col(*c),m)
    def put(s,f,x,y,w,z=0,flip=False,foot=.95,sh=.42,n=1):
        im=Image.open(f+'.png').convert('RGBA');im=im.crop(im.getchannel('A').point(lambda v:255*(v>30)).getbbox())
        if flip:im=im.transpose(Image.FLIP_LEFT_RIGHT)
        X,Y,k=proj(x,y,z);pw=int(w*k);ph=int(pw*im.height/im.width)
        if sh:s.shade(x+w*.05,y+w*.03,0,w*.46,w*.22,sh)
        p=np.array(im).astype(np.float32);p[...,:3]*=p[...,3:]/255;p=cv2.resize(p,(pw,ph),interpolation=cv2.INTER_CUBIC if pw>im.width else cv2.INTER_AREA);al=np.clip(p[...,3]/255,0,1);rgb=p[...,:3]/np.maximum(al[...,None],1e-2)
        if pw>im.width:rgb=rgb+.7*(rgb-cv2.GaussianBlur(rgb,(0,0),pw/im.width*1.2))
        for _ in range(n):s.win(int(X-pw/2),int(Y-ph*foot),np.clip(rgb,0,255),al)
    def move(s,f,x,y,w,z=0,flip=False,foot=.95,kind='bob',sh=.3):
        if sh:s.shade(x+w*.05,y+w*.03,0,w*.42,w*.2,sh)
        k=C();k.put(f,x,y,w,z,flip,foot,0);s.mv.append((kind,k.a))
    def save(s,f):
        def fin(a):a=cv2.resize(a[BX[1]:BX[3],BX[0]:BX[2]],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);al=np.clip(a[...,3:],0,1);rgb=np.where(al>0,a[...,:3]/np.maximum(al,1e-4),0);return Image.fromarray(np.concatenate([np.clip(rgb,0,255),al*255],2).astype(np.uint8))
        im=fin(s.a);im.save(f'o-{f}.png');out=[]
        for i,(kind,a) in enumerate(s.mv):
            p=fin(a);b=p.getchannel('A').point(lambda v:255*(v>4)).getbbox();b=(max(0,b[0]-2),max(0,b[1]-2),min(p.width,b[2]+2),min(p.height,b[3]+2));p.crop(b).save(f'o-{f}-{i+1}.png');im.alpha_composite(p);out.append([kind,*[round(v,2) for v in(b[0]/p.width*100,b[1]/p.height*100,(b[2]-b[0])/p.width*100)],b[2]-b[0],b[3]-b[1]])
        json.dump(out,open(f'o-{f}.json','w'));im.save(f'a-{f}.png');A_=np.array(im)[...,3];ys,xs=np.where(A_>40);print(f,im.size,xs.min(),ys.min(),xs.max(),ys.max())
def crop(n,b):return Image.open(A+n+'.webp').convert('RGB').crop(b)
def tile(im,w,h): # mirrored so that it has no seams
    a=np.array(im);a=np.concatenate([a,a[:,::-1]],1);a=np.concatenate([a,a[::-1]],0);a=np.tile(a,(h//a.shape[0]+1,w//a.shape[1]+1,1))[:h,:w];return Image.fromarray(a)
def ends(m,e):
    a,b=m['nodes'][e[0]],m['nodes'][e[1]];return np.array(at(a)),np.array(at(b))
def road(c,a,b,w,z,tex,drop=.3): # a strip from a to b
    d=b-a;L=np.hypot(*d);d/=L;n=np.array([-d[1],d[0]])*w/2
    t=tex(L);q=[(*(a+n),z),(*(b+n),z),(*(b-n),z),(*(a-n),z)]
    s=np.zeros((40,int(40*L/w)+40,4),np.float32);s[8:-8,:]=(10,20,60,255*drop);s=cv2.GaussianBlur(s,(0,0),4);off=np.array([.008,-.016]);k=1.5
    c.quad(s,[(*(a+n*k+off),0),(*(b+n*k+off),0),(*(b-n*k+off),0),(*(a-n*k+off),0)])
    return t,q,d,n,L
def ground(c,al=.42):c.shade(.01,-.07,-T,BW*.52,BH*.56,al,40,(6,8,30),True)
# ---------------------------------------------------------------- Caribbean Sea
def sea(u,v):
    V=v[:,None,None];o=mix(col(70,224,250),col(6,84,172),np.clip(V*1.2,0,1)**.8);st=noise(u,v,.45,.07,2)[...,None];o=o+(st-.5)*62*(1-V*.8);w=np.sin(u*26+3*np.sin(u*7)+v[:,None]*16)*np.sin(v[:,None]*21+2*np.sin(u*11));o=o+np.clip(w-.72,0,1)[...,None]*150*(1-V)
    fl=(.78+.05*np.sin(u*9)+.03*np.sin(u*23+1))[None,:,None];o=mix(o,mix(col(250,214,138),col(196,144,78),np.clip((V-fl)*5,0,1))+(noise(u,v,9,1,5)[...,None]-.5)*30,np.clip((V-fl)*40,0,1))
    fo=(.07+.03*np.sin(u*31)+.02*np.sin(u*67+2))[None,:,None];return mix(o,col(240,253,255),np.clip((fo-V)*50,0,1))
def planks(L):
    n=max(5,int(L*32));w=n*22;t=np.zeros((96,w,4),np.float32);r=np.random.default_rng(int(L*1e4))
    for i in range(n):
        s=r.uniform(.86,1.12);t[6:90,i*22+2:i*22+20]=(*(col(206,132,66)*s),255);t[6:90,i*22+2:i*22+6,:3]*=1.16;t[6:90,i*22+17:i*22+20,:3]*=.7;t[6:90,i*22:i*22+2]=(70,38,16,255);t[6:90,i*22+20:i*22+22]=(70,38,16,255)
    t[2:10]=(120,70,32,255);t[86:94]=(120,70,32,255);return t
def bay():
    c=C();m=M['bay2d'];ground(c)
    c.put('palm1',.02,.345,.20,z=-.02,sh=0);c.put('rock1',.21,.35,.11,z=-.02,sh=0);c.put('rock1',-.20,.35,.12,z=-.02,sh=0,flip=True)
    c.slab(0,0,BW,BH,.10,-T,0,tile(crop('bay2d-r-bot',(420,260,1130,860)).resize((560,470),Image.LANCZOS),1500,int(1500*BH/BW)),sea)
    posts=[]
    for e in m['edges']:
        a,b=ends(m,e);t,q,d,n,L=road(c,a,b,.075,.024,planks);c.quad(t,q)
        for i in range(int(L/.075)+1):
            for s in(-1,1):p=a+d*min(L,i*.075)+n*s*1.02;posts.append(('post',*p))
    for p in sorted(posts,key=lambda p:-p[2]):
        X,Y,k=proj(p[1],p[2],0);x,y=int(X),int(Y);w=int(.0085*k);h=int(.058*k);im=np.zeros((h+w,2*w+2,3),np.float32);al=np.zeros((h+w,2*w+2),np.float32);cv2.rectangle(al,(0,w//2),(2*w,h),1,-1);im[:]=(150,88,40);im[:,:w]=(186,118,58);im[:,-w//2:]=(104,58,26);cv2.ellipse(al,(w,w//2),(w,w//2),0,0,360,1,-1);cv2.ellipse(im,(w,w//2),(w,w//2),0,0,360,(226,162,92),-1);c.win(x-w,y-h,im,al)
    g=tile(crop('bay2d-r',(1255,1335,1375,1395)),200,200);items=[]
    r=17;tp=Image.new('RGB',(256,256),(247,204,92));d=ImageDraw.Draw(tp);d.rounded_rectangle([4,4,251,251],44,outline=(255,228,138),width=9);gm=Image.new('L',(256,256));ImageDraw.Draw(gm).rounded_rectangle([34,34,221,221],32,fill=255);d.rounded_rectangle([29,29,226,226],36,fill=(204,150,48));tp.paste(g.resize((256,256)),(0,0),gm)
    def sand(u,v):V=v[:,None,None];return mix(mix(col(244,190,84),col(196,128,60),V),col(150,140,136),np.clip((V-.55)*6,0,1))*(.94+.12*noise(u,v,20,2,3)[...,None])
    def isl(x,y,w=.165):
        c.quad(foam,[(x-w*.78,y+w*.72,.001),(x+w*.78,y+w*.72,.001),(x+w*.78,y-w*.80,.001),(x-w*.78,y-w*.80,.001)]);c.slab(x,y,w,w*.92,.036,0,.055,tp,sand)
    f=Image.new('RGBA',(300,300),(235,252,255,0));ImageDraw.Draw(f).rounded_rectangle([38,38,262,262],70,fill=(235,252,255,225));foam=np.array(f.filter(ImageFilter.GaussianBlur(7))).astype(np.float32)
    N=[(k,)+at(v) for k,v in m['nodes'].items()]
    for k,x,y in N:
        if k[0]!='H':items.append((y,lambda x=x,y=y:isl(x,y)))
    def P_(f,x,y,w,**k):items.append((y,lambda:c.put(f,x,y,w,**k)))
    def G_(f,x,y,w,**k):items.append((y,lambda:c.move(f,x,y,w,**k)))
    pos={k:(x,y) for k,x,y in N};G_('boat_r',*pos['HR'],.36,foot=.88,kind='rock');G_('boat_b',*pos['HB'],.32,foot=.88,flip=True,kind='rock')
    P_('palm1',-.47,.24,.27,foot=.9);P_('palm2x',.49,.23,.26,foot=.9);P_('palm1',-.50,-.235,.20,foot=.9);P_('rock1',.50,-.20,.13);P_('buoy2',.33,-.22,.075);P_('buoy',-.30,-.26,.07)
    for y,f in sorted(items,key=lambda i:-i[0]):f()
    c.save('bay2d')
# ---------------------------------------------------------------- Winter Wonderland
def frost(u,v):
    V=v[:,None,None];n=noise(u,v,4,1.2,7)[...,None];f=noise(u,v,22,3,8)[...,None];cr=np.clip(1-np.abs(noise(u,v,3.4,.8,9)-.5)*18,0,1)[...,None];o=mix(col(150,150,190),col(78,78,128),np.clip(V*.9+(n-.5)*.9,0,1))+(f-.5)*18;o=o*(1-.35*cr)
    d=.34+.12*np.sin(u*17)+.08*np.sin(u*41+1)+.05*np.sin(u*73+4);ic=np.abs(((u*12)%1)-.5)*2;d=d+.42*np.clip(1-ic*3,0,1)*(np.sin(np.floor(u*12)*2.3)>-.2);d=d[None,:,None]
    k=np.clip((d-V)*40,0,1);s=mix(col(253,254,255),col(168,192,244),np.clip(V/d,0,1)**1.4);return mix(o*(1-.4*np.clip(1-(V-d)*7,0,1)*(1-k)),s,k)
def cobble(L):
    im=np.array(crop('winter2d-r',(470,1396,960,1460))).astype(np.float32);w=max(40,int(64*L/.085));t=np.tile(np.concatenate([im,im[:,::-1]],1),(1,w//980+1,1))[:,:w];o=np.zeros((78,w,4),np.float32);o[:]=(250,250,255,255);o[7:71,:,:3]=t;return o
def winter():
    c=C();m=M['winter2d'];ground(c)
    X,Y=np.meshgrid(np.linspace(0,BW,1400),np.linspace(0,BH,760));n=cv2.resize(np.random.default_rng(5).random((9,15)).astype(np.float32),(1400,760),interpolation=cv2.INTER_CUBIC)[...,None];top=Image.fromarray(np.clip(mix(col(214,216,246),col(250,248,255),np.clip(n*1.2,0,1)),0,255).astype(np.uint8))
    for x,w in((-.48,.25),(-.30,.22),(-.13,.19),(.05,.18),(.22,.21),(.44,.25)):c.put('fir',x,.35,w,z=-.02,sh=0)
    c.slab(0,0,BW,BH,.10,-T,0,top,frost)
    for e in m['edges']:t,q,d,n_,L=road(c,*ends(m,e),.085,.004,cobble,.12);c.quad(t,q)
    pl=Image.new('RGB',(260,260),(126,132,156));d=ImageDraw.Draw(pl);d.rounded_rectangle([5,5,254,254],20,fill=(164,170,192))
    for i in range(3):
        for j in range(3):x,y=26+i*72,26+j*72;d.rounded_rectangle([x,y,x+64,y+64],12,fill=(186,194,220));d.rounded_rectangle([x,y,x+64,y+57],12,fill=(240,243,255))
    dais=Image.new('RGB',(256,256),(168,176,204));ImageDraw.Draw(dais).ellipse([14,14,241,241],fill=(244,246,255));stone=lambda u,v:np.broadcast_to(mix(col(158,164,190),col(104,110,142),v[:,None,None]),(len(v),len(u),3))
    items=[];pos={k:at(v) for k,v in m['nodes'].items()}
    def P_(f,x,y,w,**k):items.append((y,lambda:c.put(f,x,y,w,**k)))
    def G_(f,x,y,w,**k):items.append((y,lambda:c.move(f,x,y,w,**k)))
    for k,(x,y) in pos.items():
        if k[0]=='H':continue
        if k[0]=='p':items.append((y+.001,lambda x=x,y=y:(c.shade(x+.008,y-.012,0,.125,.12,.3),c.slab(x,y,.23,.215,.107,0,.032,dais,stone),c.put('tree',x,y-.045,.22,z=.032,sh=.25,foot=.93))))
        else:items.append((y,lambda x=x,y=y:(c.shade(x+.008,y-.014,0,.095,.095,.32),c.slab(x,y,.155,.145,.016,0,.038,pl,stone))))
    P_('cabin',pos['HR'][0]-.01,pos['HR'][1]-.05,.37,foot=.93);P_('cabin_b',pos['HB'][0]+.01,pos['HB'][1]-.05,.35,foot=.93,flip=True)
    P_('fir',-.54,.12,.21);P_('fir',.54,.13,.21);P_('fir',-.53,-.24,.19);P_('fir',.53,-.24,.20);P_('snowman',-.33,-.27,.14);P_('deer2',.36,-.275,.13)
    for y,f in sorted(items,key=lambda i:-i[0]):f()
    c.move('santa',-.02,.34,.50,z=.20,sh=0,kind='glide')
    c.save('winter2d')
# ---------------------------------------------------------------- City of Clouds
def marblev(u,v):
    V=v[:,None,None];o=mix(col(238,226,222),col(176,162,206),V);j=np.abs(((u*18)%1)-.5)[None,:,None]*2;o=o*(1-.22*np.clip(1-(1-j)*16,0,1))
    q=np.clip(V/.3,0,1);return np.where(V<.3,mix(col(255,222,120),col(214,140,40),q),o)
def way(L):
    w=int(80*L/.09);t=np.zeros((80,w,4),np.float32);t[:]=(246,238,232,255)
    for x in range(0,w,46):t[:,x:x+2,:3]=(206,194,200)
    t[:5]=(226,160,58,255);t[5:9]=(255,226,140,255);t[-5:]=(214,146,48,255);t[-9:-5]=(255,226,140,255);return t
def clouds():
    c=C();m=M['clouds2d'];c.shade(.01,-.12,-.22,BW*.5,BH*.5,.30,44,(40,40,110),True)
    c.move('isle',-.40,.42,.25,z=.06,sh=0);c.move('isle',.41,.42,.23,z=.11,sh=0,flip=True,kind='bob2');c.move('isle',.14,.44,.17,z=.21,sh=0,kind='bob3')
    for i,(x,w) in enumerate(((-.42,.36),(-.12,.34),(.16,.36),(.42,.36))):c.put(f'puff{1+i%2}',x,.31,w,z=-.05,sh=0,n=3,flip=bool(i%2))
    sk=tile(crop('clouds2d-r-bot',(560,880,1050,1030)).resize((980,300),Image.LANCZOS),1500,816);sk=Image.blend(sk,Image.new('RGB',sk.size,(226,228,255)),.25)
    c.slab(0,0,BW,BH,.12,-.18,0,sk,lambda u,v:np.broadcast_to(mix(col(236,238,255),col(150,156,226),v[:,None,None]),(len(v),len(u),3)))
    # the rainbow bridge between the castles
    n=1500;Q=260;R=np.zeros((Q,n,4),np.float32);rb=col((255,104,112),(255,170,86),(255,232,110),(132,226,122),(98,200,255),(140,150,255),(206,142,250));k=np.linspace(0,6.999,Q-40);t_=np.clip((k%1-.72)/.28,0,1)[:,None];i0=k.astype(int);R[20:-20,:,:3]=(rb[i0]*(1-t_)+rb[np.minimum(i0+1,6)]*t_)[:,None];R[...,3]=255
    for e in(0,Q-20):R[e:e+20]=(228,164,60,255);R[e+5:e+14]=(255,232,150,255)
    gl=np.exp(-((np.arange(n)-n*.36)/60.)**2)+np.exp(-((np.arange(n)-n*.64)/60.)**2);R[...,:3]+=(255-R[...,:3])*gl[None,:,None]*.35
    def bow():
        q=.10;z=.05;c.shade(0,-.03,0,.40,.13,.30,12)
        f=np.zeros((60,n,4),np.float32);f[:]=(186,150,214,255);f[:12]=(228,164,60,255);f[12:]*=1;k=np.arange(n)%150;arch=((np.abs(k-75)/58.)**2+((59-np.arange(60)[:,None])/40.)**2)<1;f[arch]=(130,126,200,0)
        c.quad(f,[(-.36,-q,z),(.36,-q,z),(.36,-q,0),(-.36,-q,0)]);c.quad(R,[(-.36,q,z),(.36,q,z),(.36,-q,z),(-.36,-q,z)])
    H=.06;es=sorted((ends(m,e) for e in m['edges']),key=lambda e:-(e[0][1]+e[1][1]))
    first=True
    for a,b in es:
        if first and a[1]+b[1]<0:first=False;bow()
        t,q,d,nn,L=road(c,a,b,.075,H,way,.34);lo=nn if nn[1]<0 else -nn;f=np.zeros((40,int(L*600)+10,4),np.float32);f[:]=(196,182,214,255);f[:8]=(226,160,58,255);k=np.arange(f.shape[1])%70;arch=(np.abs(k-35)/24.)**2+((39-np.arange(40)[:,None])/24.)**2<1;f[arch]=(120,120,190,0)
        c.quad(f,[(*(a+lo),H),(*(b+lo),H),(*(b+lo),0),(*(a+lo),0)]);c.quad(t,q)
    tp=Image.new('RGB',(256,256),(214,146,48));d=ImageDraw.Draw(tp);d.rectangle([10,10,245,245],fill=(255,226,140));d.rectangle([22,22,233,233],fill=(248,240,234))
    for k in(75,128,181):d.line([(22,k),(233,k)],fill=(212,200,206),width=3);d.line([(k,22),(k,233)],fill=(212,200,206),width=3)
    for x in(0,206):
        for y in(0,206):d.rectangle([x,y,x+50,y+50],fill=(255,206,84),outline=(196,120,30),width=5)
    disc=Image.new('RGB',(256,256),(255,214,110));ImageDraw.Draw(disc).ellipse([14,14,241,241],fill=(242,234,232));items=[];pos={k:at(v) for k,v in m['nodes'].items()}
    def P_(f,x,y,w,**k):items.append((y,lambda:c.put(f,x,y,w,**k)))
    def G_(f,x,y,w,**k):items.append((y,lambda:c.move(f,x,y,w,**k)))
    for k,(x,y) in pos.items():
        if k[0] in 'LR':items.append((y,lambda x=x,y=y:(c.shade(x+.01,y-.02,0,.1,.1,.35),c.slab(x,y,.165,.15,.010,0,.082,tp,marblev))))
        if k[0]=='S':items.append((y,lambda x=x,y=y,k=k:(c.shade(x+.01,y-.02,0,.1,.1,.35),c.slab(x,y,.21,.17,.084,0,.07,disc,marblev),c.put('pav'+k[1],x,y-.04,.17,z=.07,sh=.2,foot=.98))))
    P_('castle',pos['HR'][0]-.045,-.10,.40,foot=.90);P_('castle_b',pos['HB'][0]+.045,-.10,.40,foot=.90)
    
    for y,f in sorted(items,key=lambda i:-i[0]):f()
    for i,(x,y,w,z) in enumerate(((-.56,-.10,.22,-.14),(.56,-.10,.22,-.14),(-.52,-.26,.32,-.18),(.52,-.26,.32,-.18),(-.30,-.34,.34,-.21),(.30,-.34,.34,-.21),(0,-.35,.34,-.21),(-.47,-.36,.24,-.26),(.47,-.36,.24,-.26),(-.16,-.37,.32,-.27),(.16,-.37,.32,-.27),(-.33,-.38,.26,-.30),(.33,-.38,.26,-.30),(0,-.39,.28,-.31))):c.put(f'puff{1+i%2}',x,y,w,z=z,sh=0,n=3,flip=bool(i%2))
    c.save('clouds2d')
