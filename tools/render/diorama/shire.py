# The Shire's home screen model from the player's own picture, which lies on flat pink. The four lanterns' light comes
# out apart, brighter, to flicker (-1).
# python3 shire.py <picture>   → assets/home/shire.webp, -1
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ni
OUT='/home/user/Toy-Battle/assets/home/';A=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float);R,G,B=A[...,0],A[...,1],A[...,2];H,W=R.shape;M=np.median(A[:20].reshape(-1,3),0)
key=np.clip((np.minimum(R,B)-G)/(min(M[0],M[2])-M[1]),0,1);lb,n=ni.label(key>.8);sz=ni.sum(key>.8,lb,range(n+1));sz[0]=0;bg=sz[lb]>3
yy,xx=np.mgrid[:H,:W];box=lambda x0,x1,y:(xx>x0)&(xx<x1)&(yy<y);tree=(yy<238)|box(300,480,280)|box(1040,1260,280)|box(322,395,345)|box(1140,1262,345) # nothing here is pink itself
bg|=tree&(key>.45)
# flowers are pink and purple themselves: beside them only the very rim is looked at
bloom=(ni.uniform_filter(((key>.1)&~ni.binary_dilation(bg,iterations=3)).astype(float),15)>.12)&~tree
near=(ni.binary_dilation(bg,iterations=5)&~bloom)|(tree&(key>.03));rim=ni.binary_dilation(bg,iterations=2)
k=np.where(near&(key>.03),key,0);k=np.where(rim&~near,np.clip((key-.35)/.5,0,1),k);k=np.where(bg,1,k)
a=np.clip((1-k-.12)/.8,0,1);lb,n=ni.label(a>.3);sz=ni.sum(a>.3,lb,range(n+1));sz[0]=0;a*=ni.binary_dilation(sz[lb]>200,iterations=2)
q=1-k[...,None];C=np.clip((A-(1-q)*M)/np.maximum(q,.2),0,255);sp=np.where(near,np.maximum(np.minimum(C[...,0],C[...,2])-C[...,1],0),0);C[...,0]-=sp;C[...,2]-=sp
ys,xs=np.where(a>.3);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1;K=min(1192/(x1-x0),1000/(y1-y0));w,h=round((x1-x0)*K),round((y1-y0)*K);at=((1280-w)//2,1057-h);print('picture',x0,y0,x1,y1,'on canvas',at,w,h)
def put(P):o=Image.new('RGBA',(1280,1190));o.paste(Image.fromarray(P.clip(0,255).astype('uint8')).crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS),at);return o
base=put(np.dstack([C,a*255]));base.save(OUT+'shire.webp',quality=86,method=6);z=np.array(base).astype(int);print('pink left',int(((z[...,3]>60)&(np.minimum(z[...,0],z[...,2])-z[...,1]>130)).sum()))
lamp=np.zeros((H,W))
for x,y in ((319,481),(474,443),(1069,444),(1224,482)):lamp=np.maximum(lamp,((abs(xx-x)<17)&(abs(yy-y)<20)).astype(float))
hot=np.clip((R-215)/25,0,1)*np.clip((G-140)/50,0,1)*np.clip((R-B-40)/50,0,1)*lamp;halo=np.clip(ni.gaussian_filter(hot,6)*.7+ni.gaussian_filter(hot,20)*1.5,0,1);core=ni.gaussian_filter(hot,1)*.75;al=np.clip(core+halo*(1-core),0,1)*a
s=np.clip(core/np.maximum(al,1e-3),0,1)[...,None];P=put(np.dstack([(A+(255-A)*.6)*s+np.array((255,190,80))*(1-s),al*255]))
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(base);u=t.copy();mv=[]
b=P.getchannel('A').point(lambda v:255*(v>4)).getbbox();P=P.crop(b);P.save(OUT+'shire-1.webp',quality=76,method=6);mv.append(['ember2',round(b[0]/12.8,2),round(b[1]/11.9,2),round(P.width/12.8,2),P.width,P.height])
P=P.copy();P.putalpha(P.getchannel('A').point(lambda v:int(v*.7)));u.alpha_composite(P,b[:2])
print(mv);z=Image.new('RGB',(2560,1000));z.paste(t.crop((0,120,1280,1120)),(0,0));z.paste(u.crop((0,120,1280,1120)),(1280,0));z.save('t.png');t.save('base.png')
