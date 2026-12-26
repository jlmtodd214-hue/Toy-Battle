# The home screen's little models of the maps. python3 m4.py [map…] writes o-<map>.png (the model), o-<map>-1.png… (what moves) and a-<map>.png (all together)
import sys
from m3 import *
np.seterr(all='ignore')
F=lambda n:Image.open(f'full-{n}.png').convert('RGB')
def scene(n,ground_=.42):
    c=C();items=[];ground(c,ground_)
    def P_(f,x,y,w,**k):items.append((y,lambda:c.put(f,x,y,w,**k)))
    def G_(f,x,y,w,**k):items.append((y,lambda:c.move(f,x,y,w,**k)))
    def D_(y,f):items.append((y,f))
    def go():
        for y,f in sorted(items,key=lambda i:-i[0]):f()
        c.save(n)
    return c,P_,G_,D_,go
def earth(g1,g2,d1,d2,fringe=.30,st=(150,142,140)): # turf hanging over earth with stones in it
    def f(u,v):
        V=v[:,None,None];n=noise(u,v,5,1.4,7)[...,None];o=mix(col(*d1),col(*d2),np.clip(V*.9+(n-.5)*.7,0,1))+(noise(u,v,26,5,3)[...,None]-.5)*22
        r=np.random.default_rng(4)
        for i in range(26):
            cu,cv,ra=r.uniform(0,u.max()),r.uniform(.45,.92),r.uniform(.010,.024);d=np.hypot((u[None]-cu),(v[:,None]-cv)*T)/ra;m=np.clip((1-d)*8,0,1)[...,None];o=mix(o,col(*st)*(1.12-.5*np.clip(((v[:,None]-cv)*T/ra+1)/2,0,1))[...,None],m)
        d=fringe*(.55+.18*np.sin(u*23)+.13*np.sin(u*57+1)+.30*np.abs(np.sin(u*71+np.sin(u*9))));d=d[None,:,None];k=np.clip((d-V)*45,0,1);o=o*(1-.45*np.clip(1-(V-d)*7,0,1)*(1-k));s=mix(col(*g1),col(*g2),np.clip(V/d,0,1)**1.2);return mix(o,s,k)
    return f
def rocky(c1,c2,crack=None):
    def f(u,v):
        V=v[:,None,None];n=noise(u,v,.6,.35,7)[...,None];cr=np.clip(1-np.abs(noise(u,v,.55,.17,9)-.5)*14,0,1)[...,None];o=mix(col(*c1),col(*c2),np.clip(V*.8+(n-.5)*.9,0,1))+(noise(u,v,24,4,8)[...,None]-.5)*20
        return o*(1-.4*cr) if crack is None else mix(o*(1-.3*cr),mix(col(255,90,10),col(255,226,90),np.clip(cr*1.6-.6,0,1)),np.clip(cr*2.2-.5,0,1))
    return f
