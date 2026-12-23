"""What moves in the City of Clouds (renderCity in js/board.js), from the same supplied picture as clouds2d.py.
  python3 tools/render/city2d.py <picture>
clouds2d-{r,b}-over.webp  the city and the islands cut out, to lie over drifting clouds and the light on the rainbow
clouds2d-puffs.webp       four clouds; -light.webp the light that runs down the rainbow; -bits.webp water, star and mist
clouds2d-flags.webp       the near castle's flag, 24 pictures, red above and blue below"""
import sys, cv2, numpy as np
sys.path.insert(0, 'tools/render')
import clouds2d as C
from hills2d import TOP
EXTRA=[ # finials, poles and the falls themselves
 *[[(x-4,y),(x+4,y),(x+6,y+26),(x-6,y+26)] for x,y in ((471,42),(528,8),(557,7),(676,7),(706,8),(763,42),(500,974),(735,974))],[(617,26),(626,42),(608,42)],
 [(92,97),(120,97),(121,215),(96,215)],[(49,306),(80,306),(81,415),(52,415)],[(31,706),(57,706),(58,775),(34,775)],[(1099,114),(1128,114),(1128,206),(1100,206)],[(1212,260),(1230,260),(1230,392),(1214,392)],[(1165,549),(1197,549),(1197,645),(1166,645)]]
# whole outlines, a little generous
OUT=[ # temples
 [(617,193),(632,218),(628,236),(652,226),(660,226),(664,254),(676,262),(686,240),(698,268),(702,282),(712,292),(711,320),(690,340),(676,352),(655,352),(618,350),(580,352),(560,352),(548,342),(526,322),(523,294),(534,280),(540,262),(550,240),(562,262),(572,262),(578,226),(586,228),(606,234),(603,218)],
 [(617,356),(634,381),(631,396),(658,404),(668,404),(680,424),(690,408),(701,440),(713,458),(714,486),(694,512),(676,526),(676,534),(652,534),(618,526),(584,534),(562,534),(560,522),(540,510),(522,484),(522,460),(536,448),(546,413),(556,430),(566,404),(578,410),(604,396),(602,380)],
 [(618,552),(650,562),(656,574),(646,592),(668,604),(680,618),(690,592),(702,622),(714,644),(713,672),(694,700),(676,722),(652,722),(618,710),(584,722),(562,722),(556,706),(536,692),(522,668),(522,640),(540,630),(551,601),(562,625),(574,604),(590,592),(584,576),(590,562)],
 [(618,735),(626,756),(638,760),(636,782),(648,796),(672,808),(680,816),(690,792),(702,820),(706,832),(718,848),(716,880),(700,902),(676,938),(650,940),(618,930),(584,940),(562,938),(556,916),(532,898),(519,870),(520,842),(538,832),(550,792),(562,822),(570,808),(590,796),(600,780),(601,758),(612,756)],
 # castles
 [(424,150),(446,118),(450,80),(456,84),(462,72),(468,40),(476,40),(484,72),(488,92),(500,72),(520,30),(524,6),(534,6),(538,30),(548,26),(552,4),(562,4),(566,26),(576,56),(588,54),(602,60),(602,42),(608,40),(616,24),(626,40),(632,42),(634,60),(646,54),(658,56),(668,26),(672,4),(682,4),(688,28),(700,30),(702,6),(712,6),(716,30),(738,70),(748,88),(752,72),(759,40),(768,40),(774,72),(780,80),(786,84),(790,120),(806,132),(812,150),(760,190),(736,206),(704,214),(676,206),(668,186),(566,186),(560,206),(530,214),(500,206),(470,184)],
 [(384,1140),(396,1108),(420,1088),(428,1040),(440,1040),(450,1086),(462,1062),(478,1036),(494,1004),(495,972),(507,972),(508,1004),(524,1036),(536,1018),(548,1018),(562,1056),(574,1040),(596,1044),(606,1022),(618,998),(630,1020),(640,1040),(664,1038),(682,1052),(684,1034),(698,1030),(710,1052),(726,1004),(727,970),(741,970),(742,1004),(760,1040),(768,1016),(778,1040),(790,1066),(798,1036),(806,1036),(818,1090),(840,1104),(852,1136),(850,1185),(838,1222),(800,1236),(742,1248),(706,1244),(684,1228),(664,1214),(560,1214),(546,1240),(504,1250),(470,1244),(400,1222),(388,1190)],
 # islands
 [(0,30),(26,20),(36,44),(60,0),(98,0),(106,50),(130,66),(152,76),(160,100),(158,130),(148,170),(126,210),(60,190),(30,180),(0,140)],
 [(0,230),(40,232),(70,262),(82,248),(100,282),(120,296),(118,340),(96,400),(60,420),(20,380),(0,370)],
 [(0,700),(12,622),(26,592),(42,630),(48,664),(76,664),(92,700),(84,740),(66,780),(50,790),(0,760)],
 [(0,1100),(16,1080),(30,1100),(60,1100),(120,1122),(146,1140),(160,1170),(152,1230),(130,1278),(0,1278)],
 [(996,90),(1030,72),(1062,38),(1082,20),(1110,6),(1150,40),(1156,68),(1184,72),(1206,96),(1196,140),(1168,196),(1126,214),(1080,206),(1040,190),(1010,130)],
 [(1230,160),(1206,158),(1196,186),(1176,196),(1168,226),(1130,240),(1126,262),(1136,300),(1160,360),(1180,400),(1230,400)],
 [(1230,440),(1200,430),(1186,460),(1160,470),(1150,506),(1120,516),(1106,540),(1116,580),(1130,620),(1150,650),(1230,650)],
 [(1230,776),(1214,790),(1176,810),(1172,836),(1186,880),(1210,920),(1230,925)],
 [(1230,1100),(1196,1070),(1176,1100),(1150,1100),(1100,1120),(1036,1164),(1030,1190),(1044,1278),(1230,1278)]]
