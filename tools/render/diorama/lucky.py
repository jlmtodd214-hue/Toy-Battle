"""Random's home screen model, out of the player's own map pictures: python3 tools/render/diorama/lucky.py [preview dir]
lucky.webp, lucky-1, lucky-2  three boards of four lands each (they take turns, css .turn2 .turn3), lucky-3 the coin, lucky-4 the "?".
Prints the lines for js/models.js. Every picture is 1280 x 1190 like the other models."""
import sys,io,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy import ndimage as ni
from fontTools.ttLib import TTFont
H='assets/home/';W,HT=1280,1190;X,Y=640,735;Z=4
op=lambda n:Image.open(f'{H}{n}.webp').convert('RGBA')
def add(i,n,l,t,w,dy=0): p=op(n);w=round(w*12.8);p=p.resize((w,round(w*p.height/p.width)),Image.LANCZOS);i.alpha_composite(p,(round(l*12.8),round(t*11.9)+dy));return i
def land(n):
    i=op(n)
    if n=='lagoon': add(add(i,'lagoon-1',13.87,33.01,23.59),'lagoon-2',64.4,32.22,22.66)
    if n=='station': add(add(i,'station-2',17.66,38.31,13.91),'station-3',69.71,38.52,13.44)
    if n=='lido': add(i,'lido-2',63.26,51.96,16.33,64) # the blue boat, wholly in the front half
    if n=='noel': # no strings of lights and no sliver of a tree ending in the air
        a=np.array(i);yy,xx=np.mgrid[0:HT,0:W];a[...,3]=a[...,3]*np.where((yy<450)&(xx<700),np.clip((596-xx)/22,0,1),1);i=Image.fromarray(a)
    return i
# what stands in a front quarter but reaches over the line: outlines above y = 735
STAND={'lagoon':[[(51,735),(60,700),(54,703),(62,688),(84,676),(108,672),(75,664),(82,652),(100,648),(122,654),(134,666),(138,652),(150,642),(170,644),(177,650),(160,664),(156,672),(185,668),(203,678),(211,697),(196,692),(200,712),(206,716),(214,708),(232,708),(240,716),(252,714),(253,728),(262,735)]],
 'jungle':[[(1010,735),(1012,722),(1036,713),(1050,716),(1043,702),(1056,695),(1069,697),(1076,706),(1073,716),(1100,709),(1116,718),(1126,712),(1112,700),(1100,705),(1088,699),(1096,684),(1120,675),(1139,677),(1138,664),(1150,657),(1164,660),(1175,672),(1177,686),(1196,678),(1214,682),(1230,703),(1206,703),(1226,716),(1236,735)]],
 'pitch':[[(74,735),(118,682),(124,676),(122,633),(119,629),(124,624),(129,629),(129,636),(150,634),(166,646),(189,648),(168,659),(150,656),(131,656),(133,675),(140,682),(204,731),(204,735)]],
 'noel':[[(80,735),(86,724),(97,703),(90,692),(111,672),(107,660),(122,634),(142,663),(150,680),(162,693),(160,704),(175,722),(178,735)],[(326,735),(328,724),(336,720),(355,722),(368,730),(371,735)]]}
RINGS=[((274,621),(11,29),(279,651,289,735)),((298.5,648),(8.5,26),(302.5,675,308,735)),((261,692),(10.5,31),(264,723,266,735))]
# what stands on the line between the two back lands: its other half
HALF={'crypts':(588,684,340,512),'sands':(560,720,360,478)}
def standing(n,i):
    m=Image.new('L',(W*Z,Y*Z));d=ImageDraw.Draw(m)
    for p in STAND.get(n,[]): d.polygon([(x*Z,y*Z) for x,y in p],fill=255)
    if n=='pitch':
        for (cx,cy),(a,b),(x1,y1,x2,y2) in RINGS:
            t=np.linspace(0,2*np.pi,90);d.line([((cx+a*np.cos(q)+.07*b*np.sin(q))*Z,(cy+b*np.sin(q))*Z) for q in t],fill=255,width=int(6.4*Z),joint='curve');d.line((x1*Z,y1*Z,x2*Z,y2*Z),fill=255,width=int(6.5*Z))
    m=m.resize((W,Y),Image.LANCZOS);o=i.crop((0,0,W,Y));a=np.array(o);a[...,3]=a[...,3]*(np.array(m)/255.);return Image.fromarray(a)
