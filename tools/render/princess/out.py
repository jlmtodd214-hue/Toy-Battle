exec(open('t3.py').read().split('v=o.clip')[0])
import json,sys
blue_view=o.copy();red_view=f.copy()
K,Y0=1600/1184,-55.;TOP,BOT,LAP=500,1000,40
def red(a,box,skip=()):
    """The blue of a home castle turned red, light and shade as they were."""
    x0,y0,x1,y1=box;c=a[y0:y1,x0:x1];h=cv2.cvtColor(c/255,cv2.COLOR_BGR2HSV);H,Sa,V=h[...,0],h[...,1],h[...,2];k=((H>185)&(H<250)&(Sa>.33)).astype(np.float32)
    for (a0,b0,a1,b1) in skip: k[b0-y0:b1-y0,a0-x0:a1-x0]=0
    k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,np.ones((3,3)));n=h.copy();n[...,0]=(356+(np.clip(H,195,225)-210)*.25)%360;n[...,1]=np.clip(Sa*.97,0,.93);n[...,2]=np.clip(V*1.0,0,1)
    k=cv2.GaussianBlur(k,(0,0),.6)[...,None];a[y0:y1,x0:x1]=c*(1-k)+cv2.cvtColor(n,cv2.COLOR_HSV2BGR)*255*k
NEARBOX=(420,790,760,1225);FARBOX=(435,0,752,205);SK=[(440,880,495,935),(695,880,740,935)]
red(red_view,NEARBOX,SK);red(blue_view,FARBOX)
P0=int(np.ceil((TOP+Y0)/K))+4;D=int(np.ceil((1600+BOT-Y0)/K))-i.shape[0]+4
def pinkm(box):
    x0,y0,x1,y1=box;m=np.zeros(i.shape[:2],np.uint8);h=HS[y0:y1,x0:x1];k=((h[...,0]>150)|(h[...,0]<8))&(h[...,1]>45)&(h[...,1]<190)&(h[...,2]>120);k=cv2.morphologyEx(k.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((9,9)));l,s=cv2.connectedComponentsWithStats(k)[1:3];m[y0:y1,x0:x1]=l==1+s[1:,4].argmax();return m
ITEMS=[(pinkm(b),'t') for b in((0,262,110,412),(1078,262,1184,410),(0,780,105,925),(1088,782,1184,925),(0,1045,105,1172))]
def rounded(m):
    ys,xs=np.where(m);cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2;rx,ry=(xs.max()-xs.min())/2,(ys.max()-ys.min())/2;t=np.arctan2(yy-cy,xx-cx)
    return (m*(np.hypot((xx-cx)/rx,(yy-cy)/ry)<.97+.045*np.sin(t*9+1))).astype(np.uint8)
ITEMS=[(rounded(m),t) for m,t in ITEMS]
ITEMS+=[(fill([(1112,58),(1135,75),(1148,105),(1160,140),(1150,158),(1125,170),(1095,168),(1070,155),(1064,135),(1078,105),(1090,75)]),'p'),(fill([(1134,396),(1155,410),(1172,440),(1181,468),(1168,486),(1134,490),(1098,484),(1084,466),(1092,440),(1110,412)]),'p'),
 (fill([(107,1030),(128,1046),(140,1076),(154,1104),(142,1120),(110,1126),(78,1118),(64,1100),(76,1066),(92,1040)]),'p')]