SPAN=[[(460,230),(540,254),(540,294),(460,286)],[(460,399),(540,425),(540,466),(460,456)],[(460,584),(540,609),(540,652),(460,641)],[(460,782),(540,813),(540,854),(460,846)]]
def cut(a,q):
    # an outline drawn by hand, fitted to what is painted
    z=np.zeros(a.shape[:2],np.uint8); cv2.fillPoly(z,[np.int32(q)],1); e=cv2.erode(z,np.ones((25,25),np.uint8),borderValue=1); d=cv2.dilate(z,np.ones((31,31),np.uint8)); ys,xs=np.where(d); Y,X=slice(ys.min(),ys.max()+1),slice(xs.min(),xs.max()+1)
    f=a.astype(np.float32); g=f[...,1]; blue=(f[...,0]-f[...,2]); sky=(f[...,0]>225)&(blue>18)
    t=np.where(z>0,cv2.GC_PR_FGD,cv2.GC_BGD).astype(np.uint8); t[(z>0)&sky]=cv2.GC_PR_BGD; t[(e>0)&~sky]=cv2.GC_FGD
    c,t=a[Y,X].copy(),t[Y,X].copy(); cv2.setRNGSeed(1); cv2.grabCut(c,t,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    r=np.zeros_like(z); r[Y,X]=((t==1)|(t==3)); r=cv2.morphologyEx(r,cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); r=cv2.morphologyEx(r,cv2.MORPH_CLOSE,np.ones((9,9),np.uint8))
    n,l,st,_=cv2.connectedComponentsWithStats(r); k=np.zeros(n,np.uint8); k[1:]=st[1:,4]>900; r=k[l]; n,l,st,_=cv2.connectedComponentsWithStats(1-r); k=np.zeros(n,np.uint8); k[1:]=st[1:,4]<1500; return r|k[l]&z
def mask(a):
    h,w=a.shape[:2]; f=a.astype(np.float32); warm=f[...,2]-f[...,0]; hsv=cv2.cvtColor(f/255,cv2.COLOR_BGR2HSV); s=hsv[...,1]
    m=(warm>4)
    X=np.arange(w)[None]; zone=(X>470)&(X<541); m=np.where(zone,(s<.33)&(warm>4)&(hsv[...,2]<.985),m).astype(np.uint8)
    edge=(cv2.GaussianBlur(warm,(0,0),1)>-40)&(X>60)&(X<1170)
    Yy=np.arange(h)[:,None]; m[np.broadcast_to((X>535)&(X<700)|(X<64)|(X>1172)|(Yy>1090),m.shape)]=0
    m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8)); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
    # bridges and terraces hang together: keep the big pieces
    p=np.zeros((h,w),np.uint8)
    for q in OUT[:4]+SPAN: cv2.fillPoly(p,[np.int32(q)],1)
    for q in OUT[4:]: p|=cut(a,q)
    for q in EXTRA: cv2.fillPoly(p,[np.int32(q)],1)
    m|=p; n,l,st,_=cv2.connectedComponentsWithStats(m); keep=np.zeros(n,np.uint8); keep[1:]=st[1:,4]>5000; m=keep[l]
    legs=np.zeros((h,w),np.uint8)
    for x0,x1,y0,y1 in ((204,342,222,290),(890,1030,222,290),(172,322,385,450),(918,1068,385,450),(144,300,565,640),(942,1094,565,640),(108,280,762,850),(960,1124,762,850),(64,250,990,1080),(996,1176,990,1080)): legs[y0:y1,x0:x1]=1
    m|=legs&(warm>-48).astype(np.uint8)
    inv=1-m; n,l,st,_=cv2.connectedComponentsWithStats(inv); hole=np.zeros(n,np.uint8); hole[1:]=st[1:,4]<250; m|=hole[l]
    m=cv2.dilate(m,np.ones((3,3),np.uint8))
    return cv2.GaussianBlur(m.astype(np.float32),(0,0),.9)