def flat(c1,c2):return lambda u,v:np.broadcast_to(mix(col(*c1),col(*c2),v[:,None,None]),(len(v),len(u),3))
def path(c1,edge,rough=10):
    def f(L):
        w=max(30,int(70*L/.075));t=np.zeros((70,w,4),np.float32);r=np.random.default_rng(int(L*999));n=cv2.resize(r.random((8,max(3,w//9))).astype(np.float32),(w,70),interpolation=cv2.INTER_CUBIC)
        t[...,:3]=col(*c1)+(n[...,None]-.5)*rough*3;t[:6,:,:3]=edge;t[-6:,:,:3]=edge;t[...,3]=255;return t
    return f
def roads(c,m,w,z,tex,sh=.12):
    for a,b in sorted(((np.array(m['nodes'][a]),np.array(m['nodes'][b])) for a,b in m['edges']),key=lambda e:-(e[0][1]+e[1][1])):t,q,*_=road(c,a,b,w,z,tex,sh);c.quad(t,q)
def pad(c,x,y,w,h,r,z,top,side,sh=.32):c.shade(x+.008,y-.014,0,w*.6,h*.62,sh);c.slab(x,y,w,h,r,0,z,top,side)
def rr(size,r,*rings):
    im=Image.new('RGB',(size,size),rings[0][1]);d=ImageDraw.Draw(im)
    for i,c in rings:d.rounded_rectangle([i,i,size-1-i,size-1-i],max(2,r-i),fill=c)
    return im
def disc(size,*rings):
    im=Image.new('RGB',(size,size),rings[0][1]);d=ImageDraw.Draw(im)
    for i,c in rings:d.ellipse([i,i,size-1-i,size-1-i],fill=c)
    return im
FOUR={'HR':(-.37,-.03),'HB':(.37,-.03),'a':(-.15,.17),'b':(.15,.17),'c':(-.15,-.19),'d':(.15,-.19)}
RING=[['HR','a'],['HR','c'],['a','b'],['c','d'],['b','HB'],['d','HB']]
BIGTOP=(1500,int(1500*BH/BW))
def fort():
    c,P_,G_,D_,go=scene('fort2d');m={'nodes':FOUR,'edges':RING+[['a','d'],['c','b']]}
    for x,w in((-.47,.22),(-.31,.20),(-.17,.17),(.18,.17),(.32,.20),(.47,.22)):c.put('tree_',x,.335,w,z=-.01,sh=0)
    c.slab(0,0,BW,BH,.10,-T,0,tile(F('fort2d').crop((520,2280,1080,2660)),*BIGTOP),earth((150,214,62),(72,150,34),(176,116,66),(112,68,44)))
    # the river, and its fall over the edge
    wt=np.array(F('fort2d').crop((800,1290,860,1350)).resize((300,300)));wt=np.array(crop('bay2d-r-bot',(420,260,1130,860)).resize((300,900))).astype(np.float32);bank=np.zeros((900,360,4),np.float32);r=np.random.default_rng(2)
    b=Image.new('RGBA',(360,900));d=ImageDraw.Draw(b)
    for sx in(26,334):
        for y in range(0,900,44):g=int(r.uniform(140,190));d.rounded_rectangle([sx-26,y+1,sx+25,y+42],12,fill=(g-30,g-26,g-10,255));d.rounded_rectangle([sx-23,y+3,sx+22,y+32],10,fill=(g+14,g+16,g+28,255))
    bank=np.array(b).astype(np.float32);bank[:,40:320,:3]=wt[:,10:290];bank[:,40:320,3]=255;bank[:,40:58,:3]=bank[:,40:58,:3]*.6+90;bank[:,302:320,:3]=bank[:,302:320,:3]*.6+90
    c.quad(bank,[(-.075,.318,.002),(.075,.318,.002),(.075,-.32,.002),(-.075,-.32,.002)])
    n=noise(np.linspace(0,1,240),np.linspace(0,1,400),3.0,.14,5)[...,None];fl=np.dstack([mix(col(30,140,226),col(200,246,255),np.clip((n-.35)*1.8,0,1)),np.full((400,240),255.)]).astype(np.float32);fl[:26,:,:3]=(240,253,255);e=np.clip(np.minimum(np.arange(240),239-np.arange(240))/14,0,1);fl[...,3]*=e[None]*np.clip((399-np.arange(400))/90,0,1)[:,None]
    c.quad(fl,[(-.058,-.3205,.004),(.058,-.3205,.004),(.064,-.3205,-T*.98),(-.064,-.3205,-T*.98)])
    roads(c,m,.07,.003,path((238,186,104),(206,146,74)))
    def deck(y):
        t=planks(.30);c.shade(0,y-.03,0,.12,.05,.3);lo=np.full((30,300,4),(110,64,30,255),np.float32);c.quad(lo,[(-.115,y-.05,.028),(.115,y-.05,.028),(.115,y-.05,.004),(-.115,y-.05,.004)]);c.quad(t,[(-.115,y+.05,.028),(.115,y+.05,.028),(.115,y-.05,.028),(-.115,y-.05,.028)])
        for x in(-.115,.115):
            for s in(-.05,.05):c.slab(x,y+s,.026,.026,.012,0,.055,Image.new('RGB',(40,40),(236,170,92)),flat((178,108,50),(110,60,26)))
    for y in(.17,-.01,-.19):D_(y,lambda y=y:deck(y))
    st=rr(256,26,(0,(120,126,150)),(8,(196,200,218)),(34,(150,156,178)),(40,(176,180,200)));d=ImageDraw.Draw(st)
    for k in(105,150):d.line([(42,k),(214,k)],fill=(142,148,170),width=4);d.line([(k,42),(k,214)],fill=(142,148,170),width=4)
    for x in(16,206):
        for y in(16,206):d.rounded_rectangle([x,y,x+34,y+34],8,fill=(232,234,246))
    for k in 'abcd':x,y=FOUR[k];D_(y,lambda x=x,y=y:pad(c,x,y,.15,.14,.014,.045,st,flat((150,156,178),(88,94,118))))
    P_('hq_r',-.38,-.08,.29,foot=.95);P_('hq_b',.38,-.08,.29,foot=.95);P_('can_r',-.40,-.265,.17);P_('can_b',.40,-.265,.17);P_('tree_',-.545,.16,.17);P_('tree_',.545,.16,.17);P_('tree_',-.55,-.24,.14);P_('tree_',.55,-.24,.14);P_('boulder',.26,-.29,.06);P_('boulder',-.26,-.29,.055)
    c.move('puff1',-.30,.42,.24,z=.24,sh=0,kind='drift');c.move('puff2',.32,.42,.20,z=.30,sh=0,kind='drift2',flip=True);go()
def attic():
    c,P_,G_,D_,go=scene('attic2d');N=dict(FOUR,p=(0,-.01));m={'nodes':N,'edges':RING+[[k,'p'] for k in 'abcd']}
    for x,w in((-.48,.20),(-.35,.18),(-.23,.16),(-.10,.15),(.04,.15),(.17,.16),(.30,.18),(.45,.20)):c.put('pine_',x,.335,w,z=-.01,sh=0)
    c.slab(0,0,BW,BH,.10,-T,0,tile(F('fort2d').crop((520,2280,1080,2660)),*BIGTOP).point(lambda v:v).convert('RGB'),earth((128,196,50),(48,118,36),(124,86,74),(66,44,52),st=(214,206,186)))
    roads(c,m,.062,.003,path((236,180,92),(200,140,66)))
    st=tile(crop('attic2d-r2',(465,980,622,1078)).resize((230,190)),256,256);d=ImageDraw.Draw(st);d.rounded_rectangle([0,0,255,255],26,outline=(214,216,228),width=22);d.rounded_rectangle([22,22,233,233],14,outline=(120,124,142),width=5)
    for k in 'abcd':x,y=N[k];D_(y,lambda x=x,y=y:pad(c,x,y,.155,.145,.02,.036,st,flat((156,158,176),(96,98,120))))
    D_(-.005,lambda:(pad(c,0,-.02,.23,.21,.10,.026,disc(256,(0,(112,112,132)),(14,(168,168,186))),flat((140,140,160),(84,84,106)),.36)));G_('pump',0,-.05,.22,z=.026,foot=.95,kind='glow',sh=0)
    P_('crypt_r',-.39,-.08,.30,foot=.95);P_('crypt_b',.39,-.08,.31,foot=.95)
    for x,y,w in((-.27,.05,.07),(-.05,.13,.055),(.06,.13,.055),(.27,.05,.07),(-.30,-.21,.085),(-.24,-.28,.085),(.30,-.21,.085),(.24,-.28,.085),(-.29,.25,.06),(.29,.25,.06),(0,-.27,.08)):P_('grave',x,y,w)
    P_('pine_',-.53,.13,.17);P_('pine_',.53,.13,.17);P_('pine_',-.53,-.24,.17);P_('pine_',.53,-.24,.17);P_('boulder',-.40,-.285,.07);P_('boulder',.40,-.285,.07);go()
def trenches():
    c,P_,G_,D_,go=scene('trenches2d');m={'nodes':FOUR,'edges':RING+[['a','c'],['b','d']]}
    s=F('trenches2d').crop((560,2250,1120,2600));c.slab(0,0,BW,BH,.10,-T,0,tile(s,*BIGTOP),lambda u,v:strata(u,v))
    for e in m['edges']:
        a,b=[np.array(m['nodes'][k]) for k in e];t,q,*_=road(c,a,b,.07,.012,planks,.3);c.quad(t,q)
    bd=rr(256,24,(0,(196,142,72)),(6,(246,206,136)),(28,(120,70,34)),(33,(190,118,58)));d=ImageDraw.Draw(bd)
    for k in(83,133,183):d.line([(34,k),(221,k)],fill=(122,68,32),width=5)
    for x in(48,208):
        for y in(48,208):d.ellipse([x-7,y-7,x+7,y+7],fill=(84,46,24))
    for k in 'abcd':x,y=FOUR[k];D_(y,lambda x=x,y=y:pad(c,x,y,.155,.145,.02,.036,bd,flat((222,170,96),(160,106,56))))
    P_('sand_r',-.38,-.08,.31);P_('sand_b',.38,-.08,.31);D_(-.0,lambda:c.put('post',0,-.05,.19,foot=.98))
    for f,x,y,w in(('barrel',-.50,.22,.08),('agave0',.50,.22,.10),('barrel',-.50,-.20,.085),('barrel',.50,-.20,.085),('barrel',.44,-.26,.075),('agave0',-.42,-.26,.10),('agave1',.27,-.28,.09),('agave1',0,-.28,.09),('agave0',-.24,.27,.08),('agave1',.0,.26,.08),('agave1',.26,.28,.08),('agave1',-.27,-.29,.085)):P_(f,x,y,w)
    c.move('plane_r',-.26,.40,.30,z=.16,sh=0,kind='glide',foot=.9);c.move('plane_b',.27,.42,.27,z=.22,sh=0,kind='glide2',foot=.9);go()
def strata(u,v):
    V=v[:,None,None];w=(.03*np.sin(u*8)+.018*np.sin(u*21+2))[None,:,None];k=(V+w)*7;b=np.floor(k)%3;o=np.where(b==0,col(244,186,106),np.where(b==1,col(224,152,80),col(202,124,66)))*(1-.12*(k%1));o=o*(1-.18*V)+(noise(u,v,26,4,3)[...,None]-.5)*18;return mix(o,col(255,214,140),np.clip((.08-V)*30,0,1))
def rocket():
    c,P_,G_,D_,go=scene('rocket2d',.5);N=dict(FOUR,p=(0,-.01));m={'nodes':N,'edges':RING+[[k,'p'] for k in 'abcd']}
    c.move('moon',.0,.44,.32,z=.03,sh=0,kind='bob',foot=.95)
    tp=Image.new('RGB',BIGTOP,(62,66,104));d=ImageDraw.Draw(tp);r=np.random.default_rng(3)
    for x in range(0,1500,150):
        for y in range(0,860,143):s=int(r.uniform(-7,8));d.rounded_rectangle([x+3,y+3,x+146,y+139],10,fill=(66+s,70+s,110+s),outline=(84+s,90+s,134+s),width=3);[d.ellipse([a-3,b-3,a+3,b+3],fill=(44,46,78)) for a in(x+16,x+134) for b in(y+16,y+127)]
    def metal(u,v):
        V=v[:,None,None];o=mix(col(104,112,158),col(40,42,76),V)*np.ones((1,len(u),1));k=(u*9)%1;o=o*(1-.45*np.clip(1-np.minimum(k,1-k)*40,0,1)[None,:,None]);o=o*(1-.35*np.clip(1-np.abs(V-.30)*50,0,1))*(1-.35*np.clip(1-np.abs(V-.78)*50,0,1));l=(np.clip((k-.22)*30,0,1)*np.clip((.78-k)*30,0,1))[None,:,None]*np.clip(1-np.abs(V-.54)*14,0,1)**.5;cc=np.where((np.floor(u*9)%3==0)[None,:,None],col(255,186,70),col(70,206,255));return mix(o,cc,l)
    c.slab(0,0,BW,BH,.10,-T,0,tp,metal)
    def beam(L):
        w=int(90*L/.09);t=np.zeros((90,w,4),np.float32);y=np.abs(np.arange(90)-44.5)/45;t[...,:3]=mix(col(24,110,255),col(200,246,255),np.clip(1.25-y*3.2,0,1)[:,None,None]);t[...,3]=255*np.clip(1.15-y*1.25,0,1)[:,None]**2;return t
    roads(c,m,.09,.004,beam,0)
    pl=rr(256,26,(0,(150,158,186)),(8,(226,230,242)),(30,(168,176,202)),(36,(204,210,228)));d=ImageDraw.Draw(pl)
    for y in(84,122,160):d.rounded_rectangle([72,y,184,y+14],6,fill=(110,118,152))
    for k in 'abcd':x,y=N[k];D_(y,lambda x=x,y=y:pad(c,x,y,.15,.14,.016,.036,pl,flat((150,158,190),(84,90,124))))
    gl=rr(256,30,(0,(40,130,236)),(8,(150,238,255)),(22,(58,190,250)),(60,(110,222,255)));D_(-.01,lambda:pad(c,0,-.01,.17,.155,.02,.040,gl,flat((70,190,255),(20,90,200))))
    def dock(x,rim):t=rr(256,26,(0,rim),(20,(38,40,66)),(28,(196,200,216)));d=ImageDraw.Draw(t);[d.polygon([(k,205),(k+18,205),(k+6,226),(k-12,226)],fill=(255,186,50)) for k in range(50,210,36)];pad(c,x,-.05,.25,.23,.022,.04,t,flat(rim,tuple(v//2 for v in rim)),.4)
    D_(-.04,lambda:dock(-.38,(236,52,56)));D_(-.04,lambda:dock(.38,(44,116,240)))
    G_('ship_r',-.38,-.075,.20,z=.04,foot=.97,kind='lift',sh=0);G_('ship_b',.38,-.075,.20,z=.04,foot=.97,kind='lift2',sh=0)
    P_('dome',-.44,.20,.24,foot=.93);P_('dish',.45,.19,.15,flip=True);P_('dish',-.50,-.26,.09);P_('dome',.49,-.25,.12,foot=.93,flip=True);go()
def hills():
    c,P_,G_,D_,go=scene('hills2d');m={'nodes':FOUR,'edges':RING+[['a','d']]}
    c.put('oak',-.42,.33,.40,z=-.01,sh=0,flip=True);c.put('oak',.43,.33,.36,z=-.01,sh=0);c.put('bush',-.20,.285,.12,z=0,sh=0);c.put('bush',.20,.285,.12,z=0,sh=0);c.put('bush',.0,.285,.12,z=0,sh=0)
    c.slab(0,0,BW,BH,.10,-T,0,tile(F('hills2d').crop((560,2520,1120,2900)),*BIGTOP),earth((160,216,60),(66,140,34),(170,112,64),(104,64,42)))
    def way2(L):
        t=path((244,206,150),(214,168,108))(L);w=t.shape[1]
        for x in range(24,w,42):cv2.ellipse(t,(x,35),(15,17),0,0,360,(255,236,204,255),-1,cv2.LINE_AA)
        return t
    roads(c,m,.07,.003,way2)
    gd=rr(256,16,(0,(116,62,28)),(20,(74,44,26)));d=ImageDraw.Draw(gd)
    for i,y in enumerate(range(26,226,40)):
        d.rounded_rectangle([24,y,231,y+30],12,fill=(82,176,40));d.rounded_rectangle([24,y,231,y+16],10,fill=(132,216,66))
        for x in range(40,226,34):q=((x*7+y*3)//11)%3;d.ellipse([x-6,y+5,x+6,y+17],fill=((250,70,60),(255,214,60),(255,255,255))[q])
    for k in 'abcd':x,y=FOUR[k];D_(y,lambda x=x,y=y:pad(c,x,y,.16,.145,.010,.036,gd,flat((170,98,46),(98,52,24))))
    P_('hole_r',-.37,-.075,.40,foot=.90);P_('hole_b',.37,-.075,.40,foot=.90)
    for f,x,y,w in(('hay',.50,-.235,.15),('barrel',-.50,-.23,.085),('barrel',-.435,-.265,.075),('bush',-.29,-.27,.11),('bush',.30,-.26,.11),('bush',0,-.0,.13),('bush',0,-.285,.10),('boulder',.40,-.28,.06)):P_(f,x,y,w)
    c.move('puff1',-.08,.42,.22,z=.22,sh=0,kind='drift');c.move('puff2',.16,.42,.17,z=.32,sh=0,kind='drift2',flip=True);go()
def stadium():
    c,P_,G_,D_,go=scene('stadium2d');N=dict(FOUR,p=(0,-.01));m={'nodes':N,'edges':[['HR','a'],['HR','c'],['b','HB'],['d','HB']]+[[k,'p'] for k in('a','b','c','d')]}
    for f,x,w in(('tow_r',-.44,.17),('tow_r',-.24,.145),('tow_b',.24,.145),('tow_b',.44,.17)):c.put(f,x,.335,w,z=-.02,sh=0,flip=x>0)
    c.put('tree_',-.34,.345,.13,z=-.01,sh=0);c.put('tree_',.34,.345,.13,z=-.01,sh=0);c.put('tree_',-.08,.345,.13,z=-.01,sh=0);c.put('tree_',.08,.345,.13,z=-.01,sh=0)
    def stands(u,v): # wooden stands with bunting
        V=v[:,None,None];k=(u*26)%1;o=mix(col(190,116,58),col(112,62,32),V)*(1-.4*np.clip(1-np.minimum(k,1-k)*14,0,1))[None,:,None]*(.92+.16*((np.floor(u*26)*7%5)/5))[None,:,None];o=np.broadcast_to(o,(len(v),len(u),3)).copy()
        for a,b in((0,.09),(.86,1.)):o=mix(o,mix(col(236,170,94),col(166,98,46),(V-a)/(b-a)),np.clip((V-a)*60,0,1)*np.clip((b-V)*60,0,1))
        p=(u*8)%1;tri=((v[:,None]-.12)/.44+np.abs(p-.5)[None]*2)<1;tri&=v[:,None]>.12;cc=np.where((np.floor(u*8)%2==0)[None,:,None],col(222,44,48),col(38,104,226));o=np.where(tri[...,None],cc*(1.1-.5*V),o);ri=(np.abs((v[:,None]-.12)/.44+np.abs(p-.5)[None]*2-1)<.09)&(v[:,None]>.12);return np.where(ri[...,None],col(255,212,96),o)
    tp=tile(F('hills2d').crop((560,2520,1120,2900)),*BIGTOP);d=ImageDraw.Draw(tp);d.rounded_rectangle([34,34,1465,BIGTOP[1]-35],110,outline=(240,252,226),width=9);d.ellipse([560,238,940,618],outline=(240,252,226),width=9);c.slab(0,0,BW,BH,.10,-T,0,tp,stands)
    roads(c,m,.066,.003,path((240,204,136),(212,164,92)))
    gp=rr(256,12,(0,(176,112,52)),(6,(236,186,110)),(32,(180,122,60)),(37,(110,196,60)));ImageDraw.Draw(gp).ellipse([120,120,136,136],fill=(236,255,220))
    for k in 'abcdp':x,y=N[k];D_(y,lambda x=x,y=y:pad(c,x,y,.15,.14,.008,.036,gp,flat((214,154,82),(142,88,42))))
    for t,x,cc in(('r',-.38,(190,26,34)),('b',.38,(32,96,214))):
        D_(-.03,lambda x=x,cc=cc:pad(c,x,-.05,.30,.27,.134,.035,disc(300,(0,(226,170,92)),(20,(255,244,220)),(32,cc)),flat((214,154,82),(142,88,42)),.4));P_('hoops_'+t,x,-.052,.27,z=.035,foot=.97,sh=0)
    P_('hay',.50,-.25,.13);P_('hay',-.50,-.25,.13,flip=True);P_('barrel',-.40,-.285,.07);P_('barrel',.40,-.285,.07)
    c.move('rid1',-.12,.38,.21,z=.13,sh=0,kind='glide',foot=.9);c.move('rid2',.12,.38,.20,z=.21,sh=0,kind='glide2',foot=.9);go()
def pool():
    c,P_,G_,D_,go=scene('pool2d')
    tl=tile(F('pool2d').crop((700,2420,1300,2830)),*BIGTOP);wat=tile(crop('pool2d-r',(620,980,900,1240)).resize((300,300)) if 0 else crop('bay2d-r-bot',(420,260,1130,860)).resize((560,470)),*BIGTOP);web=Image.open(A+'pool2d-web.webp').convert('RGBA').resize((520,520));w2=Image.new('RGBA',BIGTOP)
    for x in range(0,1500,520):
        for y in range(0,1040,520):w2.paste(web,(x,y))
    wat=Image.alpha_composite(wat.convert('RGBA'),w2).convert('RGB');X0,Y0,R0=110,95,100;k=Image.new('L',BIGTOP);ImageDraw.Draw(k).rounded_rectangle([X0,Y0,1500-X0,BIGTOP[1]-Y0],R0,fill=255);d=ImageDraw.Draw(tl);d.rounded_rectangle([X0-38,Y0-34,1500-X0+38,BIGTOP[1]-Y0+34],R0+32,fill=(196,170,138));d.rounded_rectangle([X0-34,Y0-34,1500-X0+34,BIGTOP[1]-Y0+24],R0+30,fill=(250,234,208));tl.paste(wat,(0,0),k)
    # the far wall of the pool shows its blue tiles
    wl=Image.new('RGB',BIGTOP,(34,120,206));dd=ImageDraw.Draw(wl)
    for x in range(0,1500,22):dd.line([(x,0),(x,BIGTOP[1])],fill=(120,190,240),width=2)
    for y in range(0,BIGTOP[1],18):dd.line([(0,y),(1500,y)],fill=(120,190,240),width=2)
    k2=Image.new('L',BIGTOP);ImageDraw.Draw(k2).rounded_rectangle([X0,Y0+34,1500-X0,BIGTOP[1]-Y0+90],R0,fill=255);wm=Image.fromarray(np.where(np.array(k2)>0,0,np.array(k)));tl.paste(wl,(0,0),wm);d.arc([X0,Y0+32,X0+2*R0,Y0+32+2*R0],180,270,fill=(230,250,255),width=5);d.arc([1500-X0-2*R0,Y0+32,1500-X0,Y0+32+2*R0],270,360,fill=(230,250,255),width=5);d.line([(X0+R0,Y0+34),(1500-X0-R0,Y0+34)],fill=(230,250,255),width=5)
    def tiles(u,v):
        V=v[:,None,None];k=(u*17)%1;o=mix(col(246,226,196),col(190,152,118),V)*(1-.16*np.clip(1-np.minimum(k,1-k)*24,0,1))[None,:,None];a=(u*52)%1;b=((v-.40)*T*52)%1;q=(np.floor(u*52)[None]+np.floor((v-.40)*T*52)[:,None])%2;band=((V>.40)&(V<.40+4/52/T));cc=np.where(q[...,None]==0,col(30,112,214),col(96,206,244));g=(np.minimum(a,1-a)[None]<.07)|(np.minimum(b,1-b)[:,None]<.07);cc=np.where(g[...,None],col(240,248,255),cc);return np.where(band,cc*(1.05-.25*V),o)
    c.slab(0,0,BW,BH,.10,-T,0,tl,tiles)
    J=lambda L:jet(L)
    def jet(L):
        w=int(60*L/.05);im=np.array(Image.open(A+'pool2d-jet.webp').convert('RGBA').resize((max(40,int(w*.5)),60)),np.float32) if 0 else None;t=np.zeros((60,w,4),np.float32);r=np.random.default_rng(int(L*997));t[...,:3]=(236,252,255)
        for x in range(0,w,5):
            for y0 in(14,46):cv2.circle(t,(x,int(y0+r.uniform(-7,7))),int(r.uniform(2,7)),(244,254,255,225),-1,cv2.LINE_AA)
        return t
    N={'HR':(-.31,-.02),'HB':(.31,-.02),'a':(-.13,.12),'b':(.13,.12),'c':(-.13,-.15),'d':(.13,-.15),'p':(0,-.015)};m={'nodes':N,'edges':RING+[[k,'p'] for k in 'abcd']}
    for a,b in m['edges']:t,q,*_=road(c,np.array(N[a]),np.array(N[b]),.05,.002,jet,0);c.quad(t,q)
    def tube(x,y,w,sq,c1,c2): # a rubber ring: rings of colour laid one over another
        c.shade(x+.01,y-.015,0,w*.55,w*.52,.3,8,(0,50,110));n=22;R=w*.33;q=w*.17
        for i in range(n):
            z=q*(1-np.cos(np.pi*(i+.5)/n))*.9;e=q*np.sin(np.pi*(i+.5)/n);S=300;k=S/(w*1.02);im=Image.new('RGBA',(S*2,S*2));d=ImageDraw.Draw(im);f=.62+.5*(i/n);cc=tuple(int(min(255,v*f)) for v in c1);ro,ri=(R+e)*k*2,(R-e)*k*2
            if sq:d.rounded_rectangle([S-ro,S-ro,S+ro,S+ro],ro*.42,fill=cc);d.rounded_rectangle([S-ri,S-ri,S+ri,S+ri],ri*.3,fill=(0,0,0,0))
            else:d.ellipse([S-ro,S-ro,S+ro,S+ro],fill=cc);d.ellipse([S-ri,S-ri,S+ri,S+ri],fill=(0,0,0,0))
            ow=np.array(im);yy,xx=np.mgrid[0:2*S,0:2*S]-S;an=np.degrees(np.arctan2(yy,xx))%90;o=(an>38)&(an<52) if not sq else ((np.abs(xx)<26)|(np.abs(yy)<26));o&=ow[...,3]>0
            if c2:ow[o,:3]=np.clip(np.array(c2)*f,0,255)
            c.quad(np.array(Image.fromarray(ow).resize((S,S),Image.LANCZOS)).astype(np.float32),[(x-w*.51,y+w*.51,z),(x+w*.51,y+w*.51,z),(x+w*.51,y-w*.51,z),(x-w*.51,y-w*.51,z)])
    for k in 'abcd':x,y=N[k];D_(y,lambda x=x,y=y:tube(x,y,.125,False,(66,70,96),None))
    D_(-.015,lambda:tube(0,-.015,.15,True,(255,196,26),(255,255,255)))
    G_('raft_r',-.31,-.02,.22,foot=.55,kind='rock',sh=0);G_('raft_b',.31,-.02,.22,foot=.55,kind='rock2',sh=0)
    c.put('leafA',-.32,.29,.15,sh=0);c.put('leafB',-.18,.295,.11,sh=0);c.put('leafB',.33,.29,.16,sh=0);c.put('leafA',.19,.295,.11,sh=0);P_('brolly',-.48,.17,.26,foot=.93);P_('leafA',.51,.20,.18,foot=.7);P_('leafB',.53,-.25,.17,foot=.7);P_('leafA',-.53,-.25,.17,foot=.7);P_('ball',.42,-.285,.075);P_('ball',-.40,-.285,.07);P_('ball',.0,.285,.055)
    c.move('sub',.02,.40,.30,z=.12,sh=0,kind='glide',foot=.95) if 0 else None;go()
def lava():
    c,P_,G_,D_,go=scene('lava2d');N=dict(FOUR,p=(0,-.01));m={'nodes':N,'edges':RING+[['a','c'],['b','d']]}
    for i,x in enumerate(np.linspace(-.50,.50,9)):c.put(('jun1','jun3')[i%2],x,.33,.20,z=-.02,sh=0,flip=bool(i%2));c.put('jun2',x+.05,.325,.17,z=.02+.02*(i%2),sh=0,flip=bool(i%2))
    tp=np.array(tile(F('hills2d').crop((560,2520,1120,2900)),*BIGTOP)).astype(np.float32)*col(.42,.74,.62);X,Y=np.linspace(0,BW,1500),np.linspace(0,BH,BIGTOP[1]);n=noise(X,Y,.8,.8,5);dist=np.hypot((X-BW/2)[None]/.115,(Y-BH/2)[:,None]/.30)+ (n-.5)*.35;l=np.clip((1-dist)*14,0,1)[...,None];rim=np.clip((1.25-dist)*8,0,1)[...,None];tp=mix(tp,col(92,54,62)+(n[...,None]-.5)*60,rim);n2=np.clip(1-np.abs(noise(X,Y,1.3,1.3,11)-.5)*7,0,1)[...,None];tp=mix(tp,mix(col(246,78,8),col(255,226,80),n2),l)
    c.slab(0,0,BW,BH,.10,-T,0,Image.fromarray(np.clip(tp,0,255).astype(np.uint8)),rocky((112,70,76),(58,34,46),1))
    n=noise(np.linspace(0,1,240),np.linspace(0,1,400),1.0,.35,5)[...,None];fl=np.dstack([mix(col(240,62,6),col(255,230,90),np.clip((n-.35)*2,0,1)),np.full((400,240),255.)]).astype(np.float32);e=np.clip(np.minimum(np.arange(240),239-np.arange(240))/14,0,1);fl[...,3]*=e[None]*np.clip((399-np.arange(400))/70,0,1)[:,None];c.quad(fl,[(-.06,-.3205,.003),(.06,-.3205,.003),(.05,-.3205,-T*.95),(-.05,-.3205,-T*.95)])
    ch=np.array(tile(Image.fromarray(np.clip(tp,0,255).astype(np.uint8)).crop((700,360,800,480)),160,260)).astype(np.float32);c.quad(np.dstack([ch,np.full(ch.shape[:2],255.)]).astype(np.float32),[(-.06,-.20,.002),(.06,-.20,.002),(.06,-.32,.002),(-.06,-.32,.002)])
    for a,b in RING:
        a,b=np.array(N[a]),np.array(N[b]);br=abs(a[0]+b[0])<.01;t,q,*_=road(c,a,b,.07,.022 if br else .004,planks if br else path((236,186,112),(178,120,66)),.25);c.quad(t,q)
    for a,b in(('a','c'),('b','d')):t,q,*_=road(c,np.array(N[a]),np.array(N[b]),.07,.004,path((236,186,112),(178,120,66)),.2);c.quad(t,q)
    tl=rr(256,34,(0,(150,52,40)),(6,(246,120,92)),(26,(222,84,64)));d=ImageDraw.Draw(tl);r=np.random.default_rng(1)
    for i in range(12):x,y=r.uniform(40,215,2);p=[(x,y)];[p.append((p[-1][0]+r.uniform(-34,34),p[-1][1]+r.uniform(-34,34))) for _ in range(2)];d.line([(min(222,max(34,a)),min(222,max(34,b))) for a,b in p],fill=(176,58,46),width=4)
    for k in 'abcd':x,y=N[k];D_(y,lambda x=x,y=y:pad(c,x,y,.155,.145,.02,.04,tl,flat((190,72,56),(116,40,38))))
    P_('lrock1',0,.02,.17,foot=.93);G_('erupt',0,.03,.20,z=.09,kind='erupt',foot=.98,sh=0)
    P_('pyr_r',-.38,-.09,.33);P_('pyr_b',.38,-.09,.33)
    for f,x,y,w in(('jun2',-.52,.18,.17),('jun1',.52,.19,.18),('jun2',.50,.17,.16),('jun1',-.54,-.23,.17),('jun2',-.52,-.25,.16),('jun1',.54,-.23,.17),('jun2',.52,-.25,.16),('jun2',-.40,-.285,.12),('jun2',.39,-.285,.12),('jun2',-.24,.27,.12),('jun2',.25,.27,.12),('lrock2',-.115,-.285,.08),('lrock2',.12,-.285,.08)):P_(f,x,y,w,flip=x>0,foot=.85)
    go()
def rnd(): # Random: a corner of four countries, and a golden question mark
    c,P_,G_,D_,go=scene('random');w,h=BIGTOP;tp=Image.new('RGB',BIGTOP);g=tile(F('fort2d').crop((520,2280,1080,2660)),w,h);s=tile(F('trenches2d').crop((560,2250,1120,2600)),w,h);b=tile(crop('bay2d-r-bot',(420,260,1130,860)).resize((560,470)),w,h);i=Image.new('RGB',BIGTOP,(240,242,255))
    tp.paste(g,(0,0));tp.paste(i,(w//2,0));tp.paste(b,(0,h//2));k=Image.new('L',BIGTOP);ImageDraw.Draw(k).rectangle([w//2,h//2,w,h],fill=255);tp.paste(s,(0,0),k);d=ImageDraw.Draw(tp);d.line([(w//2,0),(w//2,h)],fill=(255,214,110),width=16);d.line([(0,h//2),(w,h//2)],fill=(255,214,110),width=16)
    for f,x,q in(('tree_',-.44,.22),('tree_',-.28,.19),('fir',.28,.21),('fir',.46,.24)):c.put(f,x,.335,q,z=-.01,sh=0)
    def two(u,v):
        a,b_=sea(u,v),strata(u,v);X=outline_x(u);return np.where((X<0)[None,:,None],a,b_)
    o,L=outline(BW,BH,.10);u0=np.linspace(0,1,len(o));outline_x=lambda u:np.interp(np.asarray(u)/L,u0,o[:,0]);c.slab(0,0,BW,BH,.10,-T,0,tp,two)
    P_('hq_r',-.33,.07,.25);P_('cabin_b',.34,.07,.28,foot=.93);G_('boat_r',-.34,-.20,.26,foot=.88,kind='rock');P_('sand_b',.35,-.24,.24);P_('palm1',-.53,-.25,.14,foot=.9);P_('agave0',.52,-.26,.10);P_('barrel',.51,-.16,.07)
    D_(-.02,lambda:pad(c,0,-.02,.27,.25,.125,.05,disc(300,(0,(200,128,34)),(10,(255,222,120)),(34,(214,60,52))),flat((236,170,60),(150,88,24)),.4))
    f=ImageFont.truetype(FONT,520);q=Image.new('RGBA',(420,620))
    for i in range(16,-1,-1):ImageDraw.Draw(q).text((210+i*.9,300+i*1.6),'?',font=f,anchor='mm',fill=(168,84,10) if i else (255,212,64),stroke_width=14 if i>2 else 10,stroke_fill=(120,54,6) if i>2 else (255,244,190))
    a=np.array(q).astype(np.float32);yy=np.arange(620)[:,None,None]/620;m=(np.abs(a[...,:3]-col(255,212,64)).sum(-1)<6)[...,None];a[...,:3]=np.where(m,mix(col(255,236,120),col(250,166,24),yy*1.1-.1),a[...,:3]);Image.fromarray(a.astype(np.uint8)).save('qmark.png');G_('qmark',0,-.03,.20,z=.05,foot=.99,kind='bob',sh=0);go()
from PIL import ImageFont
FONT='lilita.ttf'
ALL={'fort2d':fort,'winter2d':winter,'stadium2d':stadium,'clouds2d':clouds,'rocket2d':rocket,'lava2d':lava,'attic2d':attic,'bay2d':bay,'trenches2d':trenches,'hills2d':hills,'pool2d':pool,'random':rnd}
if __name__=='__main__':
    from concurrent.futures import ProcessPoolExecutor as X
    ns=sys.argv[1:] or list(ALL)
    with X(4) as e:
        for n,f in[(n,e.submit(ALL[n])) for n in ns]:
            try:f.result()
            except Exception as er:import traceback;traceback.print_exc()
    s=Image.new('RGB',(3*660,-(-len(ns)//3)*560),(70,110,120))
    for i,n in enumerate(ns):t=Image.open(f'a-{n}.png');t.thumbnail((660,560));s.paste(t,(i%3*660,i//3*560),t)
    s.save('all.png')
