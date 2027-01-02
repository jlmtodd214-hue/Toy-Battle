"""The sounds of the win animations (js/win.js), one file for each board: assets/win/<board>.mp3, and where its parts are: js/win-sounds.js.
  python3 -B tools/winsounds.py <folder with the unpacked recordings> [board ...]
The times are those of the animation. Recordings are CC0 (tools/sounds.py says which; the blasts are from the npm packages game-sound-effects, @fastmotion/sfx and media-cut-workbench-sounds-sfx); all else is made here. Most phones play
next to nothing below 200 Hz, so whatever is deep also has its overtones."""
from scipy.ndimage import maximum_filter1d
import sys,os,json,glob,subprocess,zlib,numpy as np,scipy.signal as sg
from concurrent.futures import ProcessPoolExecutor
SR=44100;D=sys.argv[1] if len(sys.argv)>1 else '';R=np.random.default_rng(1);pi=np.pi
T=lambda s:np.arange(int(s*SR))/SR
def env(s,*k): return np.interp(T(s),[a for a,_ in k],[b for _,b in k])      # (second, level) ...
def flt(a,lo=None,hi=None,o=2):
    if hi: a=sg.sosfilt(sg.butter(o,hi,'low',fs=SR,output='sos'),a)
    return sg.sosfilt(sg.butter(o,lo,'high',fs=SR,output='sos'),a) if lo else a
N1=lambda a:a/max(1e-9,abs(a).max())
def rec(name,rate=1.,lo=70,hi=None,cut=None):
    f=[x for x in glob.glob(f'{D}/**/{name}.*',recursive=True) if x.endswith(('.ogg','.wav','.mp3','.flac')) and '__MACOSX' not in x][0]
    a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
    if rate!=1: a=np.interp(np.arange(0,len(a)-1,rate),np.arange(len(a)),a)
    a=a[max(0,np.argmax(abs(a)>abs(a).max()*.08)-90):]; a=flt(a,lo,hi)
    if cut: a=a[:int(cut*SR)]; a=a*np.minimum(1,np.arange(len(a),0,-1)/(.06*SR))
    return N1(a)
def air(s,f,w=.8):                                       # noise round a pitch that moves: f = [(second, Hz) ...], w = how wide, in octaves
    n=int(s*SR)+2048; F,t,Z=sg.stft(R.normal(0,1,n),SR,nperseg=1024); c=np.exp(np.interp(t,[a for a,_ in f],[np.log(b) for _,b in f])); g=np.exp(-(np.log2(np.maximum(F,20)[:,None]/c[None])/w)**2)*np.sqrt(600/c)[None]
    a=sg.istft(Z*g,SR,nperseg=1024)[1][:int(s*SR)]; return a/(np.sqrt((a**2).mean())*3.2+1e-9)
def tone(s,f,parts=((1,1),),vib=0,rate=6):
    t=T(s);h=np.exp(np.interp(t,[a for a,_ in f],[np.log(b) for _,b in f]))*(1+vib*np.sin(2*pi*rate*t)); ph=2*pi*np.cumsum(h)/SR; return sum(a*np.sin(k*ph+k)*(h*k<15000) for k,a in parts)
SAW=tuple((k,1/k) for k in range(1,22)); NOTE=lambda n:440*2**((n-69)/12)
def hump(s,at=.4,p=1.5): x=T(s)/s; return np.where(x<at,np.sin(pi/2*x/at),np.cos(pi/2*(x-at)/(1-at)))**p
def whoosh(s,f0,f1,f2=None,at=.45,w=.7): return air(s,[(0,f0),(s*at,f1),(s,f2 or f0)],w)*hump(s,at)
def rumble(s,f=90,rough=9):                              # the ground shakes
    a=air(s,[(0,f),(s,f)],.7); m=.55+.45*np.sin(2*pi*rough*T(s)+2*np.sin(2*pi*1.3*T(s))); return N1(np.tanh(3.2*a*m)+.35*air(s,[(0,f*4),(s,f*4)],.8)*m)
def grit(s,n,lo=500,hi=4000,long=.01,ev=None):           # crumbs, crackles, pebbles
    o=np.zeros(int(s*SR)+4000); p=ev if ev is not None else np.ones(50); p=np.interp(np.linspace(0,1,1000),np.linspace(0,1,len(p)),p); p=p/p.sum()
    for q in R.choice(1000,n,p=p):
        d=long*R.uniform(.4,2.2); t=T(min(.08,d*5)); f=np.exp(R.uniform(np.log(lo),np.log(hi))); i=int((q+R.random())/1000*s*SR); o[i:i+len(t)]+=R.uniform(.15,1)**1.6*(np.sin(2*pi*f*t+R.random()*6)*.6+R.normal(0,.5,len(t)))*np.exp(-t/d)
    return N1(flt(o[:int(s*SR)],lo*.6))
def bubbles(s,n,lo=300,hi=1100,ev=None):
    o=np.zeros(int(s*SR)+9000); p=np.interp(np.linspace(0,1,1000),np.linspace(0,1,len(ev)),ev) if ev is not None else np.ones(1000); p=p/p.sum()
    for q in R.choice(1000,n,p=p): d=R.uniform(.03,.10);t=T(d);f=np.exp(R.uniform(np.log(lo),np.log(hi)));i=int(q/1000*s*SR);o[i:i+len(t)]+=R.uniform(.3,1)*np.sin(2*pi*f*(t+t*t/d*.45))*np.sin(pi*t/d)**.6*np.exp(-t/d)
    return N1(o[:int(s*SR)])
