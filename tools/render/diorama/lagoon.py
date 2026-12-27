# The Caribbean Sea's model from the player's own picture: the two boats, traced, come out on their own to rock on the water,
# and what lies round them is carried on beneath. python3 lagoon.py <picture>   → assets/home/lagoon.webp, -1, -2 (uses take.py)
import sys, os, subprocess, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
src=sys.argv[1];OUT='/home/user/Toy-Battle/assets/home/';A=np.array(Image.open(src).convert('RGB'));H,W=A.shape[:2]
# outlines, in fifths of a pixel from the corner named first
RED=(255,185,[(850,80),(862,57),(905,48),(948,57),(958,80),(960,158),(978,166),(980,181),(1360,373),(1350,387),(1130,385),(1000,374),(1270,762),(1465,1035),(1560,1120),(1586,1165),(1590,1181),(1640,1188),(1663,1215),(1658,1300),(1635,1343),(1595,1363),(1560,1450),(1490,1570),(1430,1680),(1375,1718),(1230,1768),(1080,1812),(930,1827),(760,1812),(600,1772),(450,1712),(330,1637),(230,1537),(182,1450),(152,1350),(122,1240),(97,1130),(74,1060),(80,1027),(135,990),(190,1002),(215,1035),(246,1035),(245,955),(285,934),(324,955),(327,995),(396,990),(447,925),(712,520),(850,315),(846,282),(846,255),(852,180),(848,156)])
BLUE=(945,175,[(724,80),(740,57),(775,46),(813,57),(825,80),(832,145),(830,185),(843,235),(840,272),(828,295),(838,320),(1272,942),(1310,939),(1360,946),(1363,905),(1400,889),(1440,908),(1444,965),(1485,976),(1500,957),(1560,940),(1608,975),(1615,1010),(1606,1080),(1588,1180),(1563,1260),(1543,1350),(1498,1468),(1430,1567),(1330,1637),(1210,1687),(1080,1722),(950,1752),(800,1765),(680,1752),(640,1745),(535,1722),(525,1700),(490,1686),(455,1698),(400,1666),(342,1638),(282,1540),(212,1400),(167,1325),(112,1298),(88,1220),(92,1167),(155,1140),(162,1097),(238,1035),(362,850),(577,530),(733,352),(700,362),(560,374),(337,376),(334,351),(460,267),(700,174),(712,156)])
def outline(x0,y0,q):
    m=Image.new('L',(W*5,H*5));ImageDraw.Draw(m).polygon([(x0*5+x,y0*5+y) for x,y in q],fill=255);return np.array(m.resize((W,H),Image.BOX)).astype(float)/255
F=A.astype(float);M=np.median(F[:20].reshape(-1,3),0);pink=(np.minimum(F[...,0],F[...,2])-F[...,1])/(min(M[0],M[2])-M[1])
cuts=[outline(*RED),outline(*BLUE)];hole=np.zeros((H,W),bool)
for a in cuts:hole|=ni.binary_dilation(a>.05,iterations=3)
ix=ni.distance_transform_edt(hole,return_distances=False,return_indices=True);G=F[ix[0],ix[1]];bg=pink[ix[0],ix[1]]>.5 # each place takes after the nearest one that is seen
w=(~bg).astype(float);s=np.dstack([ni.gaussian_filter(G[...,c]*w,2.2) for c in range(3)])/np.maximum(ni.gaussian_filter(w,2.2),1e-3)[...,None];g=np.where((hole&~bg)[...,None],s,np.where((hole&bg)[...,None],M,F))
Image.fromarray(g.clip(0,255).astype('uint8')).save('lagoon-in.png')
o=subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'take.py'),'lagoon-in.png','lagoon'],capture_output=True,text=True);print(o.stdout,o.stderr)
X0,Y0,X1,Y1=map(int,o.stdout.split('\n')[0].split()[1:]);K=min(1192/(X1-X0),1000/(Y1-Y0));w,h=round((X1-X0)*K),round((Y1-Y0)*K);at=((1280-w)//2,1057-h);mv=[]
near=ni.binary_dilation(pink>.8,iterations=5)
for i,(how,a) in enumerate(zip(('rock','rock2'),cuts)):
    C=F.copy();over=np.clip(np.minimum(C[...,0],C[...,2])-C[...,1]-8,0,None);strip=np.zeros((H,W),bool);strip[250:400,440:452]=True;strip[235:400,1088:1096]=True # pink at the rim, and what shows between mast and sail
    over*=near|strip;C[...,0]-=over;C[...,2]-=over
    if i:C[...,2]+=over*strip # (blue stays blue)
    ys,xs=np.where(a>0);b=(int(xs.min())-2,int(ys.min())-2,int(xs.max())+3,int(ys.max())+3);p=Image.fromarray(np.dstack([C,a*255]).clip(0,255).astype('uint8')).crop(b);p=p.resize((round(p.width*K),round(p.height*K)),Image.LANCZOS)
    p.save(f'{OUT}lagoon-{i+1}.webp',quality=88,method=6);mv.append([how,round((at[0]+(b[0]-X0)*K)/12.8,2),round((at[1]+(b[1]-Y0)*K)/11.9,2),round(p.width/12.8,2),p.width,p.height])
print(mv)
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(Image.open(OUT+'lagoon.webp'));z=Image.new('RGB',(2560,2000))
for n,r in enumerate((None,0,-2.2,2.2)): # without them, as they are, and at both ends of the swing
    u=t.copy()
    if r is not None:
        for i,m in enumerate(mv):q=Image.new('RGBA',(1280,1190));q.alpha_composite(Image.open(f'{OUT}lagoon-{i+1}.webp'),(round(m[1]*12.8),round(m[2]*11.9)));u.alpha_composite(q.rotate(r,Image.BICUBIC,center=(m[1]*12.8+m[4]/2,m[2]*11.9+m[5]*.88)))
    z.paste(u.crop((0,150,1280,1150)),(n%2*1280,n//2*1000))
z.save('t.png')
