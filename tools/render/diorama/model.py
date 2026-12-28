# A home screen model from the player's own picture, which lies on flat pink. What flies over the map comes out as pieces of
# its own (-1, -2 from the left), wherever they are, as long as they don't touch it.
# python3 model.py <picture> <name> [glow] [fly=<size of the flyers>] [top=<y of the highest one>] [size=<1 fills the width>]   → assets/home/<name>.webp …
# (clear=x0,y0,x1,y1: a smudge of haze to take away)
# glow: the lit windows, lamps and star as one more piece, to twinkle. Prints the line for js/models.js.
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ni
src,name=sys.argv[1:3];opt=dict(v.split('=') for v in sys.argv[3:] if '=' in v);OUT='/home/user/Toy-Battle/assets/home/';LUM=np.array((.299,.587,.114))
A=np.array(Image.open(src).convert('RGB')).astype(float);H,W=A.shape[:2];M=np.median(A[:12].reshape(-1,3),0);R,G,B=A[...,0],A[...,1],A[...,2];yy,xx=np.mgrid[:H,:W]
key=np.clip((np.minimum(R,B)-G)/(min(M[0],M[2])-M[1]),0,1);bg=key>.82;lb,n=ni.label(bg);sz=ni.sum(bg,lb,range(n+1));sz[0]=0;bg=sz[lb]>12
tint=ni.binary_dilation((key>.2)&(np.minimum(R,B)>G*1.25),iterations=3) # smoke, snow dust and lamplight over the pink, and pink in small gaps
near=ni.binary_dilation(bg,iterations=6)|tint;k=np.where(near,key,0);k=np.where(ni.binary_dilation(bg,iterations=2)|tint,k,np.where(k<.12,0,k))
a=np.clip((1-k-.10)/.78,0,1);q=np.maximum(1-k,.2)[...,None];C=np.clip((A-(1-q)*M)/q,0,255)
sp=np.where(near,np.maximum(np.minimum(C[...,0],C[...,2])-C[...,1]-4,0),0);C[...,0]-=sp;C[...,2]-=sp
m=(np.clip((sp-6)/14,0,1)*np.clip((C@LUM-110)/50,0,1)*tint)[...,None];Y=(C@LUM)[...,None];C=C*(1-m)+np.clip(Y*np.array((1.0,1.0,1.03))+18,0,255)*m # that haze is white again
# the outermost pixels take their colour from just inside, so no pink is left in them
ins=(a>.97)&~ni.binary_dilation(bg,iterations=2);i=ni.distance_transform_edt(~ins,return_distances=False,return_indices=True);rim=near&~ins&~(tint&(k>.3)&(A@LUM>125))&(np.hypot(i[0]-yy,i[1]-xx)<7);C=np.where(rim[...,None],C*.25+C[i[0],i[1]]*.75,C)
if 'clear' in opt: # a smudge of haze that is left: clear=x0,y0,x1,y1
    e=[int(v) for v in opt['clear'].split(',')];a*=~(ni.binary_dilation((key>.2),iterations=2)&(xx>=e[0])&(yy>=e[1])&(xx<e[2])&(yy<e[3]))
lb,n=ni.label(ni.binary_dilation(a>.35,iterations=3));sz=ni.sum(a>.35,lb,range(n+1));sz[0]=0;big=int(np.argmax(sz));fly=sorted((j for j in range(1,n+1) if j!=big and sz[j]>2500),key=lambda j:np.nonzero(lb==j)[1].min());print('pieces',[int(v) for v in sorted(sz)[-5:]])
base=a*(lb==big);ys,xs=np.where(base>.3);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1;K=min(1192/(x1-x0),1000/(y1-y0))*float(opt.get('size',1));print('map',x0,y0,x1,y1,'K',round(K,3))
def small(C,a,box,k): # shrunk with its colour weighed by what is solid
    p=np.dstack([C*(a[...,None]>0),a*255]).clip(0,255).astype('uint8');p=Image.fromarray(p).crop(box).convert('RGBa');return p.resize((round(p.width*k),round(p.height*k)),Image.LANCZOS).convert('RGBA')
w,h=round((x1-x0)*K),round((y1-y0)*K);at=((1280-w)//2,1057-h);full=Image.new('RGBA',(1280,1190));full.paste(small(C,base,(x0,y0,x1,y1),K),at);full.save(OUT+name+'.webp',quality=88,method=6)
z=np.array(full).astype(int);print('pink left',int(((z[...,3]>60)&(np.minimum(z[...,0],z[...,2])-z[...,1]>60)).sum()));t=full.copy();mv=[];no=0
def put(p,x,y,how,al=1.,quality=88):
    global no
    no+=1;p.save(f'{OUT}{name}-{no}.webp',quality=quality,method=6);mv.append([how,round(x/12.8,2),round(y/11.9,2),round(p.width/12.8,2),p.width,p.height])
    if al<1:p=p.copy();p.putalpha(p.getchannel('A').point(lambda v:int(v*al)))
    t.alpha_composite(p,(x,y))
f=float(opt.get('fly',1));P=[]
for j in fly:
    m=ni.binary_dilation(lb==j,iterations=12)&(lb!=big);s=ni.find_objects(m.astype(int))[0];b=(s[1].start,s[0].start,s[1].stop,s[0].stop);p=small(C,a*m*np.clip((a-.06)/.12,0,1),b,K*f)
    P.append((p,round(at[0]+((b[0]+b[2])/2-x0)*K-p.width/2),round(at[1]+((b[1]+b[3])/2-y0)*K-p.height/2)))
up=int(opt['top'])-min(y for _,_,y in P) if 'top' in opt and P else 0
for i,(p,x,y) in enumerate(P):put(p,x,y+up,('glide','glide2')[i%2])
if 'glow' in sys.argv:
    hot=np.clip((R-225)/20,0,1)*np.clip((G-150)/40,0,1)*np.clip((R-B-70)/40,0,1)*(base>.6);hot=ni.binary_opening(hot>.4,iterations=1)*hot;halo=np.clip(ni.gaussian_filter(hot,4)*.6+ni.gaussian_filter(hot,13)*.9,0,1);core=ni.gaussian_filter(hot,.8)*.6;al=np.clip(core+halo*(1-core),0,1)*base
    s=np.clip(core/np.maximum(al,1e-3),0,1)[...,None];g=Image.new('RGBA',(1280,1190));g.paste(small((A+(255-A)*.5)*s+np.array((255,196,90))*(1-s),al,(x0,y0,x1,y1),K),at);b=g.getchannel('A').point(lambda v:255*(v>5)).getbbox();put(g.crop(b),b[0],b[1],'ember2',.7,74)
print(str(mv).replace('"',"'"))
if 'out' in opt:u=Image.new('RGBA',t.size,(30,40,110,255));u.alpha_composite(t);u.convert('RGB').save(opt['out'])
