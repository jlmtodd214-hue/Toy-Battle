"""The player's own wreath, and string lights under the roof's edge, for the cabins of the 2D Winter Wonderland:
python3 tools/render/wreath2d.py <wreath on flat pink>
winter2d-deco-<colour><f|n>.webp  what hangs on the far / near cabin of that colour (DECO in js/board.js; over the small painted wreath).
winter2d-<viewer>-lights<1..3>.webp  the twinkling bulbs (glow2d.py's twinkle1..3) without the old wreaths', with the new strings'.
winter2d-cabin-<viewer><f|n>2.webp  the win animation's cabins (winterwin2d.py) with the same things on them."""
import sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ni
O='assets/boards/winter2d-';BOX=dict(f=(950,-120,370,330),n=(76,1190,420,404)) # board units
# colour + near/far: the wreath's middle and size (with room for its shadow), and the underside of the roof from the left end over the top to the right end
CABINS=dict(rn=((259,1406,115),[(133,1433),(158,1419),(216,1383),(255,1361),(299,1389),(339,1413),(382,1438)]),
            bn=((236,1396,112),[(128,1405),(166,1387),(236,1343),(272,1376),(302,1402),(350,1443)]),
            bf=((1099,45,92),[(1010,53),(1051,28),(1098,-1),(1130,27),(1187,79)]),
            rf=((1115,55,95),[(1016,75),(1051,53),(1113,17),(1151,39),(1190,62),(1229,85)]))
A=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float);R,G,B=A[...,0],A[...,1],A[...,2];M=np.median(A[:20].reshape(-1,3),0);L=np.array((.299,.587,.114));Y=A@L
key=np.clip((np.minimum(R,B)-G)/(min(M[0],M[2])-M[1]),0,1);near=ni.binary_dilation(key>.8,iterations=4)|ni.binary_dilation(key>.18,iterations=2)
a=np.where(near,np.clip((.8-key)/.45,0,1),1.);a=np.maximum(a,np.clip((M@L-Y-14)/40,0,1)*(key<.93)*near);q=a[...,None];C=np.clip((A-(1-q)*M)/np.maximum(q,.25),0,255);sp=np.where(near,np.maximum(np.minimum(C[...,0],C[...,2])-C[...,1],0),0);C[...,0]-=sp;C[...,2]-=sp
ys,xs=np.where(a>.5);cx,cy,r=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2,max(np.ptp(xs),np.ptp(ys))/2;h=r*1.2
P=np.dstack([C*q/255,a]);P=np.dstack([ni.gaussian_filter(P[...,k],1) for k in range(4)]) # premultiplied
def over(dst,rgb,al): dst[...,:3]=rgb*al[...,None]+dst[...,:3]*(1-al[...,None]);dst[...,3]=al+dst[...,3]*(1-al)
def bulbs(line,wreath): # evenly spaced along the roof, a little below it; none behind the wreath
    p=np.array(line,float);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];k=wreath[2]/114;n=round(d[-1]/(15*k));t=np.linspace(0,d[-1],n+1);q=np.c_[np.interp(t,d,p[:,0]),np.interp(t,d,p[:,1])+5.5*k]
    return q,np.hypot(q[:,0]-wreath[0],q[:,1]-wreath[1])>wreath[2]/2.4,k
Z=2
def deco(c):
    x0,y0,w,h_=BOX[c[1]];wr,line=CABINS[c];q,free,k=bulbs(line,wr);W,H=w*Z,h_*Z;o=np.zeros((H,W,4));s=4
    wire=Image.new('L',(W*s,H*s));dr=ImageDraw.Draw(wire);T=[((x-x0)*Z*s,(y-y0)*Z*s) for x,y in q]
    for (x1,y1),(x2,y2) in zip(T,T[1:]): dr.line([(x1+(x2-x1)*u,y1+(y2-y1)*u+4*u*(1-u)*3.2*k*Z*s) for u in np.linspace(0,1,14)],fill=255,width=int(1.5*Z*s*k))
    over(o,np.array((.13,.2,.12)),np.array(wire.resize((W,H),Image.LANCZOS))/255*.9)
    yy,xx=np.mgrid[0:H,0:W]
    for (x,y),f in zip(q,free):
        if not f: continue
        d=np.hypot(xx-(x-x0)*Z,yy-(y-y0+2)*Z)/Z/k;over(o,np.array((1.,.66,.2)),np.exp(-(d/6.5)**2)*.5);over(o,np.array((1.,.78,.3)),np.clip(4.3-d,0,1));over(o,np.array((1.,.97,.8)),np.clip(3-d,0,1))
    n=round(wr[2]*Z);yy,xx=np.mgrid[0:H,0:W];sx=cx-h+(xx+.5-((wr[0]-x0)*Z-n/2))*2*h/n;sy=cy-h+(yy+.5-((wr[1]-y0)*Z-n/2))*2*h/n
    f=2*h/n;Q=np.dstack([ni.map_coordinates(ni.gaussian_filter(P[...,j],f*.33),[sy,sx],order=1,cval=0) for j in range(4)])
    over(o,np.array((.15,.08,.12)),ni.shift(ni.gaussian_filter(Q[...,3],2.6*Z*k),(3.6*Z*k,1.6*Z*k))*.55);o=Q+o*(1-Q[...,3:]);al=o[...,3:]
    return Image.fromarray((np.dstack([o[...,:3]/np.maximum(al,1e-4),al])*255).clip(0,255).astype('uint8'))
D={c:deco(c) for c in CABINS}
for c,i in D.items(): i.save(f'{O}deco-{c}.webp',quality=88,method=6)
for v,u in (('r','b'),('b','r')):
    for k,c in (('f',u+'f'),('n',v+'n')): # what this viewer sees; the win animation puts the other colour's cabin there
        i=Image.open(f'{O}cabin-{v}{k}.webp').convert('RGBA').resize(D[c].size,Image.LANCZOS);e=(v if k=='f' else u)+k;d=np.array(D[e]);d[...,3]=d[...,3]*(np.array(i)[...,3]/255.);i.alpha_composite(Image.fromarray(d));i.save(f'{O}cabin-{v}{k}2.webp',quality=84,method=6)
    yy,xx=np.mgrid[0:1000,0:800]*2.;yy-=200
    for g in range(3):
        t=np.array(Image.open(f'{O}{v}-twinkle{g+1}.webp').convert('RGBA'))/255.;t[...,:3]*=t[...,3:]
        for c in (u+'f',v+'n'):
            wr,line=CABINS[c];t*=np.clip((np.hypot(xx-wr[0],yy-wr[1])-wr[2]/2.1)/5,0,1)[...,None];q,free,k=bulbs(line,wr)
            for j,((x,y),f) in enumerate(zip(q,free)):
                if f and j%3==g: d=np.hypot(xx-x,yy-y-2)/k;over(t,np.array((1.,.8,.4)),np.exp(-(d/9)**2)*.85);over(t,np.array((1.,.98,.88)),np.exp(-(d/3.6)**2)*.9)
        al=t[...,3:];Image.fromarray((np.dstack([t[...,:3]/np.maximum(al,1e-4),al])*255).clip(0,255).astype('uint8')).save(f'{O}{v}-lights{g+1}.webp',quality=72,method=6)
