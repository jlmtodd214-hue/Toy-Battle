# Quidditch Pitch as an oval stadium lying on its side; takes the place of stadium() in m4.py
from m3 import *
FA,FB=.468,.272;NT,TW=4,.0245 # the pitch's half axes; rows of seats and how wide each is
OA,OB=FA+NT*TW+.012,FB+NT*TW+.012
def high(t):return .30+.70*np.clip((np.sin(t)+.35)/1.0,0,1)**.8 # the stands are low in front, so that you see over them
def stands(c,front):
    im=np.zeros((HH,W,3),np.uint8);al=np.zeros((HH,W),np.uint8);r=np.random.default_rng(11);N=360;th=np.linspace(0,2*np.pi,N+1);TH=.036
    def poly(p,q):
        X,Y,_=proj(*np.array(p).T);k=np.int32(np.round(np.c_[X,Y]));cv2.fillPoly(im,[k],tuple(float(v) for v in np.clip(q,0,255)));cv2.fillPoly(al,[k],255)
    at_=lambda t,k,z:((FA+k*TW)*np.cos(t),(FB+k*TW)*np.sin(t),z*float(high(t)))
    seg=sorted(range(N),key=lambda i:-np.sin((th[i]+th[i+1])/2));seg=[i for i in seg if (np.sin((th[i]+th[i+1])/2)<-.12)==front]
    people=[]
    for i in seg:
        a,b=th[i],th[i+1];m=(a+b)/2;lit=.90+.16*np.cos(m-2.2);red=np.cos(m)<0
        rows=range(NT) if not front else range(NT)
        for k in rows:
            z0,z1=k*TH,(k+1)*TH;wood=np.array((196,124,64) if i%6 else (128,76,38),float)
            cloth=np.array((206,40,46) if red else (36,98,214),float)
            face=cloth*(.95 if i%12<6 else .78) if k==0 else wood*.74
            if front:q=k+1+(k==NT-1)*.7;poly([at_(a,q,z1),at_(b,q,z1),at_(b,k,z1),at_(a,k,z1)],wood*lit*1.12)
            else:
                poly([at_(a,k,z1),at_(b,k,z1),at_(b,k,z0),at_(a,k,z0)],face*lit);poly([at_(a,k+1,z1),at_(b,k+1,z1),at_(b,k,z1),at_(a,k,z1)],wood*lit*1.12)
        # the rail along the top
        Z=NT*TH;gold=np.array((246,190,84),float)
        if not front:poly([at_(a,NT+.5,Z+.020),at_(b,NT+.5,Z+.020),at_(b,NT+.5,Z),at_(a,NT+.5,Z)],np.array((150,90,46))*lit);poly([at_(a,NT+.5,Z+.028),at_(b,NT+.5,Z+.028),at_(b,NT+.5,Z+.018),at_(a,NT+.5,Z+.018)],gold*lit)
    # the fans, row by row
    skin=[(255,214,176),(236,178,132),(190,126,84),(128,82,56),(250,200,160)];hair=[(70,42,26),(34,28,30),(196,128,52),(232,190,104),(150,60,30)]
    for k in range(NT):
        L=2*np.pi*np.sqrt(((FA+k*TW)**2+(FB+k*TW)**2)/2);n=int(L/.0235)
        for j in range(n):
            u=(j+r.uniform(-.18,.18)+(k%2)*.5)/n;t=u*2*np.pi
            # even steps along the oval, not even angles
            s=np.arctan2(np.sin(t)*FA,np.cos(t)*FB)*.35+np.arctan2(np.sin(t),np.cos(t))*.65
            if (np.sin(s)<-.12)!=front or r.random()<.10:continue
            x,y,z=at_(s,k+.5,(k+1)*TH);people.append((y,x,z,np.cos(s)<0,r.integers(5),r.integers(5),r.random()))
    for y,x,z,red,a,b,q in sorted(people,key=lambda p:-p[0]):
        X,Y,k=proj(x,y,z);s=k*.0098;X,Y=float(X),float(Y);hop=q*3
        coat=((214,42,46),(244,186,52),(168,24,34)) if red else ((40,104,224),(206,220,240),(24,64,160));cc=coat[0 if q<.55 else 1 if q<.75 else 2]
        E=lambda x,y,a,b,f:(cv2.ellipse(im,(int(x*8),int(y*8)),(int(a*8),int(b*8)),0,0,360,f,-1,cv2.LINE_AA,3),cv2.ellipse(al,(int(x*8),int(y*8)),(int(a*8),int(b*8)),0,0,360,255,-1,cv2.LINE_8,3))
        E(X,Y-s*.75-hop,s*.92,s*1.05,tuple(int(v*.72) for v in cc));E(X,Y-s*.85-hop,s*.78,s*.95,cc)
        if q>.80:
            for d in(-1,1):E(X+d*s*.95,Y-s*2.0-hop,s*.26,s*.62,cc);E(X+d*s*.95,Y-s*2.6-hop,s*.26,s*.26,skin[a])
        E(X,Y-s*2.15-hop,s*.68,s*.70,hair[b]);
        if not front:E(X,Y-s*1.98-hop,s*.55,s*.52,skin[a])
    c.win(0,0,im.astype(np.float32),al.astype(np.float32)/255)
