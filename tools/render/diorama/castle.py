# Castle Field's model from the player's own picture: small forts taken away, big ones completed and moved down to the middle
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ni
src=Image.open('in.png').convert('RGB');W,H=src.size;A=np.array(src).astype(float)
def poly(p,blur=.6):
    m=Image.new('L',(W*3,H*3));ImageDraw.Draw(m).polygon([(x*3+1,y*3+1) for x,y in p],fill=255)
    return np.array(m.resize((W,H),Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur))).astype(float)/255
FL=[(362,352),(400,352),(402,363),(426,362),(428,366),(477,366),(478,362),(495,362),(503,362),(503,353),(541,352),(544,373),(556,373),(557,380),(566,380),(567,405),(567,456),(567,478),(569,482),(569,515),(568,520),(568,566),(552,569),(550,577),(505,577),(504,574),(398,574),(397,577),(351,577),(350,569),(331,568),(332,508),(333,480),(334,455),(335,422),(335,404),(337,380),(346,379),(348,373),(360,373)]
FR=[(994,352),(1033,352),(1035,363),(1060,362),(1062,366),(1109,366),(1111,362),(1128,362),(1136,363),(1137,352),(1174,352),(1178,373),(1187,373),(1189,380),(1199,380),(1201,405),(1202,430),(1201,455),(1203,480),(1204,515),(1204,540),(1205,568),(1188,569),(1187,577),(1141,577),(1140,574),(1033,574),(1032,577),(988,577),(986,569),(969,568),(969,512),(967,510),(969,480),(969,455),(970,420),(970,380),(980,379),(981,373),(992,373)]
TL=[(300,545),(318,560),(326,575),(339,588),(342,598),(350,603),(352,618),(347,630),(345,642),(335,653),(322,660),(307,664),(308,677),(299,679),(294,682),(286,678),(279,680),(281,665),(266,660),(250,656),(238,645),(228,625),(228,605),(238,588),(256,572),(262,555),(285,543)]
TR=[(1236,545),(1258,545),(1270,560),(1272,570),(1286,578),(1302,602),(1303,615),(1298,642),(1285,652),(1270,657),(1250,661),(1251,672),(1254,678),(1240,675),(1235,681),(1227,675),(1222,677),(1228,662),(1210,655),(1195,645),(1187,632),(1187,620),(1183,608),(1185,598),(1200,588),(1202,575),(1214,572),(1213,565),(1220,552)]
SL=[(383,505),(490,505),(506,590),(508,705),(360,705),(362,585),(376,540)];SR=[(1052,505),(1160,505),(1178,590),(1178,705),(1032,705),(1034,585),(1046,540)]
D=60;OFF=637
# --- the two forts, whole
def fort(side):
    F=A.copy();L=side<0
    if L: # the left pillar and the wall beside the door, from the other fort
        F[498:580,345:412]=A[498:580,345+OFF:412+OFF];x0=0
    else:
        F[498:580,486+OFF:560+OFF]=A[498:580,486:560];x0=OFF
    im=Image.fromarray(np.clip(F,0,255).astype('uint8')).resize((W*4,H*4),Image.LANCZOS);d=ImageDraw.Draw(im)
    p=lambda q:[((x+x0)*4,y*4) for x,y in q]
    cx=451
    # door frame going down from the arch, then the dark way in
    d.polygon(p([(410,505),(490,505),(490,575),(410,575)]),fill=(84,99,132))
    for y0,y1 in((505,527),(528,551),(552,575)):
        d.rounded_rectangle(p([(411,y0),(424,y1)])[0]+p([(411,y0),(424,y1)])[1],12,fill=(96,112,146),outline=(56,66,94),width=4);d.rounded_rectangle(p([(478,y0),(490,y1)])[0]+p([(478,y0),(490,y1)])[1],12,fill=(88,103,137),outline=(56,66,94),width=4)
        d.line(p([(413,y0+1.5),(422,y0+1.5)]),fill=(139,154,184),width=6);d.line(p([(480,y0+1.5),(488,y0+1.5)]),fill=(139,154,184),width=6)
    a=[(cx+27*np.cos(t),523+23*np.sin(t)) for t in np.linspace(np.pi,2*np.pi,60)]+[(478,575),(424,575)]
    door=Image.new('L',im.size);ImageDraw.Draw(door).polygon(p(a),fill=255)
    pl=Image.new('RGB',im.size,(44,32,38));e=ImageDraw.Draw(pl)
    for i in range(6):
        x=424+i*9;c=[(88,52,34),(98,59,37),(92,54,34),(101,61,38),(90,53,34),(96,57,36)][i];e.rectangle(p([(x+.6,495)])[0]+p([(x+8.4,575)])[0],fill=c);e.line(p([(x+1.3,495),(x+1.3,575)]),fill=tuple(int(v*1.28) for v in c),width=4)
    for y in(527,556):
        e.rectangle(p([(424,y)])[0]+p([(478,y+5)])[0],fill=(62,66,82));e.line(p([(424,y+.6),(478,y+.6)]),fill=(112,120,142),width=4)
        for x in(429,442,460,473):e.ellipse(p([(x-1.4,y+1.2)])[0]+p([(x+1.4,y+4)])[0],fill=(150,158,178))
    e.line(p([(451,495),(451,575)]),fill=(38,24,22),width=6)
    sh=np.array(pl).astype(float);yy=np.arange(im.size[1])[:,None,None]/4;sh*=np.clip(.42+(yy-500)/75*.62,.42,1);pl=Image.fromarray(sh.astype('uint8'))
    im.paste(pl,(0,0),door.filter(ImageFilter.GaussianBlur(2)))
    ar=ImageDraw.Draw(im);ar.line(p(a[:60]+[(478,575)]),fill=(48,50,70),width=6);ar.line(p([(424,523),(424,575)]),fill=(48,50,70),width=6)
    d.rounded_rectangle(p([(408,569)])[0]+p([(494,577)])[0],14,fill=(118,132,163),outline=(66,77,106),width=4);d.line(p([(411,570.8),(491,570.8)]),fill=(172,184,208),width=6)
    return np.array(im.resize((W,H),Image.LANCZOS)).astype(float)
