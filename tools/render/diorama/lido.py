# The Tropical Pool's model from the player's own picture: three floats come out on their own, to rock on the water, which
# is carried on beneath their edges. python3 lido.py <picture>   → assets/home/lido.webp, lido-1 … -3.webp (uses take.py)
import sys, os, subprocess, numpy as np, cv2
from PIL import Image, ImageDraw
from scipy import ndimage as ni
src=sys.argv[1];OUT='/home/user/Toy-Battle/assets/home/';A=np.array(Image.open(src).convert('RGB'));F=A.astype(float);R,G,B=F[...,0],F[...,1],F[...,2]
warm=(R>B+8)&(R>G-12)&(R>110)
# the two home rafts, traced: the rope's oval, the straps above and below, the two lugs (in the picture's pixels)
tr=lambda q,x0,s=0:[((x-s)/4+x0,y/4+402) for x,y in q]
RAFT=[((485.2,505,108.7,86.5),[(477,413,498,440),(470,560,491.6,599)],[tr([(124,625),(160,583),(212,628),(180,697),(165,690),(124,650)],366),tr([(722,625),(785,583),(817,625),(815,650),(770,692),(750,680)],366)]),
  ((1084.5,505.3,110.2,86.8),[(1071.8,412.6,1093.4,440),(1072.2,560,1095.4,599.3)],[tr([(1114,627),(1152,583),(1208,628),(1172,697),(1155,690),(1114,650)],964,980),tr([(1725,630),(1778,585),(1817,628),(1815,650),(1765,697),(1745,685)],964,980)])]
def traced(o,rects,lugs):
    m=Image.new('L',(A.shape[1]*4,A.shape[0]*4));d=ImageDraw.Draw(m);x,y,a,b=o;d.ellipse([(x-a)*4,(y-b)*4,(x+a)*4,(y+b)*4],fill=255)
    for r in rects:d.rounded_rectangle([v*4 for v in r],16,fill=255)
    for q in lugs:d.polygon([(x*4,y*4) for x,y in q],fill=255)
    return np.array(m.resize((A.shape[1],A.shape[0]),Image.LANCZOS)).astype(float)/255
BOX=[('rock',(368,404,602,608)),('rock2',(966,404,1202,608)),('rock',(690,424,878,580))]
cuts=[];hole=np.zeros(R.shape,bool)
def big(m):lb,n=ni.label(m);s=ni.sum(m,lb,range(n+1));return lb==s.argmax()
for k,(how,(x0,y0,x1,y1)) in enumerate(BOX):
    if k<2:a=traced(*RAFT[k])
    else: # the yellow one has a plain outline
        b=np.zeros(R.shape,bool);b[y0:y1,x0:x1]=True;m=big(ni.binary_closing(ni.binary_opening(b&warm,iterations=1),iterations=6))
        h=np.zeros(R.shape,'uint8');cv2.fillConvexPoly(h,cv2.convexHull(np.argwhere(m)[:,::-1].astype('int32')),1);a=np.clip((ni.gaussian_filter(h.astype(float),1)-.4)/.35,0,1)
    cuts.append(a);hole|=ni.binary_dilation(a>.1,iterations=3)
g=cv2.inpaint(A[...,::-1].copy(),hole.astype('uint8'),7,cv2.INPAINT_TELEA)[...,::-1]
w=g[190:208,588:630].astype(int);w[w[...,1]<=w[...,0]*1.2]=(253,2,251);g=g.copy();g[190:208,588:630]=w # a stray wisp between two palms
Image.fromarray(g.astype('uint8')).save('lido-in.png')
o=subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'take.py'),'lido-in.png','lido'],capture_output=True,text=True);print(o.stdout,o.stderr)
X0,Y0,X1,Y1=map(int,o.stdout.split('\n')[0].split()[1:]);K=min(1192/(X1-X0),1000/(Y1-Y0));w,hh=round((X1-X0)*K),round((Y1-Y0)*K);at=((1280-w)//2,1057-hh);mv=[]
for i,((how,_),a) in enumerate(zip(BOX,cuts)):
    ys,xs=np.where(a>0);b=(int(xs.min())-2,int(ys.min())-2,int(xs.max())+3,int(ys.max())+3);p=Image.fromarray(np.dstack([F,a*255]).astype('uint8')).crop(b);p=p.resize((round(p.width*K),round(p.height*K)),Image.LANCZOS)
    p.save(f'{OUT}lido-{i+1}.webp',quality=88,method=6);mv.append([how,round((at[0]+(b[0]-X0)*K)/12.8,2),round((at[1]+(b[1]-Y0)*K)/11.9,2),round(p.width/12.8,2),p.width,p.height])
print(mv)
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(Image.open(OUT+'lido.webp'));u=t.copy()
for i,m in enumerate(mv):q=Image.open(f'{OUT}lido-{i+1}.webp').rotate(2.2,Image.BICUBIC);u.alpha_composite(q,(round(m[1]*12.8),round(m[2]*11.9)-3))
z=Image.new('RGB',(2560,1000));z.paste(t.crop((0,150,1280,1150)),(0,0));z.paste(u.crop((0,150,1280,1150)),(1280,0));z.save('t.png')