def splash(s=1.,k=1.):                                   # water thrown up, and raining back
    t=T(s); a=air(s,[(0,700/k),(.12*s,1900/k),(s,3300/k)],1.2)*(np.exp(-t/(.13*s))+.35*np.exp(-((t-.45*s)/(.2*s))**2)); return N1(mix((N1(a),1,0),(bubbles(s,int(26*s),350/k,1500/k,[3,2,1,.6,.3]),.38,0),(grit(s,int(90*s),2500,8000,.003,[.3,1,2,2,1,.3]),.22,0),(thud(95),.5,0))*np.minimum(1,(s-t)/(.2*s)))
def thud(f=100,s=.28): t=T(s); return N1(np.tanh(2*(np.sin(2*pi*(f*t+f*.02*(1-np.exp(-t/.02))))*np.exp(-t/(.22*s))+.25*air(s,[(0,f*5),(s,f*2)],1.)*np.exp(-t/.03))))
def bell(f,s=.9,wood=0.):
    t=T(s);o=0
    for k,a,d in ((1,1,.34),(2.0,.16,.22),(2.76,.26,.12),(5.4,.12,.05),(4,wood,.035)): o=o+a*np.sin(2*pi*f*k*t)*np.exp(-t/d/s*1.3)*(f*k<15000)
    return o*np.minimum(1,t/.0015)*np.minimum(1,(s-t)/(.2*s))
def twinkle(s,n,notes=(84,88,91,96,100,103),up=False):
    return mix(*[(bell(NOTE(notes[int(i/n*len(notes)) if up else R.integers(len(notes))]),R.uniform(.5,1.1)),R.uniform(.25,.7),i/n*s) for i in range(n)])
