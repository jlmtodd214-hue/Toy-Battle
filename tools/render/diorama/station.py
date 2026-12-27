# The Death Star's home screen model from the player's own picture: the two rockets, traced, come out to hover over their
# launch pads (carried on beneath them), and the Death Star of the model before floats above.
# python3 station.py <picture>   → assets/home/station.webp, -1 (Death Star), -2, -3 (rockets) (uses take.py)
import sys, os, shutil, subprocess, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
src=sys.argv[1];OUT='/home/user/Toy-Battle/assets/home/';A=np.array(Image.open(src).convert('RGB'));H,W=A.shape[:2]
# outlines in quarters of a pixel from the corner named first; then the grey plate of the pad
RED=(240,235,[(635,38),(660,50),(700,110),(740,180),(775,245),(800,300),(810,345),(835,400),(852,470),(863,545),(866,620),(868,668),(885,620),(903,565),(925,547),(945,560),(975,620),(1000,700),(1018,790),(1028,870),(1028,960),(1025,1050),(1015,1150),(1000,1190),(985,1197),(965,1185),(925,1120),(870,1030),(815,980),(800,1010),(780,1055),(770,1140),(740,1175),(700,1195),(630,1205),(560,1195),(510,1170),(485,1140),(475,1055),(455,1000),(437,955),(400,990),(370,1030),(320,1110),(285,1190),(270,1215),(255,1219),(235,1205),(222,1150),(213,1060),(213,960),(218,850),(235,760),(262,660),(290,590),(310,555),(326,547),(345,565),(365,610),(385,665),(398,690),(398,600),(402,520),(415,440),(440,370),(450,335),(475,270),(510,190),(550,120),(590,65),(615,42)],[(274,554),(485,554),(499,472),(294,472)])
BLUE=(1015,235,[(505,50),(530,65),(570,120),(610,185),(645,245),(675,300),(688,350),(715,410),(735,480),(747,560),(752,640),(752,720),(765,680),(785,610),(805,568),(820,562),(840,580),(870,640),(905,730),(930,830),(942,930),(945,1050),(938,1150),(925,1205),(908,1222),(890,1210),(850,1140),(790,1030),(725,965),(715,1000),(690,1050),(680,1130),(650,1175),(600,1200),(535,1208),(470,1197),(420,1170),(395,1130),(385,1060),(365,1010),(352,980),(310,1040),(260,1130),(230,1195),(215,1208),(190,1200),(175,1160),(163,1060),(158,960),(163,850),(180,740),(205,650),(230,580),(252,557),(268,570),(285,620),(300,670),(300,600),(305,520),(318,440),(342,370),(345,330),(375,250),(410,180),(450,110),(480,62)],[(1069,554),(1268,554),(1249,472),(1054,472)])
MOVE=(-11,11) # each rocket goes over this far, to the middle of its pad
def area(q,k=4):
    m=Image.new('L',(W*k,H*k));ImageDraw.Draw(m).polygon([(x*k,y*k) for x,y in q],fill=255);return np.array(m.resize((W,H),Image.BOX)).astype(float)/255