def webp(n,i,q=84): cv2.imwrite(f'assets/boards/clouds2d-{n}.webp',i,[cv2.IMWRITE_WEBP_QUALITY,q])
def flags(src):
    x0,y0,x1,y1=733,978,781,1010; K=4; N=24; FW,FH=54,46; rows=[]                   # the right tower's flag, in picture pixels
    h=cv2.cvtColor(src[y0:y1,x0:x1].astype(np.float32)/255,cv2.COLOR_BGR2HSV); d=(h[...,0]+180)%360-180; a=np.clip((h[...,1]-.55)/.14,0,1)*((d>-26)&(d<18)); a[:,:3]=0; a[:4]=0; a[29:]=0
    n,l,st,_=cv2.connectedComponentsWithStats((a>.5).astype(np.uint8)); big=1+st[1:,4].argmax(); near=cv2.dilate((l==big).astype(np.uint8),np.ones((3,3),np.uint8)); a=(a*near).astype(np.float32)
    for v in 'rb':
        c=src[y0:y1,x0:x1].astype(np.float32) if v=='r' else C.swap(src)[y0:y1,x0:x1].astype(np.float32); core=(a>.95).astype(np.float32); w=cv2.GaussianBlur(core,(0,0),1.2); f=cv2.GaussianBlur(c*core[...,None],(0,0),1.2)/np.maximum(w,1e-3)[...,None]; c=np.where(core[...,None]>0,c,f)
        c=cv2.resize(c,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC); A=cv2.resize(a,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC); A=np.clip((cv2.GaussianBlur(A,(0,0),2.6)-.32)/.36,0,1); out=[]
        yy,xx=np.mgrid[0:FH*K,0:FW*K].astype(np.float32); u=np.clip((xx/K-3)/42,0,1.1)
        for k in range(N):
            p=2*np.pi*(u*1.05-k/N); dy=3.6*u**.8*np.sin(p)-1.2*u*np.sin(2*p+1)*.4; dx=1.2*u*np.cos(p); sx=xx+dx*K; sy=yy-(FH-(y1-y0))/2*K+dy*K
            q=cv2.remap(c,sx,sy,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)*(1+.2*np.clip(u*1.6,0,1)*np.cos(p+.5))[...,None]; b=cv2.remap(A,sx,sy,cv2.INTER_LINEAR)
            q=np.dstack([np.clip(q,0,255),b*255]); q=q if v=='r' else q[:,::-1]; out.append(cv2.resize(q,(150,128),interpolation=cv2.INTER_AREA))
        rows.append(np.hstack(out))
    webp('flags',np.vstack(rows).astype(np.uint8),88)
