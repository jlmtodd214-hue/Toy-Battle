import cv2,numpy as np,re
exec(open('cut.py').read().split('out=[]')[0])
HS=cv2.cvtColor(i,cv2.COLOR_BGR2HSV);B,G,R=[i[...,k].astype(int) for k in range(3)]
grass=(HS[...,0]>30)&(HS[...,0]<62)&(HS[...,1]>165)
def fill(q):
    m=np.zeros(i.shape[:2],np.uint8);cv2.fillPoly(m,[np.array(q,np.int32)],1);return m
def ell(c,r,a0=0,a1=360):
    m=np.zeros(i.shape[:2],np.uint8);cv2.ellipse(m,c,r,0,a0,a1,1,-1,cv2.LINE_8);return m
STAND=dict(beast=((218,409),(104,46)),ice=((938,421),(149,51)),tower=((218,944),(81,43)),palace=((950,880),(138,77)))
# thin tips by hand
TIP=dict(beast=[[(204,92),(211,92),(211,110),(213,132),(218,152),(221,159),(221,200),(198,200),(198,158),(202,135),(174,123),(174,106),(203,104)],[(187,172),(193,172),(195,200),(184,205),(182,202),(163,204),(163,187),(186,184)],[(145,283),(150,283),(152,305),(144,305)],[(228,200),(238,200),(242,230),(228,232)],[(246,206),(254,208),(256,232),(245,230)],[(278,286),(286,286),(288,305),(277,305)]],
 ice=[[(927,174),(931,180),(937,210),(940,230),(950,225),(958,260),(914,262),(902,240),(914,232),(918,208)]],
 tower=[[(210,498),(213,498),(217,515),(222,530),(221,546),(218,552),(222,562),(199,562),(203,552),(199,540),(200,530),(205,515)],[(175,598),(180,600),(184,620),(186,636),(168,636),(170,620)],[(240,594),(246,598),(248,615),(250,632),(236,632),(238,612)],[(254,632),(262,622),(284,632),(280,672),(258,664)]],
 palace=[[(943,612),(948,616),(951,627),(957,635),(953,645),(958,654),(954,662),(972,672),(918,672),(934,660),(932,650),(936,643),(934,632),(941,625)],[(848,714),(854,714),(856,728),(846,728)],[(1043,724),(1050,724),(1052,738),(1040,738)]])
out=[]
for n,q in P.items():
    gm=np.zeros(i.shape[:2],np.uint8);h=np.load(n+'.npy');x0,y0=np.load(n+'-at.npy');gm[y0:y0+h.shape[0],x0:x0+h.shape[1]]=h
    g=cv2.morphologyEx(grass.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3)))
    c,r=STAND[n]; st=ell(c,r)
    if n=='tower':
        gap=fill([(168,760),(186,755),(188,800),(187,860),(180,898),(160,915),(148,935),(146,925),(140,880),(150,830),(162,790)]); m=gm&~(g&gap)
        m&=~(fill([(130,640),(150,640),(172,655),(140,690)])|0)  if False else m
    else:
        m=gm&~g
    for t in TIP[n]: m|=fill(t)&(~g&1)
    if n=='ice': m[:172]=0
    m|=st
    if n=='palace': m&=~(fill([(780,830),(818,830),(826,860),(800,900),(780,900)])&~st&1)
    l,s=cv2.connectedComponentsWithStats(m)[1:3];m=(l==1+s[1:,4].argmax()).astype(np.uint8)
    np.save(n+'-m.npy',m);ys,xs=np.where(m);a=cv2.GaussianBlur(m.astype(np.float32),(0,0),.7)[...,None];v=(i*a+np.float32([255,0,255])*(1-a))[ys.min()-6:ys.max()+6,xs.min()-6:xs.max()+6];out.append(cv2.resize(v,(500,int(500*v.shape[0]/v.shape[1]))))
H=max(o.shape[0] for o in out);cv2.imwrite('cut2.png',np.hstack([cv2.copyMakeBorder(o,0,H-o.shape[0],0,0,cv2.BORDER_CONSTANT) for o in out]).astype(np.uint8))