F=A.astype(float);M=np.median(F[:20].reshape(-1,3),0);pink=(np.minimum(F[...,0],F[...,2])-F[...,1])/(min(M[0],M[2])-M[1])
cuts=[area([(x0+x/4,y0+y/4) for x,y in q]) for x0,y0,q,_ in (RED,BLUE)];hole=np.zeros((H,W),bool)
for a in cuts:hole|=ni.binary_dilation(a>.05,iterations=3)
ix=ni.distance_transform_edt(hole,return_distances=False,return_indices=True);G=F[ix[0],ix[1]];bg=pink[ix[0],ix[1]]>.5
def soft(P,w,s):return np.dstack([ni.gaussian_filter(P[...,c]*w,s) for c in range(3)])/np.maximum(ni.gaussian_filter(w,s),1e-6)[...,None]
g=np.where((hole&~bg)[...,None],soft(G,(~bg).astype(float),2.2),np.where((hole&bg)[...,None],M,F))
for *_,plate in (RED,BLUE): # the plate goes on, lit as the parts of it that are seen
    p=area(plate)>.5;inside=ni.binary_erosion(area(plate)>.99,iterations=2);seen=(inside&~ni.binary_dilation(hole,iterations=2)&(F.mean(-1)>90)).astype(float);v=None
    for s in (45,20,9,4,2): # from afar to near: each finer look takes over where it sees enough
        n=soft(F,seen,s);k=np.clip(ni.gaussian_filter(seen,s)/.12,0,1)[...,None];v=n if v is None else v*(1-k)+n*k
    k=np.clip(ni.gaussian_filter(ni.binary_dilation(hole,iterations=2).astype(float),1.2)*1.6,0,1)*p;g=g*(1-k[...,None])+v*k[...,None]
yy,xx=np.mgrid[:H,:W] # each rocket's shade on its plate: under the engine and the tips of the fins
for x0,plate,tips in ((398+MOVE[0],RED[3],(304+MOVE[0],484+MOVE[0])),(1149+MOVE[1],BLUE[3],(1069+MOVE[1],1242+MOVE[1]))):
    d=lambda x,y,a,b:np.clip(1.25-np.hypot((xx-x)/a,(yy-y)/b),0,1)
    s=np.maximum.reduce([d(x0,519,50,19)*.95]+[d(x,529,17,11)*.7 for x in tips]);s=ni.gaussian_filter(s,2)*area(plate)
    g=g*(1-.6*s[...,None])+np.array([28,28,52])*.25*s[...,None]
Image.fromarray(g.clip(0,255).astype('uint8')).save('station-in.png')
o=subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'take.py'),'station-in.png','station','purple'],capture_output=True,text=True);print(o.stdout,o.stderr)
X0,Y0,X1,Y1=map(int,o.stdout.split('\n')[0].split()[1:]);K=min(1192/(X1-X0),1000/(Y1-Y0));w,h=round((X1-X0)*K),round((Y1-Y0)*K);at=((1280-w)//2,1057-h)
shutil.copy(OUT+'rocket2d-1.webp',OUT+'station-1.webp');mv=[['bob',38.98,10.76,22.03,282,274]];near=ni.binary_dilation(pink>.8,iterations=5)
for i,a in enumerate(cuts):
    C=F.copy();over=np.clip(np.minimum(C[...,0],C[...,2])-C[...,1]-8,0,None)*near;C[...,0]-=over;C[...,2]-=over
    ys,xs=np.where(a>0);b=(int(xs.min())-2,int(ys.min())-2,int(xs.max())+3,int(ys.max())+3);p=Image.fromarray(np.dstack([C,a*255]).clip(0,255).astype('uint8')).crop(b);p=p.resize((round(p.width*K),round(p.height*K)),Image.LANCZOS)
    p.save(f'{OUT}station-{i+2}.webp',quality=88,method=6);mv.append([('lift','lift2')[i],round((at[0]+(b[0]+MOVE[i]-X0)*K)/12.8,2),round((at[1]+(b[1]-Y0)*K)/11.9,2),round(p.width/12.8,2),p.width,p.height])
print(mv);t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(Image.open(OUT+'station.webp'));z=Image.new('RGB',(2560,2000))
for n,up in enumerate((None,0,.04,.09)): # without them, at rest, and lifted
    u=t.copy()
    if up is not None:
        for k,m in enumerate(mv):u.alpha_composite(Image.open(f'{OUT}station-{k+1}.webp').convert('RGBA'),(round(m[1]*12.8),round(m[2]*11.9-up*m[5]*(k>0))))
    z.paste(u.crop((0,100,1280,1100)),(n%2*1280,n//2*1000))
z.save('t.png')