def wall(c): # the outside: boards, bunting in both colours, and the gate
    t=np.linspace(np.pi*1.0-.25,2*np.pi+.25,2600);x,y=OA*np.cos(t),OB*np.sin(t);h=NT*.036*high(t)+.004;V=640;v=np.linspace(0,1,V);z=h[None]+(-T-h[None])*v[:,None];X,Y,_=proj(x[None],y[None],z)
    u=np.r_[0,np.cumsum(np.hypot(np.diff(x),np.diff(y)))];u=u-u[-1]/2;vv=((h[None]-z)/(T+.05))[...,None];n=(u*30)%1
    o=mix(col(204,130,68),col(112,62,32),np.clip(vv,0,1))*(1-.42*np.clip(1-np.minimum(n,1-n)*13,0,1))[None,:,None]*(.92+.16*((np.floor(u*30)*7%5)/5))[None,:,None]
    d=h[None]-z;P=(u*9.5)%1;band=(d>.030)&(d<.034);tri=((d-.034)/.095+np.abs(P-.5)[None]*2)<1;tri&=d>.034;cc=np.where((x<0)[None,:,None],np.where((np.floor(u*9.5)%2==0)[None,:,None],col(218,40,46),col(250,196,70)),np.where((np.floor(u*9.5)%2==0)[None,:,None],col(36,100,222),col(226,234,250)))
    ri=(np.abs((d-.034)/.095+np.abs(P-.5)[None]*2-1)<.08)&(d>.034);o=np.where(tri[...,None],cc*(1.08-.5*(d/.13)[...,None]),o);o=np.where((ri|band)[...,None],col(255,216,110),o)
    o=np.where((d<.016)[...,None],mix(col(255,214,120),col(206,130,50),np.clip(d/.016,0,1)[...,None]),o);e=T+h[None]-d;o=np.where((e<.022)[...,None],mix(col(150,88,44),col(226,152,80),np.clip(e/.022,0,1)[...,None]),o)
    sh=(.80+.24*np.clip(-np.sin(t),0,1)-.14*np.cos(t))[None,:,None];o=np.clip(o*sh,0,255)
    im=np.zeros((HH,W,3),np.float32);m=np.zeros((HH,W),np.float32)
    for a in(0,1):
        for b in(0,1):xi=np.clip(X.astype(int)+a,0,W-1);yi=np.clip(Y.astype(int)+b,0,HH-1);im[yi,xi]=o;m[yi,xi]=1
    c.win(0,0,im,m)
def flag(c,x,y,z,cc,s=1,flip=False): # a pennant on a pole
    X,Y,k=proj(x,y,z);X,Y=float(X),float(Y);h=.085*k*s;w=.05*k*s*(-1 if flip else 1);im=np.zeros((HH,W,3),np.uint8);al=np.zeros((HH,W),np.uint8)
    for d,f in((im,None),(al,255)):
        cv2.line(d,(int(X),int(Y)),(int(X),int(Y-h)),f or (150,92,46),max(3,int(.006*k)),cv2.LINE_AA);p=np.int32([(X,Y-h),(X+w*.55,Y-h*.86),(X+w,Y-h*.80),(X+w*.5,Y-h*.66),(X,Y-h*.56)]);cv2.fillPoly(d,[p],f or cc,cv2.LINE_AA)
        if f is None:cv2.fillPoly(d,[np.int32([(X,Y-h*.72),(X+w*.5,Y-h*.70),(X+w*.5,Y-h*.66),(X,Y-h*.56)])],tuple(int(v*.78) for v in cc),cv2.LINE_AA)
        cv2.circle(d,(int(X),int(Y-h)),max(3,int(.0055*k)),f or (255,210,90),-1,cv2.LINE_AA)
    c.win(0,0,im.astype(np.float32),al.astype(np.float32)/255)
