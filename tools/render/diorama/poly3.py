# Cut-outs for the other eight boards: a rough outline by hand, made exact by the picture itself (GrabCut within a few pixels of the line)
import numpy as np,cv2
from PIL import Image,ImageDraw
A='/home/user/Toy-Battle/assets/boards/'
def smooth(a,s=1.0):return np.clip((cv2.GaussianBlur(a.astype(np.float32),(0,0),s)-.42)/.5,0,1)
def P(name,src,box,poly,band=6,mirror=None,refine=True):
    im=Image.open(f'full-{src}.png' if src[-1]!='~' else A+src[:-1]+'.webp').convert('RGB').crop(box);w,h=im.size;m=Image.new('L',(w,h));ImageDraw.Draw(m).polygon([tuple(p) for p in poly],fill=1);m=np.array(m)
    if refine:
        k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*band+1,)*2);inn=cv2.erode(m,k,borderValue=1 if mirror is not None else 0);out=cv2.dilate(m,k)
        g=np.where(inn>0,1,np.where(out==0,0,np.where(m>0,3,2))).astype(np.uint8);cv2.grabCut(np.array(im)[...,::-1].copy(),g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK);f=((g==1)|(g==3)).astype(np.uint8)
        f=cv2.morphologyEx(cv2.morphologyEx(f,cv2.MORPH_CLOSE,np.ones((3,3))),cv2.MORPH_OPEN,np.ones((3,3)));n,l,s,_=cv2.connectedComponentsWithStats(f);f=(l==1+np.argmax(s[1:,4])).astype(np.uint8) if n>1 else m
    else:f=m
    a=np.dstack([np.array(im),(smooth(f)*255).astype(np.uint8)])
    if mirror is not None:r=a[:,mirror:];a=np.concatenate([r[:,::-1],r],1)
    Image.fromarray(a).save(name+'.png')
for t,s in(('r','fort2d-r~'),('b','fort2d-b~')):
    P('hq_'+t,s,(630,1240,980,1580),[(62,38),(106,38),(108,52),(233,52),(233,38),(281,38),(283,52),(308,56),(310,120),(306,150),(306,210),(310,215),(310,292),(292,305),(208,305),(205,295),(135,295),(133,305),(48,305),(32,290),(32,215),(38,205),(34,60),(60,54)])
    P('can_'+t,s,(190,900,450,1230),[(56,44),(98,44),(110,38),(130,34),(150,38),(164,44),(210,44),(212,66),(222,70),(222,120),(216,150),(236,170),(236,240),(232,288),(178,290),(172,282),(88,282),(84,290),(34,288),(30,240),(32,130),(40,120),(42,68),(56,64)])
    P('hole_'+t,f'hills2d-{t}~',(560,1220,1080,1610),[(166,82),(190,78),(214,84),(216,96),(250,92),(290,95),(328,103),(330,78),(344,78),(346,88),(398,86),(396,118),(350,120),(385,150),(405,185),(470,190),(505,250),(500,310),(440,345),(320,348),(290,330),(290,374),(206,374),(206,340),(150,345),(60,342),(15,310),(12,250),(40,200),(80,195),(100,150),(165,112)])
    P('tow_'+('b' if t=='r' else 'r'),f'stadium2d-{t}2~',(20,60,290,520),[(114,52),(126,52),(128,70),(208,84),(206,96),(150,110),(130,110),(130,122),(180,140),(226,170),(222,205),(228,212),(228,390),(210,432),(120,436),(84,408),(62,280),(54,215),(36,190),(50,165),(112,122)])
    a=np.array(Image.open(A+f'attic2d-crypt-{t}n.webp').convert('RGBA').crop((0,0,300,300)))
    if t=='b':x=np.arange(300)[None]*np.ones((300,1));y=x.T;q=(y>140)&((x<62)|(x>255))&(a[...,2].astype(int)>a[...,0].astype(int)+45);q=cv2.dilate(q.astype(np.uint8),np.ones((7,7)))>0;a[q,3]=0 # without the banners cut in half
    Image.fromarray(a).save(f'crypt_{t}.png')
    n='tow_'+('b' if t=='r' else 'r')+'.png';a=np.array(Image.open(n));k=Image.new('L',(a.shape[1]*4,a.shape[0]*4));ImageDraw.Draw(k).polygon([(x*4,y*4) for x,y in((0,0),(270,0),(270,205),(229,208),(219,222),(219,240),(204,350),(201,390),(188,400),(165,406),(140,405),(112,398),(92,386),(52,222),(30,205),(0,205))],fill=255) # only the tower's own round wall
    a[...,3]=np.minimum(a[...,3],np.array(k.resize((a.shape[1],a.shape[0]),Image.LANCZOS)));Image.fromarray(a).save(n)
    for a,b in(('ship',f'rocket2d-w-ship-near-{t}'),('pyr',f'lava2d-w-near-{t}'),('sand',f'trenches2d-w-near-{t}'),('plane',f'trenches2d-w-front-{t}')):Image.open(A+b+'.webp').convert('RGBA').save(f'{a}_{t}.png')
