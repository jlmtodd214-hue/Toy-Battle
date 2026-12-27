# Winter Wonderland's home screen model from the player's own picture, which lies on flat pink. Santa's sleigh comes off
# as a piece of its own that flies higher up (-1); the windows, lamps, star and strings of lights twinkle (-2).
# python3 noel.py <picture>   → assets/home/noel.webp, -1, -2
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ni
OUT='/home/user/Toy-Battle/assets/home/';A=np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float);H,W=A.shape[:2];M=np.median(A[:20].reshape(-1,3),0);L=np.array((.299,.587,.114));yy,xx=np.mgrid[:H,:W]
def poly(q,ox=0,oy=0,k=1.):m=Image.new('L',(W*4,H*4));ImageDraw.Draw(m).polygon([((ox+x/k)*4,(oy+y/k)*4) for x,y in q],fill=255);return np.array(m.resize((W,H),Image.BOX))/255
def cut(A,dust=0.,warm=(118,100,84),cold=(178,196,226)):
    # the picture is a JPEG: its colour is smeared but its brightness is sharp, so both decide what is solid
    R,G,B=A[...,0],A[...,1],A[...,2];key=np.clip((np.minimum(R,B)-G)/(min(M[0],M[2])-M[1]),0,1);Y=A@L;Yb=M@L;near=ni.binary_dilation(key>.8,iterations=5)|ni.binary_dilation(key>.18,iterations=3)
    solid=np.where(near,np.clip((.80-key)/.40,0,1),1.);solid=np.maximum(solid,np.clip((Yb-Y-10)/30,0,1)*(key<.93)*near)
    haze=np.clip((Y-Yb-3)/(255-Yb)*1.25,0,1)*near # smoke, magic dust and little lamps: white light over the pink
    solid=solid*(1-dust*np.clip((Y-Yb-2)/8,0,1)*near);a=np.maximum(solid,haze);q=a[...,None];C=np.clip((A-(1-q)*M)/np.maximum(q,.25),0,255);Yc=np.clip((Y-(1-a)*Yb)/np.maximum(a,.25),0,255)
    sp=np.where(near,np.maximum(np.minimum(C[...,0],C[...,2])-C[...,1],0),0);C[...,0]-=sp;C[...,2]-=sp
    C=np.where(near[...,None],np.clip(C*np.clip(Yc/np.maximum(C@L,1),1,1.9)[...,None],0,255),C)
    # where pink had to come out of the colour, what is left of it is made up: the colour of what lies around instead
    m=np.clip((sp-4)/10,0,1);Y2=C@L;lit=np.clip((Y2-125)/35,0,1);red=C[...,0]>=C[...,2]
    for on,ref in ((red*(1-lit),np.array(warm,float)),(red*lit,np.array((236,230,226.))),(~red,np.array(cold,float))):
        v=(m*on)[...,None];C=C*(1-v)+np.clip(ref*(Y2/(ref@L))[...,None],0,255)*v
    w=np.clip((haze-solid)*4,0,1)[...,None];return C*(1-w)+np.array((255,250,244))*w,a,near
