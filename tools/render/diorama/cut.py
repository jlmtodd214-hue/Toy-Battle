import numpy as np,cv2,os
from PIL import Image,ImageFilter
A='/home/user/Toy-Battle/assets/boards/';O=os.path.dirname(os.path.abspath(__file__))+'/'
def L(n):return Image.open(A+n+'.webp').convert('RGBA')
def cut(name,src,box,kind,pad=0,keep=1):
    im=L(src).crop(box);a=np.array(im);rgb=a[...,:3][...,::-1].copy();h,w=rgb.shape[:2]
    m=np.full((h,w),cv2.GC_PR_FGD,np.uint8)
    hsv=cv2.cvtColor(rgb,cv2.COLOR_BGR2HSV);H,Sx,V=[hsv[...,i].astype(int) for i in range(3)]
    if kind=='sea': bg=(H>88)&(H<112)&(Sx>140)&(V>120)
    elif kind=='snow': bg=(V>165)&(Sx<75)
    elif kind=='sky': bg=(((H>95)&(H<150)&(V>150)&(Sx<175))|((V>200)&(Sx<70)))
    m[bg]=cv2.GC_PR_BGD; b=3
    m[:b]=m[:, :b]=0; m[-b:]=0; m[:,-b:]=0
    er=cv2.erode((~bg).astype(np.uint8),np.ones((9,9)));m[(er>0)&(m!=0)]=cv2.GC_FGD
    cv2.grabCut(rgb,m,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK)
    f=((m==1)|(m==3)).astype(np.uint8);f=cv2.morphologyEx(f,cv2.MORPH_OPEN,np.ones((3,3)))
    n,lab,st,_=cv2.connectedComponentsWithStats(f)
    big=np.argsort(-st[1:,4])[:keep]+1;f=np.isin(lab,big).astype(np.uint8)
    # fill inner holes
    inv=1-f;n2,l2,s2,_=cv2.connectedComponentsWithStats(inv);edge=set(l2[0])|set(l2[-1])|set(l2[:,0])|set(l2[:,-1])
    for i in range(1,n2):
        if i not in edge and (kind!='sea' or s2[i,4]<120):f[l2==i]=1
    al=cv2.GaussianBlur(f.astype(np.float32),(0,0),1.1);al=np.clip((al-.45)/.5,0,1)
    a[...,3]=(al*255).astype(np.uint8);Image.fromarray(a).save(O+name+'.png')
R='winter2d-r'
cut('deer',R,(85,160,250,385),'snow');cut('sled',R,(45,380,300,605),'snow');cut('snowman',R,(1265,385,1450,610),'snow')
cut('lamp',R,(45,560,175,770),'snow');cut('xtree',R,(175,965,425,1240),'snow');cut('cabin',R,(85,1215,520,1590),'snow',keep=2)
cut('fir1',R,(140,870,275,1100),'snow');cut('stall',R,(1375,570,1600,880),'snow');cut('fir2','winter2d-r-bot',(430,0,710,330),'snow');cut('fir3','winter2d-r-bot',(1030,0,1230,300),'snow')
cut('fir4',R,(1440,1200,1600,1560),'snow')
B='bay2d-r'
cut('palm1',B,(0,1090,240,1385),'sea');cut('palm2',B,(0,20,235,245),'sea');cut('palm3','bay2d-r-bot',(1340,480,1600,810),'sea');cut('palm4','bay2d-r-bot',(0,480,235,810),'sea')
cut('rock1',B,(1440,1140,1580,1270),'sea');cut('rock2',B,(1270,0,1470,120),'sea');cut('buoy',B,(280,1385,395,1545),'sea');cut('buoy2',B,(1410,220,1515,375),'sea')
C='clouds2d-r-bot'
cut('isle1',C,(85,15,375,300),'sky');cut('isle2',C,(1225,135,1505,400),'sky');cut('isle3',C,(260,610,530,870),'sky');cut('isle4',C,(1065,490,1355,790),'sky')
cut('castle','clouds2d-r3',(495,1180,1115,1575),'sky')
from PIL import ImageDraw
fs=sorted(f for f in os.listdir(O) if f.endswith('.png') and f!='sheet.png');W=300;s=Image.new('RGB',(W*7,W*(-(-len(fs)//7))),(200,40,160));d=ImageDraw.Draw(s)
for i,f in enumerate(fs):
    t=Image.open(O+f);t.thumbnail((W-6,W-6));x,y=i%7*W,i//7*W;s.paste(t,(x,y),t);d.text((x+4,y+4),f+str(Image.open(O+f).size),fill='white')
s.save(O+'sheet.png')
