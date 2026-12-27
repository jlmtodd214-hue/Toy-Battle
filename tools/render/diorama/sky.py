# The City of Clouds' home screen model from the player's own picture, which lies on flat green (its lilac would go with pink).
# Its light comes out apart, brighter, to pulse: the crystal's and its temple's (-1), the castle doors' (-2).
# python3 sky.py <picture>   → assets/home/sky.webp, -1, -2
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
OUT='/home/user/Toy-Battle/assets/home/';A=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float);R,G,B=A[...,0],A[...,1],A[...,2];H,W=R.shape;M=np.median(A[:20].reshape(-1,3),0)
key=np.clip((G-np.maximum(R,B))/(M[1]-max(M[0],M[2])),0,1);lb,n=ni.label(key>.8);sz=ni.sum(key>.8,lb,range(n+1));sz[0]=0;bg=sz[lb]>3
leaf=ni.binary_opening((key>.12)&(key<.7)&~ni.binary_dilation(bg,iterations=4),iterations=2);near=ni.binary_dilation(bg,iterations=4)&~ni.binary_dilation(leaf,iterations=4)
rim=ni.binary_dilation(bg,iterations=2) # beside leaves only the very rim is looked at: they are green themselves
k=np.where(near&(key>.04),key,0);k=np.where(rim&~near&(key>.55),key,k);k=np.where(bg,1,k)
a=np.clip((1-k-.12)/.8,0,1);lb,n=ni.label(a>.3);sz=ni.sum(a>.3,lb,range(n+1));sz[0]=0;a*=ni.binary_dilation(sz[lb]>200,iterations=2)
q=1-k[...,None];C=np.clip((A-(1-q)*M)/np.maximum(q,.15),0,255);C[...,1]=np.where(near,np.minimum(C[...,1],np.maximum(C[...,0],C[...,2])),C[...,1])
ys,xs=np.where(a>.3);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1;K=min(1192/(x1-x0),1000/(y1-y0));w,h=round((x1-x0)*K),round((y1-y0)*K);at=((1280-w)//2,1057-h);print('picture',x0,y0,x1,y1)
def put(P,up=0): # up = this much more of the picture above, for the glow over the crystal's tip
    o=Image.new('RGBA',(1280,1190));o.paste(Image.fromarray(P.clip(0,255).astype('uint8')).crop((x0,y0-up,x1,y1)).resize((w,h+round(up*K)),Image.LANCZOS),(at[0],at[1]-round(up*K)));return o
base=put(np.dstack([C,a*255]));base.save(OUT+'sky.webp',quality=86,method=6);z=np.array(base).astype(int);print('green left',int(((z[...,3]>60)&(z[...,1]-np.maximum(z[...,0],z[...,2])>110)).sum()))
def poly(q):m=Image.new('L',(W*4,H*4));ImageDraw.Draw(m).polygon([(x*4,y*4) for x,y in q],fill=255);return np.array(m.resize((W,H),Image.BOX))/255
def box(*b):m=np.zeros((H,W));m[b[1]:b[3],b[0]:b[2]]=1;return m
gem=poly([(768,23),(811,94),(796,140),(790,152),(747,152),(741,140),(726,97)]);gate=poly([(747,312),(747,235),(756,218),(768,210),(781,218),(793,235),(793,312)])*np.clip((R+B-330)/90,0,1)
hot=np.clip((R-225)/20,0,1)*np.clip((G-165)/40,0,1)*np.clip((R-B-50)/50,0,1)*(box(284,528,336,594)+box(1206,528,1258,594))
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(base);u=t.copy();mv=[]
for i,(m,near_,far,tint) in enumerate(((gem*.8+gate,7,20,(205,150,255)),(hot,5,18,(255,196,80)))):
    halo=np.clip(ni.gaussian_filter(m,near_)*.55+ni.gaussian_filter(m,far)*.6,0,1);core=ni.gaussian_filter(m,1)*.75;al=np.clip(core+halo*(1-core),0,1)
    L=A+(255-A)*.6;s=np.clip(core/np.maximum(al,1e-3),0,1)[...,None];al=al*np.clip(np.arange(H)[:,None]/14,0,1);P=put(np.dstack([L*s+np.array(tint)*(1-s),al*255]),0 if i else y0)
    if i:z=np.array(P);z[...,3]=z[...,3]*(np.array(base)[...,3]/255.);P=Image.fromarray(z)
    b=P.getchannel('A').point(lambda v:255*(v>4)).getbbox();P=P.crop(b);P.save(f'{OUT}sky-{i+1}.webp',quality=76,method=6);mv.append([('ember','ember2')[i],round(b[0]/12.8,2),round(b[1]/11.9,2),round(P.width/12.8,2),P.width,P.height])
    P=P.copy();P.putalpha(P.getchannel('A').point(lambda v:int(v*.7)));u.alpha_composite(P,b[:2])
print(mv);z=Image.new('RGB',(2560,1000));z.paste(t.crop((0,150,1280,1150)),(0,0));z.paste(u.crop((0,150,1280,1150)),(1280,0));z.save('t.png')
