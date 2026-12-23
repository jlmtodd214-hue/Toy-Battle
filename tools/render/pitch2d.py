"""Match day on the 2D Quidditch pitch (renderPitch in js/board.js): python3 tools/render/pitch2d.py [preview dir]
The two views are one drawing in two colours, so their difference finds the flags. Makes, for each view,
stadium2d-{r,b}-flags2.webp (every flag rippling, 16 frames side by side, over the ground it hides) and -crowd.webp (the people
in the stands, in small groups that can hop); stadium2d-bits.webp (the statues' wings and what lies behind them, the snitch,
the shine for the hoops), stadium2d-riders4.webp (from riders/: red flies right, blue left, two of each) and js/pitch.js (where it all goes, in board units)."""
import json, sys, cv2, numpy as np
O=500
def whole(v,art):  # the board with the strips above and below it; y starts at -500
    t,a,b=[cv2.imread(f'assets/boards/stadium2d-{v}{x}.webp') for x in ('-top',art,'-bot')]
    o=np.vstack([cv2.resize(t,(1600,540),interpolation=cv2.INTER_CUBIC)[:500],a,cv2.resize(b,(1600,1040),interpolation=cv2.INTER_CUBIC)[40:]]);return o
im={v:whole(v,'2') for v in 'rb'}; first={v:whole(v,'') for v in 'rb'}  # the board as flag2d.py leaves it, and as first drawn (for the crowd and the bits)
K=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
# x,y,w,h,hinge (l r t), polygon
FL=[(553,-36,50,38,'l'),(1030,-36,50,38,'l'),(1279,26,62,60,'l'),(1494,122,84,52,'l'),(146,122,84,52,'l'),(48,626,62,64,'l'),
 (64,1084,62,110,'l'),(150,1256,64,88,'l'),(290,1412,86,98,'l'),(1496,1084,46,92,'r'),(1400,1258,58,88,'r'),(1290,1412,66,100,'r'),
 (386,58,46,70,'t'),(377,156,42,80,'t'),(559,56,46,80,'t'),(1010,56,42,80,'t'),(1200,154,40,86,'t')]
d=np.abs(im['r'].astype(int)-im['b']).max(2)
P=lambda *a:np.array(a,np.int32)
BY_HAND={(48,626):[(51,628),(74,641),(106,657),(98,667),(104,681),(66,674)]}
def flag(f):
    x,y,w,h,hinge=f
    if (x,y) in BY_HAND: m=np.zeros((h,w),np.uint8);cv2.fillPoly(m,[P(*BY_HAND[x,y])-[x,y]],1);return m
    m=(d[y+O:y+O+h,x:x+w]>38).astype(np.uint8); m=cv2.morphologyEx(cv2.copyMakeBorder(m,12,12,12,12,cv2.BORDER_CONSTANT),cv2.MORPH_CLOSE,K(11))[12:-12,12:-12]
    n,l,s,_=cv2.connectedComponentsWithStats(m)
    if n<2:return m
    m=(l==1+s[1:,4].argmax()).astype(np.uint8);o=m*0;cs,_=cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);cv2.drawContours(o,cs,-1,1,-1)
    # its pale or golden trim is the same in both views: bright spots right beside the cloth
    q=cv2.cvtColor(im['r'][y+O:y+O+h,x:x+w],cv2.COLOR_BGR2HSV); t=(q[...,2]>198)&((q[...,0]<30)|(q[...,1]<70))&(q[...,1]<(215 if hinge=='t' else 130)); o|=t.astype(np.uint8)&cv2.dilate(o,K(15 if hinge=='t' else 7)); o=cv2.morphologyEx(cv2.copyMakeBorder(o,12,12,12,12,cv2.BORDER_CONSTANT),cv2.MORPH_CLOSE,K(7)); o=cv2.morphologyEx(o,cv2.MORPH_OPEN,K(5))[12:-12,12:-12]; n,l,s,_=cv2.connectedComponentsWithStats(o); return (l==1+s[1:,4].argmax()).astype(np.uint8)