# the front reindeer's legs, traced where they cross the tree behind them (from an enlargement of 500,230)
k=860/110;legs=np.maximum(poly([(180,60),(300,60),(292,130),(256,190),(243,240),(260,275),(252,322),(226,354),(204,350),(194,310),(186,270),(174,180)],500,230,k),poly([(375,130),(345,200),(322,250),(307,300),(288,330),(262,366),(268,392),(296,404),(328,396),(348,350),(372,310),(388,270),(432,205),(482,164),(560,110),(520,60)],500,230,k))
hide=ni.binary_opening(((A[...,0]>A[...,2]+22)&(A[...,0]>A[...,1]+18)&(A@L<185))|((A@L<78)&(yy>272)),iterations=1);legs*=np.clip(ni.gaussian_filter(ni.binary_closing(hide,iterations=2).astype(float),.6)*1.5-.25,0,1) # and none of the tree's snow with them
zone=((xx>np.where(yy>228,464+(yy>256)*6,455))&(xx<620)&(yy<262))|((xx>=620)&(xx<692)&(yy<243))|((xx>=692)&(xx<835)&(yy<215))|((xx>745)&(xx<835)&(yy<224));under=(xx>514)&(xx<564)&(yy>247)&(yy<290)
C,a,near=cut(A,ni.gaussian_filter(((xx>757)&(yy>80)&(yy<225)&(xx+yy*.35>815)).astype(float),1.5),(146,98,62));sa=np.where(under,a*legs,a*zone);sa=np.where((yy>238)&(yy<=247)&(xx>536)&(xx<556),np.minimum(sa,np.clip(legs+(yy<243),0,1)),sa)
brown=(near&(xx<655)&(C[...,0]>C[...,2]))*np.clip(((C.max(-1)-C.min(-1))/np.maximum(C.max(-1),1)-.2)/.2,0,1)*np.clip((185-(C@L))/40,0,1);ref=np.array((140,98,70.));w=(ni.gaussian_filter(brown,.6)*.8)[...,None];SC=C*(1-w)+np.clip(ref*((C@L)/(ref@L))[...,None],0,255)*w
# that tree gets its tip back: the one of the tree on the right, the other way round
D=A.copy();dx,dy,n=543,17,64;A2=A.copy();A2[:292,774:]=M;src=A2[228-4:228+n,738-52:738+53][:,::-1];y0=228-4+dy;fade=np.clip((n+4-np.arange(n+4))/12,0,1)[:,None,None]
D[y0:y0+n+4,dx-52:dx+53]=src*fade+D[y0:y0+n+4,dx-52:dx+53]*(1-fade)
C,a,near=cut(D,ni.gaussian_filter(((xx>772)&(xx<818)&(yy>236)&(yy<344)).astype(float),1.5));a=np.where(zone&~((yy>=y0)&(abs(xx-dx)<53)),0,a)
def tidy(a,least):lb,n=ni.label(a>.25,np.ones((3,3)));sz=ni.sum(a>.25,lb,range(n+1));sz[0]=0;return ni.binary_dilation(sz[lb]>least,iterations=2)
a*=tidy(a,400)|((yy>240)&(yy<345)&(xx>230)&(xx<1000))
ys,xs=np.where(ni.binary_opening(a>.5));x0,x1,yt,yb=xs.min(),xs.max()+1,ys.min(),ys.max()+1;K=min(1192/(x1-x0),1000/(yb-yt));print('picture',x0,yt,x1,yb,'K',round(K,3))
def big(C,a,box,k):
    P=np.dstack([C*(a[...,None]>0)+(a[...,None]<=0)*ni.gaussian_filter(C,(3,3,0)),a*255]).clip(0,255).astype('uint8');P=Image.fromarray(P).crop(box);P=P.resize((round(P.width*k),round(P.height*k)),Image.LANCZOS);q=P.convert('RGB').filter(ImageFilter.UnsharpMask(1.4,45,2));q.putalpha(P.getchannel('A'));return q
w,h=round((x1-x0)*K),round((yb-yt)*K);at=((1280-w)//2,1057-h);base=Image.new('RGBA',(1280,1190));base.paste(big(C,a,(x0,yt,x1,yb),K),at);base.save(OUT+'noel.webp',quality=86,method=6)
z=np.array(base).astype(int);print('pink left',int(((z[...,3]>60)&(np.minimum(z[...,0],z[...,2])-z[...,1]>60)).sum()))
def layer(C,a):o=Image.new('RGBA',(1280,1190));o.paste(big(C,a,(x0,yt,x1,yb),K),at);return o
t=Image.new('RGBA',(1280,1190),(30,40,110,255));t.alpha_composite(base);t.save('base.png');mv=[]
b=Image.fromarray(((sa>.03)*255).astype('uint8')).getbbox();P=big(SC,sa,b,K*.88);x,y=round(640-P.width*.46),12;P.save(OUT+'noel-1.webp',quality=88,method=6);t.alpha_composite(P,(x,y));mv.append(['glide',round(x/12.8,2),round(y/11.9,2),round(P.width/12.8,2),P.width,P.height])
R,G,B=D[...,0],D[...,1],D[...,2];hot=np.clip((R-225)/20,0,1)*np.clip((G-165)/40,0,1)*np.clip((R-B-55)/40,0,1)*(a>.6);halo=np.clip(ni.gaussian_filter(hot,4)*.7+ni.gaussian_filter(hot,12)*.9,0,1);core=ni.gaussian_filter(hot,.7)*.75;al=np.clip(core+halo*(1-core),0,1)*a
s=np.clip(core/np.maximum(al,1e-3),0,1)[...,None];P=layer((D+(255-D)*.6)*s+np.array((255,196,90))*(1-s),al);b=P.getchannel('A').point(lambda v:255*(v>5)).getbbox();P=P.crop(b);P.save(OUT+'noel-2.webp',quality=74,method=6);mv.append(['ember2',round(b[0]/12.8,2),round(b[1]/11.9,2),round(P.width/12.8,2),P.width,P.height])
P=P.copy();P.putalpha(P.getchannel('A').point(lambda v:int(v*.7)));t.alpha_composite(P,b[:2]);print(mv);t.convert('RGB').save('t.png')