fl,fr=fort(-1),fort(1)
grow=lambda m,n:ni.binary_dilation(m,iterations=n)
# --- the ground without them
hole=np.zeros((H,W),bool)
for q in(FL,FR,SL,SR):hole|=poly(q)>.02
hole=grow(hole,9);hole[ni.binary_dilation(poly(SL)>.02,iterations=22)&(np.arange(H)[:,None]>560)]=True;hole[ni.binary_dilation(poly(SR)>.02,iterations=22)&(np.arange(H)[:,None]>560)]=True
hole[:350]=False
hole&=~(((np.arange(W)>1179)&(np.arange(H)[:,None]>676))|((np.arange(W)>1168)&(np.arange(H)[:,None]>703))) # the rock stays
tree=np.maximum(poly(TL),poly(TR));hole&=tree<.02
R,G,B=A[...,0],A[...,1],A[...,2]
grass=(G>165)&(G>R*1.12)&(G<R*1.5)&(B<75)&(R>95)&~hole;grass=ni.binary_erosion(grass,iterations=2);lb,n=ni.label(grass);sz=ni.sum(grass,lb,range(n+1));grass=sz[lb]>900
yy,xx=np.mgrid[:H,:W]
g=A.copy()
for x0,x1 in((300,590),(945,1235)):
    s=(slice(335,770),slice(x0,x1));k=grass[s].astype(float);num=0;den=0
    for sig,w in((8,1),(22,.02),(60,1e-3),(140,1e-4)): # near grass counts most, far grass fills what is left
        den=den+w*ni.gaussian_filter(k,sig);num=num+w*np.stack([ni.gaussian_filter(A[s][...,c]*k,sig) for c in range(3)],-1)
    f=num/np.maximum(den,1e-9)[...,None]
    ck=(((xx[s]//62)+(yy[s]//44))%2-.5);f=f*(1+.028*ni.gaussian_filter(ck,1.2))[...,None]
    f*=(1-.30*np.exp(-np.clip(yy[s]-352,0,None)/13))[...,None]
    n=ni.gaussian_filter(np.random.default_rng(3).normal(0,1,k.shape),1.3);f+=n[...,None]*4
    h=ni.gaussian_filter(hole[s].astype(float),2)[...,None];h=np.where(hole[s][...,None],np.maximum(h,.0),0);h=np.clip(h*2-0.6,0,1)
    h=np.where(ni.binary_erosion(hole[s],iterations=3)[...,None],1,h)
    g[s]=g[s]*(1-h)+f*h
np.save('ground.npy',g)
def lay(dst,im,m):dst[:]=dst*(1-m[...,None])+im*m[...,None]
def shift(a,dx,dy):return np.roll(np.roll(a,dy,0),dx,1)
# --- the tree behind each fort, whole: the front one, larger
def tree_to(q,box,flip):
    m=poly(q);x0,y0,x1,y1=box;T=A.copy();T[...,0]=np.minimum(R,G);T[...,2]=np.minimum(B,G*.8);t=np.dstack([T,np.minimum(m,np.clip((1-key-.45)/.5,0,1))*255]).clip(0,255).astype('uint8')
    bx=(min(p[0] for p in q),min(p[1] for p in q),max(p[0] for p in q),max(p[1] for p in q));t=Image.fromarray(t).crop(bx)
    if flip:t=t.transpose(Image.FLIP_LEFT_RIGHT)
    t=t.resize((x1-x0,y1-y0),Image.LANCZOS);o=Image.new('RGBA',(W,H));o.paste(t,(x0,y0));o=np.array(o).astype(float);return o[...,:3],o[...,3]/255
M=np.array([253,2,251.]);key=np.clip((np.minimum(R,B)-G)/249,0,1);key[key<.12]=0;lb,n=ni.label(key>.9);sz=ni.sum(key>.9,lb,range(n+1));sz[0]=0;up=(np.arange(H)[:,None]<352)&(R>G*1.15)&(B>G*1.05)&(R>70);key*=ni.binary_dilation(sz[lb]>1,iterations=5)|up;key=np.where(up&(key>.2),1,key) # pink only next to real background
g0=g.copy()
gy=lambda cx,cy,rx,ry:np.clip(1-np.hypot((xx-cx)/rx,(yy-cy)/ry),0,1)
np.savez('parts.npz',fl=fl,fr=fr,key=key)
back=1-key
for q,box,fp in((TL,(236,262,404,458),True),(TR,(1140,262,1290,452),True)):
    im,m=tree_to(q,box,fp);lay(g,im,m);back=np.maximum(back,m)
for f,q,sx in((fl,FL,-1),(fr,FR,1)):
    m=shift(poly(q),0,D);s=np.maximum(ni.gaussian_filter(shift(m,-9,5),7)*.5,ni.gaussian_filter(shift(m,0,4),3)*.35)
    g*= (1-s*(back>.95))[...,None];g+= (s*(back>.95))[...,None]*np.array([22,70,20.])
    lay(g,shift(f,0,D),m)
lay(g,A,tree*(1-key))
# --- pink out of the edges, clouds on their own, and all of it on the game's canvas
def clean(rgb,a):
    k=np.clip((np.minimum(rgb[...,0],rgb[...,2])-rgb[...,1])/249,0,1);near=ni.binary_dilation(a<.5,iterations=6);k=np.where(near,k,0)
    al=np.clip(np.minimum(a,1-k),0,1);al=np.clip((al-.12)/.80,0,1);q=1-k[...,None];out=np.where(near[...,None],(rgb-(1-q)*M)/np.maximum(q,.15),rgb)
    ov=np.minimum(out[...,0],out[...,2])-out[...,1];out[...,0]-=np.where(near,np.clip(ov,0,None),0);out[...,2]-=np.where(near,np.clip(ov,0,None),0)
    return np.dstack([out,al*255]).clip(0,255).astype('uint8')
body=clean(g,back);body[:163]=0;body=Image.fromarray(body)
ca=np.clip((1-np.clip((np.minimum(R,B)-G)/249,0,1)-.1)/.75,0,1);ca[163:]=0;q=np.maximum(ca,.2)[...,None]
cl=(A-(1-q)*M)/q;lum=ni.gaussian_filter(cl[...,1:2],(1,1,0)).clip(150,255);cl=np.concatenate([lum*1.06,lum*1.05,250+lum*.02],-1)
cl=Image.fromarray(np.dstack([cl,ca*255]).clip(0,255).astype('uint8'))
import json
K=1192/1068;ox=640-768*K;oy=1057-904*K
def put(im,box):x0,y0,x1,y1=box;return im.crop(box).resize((round((x1-x0)*K),round((y1-y0)*K)),Image.LANCZOS)
cv=Image.new('RGBA',(1280,1190));b=(225,155,1310,912);cv.paste(put(body,b),(round(ox+b[0]*K),round(oy+b[1]*K)));cv.save('o-fort2d.png')
mv=[]
for i,(how,b) in enumerate((('drift',(426,64,642,163)),('drift2',(956,44,1172,143)))):
    p=put(cl,b);p.save(f'o-fort2d-{i+1}.png');mv.append([how,round((ox+b[0]*K)/12.8,2),round((oy+b[1]*K)/11.9,2),round(p.width/12.8,2),p.width,p.height])
json.dump(mv,open('o-fort2d.json','w'));print(mv)
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(cv)
for i,m in enumerate(mv):t.alpha_composite(Image.open(f'o-fort2d-{i+1}.png'),(round(m[1]*12.8),round(m[2]*11.9)))
t.save('t.png')
