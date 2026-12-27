# The little islands that float over the City of Clouds, from the player's own sheet of four on flat green.
# python3 isles.py <picture>   → assets/home/sky-3.webp … (run sky.py first: this shows them all together in t.png)
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ni
OUT='/home/user/Toy-Battle/assets/home/';A=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float);R,G,B=A[...,0],A[...,1],A[...,2];M=np.median(A[:20].reshape(-1,3),0)
key=np.clip((G-np.maximum(R,B))/(M[1]-max(M[0],M[2])),0,1);lb,n=ni.label(key>.8);sz=ni.sum(key>.8,lb,range(n+1));sz[0]=0;bg=sz[lb]>3
leafy=ni.uniform_filter(((R<G)&(B<R+25)&(key>.12)&~bg&~ni.binary_dilation(bg,iterations=2)).astype(float),13)>.25 # by leaves and grass, green themselves, only the very rim is looked at
near=ni.binary_dilation(bg,iterations=6)&~leafy;rim=ni.binary_dilation(bg,iterations=2)
k=np.where(near&(key>.03),key,0);k=np.where(rim&~near,np.clip((key-.42)/.45,0,1),k);k=np.where(bg,1,k);a=np.clip((1-k-.12)/.8,0,1)
q=1-k[...,None];C=np.clip((A-(1-q)*M)/np.maximum(q,.2),0,255);C[...,1]=np.where(near,np.minimum(C[...,1],np.maximum(C[...,0],C[...,2])),C[...,1])
P=Image.fromarray(np.dstack([C,a*255]).clip(0,255).astype('uint8'));lb,n=ni.label(ni.binary_dilation(a>.3,iterations=2));sz=ni.sum(a>.3,lb,range(n+1));ob=ni.find_objects(lb)
big=sorted([i for i in range(1,n+1) if sz[i]>20000],key=lambda i:(ob[i-1][0].start>600,ob[i-1][1].start));print([(ob[i-1][1].start,ob[i-1][0].start,ob[i-1][1].stop,ob[i-1][0].stop) for i in big])
# which (0 temple, 1 watchtower, 2 clearing, 3 grove), how it moves, and where on the canvas: left, top, width
SET=[(3,'bob',70,200,215),(1,'bob2',955,150,235),(0,'bob3',300,70,190)]
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(Image.open(OUT+'sky.webp').convert('RGBA'));mv=[]
for j,(w,how,x,y,wide) in enumerate(SET):
    i=big[w];s=ob[i-1];p=np.array(P);p[...,3]=np.where(lb==i,p[...,3],0);p=Image.fromarray(p).crop((s[1].start,s[0].start,s[1].stop,s[0].stop));p=p.resize((wide,round(p.height*wide/p.width)),Image.LANCZOS)
    p.save(f'{OUT}sky-{j+3}.webp',quality=88,method=6);t.alpha_composite(p,(x,y));mv.append([how,round(x/12.8,2),round(y/11.9,2),round(p.width/12.8,2),p.width,p.height])
print(mv);z=Image.new('RGB',(2560,1190));z.paste(t,(0,0));f=Image.new('RGBA',P.size,(30,40,110,255));f.alpha_composite(P);z.paste(f.convert('RGB').resize((1280,853)),(1280,0));z.save('t.png')