def bar(m,box,up): # a raised golden edge between two lands; only where there is land
    x0,y0,x1,y1=box;a=np.zeros((HT,W,4));yy,xx=np.mgrid[0:HT,0:W];t=(xx-x0)/(x1-x0) if up else (yy-y0)/(y1-y0);r=(xx>=x0)&(xx<x1)&(yy>=y0)&(yy<y1)
    g=np.where(t<.22,1.,np.where(t<.68,.55,0.))[...,None];c=np.array((255,240,170))*np.clip(g*2-1,0,1)+np.array((255,205,84))*(1-abs(g*2-1))+np.array((176,104,22))*np.clip(1-g*2,0,1)
    a[...,:3]=c;a[...,3]=r*np.array(m)[...,3];return Image.fromarray(a.astype('uint8'))
def board(bl,br,fl,fr):
    m=Image.new('RGBA',(W,HT))
    for n,b in ((bl,(0,0,X,Y)),(br,(X,0,W,Y)),(fl,(0,Y,X,HT)),(fr,(X,Y,W,HT))): m.paste(land(n).crop(b),b[:2])
    a=np.array(m).astype(float) # a soft shade under the edges, so that the lands sit a little below them
    yy,xx=np.mgrid[0:HT,0:W];sh=np.maximum(np.exp(-np.clip(yy-Y-5,0,99)/7)*(yy>Y),np.exp(-np.clip(xx-X-5,0,99)/6)*(xx>X)*(yy>470));a[...,:3]*=(1-.3*sh)[...,None];m=a.astype('uint8')
    raw=np.array(land(fl).crop((0,0,X,HT))),np.array(land(fr).crop((X,0,W,HT)))
    for n,q,x in ((fl,raw[0],0),(fr,raw[1],X)): # no shade on what stands there
        if n in STAND: s=ni.gaussian_filter1d((np.array(standing(n,land(n)))[Y-2,x:x+q.shape[1],3]>128).astype(float),3)[None,:,None];s=s*np.clip((Y+60-np.arange(Y,Y+60))/20,0,1)[:,None,None];m[Y:Y+60,x:x+q.shape[1]]=(m[Y:Y+60,x:x+q.shape[1]]*(1-s)+q[Y:Y+60]*s).astype('uint8')
    al=m[...,3]>200;b0,b1=np.where(al[Y-4])[0][[0,-1]];f0,f1=np.where(al[Y+4])[0][[0,-1]] # a back corner that sticks out gets round
    for y in range(Y-46,Y):
        e=1-np.sqrt(max(0,1-((y-(Y-46))/46)**2));x=np.arange(W);k=np.ones(W)
        if f0>b0: k*=np.clip(x-(b0+(f0-b0)*e)+.5,0,1)
        if f1<b1: k*=np.clip((b1+(f1-b1)*e)-x+.5,0,1)
        if e>0: m[y,:,3]=m[y,:,3]*k
    m=Image.fromarray(m)
    top=next(y for y in range(200,Y) if np.array(m)[y:y+60,X-14:X+14,3].min()>250)
    ends=np.where(np.array(m)[Y-3:Y+4,:,3].min(0)>200)[0];m.alpha_composite(bar(m,(X-5,top,X+6,HT),1));m.alpha_composite(bar(m,(ends[0],Y-5,ends[-1]+1,Y+7),0))
    for n,o,x in ((bl,br,1),(br,bl,0)):
        if n in HALF: x0,x1,y0,y1=HALF[n];x0,x1=(X,x1) if x else (x0,X);p=np.array(land(n).crop((x0,y0,x1,y1)));p[...,3]=p[...,3]*(ni.gaussian_filter((p[...,1]>p[...,0]*1.02).astype(float),.7) if n=='sands' else 1);p=Image.fromarray(p);m.alpha_composite(p,(x0,y0))
    for n,b in ((fl,(0,0,X,Y)),(fr,(X,0,W,Y))): m.alpha_composite(standing(n,land(n)).crop(b),b[:2])
    for n,b in ((fl,(0,Y,X-6,Y+8)),(fr,(X+7,Y,W,Y+8))): # and in front of the edge
        if n in STAND:
            s=np.array(standing(n,land(n)))[Y-2,:,3];f=np.array(land(n).crop((0,Y,W,Y+8)));f[...,3]=f[...,3]*(s/255.);m.alpha_composite(Image.fromarray(f).crop((b[0],0,b[2],8)),(b[0],Y))
    return m
