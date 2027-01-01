import cv2,numpy as np
exec(open('cut2.py').read().split('\nout=[]')[0])
W0=i.shape[1];f=i.astype(np.float32);yy,xx=np.mgrid[:i.shape[0],:W0].astype(np.float32)
blur=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s)
M={}
water=(HS[...,0]>92)&(HS[...,0]<113)&(HS[...,1]>150)
for n in P:
    m=np.load(n+'-m.npy')
    c,r=STAND[n];rim=(ell(c,(r[0]+3,r[1]+3))&~ell(c,(r[0]-9,r[1]-9))&1)
    if n!='tower': m=m&~(rim&grass&1)
    if n in('tower','palace'):
        w=water&(yy<672); 
        if n=='tower': w=w&((xx<192)|(xx>236)|(yy<600))&~((yy>=590)&(xx>190)&(xx<236))
        m=m&~(w&1)
    m=m.astype(np.uint8).copy()
    if n=='tower': cv2.circle(m,(211,540),11,1,-1)
    M[n]=m.astype(np.uint8)
allm=np.max(list(M.values()),0)
cv2.circle(M['palace'],(1047,731),9,1,-1);cv2.rectangle(M['palace'],(1044,720),(1050,738),1,-1);cv2.rectangle(M['palace'],(847,710),(853,736),1,-1);cv2.circle(M['palace'],(850,722),7,1,-1)
allm=np.max(list(M.values()),0)
# ground behind: first what the mirrored picture knows, then plain grass
AX=1182.; mir=lambda a,ax=AX:cv2.warpAffine(a,np.float32([[-1,0,ax],[0,1,0]]),(W0,i.shape[0]),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
def grassfill(g,hole):
    """smooth grass over the hole, from what surrounds it"""
    k=(grass&(cv2.dilate(hole,np.ones((9,9)))==0)).astype(np.float32);num=0;den=0
    for s,w in((6,1),(16,.03),(40,2e-3),(110,1e-4)): den=den+w*blur(k,s);num=num+w*np.dstack([blur(f[...,c]*k,s) for c in range(3)])
    q=num/np.maximum(den,1e-9)[...,None];rng=np.random.default_rng(4);n=blur(rng.normal(0,1,k.shape),1.2);n/=n.std();return q+n[...,None]*2.2
def over(g,src,m,s=1.5): a=np.clip(blur(m,s)*1.0,0,1)[...,None];return g*(1-a)+src*a
g=f.copy();hole=cv2.dilate(allm,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(23,23)));hole[690:752,832:866]=cv2.dilate(allm,np.ones((7,7)))[690:752,832:866];gr=grassfill(g,hole);a=blur(cv2.dilate(hole,np.ones((3,3))),2)[...,None];g=g*(1-a)+gr*a
# pieces of the mirrored picture where it shows what was hidden: [polygon, axis, y shift]
def piece(g,q,ax=AX,dy=0,s=2.5):
    src=cv2.warpAffine(f,np.float32([[-1,0,ax],[0,1,dy]]),(W0,i.shape[0]),borderMode=cv2.BORDER_REPLICATE)
    return over(g,src,fill(q)&cv2.dilate(allm,np.ones((15,15))),s)
def moved(g,q,dx,dy=0,s=2.,only=True):
    src=cv2.warpAffine(f,np.float32([[1,0,dx],[0,1,dy]]),(W0,i.shape[0]),borderMode=cv2.BORDER_REPLICATE);m=fill(q)
    return over(g,src,m&cv2.dilate(allm,np.ones((15,15))) if only else m,s)

near=cv2.dilate(allm,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))
def piece(g,src0,q,ax,dy=0,s=1.8,where=near):
    src=cv2.warpAffine(src0,np.float32([[-1,0,ax],[0,1,dy]]),(W0,i.shape[0]),borderMode=cv2.BORDER_REPLICATE);return over(g,src,fill(q)&where,s)
