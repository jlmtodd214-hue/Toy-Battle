# The Quidditch Pitch's home screen model from the player's own picture, which lies on flat pink (nothing in it is pink).
# The two riders of the old model fly over it (-1, -2).
# python3 pitch.py <picture>   → assets/home/pitch.webp, -1, -2
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ni
OUT='/home/user/Toy-Battle/assets/home/';A=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float);R,G,B=A[...,0],A[...,1],A[...,2];H,W=R.shape;M=np.median(A[:20].reshape(-1,3),0)
key=np.clip((np.minimum(R,B)-G)/(min(M[0],M[2])-M[1]),0,1);bg=key>.8;near=ni.binary_dilation(bg,iterations=5)|(key>.25)
# the picture is a JPEG: its colour is smeared (thin blue things look pink) but its brightness is sharp, so both decide
Y=A@np.array((.299,.587,.114));Yb=np.median(Y[:20]);lum=np.abs(Y-Yb);print('background unevenness',np.percentile(np.abs(Y[:20]-Yb),99.9).round(1))
a=np.where(near,np.clip((.86-key)/.42,0,1),1.);a=np.maximum(a,np.clip((lum-14)/40,0,1)*(key<.97));lb,n=ni.label(a>.25,np.ones((3,3)));sz=ni.sum(a>.25,lb,range(n+1));sz[0]=0;a*=ni.binary_dilation(sz[lb]>400,iterations=2)
q=a[...,None];C=np.clip((A-(1-q)*M)/np.maximum(q,.25),0,255);Yc=np.clip((Y-(1-a)*Yb)/np.maximum(a,.25),0,255)
sp=np.where(near,np.maximum(np.minimum(C[...,0],C[...,2])-C[...,1],0),0);C[...,0]-=sp;C[...,2]-=sp
up=np.clip(Yc/np.maximum(C@np.array((.299,.587,.114)),1),1,1.9)[...,None];C=np.where(near[...,None],np.clip(C*up,0,255),C) # as bright as it was
# the smeared colour along the edge goes back to what is really there: on the blue side only blue, wood, stone and white
xx=np.arange(W)[None,:];yy=np.arange(H)[:,None];mx,mn=C.max(-1),C.min(-1);sat=np.clip(((mx-mn)/np.maximum(mx,1)-.12)/.15,0,1);Yc=C@np.array((.299,.587,.114));edge=np.clip(ni.gaussian_filter(near.astype(float),1)*1.6-.3,0,1)
def hue(where,ref):
    global C
    ref=np.array(ref,float);w=(where*sat*edge)[...,None];C=C*(1-w)+np.clip(ref*(Yc/(ref@np.array((.299,.587,.114))))[...,None],0,255)*w
cool=C[...,2]>C[...,0]+4;low=yy>625
hue((xx>624)&cool,(56,122,204));hue((xx>624)&~cool&~low,(128,92,62));hue(~cool&low&((xx<110)|(xx>200)),(150,130,110));hue((xx<624)&cool,(150,130,110))
ys,xs=np.where(a>.3);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1;K=min(1192/(x1-x0),1000/(y1-y0));w,h=round((x1-x0)*K),round((y1-y0)*K);at=((1280-w)//2,1057-h);print('picture',x0,y0,x1,y1,'on canvas',at,w,h)
P=np.dstack([C*(a[...,None]>0),a*255]).clip(0,255).astype('uint8');base=Image.new('RGBA',(1280,1190));base.paste(Image.fromarray(P).crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS),at);base.save(OUT+'pitch.webp',quality=88,method=6)
z=np.array(base).astype(int);print('pink left',int(((z[...,3]>60)&(np.minimum(z[...,0],z[...,2])-z[...,1]>70)).sum()))
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(base);t.save('base.png');mv=[]
for j,(how,x,y) in enumerate((('glide',400,300),('glide2',700,238))):
    c=open(f'{OUT}stadium2d-{j+1}.webp','rb').read();open(f'{OUT}pitch-{j+1}.webp','wb').write(c);c=Image.open(f'{OUT}pitch-{j+1}.webp').convert('RGBA');t.alpha_composite(c,(x,y));mv.append([how,round(x/12.8,2),round(y/11.9,2),round(c.width/12.8,2),c.width,c.height])
print(mv);t.convert('RGB').crop((0,200,1280,1100)).save('t.png')