BU=[(ell((372,1292),(70,44)),'b'),(ell((828,1296),(64,42)),'b'),(ell((1024,527),(28,20)),'b'),(ell((1022,0),(1,1)),'x')][:3]
def grow(a):
    h,w=i.shape[:2];rng=np.random.default_rng(11);H2=P0+h+D;src=f
    y2,x2=np.mgrid[:H2,:w].astype(np.float32);band=np.sin(x2*.011+np.sin(y2*.02)*1.6+y2*.035)
    g2=np.float32([16,150,88])[None,None]*(1+.07*np.clip(band*2.5,-1,1))[...,None]+blur(rng.normal(0,1,(H2,w)),1.2)[...,None]*7
    big=g2.copy()
    al=np.zeros((H2,w),np.float32);al[P0:P0+h]=1;al=np.minimum(1,np.minimum(np.clip((y2-P0)/10,0,1),np.clip((P0+h-y2)/10,0,1)));big=big*(1-al[...,None])+cv2.copyMakeBorder(a,P0,D,0,0,cv2.BORDER_REPLICATE)*al[...,None]
    # the far castle's highest tip
    for (sx,sy,r,tx,ty) in [(516,21,8,634,-5)]: 
        q=blur(ell((sx,sy),(r,r)),.7);A=np.float32([[1,0,tx-sx],[0,1,P0+ty-sy]]);aa=cv2.warpAffine(q,A,(w,H2))[...,None];big=big*(1-aa)+cv2.warpAffine(src,A,(w,H2))*aa
    jobs=[]
    for y in np.arange(20,P0+2,38):
        for x in np.arange(-20+rng.integers(40),w+40,78): jobs.append((y+rng.uniform(-9,9),x+rng.uniform(-18,18)))
    for y in np.arange(P0+h+14,H2+80,46):
        for x in np.arange(-20+rng.integers(40),w+40,78):
            jobs.append((y+rng.uniform(-9,9),x+rng.uniform(-18,18)))
    jobs.sort();last=-1
    for (y,x) in jobs:
        if y<P0+20 and y>P0-50 and 470<x<740: continue          # clear behind the castle's towers
        kind=rng.random();low=(y>P0-40 and y<P0) or (P0+h<=y<P0+h+50)
        pool=[2,3] if 0 else None
        m,t=(BU[rng.integers(2)] if kind<(.75 if low else .28) else ITEMS[rng.integers(5)] if rng.random()<.5 else ITEMS[5+rng.integers(3)]);
        if m is None: continue
        ys,xs=np.where(m);cx=(xs.min()+xs.max())/2;cy=ys.max();k=rng.uniform(.95,1.25)*(.95 if y<P0 else 1.15)
        if y<P0 and low: k=min(k,1.);
        top=y-(cy-ys.min())*k
        if y>P0+h and top<P0+h-20: y+=P0+h-20-top
        fl=rng.random()<.5
        if y<P0: y=min(y,P0+4)
        e=np.zeros((H2,w),np.float32);rx=(xs.max()-xs.min())*k*.5;y_0,y_1,x_0,x_1=max(0,int(y-34)),min(H2,int(y+40)),max(0,int(x-rx*1.8)),min(w,int(x+rx*1.8))
        if y_0<y_1 and x_0<x_1: big[y_0:y_1,x_0:x_1]*=(1-.5*np.exp(-((x2[y_0:y_1,x_0:x_1]-x)/rx)**2-((y2[y_0:y_1,x_0:x_1]-y+2)/15)**2))[...,None]
        A=np.float32([[-k if fl else k,0,x+(k if fl else -k)*cx],[0,k,y-k*cy]]);c=[max(0,int(y-(cy-ys.min())*k-4)),min(H2,int(y+6))]
        if c[0]>=c[1]: continue
        A[1,2]-=c[0];z=(w,c[1]-c[0]);aa=cv2.warpAffine(blur(m,.8),A,z)[...,None];big[c[0]:c[1]]=big[c[0]:c[1]]*(1-aa)+cv2.warpAffine(src,A,z,flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)*aa
    return big
if __name__=='__main__':
    B='/home/user/Toy-Battle/assets/boards/princess2d-'
    for v,a in(('r',red_view),('b',blue_view)):
        big=grow(a);sh=cv2.GaussianBlur(big,(0,0),1.2);big=np.clip(big+.25*(big-sh),0,255)
        full=cv2.warpAffine(big,np.float32([[K,0,(K-1)/2],[0,K,TOP+Y0-P0*K+(K-1)/2]]),(1600,1600+TOP+BOT),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,255).astype(np.uint8)
        cv2.imwrite(f'full-{v}.png',full);q=[cv2.IMWRITE_WEBP_QUALITY,86]
        cv2.imwrite(B+v+'.webp',full[TOP:TOP+1600],q)
        ramp=lambda n,end:np.dstack([n,np.full(n.shape[:2],255,np.uint8)])
        t=ramp(full[:TOP+LAP],0);t[-LAP:,:,3]=np.linspace(255,0,LAP)[:,None];b_=ramp(full[TOP+1600-LAP:],0);b_[:LAP,:,3]=np.linspace(0,255,LAP)[:,None]
        cv2.imwrite(B+v+'-top.webp',t,[cv2.IMWRITE_WEBP_QUALITY,80]);cv2.imwrite(B+v+'-bot.webp',b_,[cv2.IMWRITE_WEBP_QUALITY,80])
    a=np.hstack([cv2.resize(cv2.imread(f'full-{v}.png'),(620,1201)) for v in 'rb']);cv2.imwrite('v.png',a)
