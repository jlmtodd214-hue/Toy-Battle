exec(open('out.py').read().split("if __name__=='__main__'")[0])
import json
R='/home/user/Toy-Battle/assets/home/'
h=cv2.imread(R+'castle.webp',-1).astype(np.float32);h[...,:3]*=h[...,3:]/255
def put(src,m,x,y,k,cx,cy,shade=None,flip=False):
    """what m shows of src, its point cx, cy at x, y"""
    global h
    A=np.float32([[-k if flip else k,0,x+(k if flip else -k)*cx],[0,k,y-k*cy]]);z=(1280,1190)
    if shade: sh=np.zeros((1190,1280),np.float32);cv2.ellipse(sh,(int(x+3),int(y+5)),shade,0,0,360,1.,-1,cv2.LINE_AA);h[...,:3]*=1-.45*blur(sh,6)[...,None]
    a=cv2.warpAffine(blur(m,.75),A,z,flags=cv2.INTER_AREA)[...,None];c=cv2.warpAffine(src,A,z,flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).clip(0,255)
    h=h*(1-a)+np.dstack([c,np.full(c.shape[:2],255,np.float32)])*a
# the two forts away: grass over them
for x0,x1 in((150,424),(856,1130)):
    for y in range(500,775):
        k=min(1,(y-500)/8,(775-y)/8);s=h[y,[x0-0 if x0>500 else 430, 440 if x0<500 else 850]][:,:3]
    m=np.zeros((1190,1280),np.float32);cv2.rectangle(m,(x0,500),(x1,772),1,-1);m=blur(m,2)[...,None]*(h[...,3:]/255)
    G=np.float32([30,198,150])*(1+.018*np.sign(np.sin(np.arange(1280)*.05))[None,:,None]*np.sign(np.sin(np.arange(1190)*.07))[:,None,None]);h[...,:3]=h[...,:3]*(1-m)+G*m
# a home castle with its stand
box=(396,790,778,1268);hm=np.zeros(i.shape[:2],np.uint8);hm[box[1]:box[3],box[0]:box[2]]=1
st=ell((586,1184),(190,80));gs=cv2.morphologyEx(grass.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3)))
body=fill([(604,790),(614,800),(626,868),(646,876),(650,884),(672,888),(674,896),(655,902),(662,940),(667,958),(708,968),(700,985),(722,1015),(758,1034),(750,1085),(760,1160),(420,1160),(424,1040),(440,1015),(466,990),(500,965),(528,912),(530,895),(545,897),(548,905),(572,918),(585,860),(595,800)])&~gs&1
hm=(st|body).astype(np.uint8);l,s_=cv2.connectedComponentsWithStats(hm)[1:3];hm=(l==1+s_[1:,4].argmax()).astype(np.uint8)
T=[m for m,_ in ITEMS];
def tree(n,x,y,k,flip=False):
    m=T[n];ys,xs=np.where(m);put(f,m,x,y,k,(xs.min()+xs.max())/2,ys.max(),flip=flip)
S_=lambda n:STAND[n][0]
for n,x,y,k,fl in((0,480,470,1.1,0),(1,812,470,1.1,0),(3,90,452,1.2,0),(2,1188,452,1.2,1)): tree(n,x,y,k,fl)
put(f,M['beast'],392,452,.86,*S_('beast'),(92,42));put(f,M['palace'],205,478,.80,*S_('palace'),(114,64))
put(f,M['ice'],905,462,.86,*S_('ice'),(130,46));put(f,M['tower'],1095,500,.80,*S_('tower'),(68,38))
# stones and bridges come in front again
o0=cv2.imread(R+'castle.webp',-1).astype(np.float32);o0[...,:3]*=o0[...,3:]/255
fm=np.zeros((1190,1280),np.float32);cv2.rectangle(fm,(440,458),(840,572),1,-1);fm=blur(fm,1)[...,None];h=h*(1-fm)+o0*fm
put(red_view,hm,262,775,.80,586,1184,(154,66));put(blue_view,hm,1018,775,.80,586,1184,(154,66))
for n,x,y,k,fl in((4,92,840,1.15,0),(1,1196,840,1.1,0)): tree(n,x,y,k,fl)
a=np.maximum(h[...,3:]/255,1e-3);out=np.dstack([(h[...,:3]/a).clip(0,255),h[...,3]]).astype(np.uint8)
cv2.imwrite(R+'princess2d.webp',out,[cv2.IMWRITE_WEBP_QUALITY,84])
bg=np.zeros((1190,1280,3),np.float32)+np.float32([150,80,60]);cv2.imwrite('h.png',(bg*(1-h[...,3:]/255)+h[...,:3]).clip(0,255).astype(np.uint8))