def cloud(seed,w,h):
    """A heap of round puffs, lit from above like the painted ones: cream white on top, lilac beneath, thinning out at the foot."""
    rng=np.random.default_rng(seed); K=2; W,H=w*K,h*K; yy,xx=np.mgrid[0:H,0:W].astype(np.float32); o=np.zeros((H,W,3),np.float32)+np.float32([252,232,232]); A=np.zeros((H,W),np.float32); wob=cv2.GaussianBlur(rng.normal(size=(H,W)).astype(np.float32),(0,0),7*K); wob*=5*K/np.abs(wob).max(); fine=cv2.GaussianBlur(rng.normal(size=(H,W)).astype(np.float32),(0,0),2.5*K); wob+=fine*1.6*K/np.abs(fine).max()
    puffs=[]
    for z in range(4):                                     # back rows high and big, front rows low and small
        n=(5,7,9,10)[z]
        for t in np.linspace(-1,1,n):
            t=t+rng.uniform(-.09,.09); dome=np.sqrt(max(0,1-(t*(1.0+.02*z))**2)); r=H*(.215,.18,.145,.11)[z]*(.55+.6*dome)*rng.uniform(.85,1.18)
            puffs.append((W*(.5+t*(.27,.33,.38,.4)[z]),H*(.76-(.40,.27,.13,.02)[z]*dome*rng.uniform(.85,1.1))-r*.25,r))
    top,mid,low=np.float32([253,250,255]),np.float32([253,214,212]),np.float32([238,168,154])
    for x,y,r in puffs:
        d=np.hypot(xx-x,(yy-y)*1.04)+wob; a=np.clip((r-d)/(1.6*K),0,1); l=np.clip(.5-((yy-y)*.85+(xx-x)*.25)/(2*r)+.12*(1-np.clip(d/r,0,1)),0,1); l=l*l*(3-2*l); deep=np.clip((yy/H-.25)/.6,0,1); l=l*(1-.5*deep)
        c=np.where((l>.5)[...,None],mid+(top-mid)*((l-.5)*2)[...,None],low+(mid-low)*(l*2)[...,None]); o=o*(1-a[...,None])+c*a[...,None]; A=np.maximum(A,a)
    foot=np.clip((.86-yy/H+wob/H*1.5)/.26,0,1); A*=foot*foot*(3-2*foot); A*=np.clip(np.minimum(xx,W-xx)/(20*K),0,1); o=np.where((A>0)[...,None],o,mid)
    return cv2.resize(np.dstack([o,A*255]),(w,h),interpolation=cv2.INTER_AREA)
def puffs():
    o=np.zeros((480,1000,4),np.float32)
    for k,(seed,w,h) in enumerate(((3,460,230),(11,400,190),(24,340,180),(37,440,170))): X,Y=(k%2)*500+250-w//2,(k//2)*240+120-h//2; o[Y:Y+h,X:X+w]=cloud(seed,w,h)
    webp('puffs',np.clip(o,0,255).astype(np.uint8),86)
def light():
    rng=np.random.default_rng(5); W,H=300,560; x=np.arange(W); y=np.arange(H); a=np.zeros((H,W),np.float32)
    for _ in range(20):
        c,s,p,l,k=rng.uniform(25,275),rng.uniform(4,17),rng.uniform(170,390),rng.uniform(110,170),rng.uniform(.3,.8); a=1-(1-a)*(1-k*np.exp(-((x-c)/s)**2)[None]*np.clip(np.cos(np.clip((y-p)/l,-1,1)*np.pi/2),0,1)[:,None]**2)
    a*=np.clip(np.minimum(x,W-1-x)/60,0,1)[None]
    webp('light',np.dstack([np.full((H,W,3),255.),np.clip(a,0,1)*255]).astype(np.uint8),80)