P('oak','hills2d',(1120,120,1600,740),[(20,230),(45,180),(75,150),(110,100),(170,85),(250,60),(310,42),(370,48),(430,75),(462,130),(470,200),(468,290),(440,340),(420,390),(380,420),(355,455),(362,560),(280,560),(300,500),(290,440),(240,370),(160,340),(60,320),(30,280)],8)
P('bush','hills2d',(730,2230,880,2360),[(22,45),(30,25),(48,10),(65,22),(82,0),(98,8),(115,28),(125,45),(122,65),(95,76),(60,80),(30,72)],5)
P('hay','hills2d',(16,2224,224,2432),[(10,55),(30,40),(100,15),(135,30),(150,75),(180,90),(190,150),(170,175),(90,192),(70,188),(20,185),(15,130)],6)
P('barrel','hills2d',(1216,2240,1344,2384),[(35,18),(55,12),(85,12),(107,25),(112,60),(110,100),(95,125),(60,130),(33,115),(25,75),(28,40)],5)
P('tree_','fort2d',(0,80,200,400),[(18,70),(60,66),(80,72),(92,95),(110,115),(118,130),(130,150),(152,170),(156,200),(148,235),(130,262),(100,282),(80,286),(78,312),(18,312)],5,mirror=54)
P('boulder','fort2d',(80,320,200,420),[(28,48),(45,30),(85,22),(95,55),(90,85),(45,95),(22,70)],5)
P('pine_','attic2d',(0,600,180,900),[(0,0),(54,4),(66,30),(85,60),(98,80),(118,108),(115,120),(130,150),(125,180),(108,185),(85,198),(0,198)],5,mirror=54)
P('pump','attic2d',(150,1610,380,1830),[(28,85),(45,62),(80,55),(120,48),(155,56),(185,70),(205,100),(205,140),(190,170),(160,190),(110,200),(70,190),(40,170),(25,130)],5)
P('grave','attic2d',(600,720,700,880),[(28,48),(45,36),(65,36),(76,50),(86,58),(88,115),(15,117),(14,60)],4)
P('dome','rocket2d',(0,430,280,880),[(8,130),(30,118),(24,38),(36,36),(48,115),(80,125),(82,170),(102,175),(102,76),(112,76),(112,140),(132,150),(134,100),(142,100),(148,185),(190,225),(228,280),(258,320),(256,350),(262,370),(240,405),(170,430),(60,432),(6,400),(4,280),(24,230)],5)
P('dish','rocket2d',(1430,1590,1600,1950),[(40,110),(70,98),(105,120),(150,160),(168,200),(169,245),(150,248),(112,238),(115,280),(145,300),(145,342),(50,345),(45,268),(68,250),(70,215),(48,175)],5)
P('brolly','pool2d',(160,340,440,740),[(26,115),(40,80),(80,50),(135,38),(200,55),(245,85),(258,120),(250,155),(235,165),(200,195),(175,205),(205,235),(255,300),(245,335),(180,352),(170,365),(150,360),(75,240),(70,195),(38,170)],6)
P('skull','lava2d',(870,1340,980,1460),[(0,0),(1,0),(1,1)],1,refine=False)
# hoops: gold rings on poles, from their shapes
for t in 'rb':
    im=Image.open(A+f'stadium2d-{t}2.webp').convert('RGB').crop((640,1220,992,1588));Z=4;m=Image.new('L',(im.width*Z,im.height*Z));d=ImageDraw.Draw(m)
    for x,y,r0 in((83.5,106,135),(164.5,59,88),(248,106,135)):
        E=lambda x,y,a,b,f:d.ellipse([(x-a)*Z,(y-b)*Z,(x+a)*Z,(y+b)*Z],fill=f)
        d.rectangle([(x-8.5)*Z,r0*Z,(x+8.5)*Z,215*Z],fill=255);E(x,217,16,11,255);E(x,y,38.5,30.5,255);E(x,y,25,19,0)
    a=np.dstack([np.array(im),np.array(m.resize(im.size,Image.LANCZOS))]);Image.fromarray(a).save(f'hoops_{t}.png')
def cell(name,src,x,y,w,h):Image.open(A+src+'.webp').convert('RGBA').crop((x,y,x+w,y+h)).save(name+'.png')
cell('raft_r','pool2d-w-rafts',938,70,278,255);cell('raft_b','pool2d-w-rafts',938,430,278,255);cell('leafA','pool2d-float',4,3,308,262);cell('leafB','pool2d-float',3,290,295,247);cell('ball','pool2d-float',532,784,110,108);cell('sub','pool2d-w-submarine',0,0,460,319)
cell('jun1','lava2d-palms',248,6,228,162);cell('jun2','lava2d-palms',9,9,222,156);cell('jun3','lava2d-palms',584,895,225,156);cell('lrock1','lava2d-w-boulders',242,20,236,195);cell('lrock2','lava2d-w-boulders',483,20,236,200);cell('erupt','lava2d-w-erupt',391*3,0,391,464)
for i,n in enumerate(('rid1','rid2','rid3','rid4')):cell(n,'stadium2d-riders4',i*240,0,240,240)
cell('post','trenches2d-w-deck',0,0,420,420);cell('moon','rocket2d-w-turn',0,0,208,208);cell('hand','attic2d-hand',0,0,366,655)
for i,(x,y,w,h) in enumerate(((267,349,113,112),(10,347,106,109),(653,211,120,105))):cell(f'agave{i}','trenches2d-plants',x,y,w,h)
import glob
N='hq_r hq_b can_r hole_r hole_b tow_r tow_b crypt_r crypt_b ship_r pyr_r sand_b plane_r plane_b oak bush hay barrel tree_ boulder pine_ pump grave dome dish brolly hoops_r hoops_b raft_r leafA leafB sub jun1 jun2 lrock1 lrock2 erupt rid1 post moon hand agave0 agave1 agave2'.split()
s=Image.new('RGB',(2000,1200),(200,60,170));d=ImageDraw.Draw(s)
for i,n in enumerate(N):
    t=Image.open(n+'.png');t.thumbnail((195,195));s.paste(t,(i%10*200,i//10*230),t);d.text((i%10*200,i//10*230+200),n)
s.save('sheet3.png')
