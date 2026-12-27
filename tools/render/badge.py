# The number badge on a standing toy, from the player's own picture s (on flat green): <red> <black>
# assets/badge-r.webp; badge-b.webp, the same one with a blue middle; badge-n.webp, how many toys are stacked
import sys, numpy as np
from PIL import Image
def load(f):
  global A,H,W,yy,xx,cx,cy,rx,ry,a
  A=np.array(Image.open(f).convert('RGB')).astype(float);H,W=A.shape[:2]
  green=(A[...,1]>200)&(A[...,0]<90)&(A[...,2]<90);ys,xs=np.where(~green);x0,x1,y0,y1=np.percentile(xs,.01),np.percentile(xs,99.99),np.percentile(ys,.01),np.percentile(ys,99.99)
  yy,xx=np.mgrid[:H,:W];cx,cy,rx,ry=(x0+x1)/2,(y0+y1)/2,(x1-x0)/2-3,(y1-y0)/2-3;print(cx,cy,rx,ry)
  a=np.clip((1-np.hypot((xx-cx)/rx,(yy-cy)/ry))*rx/2+.5,0,1)
def save(P,f):
    im=Image.fromarray(np.dstack([P,a*255]).clip(0,255).astype('uint8')).crop((round(cx-rx),round(cy-ry),round(cx+rx),round(cy+ry))).resize((144,144),Image.LANCZOS);im.save(f,quality=92,method=6);return im
load(sys.argv[2]);save(A,'assets/badge-n.webp')
load(sys.argv[1]);save(A,'assets/badge-r.webp')
inn=np.hypot((xx-625.5)/481,(yy-599)/461);m=np.clip((1-inn)*481/2+.5,0,1)[...,None] # the enamel inside the gold
w=np.minimum(A[...,1],A[...,2])[...,None];c=np.clip(A[...,:1]-w,0,None)
save(A*(1-m)+(w+c*np.array([.06,.42,1.]))*m,'assets/badge-b.webp')