def whistle(s,f0,f1,nz=.3): a=tone(s,[(0,f0),(s,f1)],((1,1),(2,.18)),.012,28); return N1(a*hump(s,.5,.6)+nz*air(s,[(0,f0*1.6),(s,f1*1.6)],.5)*hump(s,.5,.6))
def formants(a,fs): return sum(g*sg.sosfilt(sg.butter(1,[f/1.13,min(f*1.13,SR*.45)],'band',fs=SR,output='sos'),a) for f,g in fs)
def roar(s,f=95,bright=1.,at=.3):                        # a big throat
    n=int(s*SR); j=np.cumsum(R.normal(0,1,n//400+2)); j=np.interp(np.arange(n),np.arange(len(j))*400,j-np.linspace(0,j[-1],len(j))); j=j/(abs(j).max()+1e-9)*.10
    h=f*np.interp(T(s)/s,[0,.25,1],[.8,1.25,.6])*(1+j); ph=2*pi*np.cumsum(h)/SR; g=sum(np.sin(k*ph+.3*np.sin(ph*.5)*k)/k**.7 for k in range(1,26)); flut=1+.5*np.sin(ph*.25)+.3*np.sin(2*pi*23*T(s))
    a=formants(g*flut+1.5*air(s,[(0,700),(s,500)],1.4),((330*bright,1.),(760*bright,.9),(1500*bright,.5),(2700*bright,.25))); return N1(np.tanh(2.5*N1(a))*hump(s,at,.9))
def crowd(s,n=70,lift=1.2,vowel=((780,1.),(1200,.8),(2600,.35)),clap=0):
    o=np.zeros(int(s*SR)+SR)
    for _ in range(n):
        d=R.uniform(.5,1.)*min(s,1.9); at=R.uniform(0,max(.05,s-d))*R.uniform(.2,1); f=R.choice([170,210,260,330,420])*R.uniform(.85,1.2); m=R.uniform(.2,.5); a=tone(d,[(0,f*.9),(d*m,f*lift),(d,f*.92)],SAW[:14],.012,R.uniform(4,7))*hump(d,m,.7); i=int(at*SR); a=formants(a,[(q*R.uniform(.88,1.12),g) for q,g in vowel]); o[i:i+len(a)]+=a*R.uniform(.3,1)
    o=N1(o[:int(s*SR)]); o=o+.12*air(s,[(0,1300),(s,1100)],.9)
    if clap: o=o+clap*grit(s,int(170*s),900,2600,.006)
    return N1(o)
def bells(s,step=.21,ev=None):                           # sleigh bells
    o=np.zeros(int(s*SR)+SR); i=0
    for at in np.arange(0,s-.05,step/2):
        i+=1; a=sum(np.sin(2*pi*f*R.uniform(.985,1.015)*T(.28)+R.random()*6)*np.exp(-T(.28)/R.uniform(.03,.10)) for f in (3100,3900,4700,5600,6900,8200)); a=a+.4*flt(R.normal(0,1,len(a)),5000)*np.exp(-T(.28)/.02); j=int((at+R.uniform(0,.012))*SR); o[j:j+len(a)]+=a*(1 if i%2 else .5)
    o=N1(o[:int(s*SR)]); return o if ev is None else o*env(s,*ev)
def cloth(k=1.): return rec(f'cloth{R.integers(1,5)}',k,120)
def flap(s=.42,k=1.): return N1(mix((whoosh(s,240*k,620*k,200*k,.35,.8),1,0),(thud(80*k,.2),.35,.10)))
def grind(s): t=T(s); return N1(np.tanh(2*air(s,[(0,300),(s,420)],.9)*(.5+.5*abs(np.sin(2*pi*11*t+1.5*np.sin(7*t)))))+.5*grit(s,int(70*s),300,1800,.02))*np.minimum(1,np.minimum(t/.05,(s-t)/.08))
def mix(*p):
    n=max(int(max(0,t)*SR)+len(a) for a,_,t in p);o=np.zeros(n)
    for a,g,t in p: i=int(max(0,t)*SR);o[i:i+len(a)]+=a*g
    return o
fade=lambda a,i=.05,o=.2:a*np.minimum(1,np.minimum(np.arange(len(a))/(i*SR),np.arange(len(a),0,-1)/(o*SR)))

# ---- blasts, out of recordings: fireworks, and shots slowed down until they are cannons
def bit(name,a=0.,b=None,rate=1.,lo=60,hi=None,out=.35):   # from a to b seconds of a recording, slowed down by `rate`, from its loudest start on, dying away at the end
    x=rec(name,1,20); x=x[int(a*SR):int(b*SR) if b else None]; x=np.interp(np.arange(0,len(x)-1,rate),np.arange(len(x)),x); x=x[max(0,np.argmax(abs(x)>abs(x).max()*.12)-60):]; x=flt(x,lo,hi); n=min(len(x),int(out*len(x))+1); x[-n:]*=np.linspace(1,0,n)**1.5; return N1(x)
warm=lambda a,g=2.2:N1(np.tanh(g*N1(a)))                 # overtones, so that a small loudspeaker has something of the deep part
ring=lambda a,s,p=1.3:a[:int(s*SR)]*np.maximum(0,1-np.arange(len(a[:int(s*SR)]))/(s*SR))**p
SHOTS=(('gunshot-1',2.0,3.25),('gunshot-1',3.38,4.45),('gunshot-3',.66,1.4),('gunshot-2',.66,1.38)); FIRE=(('firework-1',0,1.2),('firework-3',0,1.6),('firework-4',0,1.3),('firework-2',0,1.4),('firework-4',1.5,2.9))
pick=lambda q:q[R.integers(len(q))]
def cannon(k=1.):
    r=R.uniform(.94,1.07)*k
    return warm(mix((bit(*pick(SHOTS),.42*r),1,0),(ring(bit('033-explosion',0,1.2,.9*r),.9),.45,.01),(ring(bit('thunder-1',.5,2.,.8),1.5),.22,.12)),1.5)
def boom(s=1.2,k=1.,crack=1.):
    r=R.uniform(.95,1.05)*min(1.25,k)**-.5
    if s<=1.05:                                            # a thing that hits or bursts, not so big
        return warm(mix((ring(bit('034-explosion',0,1.3,1.1*r),s),.8,0),(bit(*pick(SHOTS),.5*r),.25+.25*crack,0),(bit('slam_03',0,.5,.8*r),.5,0)),1.4)
    L=s*1.25
    return warm(mix((ring(bit('car_crash-1',0,.5,.55*r),.8),.35,0),(ring(bit('034-explosion',0,1.5,.72*r),L*.8),1,0),(bit(*SHOTS[0],.36),.7,0),(ring(bit('cinematic-thunder-big',0,3.4,.9),L*1.2),.8,.05),(ring(bit('033-explosion',0,1.5,.9),L*.7),.45,.28)),1.7)
def firework(k=1.,crackle=0):
    r=R.uniform(.88,1.12)*k
    a=[(bit(*pick(FIRE),.8*r),1,0),(ring(bit('thunder-1',.5,2.,1.1),1.),.14,.08)]; c=[(bit('firework-2',3.25,4.9,1,1200),.35,.25)]
    return warm(mix(*a,*(c if crackle>.4 else [])),1.3)

# a plane that goes by, nearest to us at `near`: it comes with a higher note than it goes with, and is duller the farther off it is. `stunt` = [(second, pitch) ...] for a roll
PLANE=os.environ.get('PLANE','1')
def plane(s,near,stunt=None):
    t=T(s); drop,wide=dict([('1',(.13,.55)),('2',(.11,.6)),('3',(.27,.34)),('4',(.15,.5))])[PLANE]; p=1-drop*np.tanh((t-near)/wide/1.1)
    if stunt: p=np.interp(t,[a for a,_ in stunt],[b for _,b in stunt])
    def run(name,rate=1.,lo=60,hi=None): x=rec(name,1,lo,hi); x=x[int(.3*SR):-int(.5*SR)]; q=np.cumsum(p*rate); return N1(np.interp(q%(len(x)-1),np.arange(len(x)),x))
    def putt(hz,long,body,rough):                            # an engine, one stroke after another
        o=np.zeros(len(t)+SR); q=np.cumsum(p*hz)/SR; n=0
        while True:
            i=np.searchsorted(q,n+R.normal(0,.05)); n+=1
            if i>=len(t): return N1(o[:len(t)])
            u=T(long); f=body*p[i]*R.uniform(.96,1.04); o[i:i+len(u)]+=(1,.72,.86,.66,.94,.7,.8)[n%7]*R.uniform(.85,1)*(np.sin(2*pi*f*u)+.6*np.sin(2*pi*f*2.3*u)+rough*R.normal(0,1,len(u)))*np.exp(-u/long*5)
    if PLANE=='1': a=mix((run('generator-2',.92),1,0),(putt(62,.03,210,.35),.55,0),(run('airplane-1',1.1),.45,0))                 # an old fighter
    elif PLANE=='2': a=mix((putt(27,.05,165,.5),1,0),(putt(54,.02,420,.6),.22,0),(run('airplane-2',1.),.35,0))                      # a biplane that chugs
    elif PLANE=='3': a=mix((run('generator-2',1.55),.8,0),(run('airplane-1',1.9),.9,0),(putt(104,.018,330,.3),.35,0))                # a fast one that howls by
    else: a=mix((putt(150,.011,620,.25),.8,0),(run('generator-1',.8,300),.25,0),(tone(s,[(x,175*y) for x,y in zip(t[::2000],p[::2000])],SAW[:12],.01,13),.35,0))  # a toy with a little motor
    d=np.hypot((t-near)/wide*.8,1); w=np.clip(1.6/d-.35,0,1); a=N1(warm(a,1.6)); a=a*w+flt(a,None,1100)*(1-w); return N1(a/d**.9*np.minimum(1,np.minimum(t/.15,(s-t)/.3)))

# ---- the boards: {part: sound}. `all` starts with the show.
def pool():
    s=7.; w=air(s,[(0,380),(1.6,620),(4,900),(s,1150)],.9)*(.62+.38*np.sin(2*pi*np.cumsum(np.interp(T(s),[0,2,s],[.7,1.5,2.6]))/SR))*env(s,(0,0),(1.4,.75),(5,1),(s,1)); low=tone(s,[(0,60),(3,95),(s,130)],((1,1),(2,.7),(3,.5),(4,.3)))*env(s,(0,0),(1.5,.3),(s,.5))
    swirl=mix((w,.62,0),(low,.06,0),(bubbles(s,95,250,900),.28,0))
    glug=mix((bubbles(.55,9,260,620,[3,2,1]),.8,0),(rec('plop_01',.9),.55,.02),(splash(.5,1.1),.25,0))
    sub=lambda at,first:[(rec('slam_03',1.3,cut=.3),.35,at),(whoosh(1.05,500,1500,2600,.8),.34,at),(tone(1.05,[(0,110),(1.05,230)],SAW[:9])*env(1.05,(0,0),(.1,.4),(1.05,1)),.10,at),(bubbles(1.05,24,500,1500),.22,at),(boom(1.,1.,1),.95,at+1.05),(splash(1.2,1.2),.62,at+1.07),(rec('wooden_01',.8),.35,at+1.07),(whoosh(.4,400,1500,1900,.8),.28,at+1.65),(splash(.7,.9),.38,at+1.8),(rec('plop_02',.8),.5,at+1.8),(thud(150),.45,at+2.5)]
    ping=lambda:mix(*[(tone(.9,[(0,1180),(.9,1172)])*np.exp(-T(.9)/.16)*g,1,t) for g,t in ((1,0),(.35,.22),(.14,.44))])
    rest=mix((rec('plop_01',.55),.7,0),(tone(.25,[(0,210),(.25,520)])*hump(.25,.6),.5,0),(splash(1.3,1.5),.85,.04),(splash(1.,1.),.55,1.),(bubbles(.9,22,300,900),.3,.9),(ping(),.33,1.55),(ping(),.33,2.15),*sub(2.5,1),*sub(3.45,0),(bubbles(1.3,34,260,800,[1,2,2,1,.4]),.36,4.85),(whoosh(.9,900,420,260,.25),.3,4.85))
    return dict(swirl=fade(swirl,.3,.3),glug=glug,rest=rest),None
def rocket():
    turn=mix((fade(tone(1.05,[(0,70),(.3,105),(.85,105),(1.05,72)],SAW[:12])),.34,0),(grind(1.),.22,.02),(rec('metal_03',.6,cut=.5),.3,.9))
    L=[]
    for i,t in enumerate(.48+.095*np.arange(6)): d=2.83-t; n=(45,52,57,60,64,69)[i]; L+=[(fade(tone(d,[(0,NOTE(n)*.97),(.2,NOTE(n)),(1.4,NOTE(n)*1.01),(d,NOTE(n+7))],SAW[:9],.006,11),.03,.05)*env(d,(0,.5),(1,.5),(d,1)),.10,t),(rec('laser4',.8+.06*i),.14,t)]
    charge=air(1.7,[(0,500),(1.7,4200)],.5)*env(1.7,(0,0),(1.65,1),(1.7,.2)); b=.85; t=T(b); beam=N1(np.tanh(2.2*(tone(b,[(0,190),(.1,140),(b,118)],SAW)*(1+.5*np.sin(2*pi*37*t))+1.1*air(b,[(0,3000),(b,1500)],1.))))
    return dict(turn=turn,rest=mix((tone(.5,[(0,420),(.5,90)],((1,1),(3,.3))),.16,.05),*L,(charge,.42,1.15),(boom(.5,1.,2),.3,2.9),(fade(beam,.004,.15),.26,2.9),(grit(.65,110,1800,8000,.004),.34,3.03),(boom(2.6,1.3,1.5),1.25,3.63),(boom(.9,1.),.5,4.19),(boom(.9,1.1),.46,4.45),(boom(1.,.9),.5,4.68),*[(mix((thud(R.uniform(110,190)),1,0),(rec(f'metal_0{R.integers(1,9)}',R.uniform(.7,1.2),cut=.3),.5,0)),R.uniform(.14,.3),4.3+i*.085) for i in range(13)],(fade(grit(3.,150,500,3500,.006,[1,1.5,1,.6,.3]),.3,1.),.2,3.95),(fade(air(3.,[(0,500),(3,260)],.9),.3,1.5),.2,3.9))),None
def hills():
    wheels=mix(*[(mix((rec('wooden_02',R.uniform(1.,1.3),cut=.1),.7,0),(thud(170,.1),.4,0)),.3*(.5+t/3),t) for t in np.arange(.1,1.72,.115)],*[(rec('creak2',1.5,cut=.25),.12,t) for t in (.3,.85,1.4)],(grit(1.65,90,300,1800,.008),.10,.08))
    L=[(wheels,1,0),(rec('wooden_01',.8,cut=.3),.4,1.75),(fade(grit(.75,170,3000,9500,.003),.1,.05),.26,1.6),(fade(air(.75,[(0,4200),(.75,6500)],.5)),.18,1.6)]
    for i in range(7): t=2.25+.118*i; L+=[(whistle(.5,900+90*i,2300+150*i,.6),.13,t),(whoosh(.3,700,2600,1800,.2),.14,t),(firework(R.uniform(.7,1.),1 if i in (2,4) else .25),.42,t+.56)]
    L+=[(whistle(.62,520,2100,.8),.24,3.15),(boom(1.8,1.2,1.3),.95,3.75),(grit(1.8,240,2000,8500,.004,[1,2,1.5,.8,.3]),.34,3.85),(roar(1.3,120,1.15),.62,4.0)]
    for i,t in enumerate(np.arange(4.35,6.2,.38)): L+=[(flap(.4,1.15),.34,t)]
    L+=[(fade(grit(2.4,260,2600,8500,.003),.3,.2),.14,4.1),(whoosh(1.,600,2400,1500,.75),.4,5.55),(boom(1.5,1.1,1.2),.95,6.45),(rec('doorClose_2',.8),.3,6.5)]
    for i in range(6): L+=[(firework(R.uniform(.75,1.05),(0,.3,0,.6,1,.2)[i]),.40,6.71+.17*i)]
    return dict(all=mix(*L)),8.4
def trenches():
    L=[]
    for at,land in ((1.65,3.56),(1.83,3.86),(2.01,4.18)): L+=[(cloth(.8),.4,at+.42),(whoosh(.45,300,900,300,.35),.24,at+.42),(rec('slam_02',.9,cut=.5),.45,land),(thud(105),.6,land),(rec('wooden_01',.9,cut=.4),.35,land+.02),(whoosh(1.1,1300,700,350,.12,1.),.4,land+.02)]
    L+=[(rumble(.9,110,13)*env(.9,(0,0),(.1,1),(.5,1),(.9,0)),.42,4.35),(grit(1.1,260,250,2200,.012,[1,2,2,1,.4]),.5,4.4),(boom(.9,.8,.4),.55,4.86),(grind(.7),.36,5.74),(whoosh(.7,250,1300,900,.85),.32,5.74),(thud(90,.4),.5,6.42),(twinkle(.6,7,up=True),.16,6.42)]
    L+=[(plane(2.1,1.05,[(0,1.14),(.6,1.12),(.9,1.45),(1.2,.98),(1.5,1.18),(2.1,.86)]),.5,5.95),(whoosh(.8,500,1500,500,.5),.3,6.6)]
    for i in range(4): t=6.42+.21*i; L+=[(whistle(.45,1000,2500,.8),.13,t),(firework(.75,.5),.36,t+.5)]
    return dict(all=mix(*L),go=.5*plane(3.4,1.2),come=.5*plane(3.5,2.8)),8.3     # the winner's plane starts near and flies off, the other comes nearer
def bay():
    shot=lambda:mix((cannon(),1,0),(whistle(.58,1500,620,.5),.10,.05))
    crash=lambda:mix((boom(.7,.9,1),.6,0),(rec('wooden_01',.7),.6,0),(rec('wooden_03',.8),.5,.05),(grit(.7,60,400,2200,.015,[2,1,.5]),.35,.04))
    L=[(grind(.45),.3,.08),(rec('creak1',.8),.24,.1),(rec('slam_04',1.),.3,.5)]
    for t in (.6,.98,1.36): L+=[(shot(),1.35,t)]
    L+=[(splash(1.,1.1),.6,1.24),(crash(),.55,1.62),(crash(),.55,2.)]
    L+=[(rumble(1.7,75,5)*env(1.7,(0,0),(1.3,1),(1.7,.5)),.36,1.3),(tone(1.6,[(0,62),(1.6,98)],SAW[:10],.01,4)*env(1.6,(0,0),(1.3,1),(1.6,0)),.14,1.35),(bubbles(1.,30,200,700,[.3,1,2]),.3,1.9)]
    L+=[(splash(1.3,1.5),.8,2.66),(splash(1.,1.1),.5,2.82),(roar(1.5,62,.8),.85,2.75),(whoosh(.5,300,1300,700,.7),.4,3.45),(boom(1.,1.1,1),.8,3.88),(splash(1.2,1.3),.75,3.88),(rec('wooden_03',.6),.5,3.9)]
    L+=[(rec('creak1',.55),.55,4.1),(rec('creak3',.5),.55,4.45),(crash(),.5,4.56),(grit(.9,70,300,1800,.02),.3,4.5),(roar(1.,52,.75),.5,4.45),(splash(1.6,1.8),.95,5.08),(bubbles(1.1,40,200,720,[1,2,2,1]),.45,5.3)]
    L+=[(splash(1.3,1.2),.8,5.83),(whoosh(.5,300,1400,900,.6),.35,5.83),(splash(.9,1.),.5,6.44),(rec('creak2',.9),.2,6.45)]
    L+=[(rec('coin.%d'%R.integers(1,10),R.uniform(.5,.75),hi=9500,cut=.35),R.uniform(.10,.22),6.15+1.35*(i/26)) for i in range(26)]
    return dict(all=mix(*L),shot=mix((shot(),1.1,0),(crash(),.55,.64))),7.65
def eruption(kind):                                      # from the first tremor to when the volcano is spent, 3.9 s in
    long=lambda name,s,rate=1.,a=0.,**k:fade(bit(name,a,a+s*rate+.3,rate,out=.05,**k)[:int(s*SR)],.03,.1)
    dark=lambda s:air(s,[(0,420),(.3*s,560),(s,330)],1.3)
    if kind=='1':                                        # one great blast, and a jet that roars on
        return [(rumble(1.,85,11)*env(1.,(0,0),(.8,1),(1,.6)),.5,0),(grit(.8,40,250,1500,.015,[.3,1,2]),.25,0),(boom(2.6,1.3,1.4),1.5,.8),(cannon(.8),.7,.8),(long('campfire-1',3.2,1.5)*env(3.2,(0,1),(2.2,.7),(3.2,0)),.34,.85),(dark(3.2)*env(3.2,(0,1),(2,.6),(3.2,0)),.34,.85)]
    if kind=='2':                                        # thunder that rolls round the mountain
        return [(long('146-thunder',1.,1.3,4.)*env(1.,(0,0),(.9,1),(1,1)),.6,0),(rumble(1.,70,8)*env(1.,(0,0),(.9,1),(1,.5)),.4,0),(warm(ring(bit('cinematic-thunder-massive',0,4.8,1.05),4.,.8),3.),1.45,.8),(bit(*SHOTS[0],.3),.75,.8),(warm(ring(bit('cinematic-thunder-big',0,3.6,1.2),2.2),2.5),.65,1.55),(warm(ring(bit('thunder-1',.5,3.9,1.1),2.2),2.),.6,2.1)]
    if kind=='3':                                        # a fountain: a deep whoomp, then lava that gushes and spatters
        t=T(3.2); gush=.55+.45*np.sin(2*pi*(2.1*t+.25*np.sin(2*pi*.7*t)))**2
        return [(fade(bubbles(.85,18,90,260),.1,.02),.7,0),(rumble(.9,80,7)*env(.9,(0,0),(.8,1),(.9,.5)),.35,0),(whoosh(.35,200,900,1400,.9),.4,.5),(warm(ring(bit('lowFrequency_explosion_000',0,1.9,1.),1.5),3.),.9,.78),(ring(bit('035-explosion',.08,1.9,1.1),1.2),.7,.8),(mix((air(3.2,[(0,700),(.6,1100),(3.2,450)],1.2),1,0),(long('campfire-1',3.2,2.,3.),.6,0))*gush*env(3.2,(0,.6),(.2,1),(2.3,.8),(3.2,0)),.75,.82),(fade(air(3.,[(0,5200),(3,3800)],.7),.2,1.2),.14,.95)]+[(squelch_(R.uniform(.8,1.4)),R.uniform(.35,.6),x) for x in np.arange(1.,3.5,.27)]
    L=[(rumble(1.,85,11)*env(1.,(0,0),(.8,1),(1,.6)),.45,0),(grit(.8,40,250,1500,.015,[.3,1,2]),.3,0),(long('campfire-1',3.1,1.3)*env(3.1,(0,1),(2.4,.7),(3.1,0)),.24,.85)]   # burst after burst, and stones that rain down
    for x,g,q in ((.8,1.35,.85),(1.25,1.1,1.1),(1.62,1.35,.95),(2.1,1.05,1.2),(2.42,1.3,1.),(2.95,.9,1.25)): L+=[(boom(1.,1.,1.4),g*.7,x),(cannon(q),g*.8,x),(whoosh(.5,500,1900,700,.25),.25*g,x+.03)]
    return L+[(grit(3.,230,300,2600,.014,[.2,1,1.6,1.8,1.2,.3]),.42,1.)]
squelch_=lambda k=1.:mix((splash(.8,1.7*k),.6,0),(thud(85/k),.6,0))
def lava():
    squelch=lambda k=1.:mix((splash(.8,1.7*k),.6,0),(thud(85/k),.6,0),(air(.8,[(0,3800),(.8,6000)],.6)*np.exp(-T(.8)/.25),.25,.03))
    rock=lambda k=1.:mix((boom(.8,k,1.2),.8,0),(rec('slam_05',.7),.4,0),(grit(.7,70,300,2000,.016,[2,1,.5,.2]),.5,.03))
    L=eruption(os.environ.get('VOLCANO','1'))
    for i,t in enumerate((1.13,1.33,1.6,1.85,2.18)): L+=[(whoosh(.5,500,1600,700,.3),.2,t)]
    for t,st in ((2.02,0),(2.18,0),(2.33,1),(2.48,0),(2.66,1),(2.8,0),(2.96,1),(3.11,0),(3.27,0)): L+=[(rock(.9),.62,t) if st else (squelch(),.42,t)]
    L+=[(whoosh(.5,1500,700,300,.85),.35,3.08),(rock(1.3),1.15,3.56),(grind(.9),.4,3.66),(squelch(1.2),.75,4.38),(fade(air(1.5,[(0,5200),(1.5,3000)],.7),.05,1.),.28,4.0),(fade(bubbles(1.7,34,110,330),.1,.2),.55,4.6),(fade(rumble(1.6,80,7),.2,.4),.2,4.5)]
    L+=[(squelch(1.1),.9,5.93),(grind(.7),.5,5.95),(whoosh(.7,250,1100,800,.85),.35,5.95),(thud(75,.45),.6,6.65),(rec('slam_06',.7),.35,6.65),(twinkle(.9,11),.18,6.6),(fade(bubbles(1.2,14,110,300),.1,.6),.25,6.9)]
    return dict(all=mix(*L)),8.4
def winter():
    knock=lambda:mix((rec('chip-lay-1',.8),.5,0),(thud(R.uniform(170,250),.16),.5,0),(rec('bookPlace1',1.1),.3,0)); snow=lambda:air(.22,[(0,1500),(.22,700)],.9)*np.exp(-T(.22)/.06)
    L=[(bells(3.3,.22,[(0,.25),(1.4,1),(2.2,.9),(3.3,0)]),.36,0),(whoosh(3.,350,800,300,.5),.22,.1)]
    for i in range(7): t=1.38+.15*i; L+=[(rec('plop_02',1.5+.06*i),.14,t),(knock(),.32,t+.43),(snow(),.26,t+.82)]
    L+=[(whistle(.55,1700,520,.2),.20,2.34),(boom(.8,.8,.3),.75,2.9),(whoosh(.7,1600,800,500,.1,1.),.42,2.9),(rec('wooden_01',.7),.35,2.9)]
    for i,t in enumerate(np.arange(3.32,4.07,.062)): L+=[(mix((rec('wooden_02',1.1+.03*i,cut=.07),.7,0),(thud(190+9*i,.07),.5,0)),.14+.022*i,t)]
    L+=[(tone(.75,[(0,260),(.75,900)],((1,1),(2,.3)),.03,16)*env(.75,(0,0),(.7,1),(.75,0)),.13,3.38),(boom(.7,1.1,1.3),.55,4.15),(rec('spring_03',1.1),.16,4.16),(whoosh(.8,1800,3000,1400,.1),.3,4.16),(grit(.8,50,1500,5000,.005),.2,4.2),(twinkle(1.6,20,(91,96,100,103,108)),.15,4.25),(bells(2.6,.22,[(0,.1),(1.2,1),(2.6,0)]),.38,4.8),(whoosh(2.4,350,900,300,.5),.2,4.85)]
    return dict(all=mix(*L)),7.4
def attic():
    wind=mix((air(6.,[(0,420),(1.5,700),(2.6,460),(4,820),(6,400)],.28),.8,0),(air(6.,[(0,900),(2,620),(3.4,1250),(6,700)],.2),.35,0))*env(6.,(0,0),(.5,1),(5.2,.9),(6,0)); dirt=lambda n:mix((grit(.9,n,200,1700,.016,[1,2,1.6,.8,.3]),.8,0),(whoosh(.7,500,900,300,.15,1.),.4,0))
    L=[(wind,.24,0),(rec('gong_01',.6,lo=90,cut=2.8),.26,.05),(rumble(.95,90,13)*env(.95,(0,0),(.8,1),(.95,.7)),.52,.2),(rec('bell_02',.5,cut=.5)*0,.0,0),(boom(1.,1.,.8),.85,1.12),(dirt(120),.62,1.12),(rec('wooden_03',.7),.3,1.14),(roar(1.,70,.72,.45),.6,1.38),(whoosh(.45,400,1300,900,.8),.34,2.05),(boom(.8,1.,1.2),.9,2.36),(rec('slam_01',.75),.5,2.36),(grit(.4,50,400,2500,.01),.3,2.4)]
    L+=[(mix((rec('wooden_02',.9,cut=.1),.6,0),(thud(140,.1),.4,0)),.26,t) for t in np.arange(2.6,2.84,.05)]
    L+=[(rec('creak3',.5),.5,2.84),(rec('creak1',.6),.4,3.05),(grind(.7),.55,2.86),(rumble(.75,80,9),.34,2.85),(roar(.8,58,.7),.34,2.9),(boom(1.,.9,.5),.8,3.52),(dirt(110),.5,3.4),(boom(.7,1.,.6),.6,3.92),(dirt(110),.5,3.94),(whoosh(.45,300,1300,900,.7),.34,3.92),(thud(78,.5),.62,4.44),(rec('slam_06',.75),.45,4.44),(grit(.5,40,300,1800,.012,[2,1,.4]),.3,4.46),(rumble(.6,90,9)*env(.6,(0,1),(.6,0)),.3,4.7),(grind(.5),.24,4.72),(twinkle(.8,8,(76,79,83,88)),.10,4.5)]
    return dict(all=mix(*L)),6.
def stadium():
    s=3.12; t=T(s); f=2*pi*np.cumsum(58+10*np.sin(2*pi*1.7*t))/SR; buzz=N1(air(s,[(0,3600),(.9,3300),(1.05,5200),(1.5,3600),(2.7,3300),(s,3900)],.4)*(.5+.5*np.sin(f))**2)*env(s,(0,0),(.2,.7),(.95,.7),(1.1,1),(2.9,1),(s,0))
    murmur=crowd(3.3,46,1.05,((520,1.),(980,.5),(2300,.15)))*env(3.3,(0,.0),(.5,.5),(2.2,.6),(3.1,1),(3.3,.7)); cheer=crowd(4.,150,1.28,clap=.2)*env(4.,(0,0),(.08,1),(1.3,.9),(4,0)); again=crowd(2.9,80,1.2,clap=.2)*env(2.9,(0,0),(.9,.8),(1.9,.7),(2.9,0))
    go=lambda d,k=1.:mix((whoosh(d,350*k,1250*k,400*k,.5),1,0),(cloth(.9),.2,d*.4))
    L=[(buzz,.20,0),(murmur,.20,0),(go(1.3),.42,.1),(go(.8,1.1),.42,.75),(go(1.1,.95),.40,1.45),(go(.9,1.2),.52,2.3),(twinkle(.3,4,(96,100,103)),.14,.96),(bell(NOTE(93),1.6),.34,3.12),(bell(NOTE(100),1.4),.24,3.15),(rec('dropLeather',.9),.35,3.1),(twinkle(1.1,15,(91,96,100,103,108)),.15,3.2),(cheer,.62,3.12),(again,.46,4.8),(go(1.1),.36,3.7),(go(.96),.44,4.44),(go(.9,1.1),.36,5.2),(go(.96),.46,5.84),(go(.9,1.15),.44,6.75)]
    return dict(all=mix(*L)),7.7
def fort():
    L=[(flap(.46,.8+.1*min(1,t/2)),(.26+.3*min(1,t/1.2))*(1 if t<3.2 else max(.15,1-(t-3.2)/1.5)),t) for t in np.arange(.08,4.4,.66)]
    s=1.75; fire=mix((air(s,[(0,500),(.2,900),(1.1,750),(s,350)],1.3)*env(s,(0,0),(.08,1),(1.05,1),(s,0)),1,0),(rumble(s,120,17)*env(s,(0,0),(.1,1),(1.1,1),(s,0)),.5,0),(grit(s,150,600,4000,.007),.35,0))
    L+=[(roar(1.15,82,1.,.35),.95,.42),(fire,.95,1.43),(roar(1.,66,.95),.34,1.45),(fade(grit(2.,130,500,3500,.007,[1,1.4,1,.5,.2]),.1,.8),.3,2.5),(whoosh(1.4,900,500,260,.2,1.),.34,2.4)]
    L+=[(cloth(.7),.6,3.25),(whoosh(.7,500,1300,700,.5),.3,3.25),(cloth(.85),.45,3.41),(cloth(.9),.45,3.63),(thud(150,.2),.5,3.93),(thud(180,.2),.35,4.15),(rec('dropLeather',.8),.4,3.93),(twinkle(.8,9),.14,3.4),(roar(.8,90,1.05),.24,4.)]
    return dict(all=mix(*L)),5.1
def clouds():
    L=[(air(4.5,[(0,700),(4.5,500)],.4)*env(4.5,(0,0),(.4,1),(4,.6),(4.5,0)),.07,0)]
    for i,n in enumerate((60,64,67,72)):
        t=.2+.4*i; z=.5; q=T(z); zap=N1(tone(z,[(0,NOTE(n+12)*.5),(.16,NOTE(n+12)),(z,NOTE(n+14))],SAW[:10],.02,31)*(1+.6*np.sign(np.sin(2*pi*53*q)))); L+=[(firework(1.15,.3),.42,t),(fade(zap,.01,.1)*env(z,(0,1),(z,.5)),.20,t+.02),(grit(.45,60,2500,9000,.003),.26,t+.05),(whoosh(.45,800,2600+300*i,2000,.8),.34,t+.1)]+[(bell(NOTE(n+k),1.5),.26,t+.02) for k in (12,19)]
    L+=[(firework(.7,1),1.1,1.92),(firework(.95,.3),.75,2.0),(firework(1.1,1),.5,2.25),(fade(rumble(1.9,100,6),.05,1.4),.34,2.05),(grit(.8,110,2200,9000,.003,[3,1,.4]),.34,1.92),(mix(*[(bell(NOTE(n),1.4),.5,.055*i) for i,n in enumerate((72,74,76,79,81,84,86,88,91,93,96,98,100,103))]),.26,2.05),(twinkle(1.5,18,(91,96,98,100,103,108)),.14,2.3),(firework(1.1,1),.6,2.67),(twinkle(.3,5),.22,2.67),(firework(.95,1),.6,3.07),(twinkle(.3,5),.2,3.07)]
    return dict(all=mix(*L)),4.5
BOARDS=dict(pool2d=pool,rocket2d=rocket,hills2d=hills,trenches2d=trenches,bay2d=bay,lava2d=lava,winter2d=winter,attic2d=attic,stadium2d=stadium,fort2d=fort,clouds2d=clouds)
OUT=os.environ.get('OUT','assets/win'); LOUD=.22; MARK=.05
def room(a):
    o=np.r_[a,np.zeros(int(.25*SR))]
    for t,g in ((.013,.12),(.023,.10),(.037,.08),(.059,.06),(.097,.045),(.151,.03)): i=int(t*SR);o[i:i+len(a)]+=a*g
    return o
def make(b):
    global R; R=np.random.default_rng(zlib.crc32(b.encode())); parts,end=BOARDS[b](); w=int(.05*SR); phone=lambda a:flt(a,220); level=lambda a,w=w:np.sqrt(np.convolve(phone(a)**2,np.ones(w)/w,'same'))
    A={k:flt(room(a),60) for k,a in parts.items()}; top=max(np.percentile(level(a),99.5) for a in A.values()); A={k:a/top for k,a in A.items()}
    near=lambda a:np.convolve(a,np.ones(3*w)/3/w,'same'); A={k:a*near(np.clip((.28/np.maximum(maximum_filter1d(level(a,2*w)[::64],int(.3*SR/64)).repeat(64)[:len(a)],.01))**.5,1,2.4)) for k,a in A.items()}   # quiet stretches come up, for a phone is small; blasts stay as they are
    top=max(np.percentile(level(a),99.5) for a in A.values())
    out=[np.zeros(int(MARK*SR)),np.sin(np.arange(220)*.35)*.8,np.zeros(int(.05*SR))]; at=sum(map(len,out)); where={}; note=[]
    for k,a in A.items():
        if end and k=='all': a=fade(a[:int(end*SR)],.002,.35)
        a=a*LOUD/top; a=np.where(abs(a)>.55,np.sign(a)*(.55+.37*np.tanh((abs(a)-.55)/.37)),a); e=np.nonzero(abs(a)>.0012)[0][-1]; a=a[:e+1]; a[-400:]*=np.linspace(1,0,400)
        where[k]=[round(at/SR,4),round(len(a)/SR,3)]; out+=[a,np.zeros(int(.05*SR))]; at+=len(a)+int(.05*SR); note.append(f'{k} {len(a)/SR:.2f}s peak {abs(a).max():.2f}')
    os.makedirs(OUT,exist_ok=True); subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','96k',f'{OUT}/{b}.mp3'],input=np.concatenate(out).astype(np.float32).tobytes(),check=True); return b,where,note
if __name__=='__main__':
    names=[x for x in sys.argv[2:] if x in BOARDS] or list(BOARDS); f='js/win-sounds.js' if OUT=='assets/win' else OUT+'/where.js'; old=json.loads(open(f).read().split('WHERE = ')[1].rstrip().rstrip(';')) if os.path.exists(f) else {}
    with ProcessPoolExecutor(4) as p:
        for b,w,n in p.map(make,names): old[b]=w; print(b,*n,sep=' | ',flush=True)
    open(f,'w').write('// Made by tools/winsounds.py: where each part is in assets/win/<board>.mp3: [start, length] in seconds after the short tone at the front.\nexport const WHERE = '+json.dumps({b:old[b] for b in BOARDS if b in old})+';\n')