ST=[P((52,985),(58,1060),(78,1130),(112,1200),(130,1240),(160,1300),(195,1355),(235,1412),(290,1460),(350,1512),(420,1558),(500,1590),(500,1520),(440,1487),(395,1448),(352,1403),(315,1358),(282,1306),(250,1255),(220,1205),(190,1150),(170,1108),(150,1055),(135,985)),
    P((1555,985),(1545,1060),(1525,1130),(1500,1190),(1475,1240),(1440,1310),(1405,1365),(1365,1415),(1310,1460),(1250,1512),(1180,1558),(1100,1590),(1100,1536),(1166,1500),(1219,1460),(1265,1412),(1306,1362),(1337,1314),(1368,1262),(1402,1210),(1428,1152),(1444,1105),(1452,1055),(1455,985)),
    P((75,525),(62,600),(60,628),(110,650),(110,690),(140,690),(150,600),(158,530)),P((1445,535),(1450,600),(1462,680),(1490,640),(1493,582),(1545,582),(1545,540),(1500,525)),
    P((455,78),(530,52),(556,48),(556,92),(500,112),(440,142),(400,172),(376,190),(372,228),(330,262),(262,262),(300,215),(372,158),(384,132),(434,128)),P((605,45),(700,38),(700,82),(608,92)),
    P((1145,78),(1070,52),(1054,48),(1054,92),(1100,112),(1160,142),(1200,152),(1240,170),(1242,215),(1290,262),(1355,262),(1310,215),(1240,150),(1190,115)),P((1005,45),(905,38),(905,82),(1005,92))]
def crowd(v,flags):
    i=first[v];h=cv2.cvtColor(i,cv2.COLOR_BGR2HSV);H,Sa,V=[h[...,k].astype(int) for k in range(3)]
    p=((Sa<95)&(V>120))|(((H>28)&(H<172))&(V>85)&(Sa>40)&~((H>28)&(H<85)&(Sa>90)))|(((H<5)|(H>172))&(Sa>120)&(V>130))
    st=np.zeros(p.shape,np.uint8)
    for q in ST: cv2.fillPoly(st,[q+[0,O]],1)
    for (x,y,w,hh,_),m in flags: st[y+O:y+O+hh,x:x+w][cv2.dilate(m,K(7))>0]=0
    m=cv2.morphologyEx((p&(st>0)).astype(np.uint8),cv2.MORPH_OPEN,K(3));m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,K(5))&st
    dt=cv2.distanceTransform(m,cv2.DIST_L2,5);pk=(dt==cv2.dilate(dt,K(15)))&(dt>2.5);n,mk=cv2.connectedComponents(pk.astype(np.uint8))
    mk=mk.astype(np.int32)+1;mk[(m>0)&(mk==1)]=0;l=cv2.watershed(i.copy(),mk)
    out=[]
    for k in range(2,n+1):
        ys,xs=np.where(l==k)
        if 30<len(ys)<900: out.append((xs.min(),ys.min(),xs.max()+1,ys.max()+1,l,k))
    return out,l

N=16; blur=lambda a,s:cv2.GaussianBlur(a,(0,0),s); r2=lambda v:round(float(v),1)
def shelves(boxes,width):
    """Places for boxes (w, h) in rows, tallest first."""
    at={};x=y=row=0
    for k in sorted(range(len(boxes)),key=lambda k:-boxes[k][1]):
        w,h=boxes[k]
        if x+w>width: x=0;y+=row+2;row=0
        at[k]=(x,y);x+=w+2;row=max(row,h)
    return at,y+row
def ripple(v,f,m,M=10):
    x,y,w,h,hinge=f; x-=M;y-=M;w+=2*M;h+=2*M; m=cv2.copyMakeBorder(m,M,M,M,M,cv2.BORDER_CONSTANT); c=im[v][y+O:y+O+h,x:x+w]
    big=cv2.dilate(m,K(9)); ground=cv2.inpaint(c,big,5,cv2.INPAINT_TELEA).astype(np.float32)
    _,lab=cv2.distanceTransformWithLabels(1-cv2.erode(m,K(3)),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); ys,xs=np.where(cv2.erode(m,K(3))>0); at=np.zeros((lab.max()+1,2),int);at[lab[ys,xs]]=np.stack([ys,xs],1);k=at[lab]; cloth=np.where(cv2.dilate(m,K(3))[...,None]>0,c,c[k[...,0],k[...,1]]).astype(np.float32); soft=blur(cv2.dilate(m,K(3)).astype(np.float32),.7)
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); X0,X1=np.where(m.any(0))[0][[0,-1]];Y0,Y1=np.where(m.any(1))[0][[0,-1]]
    s=np.clip({'l':(xx-X0)/(X1-X0),'r':(X1-xx)/(X1-X0),'t':(yy-Y0)/(Y1-Y0)}[hinge],0,1.15); out=[];al=[]; size=min(X1-X0,Y1-Y0); A=(.085 if hinge!='t' else .075)*size+1.2; off=(x*7%16)/16
    for i in range(N):
        a=2*np.pi*((s*.95 if hinge!='t' else s*.45)-i/N-off); wave=A*s**1.2*np.sin(a); dx,dy=(wave,0*s) if hinge=='t' else (-.35*A*s*np.cos(a),wave); light=1+(.13 if hinge!='t' else .06)*np.clip(s*1.6,0,1)*np.cos(a)
        mp=((xx-dx).astype(np.float32),(yy-dy).astype(np.float32)); q=cv2.remap(cloth,*mp,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)*light[...,None]; g=cv2.remap(soft,*mp,cv2.INTER_LINEAR)
        out.append(ground*(1-g[...,None])+q*g[...,None]);al.append(g)
    cover=blur(cv2.dilate((np.max(al,0)>.2).astype(np.uint8)|big,K(3)).astype(np.float32),1)
    return (x,y,w,h),np.hstack([np.dstack([o,cover*255]) for o in out]).clip(0,255).astype(np.uint8)