SETS=[('noel','castle','lagoon','jungle'),('crypts','station','pitch','lido'),('sands','shire','noel','sky')]
B=[board(*s) for s in SETS]
for k,b in enumerate(B): b.save(f'{H}lucky{f"-{k}" if k else ""}.webp',quality=86,method=6)
# the coin
s=Z;w,h=300,240;c=Image.new('RGBA',(w*s,h*s));d=ImageDraw.Draw(c);E=lambda cx,cy,a,b,f:d.ellipse(((cx-a)*s,(cy-b)*s,(cx+a)*s,(cy+b)*s),fill=f)
E(157,132,130,86,(20,8,30,120));c=c.filter(ImageFilter.GaussianBlur(9*s));d=ImageDraw.Draw(c)
for j in range(30*s): q=j/(30*s);d.ellipse(((150-122)*s,(128-78)*s-j,(150+122)*s,(128+78)*s-j),fill=tuple(int(u+(v-u)*q) for u,v in zip((150,84,16),(226,152,40)))+(255,))
E(150,98,122,78,(255,226,128,255));E(150,98,113,71,(214,140,34,255));E(150,99,108,67,(255,206,84,255));E(150,99,95,58,(146,24,30,255));E(150,102,93,55,(214,54,48,255))
c=c.resize((w,h),Image.LANCZOS);c.save(H+'lucky-3.webp',quality=90,method=6)
# the "?" in the game's own letters
b=io.BytesIO();f=TTFont('assets/fonts/lilita-one-latin-400-normal.woff2');f.flavor=None;f.save(b);b.seek(0);F=ImageFont.truetype(b,330*3);qw,qh=300,400;s=3
def ink(dx,dy,st): i=Image.new('L',(qw*s,qh*s));ImageDraw.Draw(i).text((qw*s/2+dx,qh*s/2+dy),'?',font=F,fill=255,anchor='mm',stroke_width=st);return np.array(i)/255.
o=np.zeros((qh*s,qw*s,4))
def lay(rgb,a): o[...,:3]=np.array(rgb)*a[...,None]+o[...,:3]*(1-a[...,None]);o[...,3]=a+o[...,3]*(1-a)
for j in range(22*s,-1,-s//2 or -1): lay((104-j*.5,44-j*.2,6),ink(j*.45,j*.75,11*s))
lay((255,244,196),ink(0,0,8*s));g=np.linspace(0,1,qh*s)[:,None,None];lay(np.array((255,226,110))*(1-g)+np.array((252,164,30))*g,ink(0,0,0))
sh=np.clip(ink(0,0,-0)-ni.shift(ink(0,0,0),(5*s,4*s)),0,1);lay((255,250,214),sh*.55)
q=Image.fromarray(np.dstack([o[...,:3]/np.maximum(o[...,3:],1e-3),o[...,3]*255]).clip(0,255).astype('uint8')).resize((qw,qh),Image.LANCZOS);bb=q.getbbox();q=q.crop(bb);q.save(H+'lucky-4.webp',quality=92,method=6)
cx,cy=490,Y-112;qx,qy=round(640-q.width/2+3),round(Y-2-q.height)
P=lambda x,y,i:f"{x/12.8:.2f}, {y/11.9:.2f}, {i.width/12.8:.2f}, {i.width}, {i.height}"
print(f"  random: [['turn2', 0, 0, 100, 1280, 1190], ['turn3', 0, 0, 100, 1280, 1190], ['still', {P(cx,cy,c)}], ['bob', {P(qx,qy,q)}]],")
if len(sys.argv)>1:
    o=Image.new('RGB',(1290*2,900*2),(60,70,130))
    for k,b in enumerate(B): b=b.copy();b.alpha_composite(c,(cx,cy));b.alpha_composite(q,(qx,qy));b=b.crop((0,190,1280,1085));o.paste(b,(k%2*1290,k//2*900),b)
    o.save(sys.argv[1]+'/lucky.png')