def bits():
    o=np.zeros((256,384,4),np.float32); o[...,:3]=255; rng=np.random.default_rng(8); y=np.arange(256); win=np.cos((y-128)/256*np.pi)**2
    for k in (0,1):                                        # two lengths of falling water: white threads with blue between them
        x=np.arange(64); w=np.zeros((256,64),np.float32); b=w.copy()
        for t,n in ((w,15),(b,9)):
            for _ in range(n): c,s,p,l=rng.uniform(7,57),rng.uniform(1.6,4.2),rng.uniform(40,216),rng.uniform(26,70); np.maximum(t,np.exp(-((x-c)/s)**2)[None]*np.clip(np.cos(np.clip((y-p)/l,-1,1)*np.pi/2),0,1)[:,None],out=t)
        a=np.maximum(w,b*.55)*win[:,None]*np.clip(np.minimum(x,63-x)/7,0,1)[None]; m=(w/(w+b*.55+1e-3))[...,None]; o[:,k*64:k*64+64]=np.dstack([m*255+(1-m)*np.float32([235,150,80]),a*255])
    yy,xx=np.mgrid[-1:1:96j,-1:1:96j]; r=np.hypot(xx,yy); star=np.maximum.reduce([np.exp(-(np.abs(xx)/.045))*np.clip(1-np.abs(yy),0,1)**2.2,np.exp(-(np.abs(yy)/.045))*np.clip(1-np.abs(xx),0,1)**2.2,np.exp(-(r/.16)**2),.4*np.exp(-(r/.4)**2)*(r<1)]); o[:96,128:224,3]=star*255
    yy,xx=np.mgrid[-1:1:128j,-1:1:128j]; m=np.zeros((128,128))
    for _ in range(12): cx,cy,s=rng.uniform(-.45,.45),rng.uniform(-.3,.3),rng.uniform(.25,.4); m=1-(1-m)*(1-.4*np.exp(-((xx-cx)**2+(yy-cy)**2)/s**2))
    o[:128,256:384,3]=np.clip(m*1.05,0,1)*np.clip((1-np.hypot(xx,yy))/.3,0,1)*235
    webp('bits',np.clip(o,0,255).astype(np.uint8),86)
def bow():
    """The rainbow in one team's colours, for a win (js/win.js): 560 above the board to 1680 on it, at half size."""
    W,H=200,1120; y=(np.arange(H)*2-560-C.Y0)/C.KY; half=np.interp(y,[60,200,380,750,990,1250],[76,122,127,140,142,130])*C.KX/2; x=(np.arange(W)-W/2+.5)[None]; u=x/half[:,None]
    for v,(deep,mid,pale) in dict(r=((70,45,225),(95,80,255),(205,205,255)),b=((225,90,25),(255,150,60),(255,240,200))).items():
        band=np.float32([.05,.45,.2,.75,1,.6,.25,.5,.05]); t=np.interp(u,np.linspace(-1,1,9),band)[...,None]; deep,mid,pale=map(np.float32,(deep,mid,pale)); c=np.where(t<.5,deep+(mid-deep)*t*2,mid+(pale-mid)*(t*2-1))
        a=np.clip((1-np.abs(u))*half[:,None]/11,0,1)*np.clip((1330-y)/90,0,1)[:,None]*.9; webp(f'bow-{v}',np.dstack([c,a*255]).astype(np.uint8),88)
if __name__=='__main__':
    src=cv2.imread(sys.argv[1]); a=mask(src)
    for v in 'rb':
        g=C.ground(sys.argv[1],v,flags=False)[TOP:TOP+1600]; m=a if v=='r' else a[:,::-1]; m=cv2.warpAffine(m,np.float32([[C.KX,0,0],[0,C.KY,C.Y0]]),(1600,1600),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
        o=np.dstack([g,np.clip(m,0,1)*255]).astype(np.uint8); o[o[...,3]==0]=0; webp(f'{v}-over',o,82)
    flags(src); puffs(); light(); bits(); bow()
