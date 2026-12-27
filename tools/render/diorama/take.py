# One of the player's own pictures of a map, on flat pink, cut out and put on the home screen's canvas.
# python3 take.py <picture> <name> [glow] [fly=<y>]   → <name>.webp (and <name>-1.webp, its lava alone, brighter, to pulse), in assets/home
# fly=<y>: whatever lies wholly above that line of the picture comes out on its own (<name>-1.webp …, from the left), to move by itself
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ni
src,name=sys.argv[1:3];glow='glow' in sys.argv;OUT='/home/user/Toy-Battle/assets/home/'
A=np.array(Image.open(src).convert('RGB')).astype(float);R,G,B=A[...,0],A[...,1],A[...,2];M=np.median(A[:20].reshape(-1,3),0)
key=np.clip((np.minimum(R,B)-G)/(min(M[0],M[2])-M[1]),0,1)
lb,n=ni.label(key>.8);sz=ni.sum(key>.8,lb,range(n+1));sz[0]=0;bg=sz[lb]>3
if 'purple' not in sys.argv:shade=(key>.27)&(R>G*1.5)&(B>G*1.3);bg|=shade;key=np.where(shade,np.maximum(key,np.clip((key-.2)/.25,0,1)),key) # pink in the shade between leaves; say purple for a map that has purple in it
near=ni.binary_dilation(bg,iterations=5);k=np.where(near&(key>.10),key,0)
a=np.clip((1-k-.12)/.8,0,1);lb,n=ni.label(a>.3);sz=ni.sum(a>.3,lb,range(n+1));sz[0]=0;a*=ni.binary_dilation(sz[lb]>200,iterations=2) # crumbs go
q=1-k[...,None];C=(A-(1-q)*M)/np.maximum(q,.15);e=ni.binary_dilation(bg,iterations=6);ov=np.clip(np.minimum(C[...,0],C[...,2])-C[...,1]-12,0,None)*e;C[...,0]-=ov;C[...,2]-=ov
im=Image.fromarray(np.dstack([C,a*255]).clip(0,255).astype('uint8'));fly=next((int(v[4:]) for v in sys.argv if v.startswith('fly=')),0)
air=im.copy();im.paste((0,0,0,0),(0,0,im.width,fly));a[:fly]=0;ys,xs=np.where(a>.3);x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1;print('picture',x0,y0,x1,y1)
K=min(1192/(x1-x0),1000/(y1-y0));w,h=round((x1-x0)*K),round((y1-y0)*K);at=((1280-w)//2,1057-h)
def save(p,f):
    c=Image.new('RGBA',(1280,1190));c.paste(p.crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS),at);c.save(OUT+f,quality=86,method=6);return c
c=save(im,name+'.webp');print('pink left',int(((np.array(c)[...,3]>60)&(np.minimum(np.array(c)[...,0].astype(int),np.array(c)[...,2])-np.array(c)[...,1].astype(int)>70)).sum()))
if glow:
    hot=np.clip((R-205)/30,0,1)*np.clip((R-B-120)/50,0,1)*np.clip((G-70)/30,0,1)*(a>.9)*np.clip((R-G)/25,0,1)
    mx=(x0+x1)/2;xx=np.arange(A.shape[1])[None];yy=np.arange(A.shape[0])[:,None];hot*=(abs(xx-mx)<185)|(yy>700) # the pyramids' gold is not lava
    m=np.clip(ni.gaussian_filter(hot,1)+ni.gaussian_filter(hot,7)*.55,0,1);L=np.dstack([np.full_like(R,255),np.clip(G*1.15+70,0,250),np.clip(B+70,0,190)])
    g=Image.fromarray(np.dstack([L,m*255*np.clip(ni.gaussian_filter(a,2),0,1)]).clip(0,255).astype('uint8'));o=Image.new('RGBA',(1280,1190));o.paste(g.crop((x0,y0,x1,y1)).resize((w,h),Image.LANCZOS),at)
    b=o.getchannel('A').point(lambda v:255*(v>6)).getbbox();o=o.crop(b);o.save(OUT+name+'-1.webp',quality=70,method=6);print(['ember',round(b[0]/12.8,2),round(b[1]/11.9,2),round(o.width/12.8,2),o.width,o.height])
    t=Image.new('RGBA',c.size,(30,50,130,255));t.alpha_composite(c);u=t.copy();o.putalpha(o.getchannel('A').point(lambda v:int(v*.6)));u.alpha_composite(o,b[:2]);z=Image.new('RGB',(2560,900));z.paste(t.crop((0,220,1280,1120)),(0,0));z.paste(u.crop((0,220,1280,1120)),(1280,0));z.save('t.png')
if fly:
    f=np.array(air)[:fly,:,3];lb,n=ni.label(ni.binary_dilation(f>8,iterations=3));out=[]
    for i,s in enumerate(sorted((s for s in ni.find_objects(lb) if (f[s]>60).sum()>2000),key=lambda s:s[1].start)):
        b=(s[1].start,s[0].start,s[1].stop,s[0].stop);p=air.crop(b);p=p.resize((round(p.width*K),round(p.height*K)),Image.LANCZOS);p.save(f'{OUT}{name}-{i+1}.webp',quality=86,method=6)
        out.append([round((at[0]+(b[0]-x0)*K)/12.8,2),round((at[1]+(b[1]-y0)*K)/11.9,2),round(p.width/12.8,2),p.width,p.height])
    print('flying',out)