def crowd_groups(ps):
    """Neighbours in chunks of about nine along the stands, each chunk split in two so that no one moves with the next."""
    mid=lambda p:((p[0]+p[2])/2,(p[1]+p[3])/2-O); area=lambda p:next((j for j,q in enumerate(ST) if cv2.pointPolygonTest(q.astype(np.float32),mid(p),True)>-14),0); out=[]
    for j in range(len(ST)):
        L=sorted([p for p in ps if area(p)==j],key=lambda p:np.arctan2(mid(p)[1]-800,mid(p)[0]-800)); n=max(1,round(len(L)/9))
        for c in np.array_split(np.arange(len(L)),n):
            c=[L[k] for k in c]
            if c: out.append([g for g in (c[::2],c[1::2]) if g])
    return out
def write(name,a,q): cv2.imwrite(f'assets/boards/stadium2d-{name}.webp',a,[cv2.IMWRITE_WEBP_QUALITY,q])
D={}
if __name__=='__main__':
    ms=[flag(f) for f in FL]
    for v in 'rb':
        R=[ripple(v,f,m) for f,m in zip(FL,ms)]; at,H=shelves([(a.shape[1],a.shape[0]) for _,a in R],1800); sh=np.zeros((H,1800,4),np.uint8)
        for k,(b,a) in enumerate(R): x,y=at[k];sh[y:y+a.shape[0],x:x+a.shape[1]]=a
        write(f'{v}-flags2',sh,70); D['flags']={'sheet':[1800,H],'at':[[*map(int,b),*at[k],int(FL[k][4]=='t')] for k,(b,_) in enumerate(R)]}
    ps,l=crowd('r',list(zip(FL,ms))); G=crowd_groups(ps); flat=[g for c in G for g in c]; bx=[(min(p[0] for p in g)-3,min(p[1] for p in g)-3,max(p[2] for p in g)+3,max(p[3] for p in g)+3) for g in flat]
    at,H=shelves([(b[2]-b[0],b[3]-b[1]) for b in bx],1000)
    for v in 'rb':
        sh=np.zeros((H,1000,4),np.uint8)
        for k,(g,b) in enumerate(zip(flat,bx)):
            m=np.zeros((b[3]-b[1],b[2]-b[0]),np.uint8)
            for p in g: m|=cv2.dilate((l[b[1]:b[3],b[0]:b[2]]==p[5]).astype(np.uint8),K(3))
            x,y=at[k]; sh[y:y+m.shape[0],x:x+m.shape[1]]=np.dstack([first[v][b[1]:b[3],b[0]:b[2]],blur(m.astype(np.float32),.6)*255])
        write(f'{v}-crowd',sh,80)
    k=0;C=[]
    for c in G:
        row=[]
        for g in c: b=bx[k];row.append([int(b[0]),int(b[1]-O),int(b[2]-b[0]),int(b[3]-b[1]),*at[k]]);k+=1
        C.append(row)
    D['crowd']={'sheet':[1000,H],'at':C}
    # the statues: each wing, the point it turns on, and the ground behind it
    W=[([(27,1273),(21,1290),(23,1305),(29,1318),(39,1329),(48,1334),(55,1327),(59,1320),(53,1305),(45,1292),(35,1279)],(55,1328)),([(80,1331),(90,1323),(119,1319),(113,1331),(106,1339),(95,1342),(82,1341)],(82,1335)),
       ([(1483,1301),(1500,1303),(1521,1312),(1519,1321),(1500,1322),(1491,1315)],(1520,1316)),([(1581,1244),(1586,1260),(1583,1278),(1579,1292),(1569,1305),(1556,1312),(1545,1302),(1547,1289),(1557,1276),(1571,1260)],(1551,1306))]
    bits=np.zeros((200,600,4),np.uint8); D['wings']=[]; i=first['r']; hs=cv2.cvtColor(i,cv2.COLOR_BGR2HSV); wing=[]
    for k,(poly,(px,py)) in enumerate(W):
        q=P(*poly);x,y=q.min(0)-6;w,h=q.max(0)+6-(x,y); m=np.zeros((h,w),np.uint8);cv2.fillPoly(m,[q-[x,y]],1);m=cv2.dilate(m,K(3)); c=i[y+O:y+O+h,x:x+w];s=hs[y+O:y+O+h,x:x+w]; m&=(((s[...,0]<30)|((s[...,1]<85)&(s[...,2]>150)))&(s[...,2]>(150 if k==2 else 95))).astype(np.uint8); m=cv2.morphologyEx(cv2.morphologyEx(m,cv2.MORPH_CLOSE,K(5)),cv2.MORPH_OPEN,K(3))
        big=cv2.dilate(m,K(9)); g=cv2.inpaint(c,big,5,cv2.INPAINT_TELEA); a=blur(m.astype(np.float32),.7)*255; u=k*100
        bits[0:h,u:u+w]=np.dstack([g,blur(big.astype(np.float32),.8)*255]); bits[100:100+h,u:u+w]=np.dstack([c,a]); D['wings'].append([int(x),int(y),int(w),int(h),u,r2((px-x)/w*100),r2((py-y)/h*100)]); wing.append(np.dstack([c,a]))
    yy,xx=np.mgrid[0:44,0:44].astype(np.float32); ball=i[1337-22+O:1337+22+O,67-22:67+22]; bits[0:44,400:444]=np.dstack([ball,np.clip(19.3-np.hypot(xx-22,yy-21.5),0,1)*255])  # the snitch is the statue's ball
    # the hoops' shine: an arc of light, turned round the ring
    D['hoops']=[]
    D['hoops']=[[722,1328,63,53],[805,1280,65,54],[888,1328,63,53],[736,8,54,50],[802,-14,52,48],[867,9,54,50]]  # the middle of each ring's gold: x, y, width, height
    yy,xx=np.mgrid[-50:50,-50:50].astype(np.float32); rr=np.hypot(xx,yy); th=np.arctan2(yy,xx); arc=np.exp(-(rr-41)**2/(2*4.4**2))*1.35*(np.exp(-(th/.42)**2)+.6*np.exp(-((th+.95)/.24)**2)); bits[100:200,450:550]=np.dstack([np.full((100,100),228),np.full((100,100),252),np.full((100,100),255),arc.clip(0,1)*255])
    rd=np.zeros((240,960,4),np.uint8)
    for k,n in enumerate(('red','blue','red2','blue2')):
        q=cv2.imread(f'tools/render/riders/{n}.webp',-1).astype(np.float32); f=236/max(q.shape[:2]); a=q[...,3:]/255; q=np.dstack([q[...,:3]*a,a]); q=cv2.resize(q,None,fx=f,fy=f,interpolation=cv2.INTER_AREA); a=q[...,3:]; c=np.clip(q[...,:3]/np.maximum(a,1e-3),0,255); c=255*(c/255)**.78; h,w=c.shape[:2]; x,y=k*240+(240-w)//2,(240-h)//2; rd[y:y+h,x:x+w]=np.dstack([c,a*255])
    write('riders4',rd,86); write('bits',bits,88); print(D['hoops'],len(ps),len(flat),D['wings'])
    open('js/pitch.js','w').write('// Made by tools/render/pitch2d.py: the 2D Quidditch pitch\'s flags, crowd, statue wings and hoops, in board units.\nexport const PITCH = '+json.dumps(D,default=int,separators=(',',':'))+';\n')
    if len(sys.argv)>1:
        o=[]
        for v in 'rb':
            for fr in (0,5,10):
                sh=cv2.imread(f'assets/boards/stadium2d-{v}-flags2.webp',-1);o0=im[v].astype(np.float32).copy()
                for x,y,w,h,u,t,_ in D['flags']['at']: a=sh[t:t+h,u+fr*w:u+fr*w+w].astype(np.float32);q=o0[y+O:y+O+h,x:x+w];q[:]=q*(1-a[...,3:]/255)+a[...,:3]*a[...,3:]/255
                o.append(np.vstack([cv2.resize(o0[O-50:O+280,340:640],(500,550)),cv2.resize(o0[O+1050:O+1530,40:400],(500,667))]))
        cv2.imwrite(sys.argv[1]+'/z.png',np.vstack([np.hstack(o[:3]+o[3:4]),cv2.resize(np.dstack([(bits[...,:3]*(bits[...,3:]/255.)+90*(1-bits[...,3:]/255.))]),(2000,667))]))