wide=cv2.dilate(allm,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(41,41)))
# the palace's tip away: water and stones from beside it
f2=over(f,cv2.warpAffine(f,np.float32([[1,0,-44],[0,1,0]]),(W0,i.shape[0])),fill([(922,600),(966,600),(970,672),(918,672)]),2.5)
g=over(g,f2,fill([(905,596),(980,596),(1000,672),(980,668),(925,664),(884,660),(905,640)])&wide,1.2)
g=piece(g,f2,[(100,490),(262,490),(262,548),(298,548),(298,654),(264,656),(262,668),(100,664)],1176,where=wide,s=1.2)
g=over(g,cv2.warpAffine(f,np.float32([[1,0,-225],[0,1,0]]),(W0,i.shape[0])),fill([(140,488),(246,488),(246,640),(262,668),(140,668)])&near,1.5)
q=fill([(150,553),(256,553),(252,630),(150,630)])&wide;g=over(g,cv2.warpAffine(f,np.float32([[1,0,-225],[0,1,0]]),(W0,i.shape[0])),q*(ell((118,604),(42,24))==0),5)
g=piece(g,f2,[(150,488),(262,488),(262,565),(150,565)],1186,where=wide,s=1.2) if 0 else g
g=over(g,cv2.warpAffine(f,np.float32([[1,0,20],[0,1,158]]),(W0,i.shape[0])),fill([(274,656),(302,656),(326,690),(312,690),(300,690),(277,670)]),1.2)
g=piece(g,g.copy(),[(852,655),(906,650),(914,700),(950,860),(948,880),(905,880),(872,790),(850,745),(836,712),(846,694)],1180,where=wide)
g=piece(g,f,[(836,310),(893,322),(893,372),(880,410),(836,372)],1182,dy=5,where=wide)
g=piece(g,f,[(213,93),(245,93),(245,196),(213,196)],1185)
g=piece(g,f,[(880,165),(975,165),(975,200),(880,200)],1176)

BARE=None
def stand(o,n,x,y,k,shade=.5,only=None,flip=False):
    """Castle n with the middle of its stand at x, y, and its shade on the grass."""
    (cx,cy),(rx,ry)=STAND[n];m=blur(M[n] if only is None else only,.75);A=np.float32([[-k if flip else k,0,x+(k if flip else -k)*cx],[0,k,y-k*cy]]);z=(W0,i.shape[0])
    sh=np.zeros(i.shape[:2],np.float32);cv2.ellipse(sh,(int(x+3),int(y+7*k)),(int(rx*k+3),int(ry*k+3)),0,0,360,1.,-1,cv2.LINE_AA);o*=1-shade*blur(sh,6)[...,None]
    a=cv2.warpAffine(m,A,z,flags=cv2.INTER_AREA if k<1 else cv2.INTER_LINEAR)[...,None];p=cv2.warpAffine(f,A,z,flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    return o*(1-a)+p*a
# the ice castle's stand, empty: its front half turned over for the back
def bare():
    (cx,cy),(rx,ry)=STAND['ice'];u=(xx-cx)/rx;v=(yy-cy)/ry;r=np.hypot(u,v);t=np.arctan2(v,u);av=np.abs(t)   # the back is the front turned over
    tri=lambda a,p:np.abs((a/p)%2-1)*p
    R=np.where(r>.76,r,0);T=av
    o=cv2.remap(f,(cx+r*np.cos(av)*rx).astype(np.float32),(cy+r*np.sin(av)*ry).astype(np.float32),cv2.INTER_LINEAR)
    lawn=np.float32([22,150,92])*(1.02-.16*np.clip(-v,-1,1))[...,None]+blur(np.random.default_rng(2).normal(0,1,r.shape),1.2)[...,None]*8
    lawn*=(1-.35*np.clip((r-.6)/.14,0,1)*(v<.1))[...,None]
    return o