def stadium(scene,roads,pad,path,rr,disc,flat,F):
    c,P_,G_,D_,go=scene('stadium2d');c.a[:]=0;c.shade(.01,-.07,-T,OA*.98,OB*.92,.42,40,(6,8,30),True)
    top=lambda t:NT*.036*float(high(t))
    for s in(-1,1):
        cc='r' if s<0 else 'b';t=np.pi/2+.42;c.put('tow_'+cc,s*abs((OA+.012)*np.cos(t)),(OB+.012)*np.sin(t),.155,z=top(t)-.085,sh=0,flip=s>0)
    wall(c);stands(c,False)
    for t in np.linspace(.12,np.pi-.12,15):
        if abs(np.cos(t))>.06:c_=(218,40,46) if np.cos(t)<0 else (40,104,226);flag(c,(OA-.004)*np.cos(t),(OB-.004)*np.sin(t),top(t)+.022,c_,.8,np.cos(t)<0)
    # the pitch
    K=1400;kw,kh=int(2*FA*K),int(2*FB*K);g=tile(F('hills2d').crop((560,2520,1120,2900)),kw,kh);d=ImageDraw.Draw(g,'RGBA')
    for i in range(0,10,2):d.rectangle([i*kw//10,0,(i+1)*kw//10,kh],fill=(190,255,90,34))
    d.ellipse([34,34,kw-35,kh-35],outline=(242,252,228,255),width=8);d.ellipse([kw//2-150,kh//2-150,kw//2+150,kh//2+150],outline=(242,252,228,255),width=8);a=Image.new('L',(kw*2,kh*2));ImageDraw.Draw(a).ellipse([1,1,kw*2-2,kh*2-2],fill=255);t=np.dstack([np.array(g.convert('RGB')).astype(np.float32),np.array(a.resize((kw,kh),Image.LANCZOS)).astype(np.float32)])
    yy,xx=np.mgrid[-1:1:kh*1j,-1:1:kw*1j];q=np.clip((np.hypot(xx,yy)-.86)/.14,0,1);t[...,:3]*=(1-.35*q*(yy<.2))[...,None];c.quad(t,[(-FA,FB,0),(FA,FB,0),(FA,-FB,0),(-FA,-FB,0)])
    N={'HR':(-.315,-.01),'HB':(.315,-.01),'a':(-.135,.125),'b':(.135,.125),'c':(-.135,-.135),'d':(.135,-.135),'p':(0,-.005)};m={'nodes':N,'edges':[['HR','a'],['HR','c'],['b','HB'],['d','HB']]+[[k,'p'] for k in 'abcd']}
    roads(c,m,.05,.003,path((240,204,136),(212,164,92)))
    gp=rr(256,12,(0,(176,112,52)),(6,(236,186,110)),(32,(180,122,60)),(37,(110,196,60)));ImageDraw.Draw(gp).ellipse([120,120,136,136],fill=(236,255,220))
    for k in 'abcdp':x,y=N[k];D_(y,lambda x=x,y=y:pad(c,x,y,.115,.105,.008,.030,gp,flat((214,154,82),(142,88,42))))
    for s,x,cc in(('r',-.315,(190,26,34)),('b',.315,(32,96,214))):
        D_(.0,lambda x=x,cc=cc:pad(c,x,-.01,.235,.21,.104,.028,disc(300,(0,(226,170,92)),(20,(255,244,220)),(32,cc)),flat((214,154,82),(142,88,42)),.4));P_('hoops_'+s,x,-.012,.225,z=.028,foot=.97,sh=0)
    def near():
        stands(c,True)
        for t in list(np.linspace(np.pi+.28,1.5*np.pi-.28,4))+list(np.linspace(1.5*np.pi+.28,2*np.pi-.28,4)):flag(c,(OA-.004)*np.cos(t),(OB-.004)*np.sin(t),top(t),(218,40,46) if np.cos(t)<0 else (40,104,226),.62,np.cos(t)<0)
        # and a tower on the near side of each half, outside the wall
        for s in(-1,1):t=-.80;x,y=s*(OA+.035)*np.cos(t),(OB+.035)*np.sin(t);cc=(190,26,34) if s<0 else (32,96,214);c.shade(x+.01,y-.015,-T,.115,.10,.40,14,(6,8,30),True);c.slab(x,y,.165,.15,.074,-T,-T+.032,disc(256,(0,(255,216,120)),(12,(214,154,82)),(26,cc)),flat((226,160,84),(134,80,38)));c.put('tow_'+('r' if s<0 else 'b'),x,y-.045,.175,z=-T+.032,sh=0,flip=s>0,foot=1)
    D_(-9,near)
    c.move('rid1',-.10,.30,.19,z=.27,sh=0,kind='glide',foot=.9);c.move('rid2',.12,.30,.18,z=.34,sh=0,kind='glide2',foot=.9);go()
