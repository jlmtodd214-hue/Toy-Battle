# The Cemetery's model from the player's own picture, with its firelight apart, brighter, to flicker: the pumpkin's (-1) and
# that of the lanterns and doorways (-2). python3 graves.py <picture>   → assets/home/graves.webp, -1, -2 (uses take.py)
import sys, os, subprocess, numpy as np
from PIL import Image
from scipy import ndimage as ni
src=sys.argv[1];OUT='/home/user/Toy-Battle/assets/home/'
o=subprocess.run([sys.executable,os.path.join(os.path.dirname(os.path.abspath(__file__)),'take.py'),src,'graves'],capture_output=True,text=True);print(o.stdout,o.stderr)
X0,Y0,X1,Y1=map(int,o.stdout.split('\n')[0].split()[1:]);K=min(1192/(X1-X0),1000/(Y1-Y0));w,h=round((X1-X0)*K),round((Y1-Y0)*K);at=((1280-w)//2,1057-h)
A=np.array(Image.open(src).convert('RGB')).astype(float);R,G,B=A[...,0],A[...,1],A[...,2];H,W=R.shape
hot=np.clip((R-215)/25,0,1)*np.clip((G-118)/45,0,1)*np.clip((R-B-70)/50,0,1)
FIRE=[[(706,378,850,512)],[(630,216,680,262),(892,216,942,262),(474,612,532,662),(1020,612,1078,662),(378,456,452,538),(1106,458,1180,540)]]
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(Image.open(OUT+'graves.webp'));u=t.copy();mv=[]
for i,boxes in enumerate(FIRE):
    b=np.zeros((H,W));
    for x0,y0,x1,y1 in boxes:b[y0:y1,x0:x1]=1
    m=hot*b;m=np.clip(ni.gaussian_filter(m,1.2)*.75+ni.gaussian_filter(m,9)*.6+ni.gaussian_filter(m,24)*.5,0,1)
    L=np.dstack([np.full_like(R,255),np.clip(150+hot*b*85,0,235),np.clip(40+hot*b*90,0,130)]);L=np.dstack([ni.gaussian_filter(L[...,c],2) for c in range(3)])
    g=Image.fromarray(np.dstack([L,m*255]).clip(0,255).astype('uint8'));q=Image.new('RGBA',(1280,1190));q.paste(g.crop((X0,Y0,X1,Y1)).resize((w,h),Image.LANCZOS),at)
    seen=np.array(Image.open(OUT+'graves.webp'))[...,3]/255.;z=np.array(q);z[...,3]=z[...,3]*seen;q=Image.fromarray(z) # light falls on things, not on the sky
    b=q.getchannel('A').point(lambda v:255*(v>4)).getbbox();p=q.crop(b);p.save(f'{OUT}graves-{i+1}.webp',quality=74,method=6);u.alpha_composite(p,b[:2])
    mv.append([('ember','ember2')[i],round(b[0]/12.8,2),round(b[1]/11.9,2),round(p.width/12.8,2),p.width,p.height])
print(mv);z=Image.new('RGB',(2560,1000));z.paste(t.crop((0,150,1280,1150)),(0,0));z.paste(u.crop((0,150,1280,1150)),(1280,0));z.save('t.png')
