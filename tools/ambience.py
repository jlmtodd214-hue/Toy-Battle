"""Background sounds for the boards: two ideas for each (a: calm, b: livelier), each a loop with no seam.
Recordings: npm package game-sound-effects 0.2.6 (all CC0: Kenney, OpenGameArt and FSD50K/Freesound authors); the rest is made here.
Run: python3 tools/ambience.py <folder of the package>/public/sounds <out folder> [seconds]"""
import os;os.environ['OPENBLAS_NUM_THREADS']='1'
from functools import cache
import sys,subprocess,numpy as np,scipy.signal as sg
from concurrent.futures import ProcessPoolExecutor
SRC,OUT=sys.argv[1:3];SR=32000;LEN=float(sys.argv[3]) if len(sys.argv)>3 else 40;N=int(LEN*SR);R=None
def filt(a,lo,hi):
    if lo:a=sg.sosfilt(sg.butter(2,lo,'high',fs=SR,output='sos'),a)
    if hi:a=sg.sosfilt(sg.butter(2,hi,'low',fs=SR,output='sos'),a)
    return a
@cache
def load(f,lo=150,hi=9000):
    g='sci-fi-sounds' if f.startswith(('space','engine','computer','laser','explosion','lowFreq')) else None
    for d in ([g] if g else ['opengameart','freesound','rpg-audio','impact-sounds']):
        p=subprocess.run(['ffmpeg','-v','error','-i',f'{SRC}/{d}/{f}.mp3','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True)
        if p.returncode==0:break
    else:raise ValueError('no '+f)
    a=filt(np.frombuffer(p.stdout,np.float32).astype(float),lo,hi);w=int(.05*SR);return a/(np.sqrt(np.convolve(a**2,np.ones(w)/w,'same').max())+1e-9)
def put(o,x,at,g=1):
    i=int(at*SR)%N;x=x*g
    while len(x):n=min(len(x),N-i);o[i:i+n]+=x[:n];x=x[n:];i=0
def slow(lo=.5,parts=4):  # rises and falls gently, and ends as it began
    t=np.arange(N)/N;y=sum(np.sin(2*np.pi*(k*t+R.random()))/k for k in range(1,parts+1));y=(y-y.min())/np.ptp(y);return lo+(1-lo)*y
def noise(lo,hi,tilt=1):  # wind, rumble, surf: noise of any colour, round without a seam
    f=np.fft.rfftfreq(N,1/SR);m=np.zeros(len(f));k=(f>1);m[k]=f[k]**-tilt/(1+(lo/f[k])**4)/(1+(f[k]/hi)**4)
    y=np.fft.irfft(m*np.exp(2j*np.pi*R.random(len(f))),N);return y/y.std()
def bed(f,lo=120,hi=9000,g=2.5):  # a recording laid over itself in pieces so that it never ends
    a=load(f,lo,hi);n=min(int(g*SR),len(a)*2//3)//2*2;w=np.sin(np.pi*(np.arange(n)+.5)/n);h=N/round(N/(n/2));o=np.zeros(N)
    for i in range(round(N/h)):s=R.integers(0,len(a)-n);p=a[s:s+n];put(o,p/(p.std()+1e-3)*w,i*h/SR)
    return o/o.std()
def some(o,names,every,g,lo=200,hi=9000,far=0,first=1.2,vary=.35):  # now and then one of these; far: heard from far away
    C=[load(n,lo,hi) for n in names];t=first;i=R.integers(len(C))
    while t<LEN-1:
        x=C[i%len(C)];x=np.interp(np.arange(0,len(x)-1,R.uniform(.94,1.06)),np.arange(len(x)),x);n=min(len(x),400);x=x.copy();x[-n:]*=np.linspace(1,0,n)
        if far:x=echo(x,far)
        put(o,x,t,g*R.uniform(1-vary,1));i+=1+R.integers(max(1,len(C)-1));t+=every*R.uniform(.65,1.35)
def echo(x,s):
    n=int(s*SR);ir=R.standard_normal(n)*np.exp(-np.arange(n)/n*5);ir=filt(ir,200,3000);ir/=np.sqrt((ir**2).sum());return sg.fftconvolve(np.r_[x,np.zeros(n)],ir)[:len(x)+n]*.7+np.r_[x,np.zeros(n)]*.35
def note(m,d=1.6,kind='box'):
    t=np.arange(int(d*SR))/SR;f=440*2**((m-69)/12);p={'box':((1,1,1),(4,.25,.4),(6.3,.08,.2)),'harp':((1,1,1),(2,.4,.6),(3,.16,.4),(4,.07,.3)),'bell':((.5,.5,1),(1,1,.9),(1.19,.6,.7),(1.5,.35,.5),(2,.5,.4),(2.7,.2,.3))}[kind]
    return sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t/d*4/s) for k,a,s in p)*np.minimum(1,t/.004)*np.minimum(1,(d-t)/.05)
def tune(o,T,beat,at,g,kind='box',far=.8):
    for m,b in T:
        if m:put(o,echo(note(m,max(1.4,b*beat*1.6),kind),far),at,g)
        at+=b*beat
def pad(ch,each,g):  # soft held chords
    o=np.zeros(N);k=round(LEN/each);d=LEN/k
    for i in range(k):
        n=int(d*1.7*SR);t=np.arange(n)/SR;w=np.sin(np.pi*np.arange(n)/n)**2
        for m in ch[i%len(ch)]:
            f=440*2**((m-69)/12)
            for q in(-.6,.6):put(o,(np.sin(2*np.pi*(f+q)*t)+.25*np.sin(4*np.pi*f*t))*w,i*d,g)
    return o
def beeps(o,every,g):
    t=.8
    while t<LEN-1:
        for i in range(R.integers(2,6)):
            n=int(.07*SR);x=np.sin(2*np.pi*R.choice([880,1175,1320,1760,990])*np.arange(n)/SR)*np.hanning(n);put(o,echo(x,.3),t+i*.1,g)
        t+=every*R.uniform(.6,1.4)
def ping(o,every,g):
    t=1.0
    while t<LEN-2:x=np.arange(int(1.8*SR))/SR;put(o,echo(np.sin(2*np.pi*760*x)*np.exp(-x*3.2)*np.minimum(1,x/.01),1.6),t,g);t+=every
def surf(every=6.5):  # waves that roll in and draw back
    k=round(LEN/every);d=LEN/k;t=np.arange(N)/SR%d/d;e=np.where(t<.35,(t/.35)**2,np.exp(-(t-.35)*4.5));return noise(150,1200,.5)*(.25+.75*e)*.8+noise(900,6000,.3)*e**1.6*.35
def bubble(o,every,g,low=260):
    t=.3
    while t<LEN-1:
        f=R.uniform(.7,1.6)*low;n=int(R.uniform(.05,.13)*SR);x=np.arange(n)/n;put(o,np.sin(2*np.pi*np.cumsum(f*(1+.9*x**2))/SR)*np.sin(np.pi*x)**.7,t,g*R.uniform(.4,1));t+=every*R.exponential()
J=[(76,1),(76,1),(76,2),(76,1),(76,1),(76,2),(76,1),(79,1),(72,1.5),(74,.5),(76,4),(77,1),(77,1),(77,1.5),(77,.5),(77,1),(76,1),(76,1),(76,.5),(76,.5),(79,1),(79,1),(77,1),(74,1),(72,4)]  # Jingle Bells, 1857
def make(k):
    global R;R=np.random.default_rng(sum(map(ord,k))*7);o=np.zeros(N);z=k[:-2];b=k[-1]=='b'
    wind=lambda lo,hi,m=.35:noise(lo,hi,.8)*slow(m,6)
    if z=='winter':
        o+=wind(200,700,.25)*.8+noise(1200,3500,.4)*slow(.05,7)*.18
        if b:
            for t in np.arange(.4,LEN-.5,.5):put(o,load(f'tambourine-{1+int(t*2)%4}',3000,11000),t,.22*(1 if t%1<.45 else .6))
            tune(o,J,.42,1,.55)
            if LEN>34:tune(o,J,.42,LEN/2+1,.55)
        else:some(o,['footstep_snow_000','footstep_snow_002','footstep_snow_003'],.62,.55,first=3.2);some(o,['chime-1','chime-2'],6,1.1,far=1.5,first=2)
    if z=='stadium':
        o+=bed('crowd-1',150,5000)*slow(.6)*.8;some(o,['applause-1'],15,1.3,far=.8,first=2)
        if b:some(o,['whoosh-1','whoosh-2'],3.2,1.1,first=1);some(o,['drum-3','drum-4'],.5,.7,80,far=.6,first=2.4,vary=.1);some(o,['trumpet-1','trumpet-2'],13,.6,far=1.2,first=4.5)
        else:o+=wind(300,900)*.3
    if z=='fort':
        o+=wind(250,900)*.4;some(o,['bird-1','bird-2','bird-3','bird-5'],3.4,.6,900,far=.4,first=.6)
        if b:some(o,['clang-1','clang-3','clang-1'],1.5,.42,far=1,first=1.6);some(o,['horse-1'],11,.5,far=.8,first=3.4);some(o,['trumpet-2'],17,.45,far=1.8,first=5.2)
        else:o+=bed('water_flow-3',300,6000)*.55
    if z=='clouds':
        o+=wind(400,1500,.25)*.5+pad([(60,64,67,71),(57,60,64,67),(65,69,72,76),(55,62,67,71)],5,.16 if b else .2)
        if b:
            t=.8
            while t<LEN-3:
                for i,m in enumerate(R.choice([72,74,76,79,81,84,88],5)):put(o,echo(note(int(m),1.8,'harp'),1.2),t+i*.22,.35)
                t+=R.uniform(2.4,3.8)
        else:some(o,['bird-4'],8,.6,1000,far=1.6,first=3)
    if z=='rocket':
        o+=bed('spaceEngine_001',90,1500)*.35+bed('spaceEngineLarge_001',150,2500)*slow(.6)*.4+noise(120,400,.6)*.2;beeps(o,4.5 if b else 2.6,.6)
        if b:some(o,['laserSmall_000','laserSmall_002','laserLarge_001','laserSmall_003'],1.5,.8,far=1.6,first=1.2);some(o,['explosionCrunch_001','lowFrequency_explosion_000','explosionCrunch_003'],5,.8,60,far=1.8,first=2.6)
        else:some(o,['computerNoise_001','computerNoise_003'],9,.5,far=.5,first=2.5)
    if z=='lava':
        o+=noise(100,320,.7)*slow(.4,6)*(.35 if b else .45)
        if b:o+=bed('crickets-2',1500,8000)*.16;some(o,['bird-1','bird-5','bird-3','bird-2'],2.6,.55,900,far=.7,first=.5);some(o,['monkey-1'],12,.6,far=1,first=3);some(o,['roar-2'],16,.6,80,far=1.8,first=5.5);bubble(o,.5,.3,170)
        else:bubble(o,.16,1,190);o+=bed('campfire-1',200,7000)*.35
    if z=='attic':
        o+=wind(260,650,.15)*.7+bed('crickets-1',1500,7000)*.16;some(o,['owl-1','owl-3'],8,.75,far=1,first=1)
        if b:some(o,['wolf_howl-1','wolf_howl-2'],13,.6,far=2,first=3.6);some(o,['crow-1'],7,.4,far=.9,first=2.6);[put(o,echo(note(50,5,'bell'),2),t,.5) for t in np.arange(.3,LEN-4,LEN/4)]
        else:some(o,['leaves-2','leaves-4'],6,.3,far=.4,first=4)
    if z=='bay':
        o+=surf()*1.1;some(o,['seagull-2','seagull-4','seagull-5'],3.6,.45,900,far=.9,first=.9)
        if b:some(o,['gate-2','gate-3','creak1','creak2'],4.2,.4,far=.3,first=1.8);[put(o,echo(note(76,2.4,'bell'),1),t+d,.3) for t in np.arange(2.6,LEN-3,LEN/3) for d in(0,.45)];some(o,['firework-3','firework-4'],14,.7,60,far=2.2,first=5)
    if z=='trenches':
        o+=wind(180,600)*.55;some(o,['explosionCrunch_000','explosionCrunch_002','explosionCrunch_004'],4,1.3,60,1400,far=2,first=1)
        if b:o+=bed('airplane-1',90,2500)*slow(.05,3)*.6;some(o,['gunshot-1','gunshot-2','gunshot-3'],1.6,.3,200,2500,far=1.4,first=1.8);some(o,['drumroll-1'],9,.4,far=.6,first=4)
        else:some(o,['bird-2'],9,.5,900,far=1.2,first=3)
    if z=='pool':
        if b:o+=noise(120,420,.6)*slow(.5)*.7;bubble(o,.22,.45,420);some(o,['bubbles-1','bubbles-4'],5,.5,first=1.8);ping(o,LEN/round(LEN/5),.45)
        else:o+=bed('water_flow-2',250,6000)*slow(.55)*.6;some(o,['splash-3','splash-5','swim-1','splash-2'],2.7,.5,far=.3,first=1);some(o,['bird-2','bird-3'],5,.4,900,far=.6,first=.5)
    if z=='hills':
        if b:o+=bed('crickets-4',1200,7000)*.22+bed('campfire-1',200,8000)*.55;some(o,['frog-1','frog-2','frog-3'],2.3,.38,far=.7,first=1.2);some(o,['owl-2'],10,.5,far=1.2,first=4)
        else:o+=bed('water_flow-3',350,7000)*.42+wind(300,1000)*.25;some(o,['bird-1','bird-2','bird-3','bird-5'],2.4,.55,900,far=.4,first=.4);some(o,['bee-2','bee-4'],10,.22,first=3)
    w=int(.4*SR);m=np.sqrt(np.convolve(np.r_[o,o[:w]]**2,np.ones(w)/w,'same')[:N]);o=o/np.percentile(m,80)*.13;o=np.tanh(o/.6)*.6
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','64k',f'{OUT}/{k}.mp3'],input=o.astype(np.float32).tobytes(),check=True);o.astype(np.float32).tofile(f'{OUT}/{k}.f32')
    return f'{k:11s} peak {abs(o).max():.2f}  quietest/loudest {m.min()/m.max():.2f}  join {abs(o[0]-o[-1]):.3f}'
if __name__=='__main__':
    with ProcessPoolExecutor(4) as p:
        for l in p.map(make,[z+'-'+v for z in 'winter stadium fort clouds rocket lava attic bay trenches pool hills'.split() for v in 'ab']):print(l)
