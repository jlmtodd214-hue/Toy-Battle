"""Music for the boards: one tune of our own, played on each board by other instruments. All of it is made here, no recordings.
Run: python3 tools/music.py <out folder>   (writes <board>.mp3, a loop with no seam, and <board>.f32 for tools)"""
import os;os.environ['OPENBLAS_NUM_THREADS']='1'
import sys,subprocess,numpy as np,scipy.signal as sg
from functools import lru_cache
from concurrent.futures import ProcessPoolExecutor
SR=32000
MODE={'major':[0,2,4,5,7,9,11],'dorian':[0,2,3,5,7,9,10],'minor':[0,2,3,5,7,8,11]}
_=None  # a rest; else (step of the scale, eighths)
A=[[(4,1),(_,1),(4,1),(5,1),(4,1),(2,1),(0,2)],[(1,1),(_,1),(1,1),(2,1),(3,2),(1,2)],[(2,1),(_,1),(2,1),(4,1),(7,2),(5,1),(4,1)],[(5,1),(4,1),(3,1),(1,1),(4,2),(_,2)],
   [(4,1),(_,1),(4,1),(5,1),(4,1),(2,1),(0,2)],[(1,1),(_,1),(1,1),(3,1),(5,2),(3,2)],[(7,1),(_,1),(6,1),(5,1),(4,1),(2,1),(3,1),(1,1)],[(0,1),(_,1),(0,1),(1,1),(0,2),(_,2)]]
B=[[(5,3),(4,1),(5,2),(7,2)],[(4,3),(2,1),(4,4)],[(3,3),(2,1),(3,2),(5,2)],[(4,4),(_,1),(4,1),(5,1),(6,1)],
   [(7,3),(6,1),(7,2),(9,2)],[(8,3),(7,1),(5,2),(3,2)],[(5,1),(_,1),(4,1),(3,1),(3,1),(2,1),(1,2)],[(0,2),(4,2),(7,2),(_,2)]]
CA=[(0,0),(4,4),(0,0),(3,4),(0,0),(1,1),(0,4),(0,0)];CB=[(3,3),(0,0),(1,1),(4,4),(5,5),(1,1),(3,4),(0,0)]  # two chords to a bar
def env(n,a,r):t=np.arange(n)/SR;return np.minimum(1,t/a)*np.minimum(1,(n/SR-t)/r).clip(0)
def lp(x,f):return sg.sosfilt(sg.butter(2,min(f,SR*.45),'low',fs=SR,output='sos'),x)
def hp(x,f):return sg.sosfilt(sg.butter(2,f,'high',fs=SR,output='sos'),x)
def harm(f,n,amps,vib=0,rate=5.3):
    t=np.arange(n)/SR;p=2*np.pi*np.cumsum(f*(1+vib*np.sin(2*np.pi*rate*t)*np.minimum(1,t/.25)))/SR;return sum(a*np.sin(k*p+k*k) for k,a in amps if k*f<SR*.42)
SAW=[(k,1/k) for k in range(1,16)]
@lru_cache(None)
def tone(kind,m,d):  # one note: instrument, midi number, seconds
    f=440*2**((m-69)/12);R=np.random.default_rng(m);ring=lambda s:np.arange(int(s*SR))/SR
    dec=lambda s,P:sum(a*np.sin(2*np.pi*f*k*ring(s))*np.exp(-ring(s)*q) for k,a,q in P if k*f<SR*.45)*env(int(s*SR),.002,.05)
    if kind in('lute','uke','harp','pizz'):  # a plucked string
        s,bright,keep={'lute':(1.1,4500,.994),'uke':(.7,3500,.988),'harp':(1.9,3200,.997),'pizz':(.45,1800,.975)}[kind];p=max(2,int(SR/f-.5));n=int(s*SR*1.05)+p;x=np.zeros(n);x[:p]=R.uniform(-1,1,p);x=lp(x,bright);a=np.zeros(p+2);a[0]=1;a[p]=a[p+1]=-keep/2;y=sg.lfilter([1],a,x);r=f*(p+.5)/SR;y=np.interp(np.arange(0,n-1,r),np.arange(n),y)[:int(s*SR)];return hp(y,70)*env(len(y),.001,.08)
    if kind=='marimba':return dec(.6,((1,1,8),(3.9,.35,22),(9.2,.1,40)))
    if kind=='box':return dec(1.5,((1,1,3.5),(3,.12,6),(5.4,.22,11),(8.9,.06,20)))
    if kind=='bell':return dec(1.8,((1,1,3),(2,.4,4),(2.76,.3,7),(5.4,.15,12)))
    if kind=='steel':return dec(.9,((1,1,5),(2,.75,6.5),(3,.3,9),(4.02,.22,12)))*(1+.12*np.sin(2*np.pi*6*ring(.9)))
    n=int((d+.09)*SR)
    if kind=='flute':return (harm(f,n,((1,1),(2,.22),(3,.07)),.004)+.05*lp(R.standard_normal(n),5000))*env(n,.03,.07)
    if kind=='whistle':return (harm(f,n,((1,1),(2,.05)),.007,5.8)+.03*hp(R.standard_normal(n),2000))*env(n,.035,.06)
    if kind=='brass':
        x=harm(f,n,SAW,.003);k=np.minimum(1,np.arange(n)/SR/.05);return (lp(x,1100)*(1-k*.6)+lp(x,3000)*k*.6)*env(n,.022,.07)*(.75+.25*np.exp(-np.arange(n)/SR*7))
    if kind=='accordion':return lp(harm(f*1.003,n,SAW)+harm(f*.997,n,SAW)+.5*harm(f*2,n,SAW),3800)*env(n,.03,.06)
    if kind=='fiddle':return hp(lp(harm(f,n,SAW,.006),4200),250)*env(n,.045,.07)
    if kind=='organ':return harm(f,n,((1,1),(2,.8),(3,.5),(4,.4),(6,.25),(8,.2)),.002,6.5)*env(n,.015,.06)
    if kind=='saw3':return lp(harm(f,n,[(k,1/k) for k in range(1,14,2)],.003)+.6*harm(f*1.006,n,SAW),2600)*env(n,.008,.06)
    if kind=='theremin':return harm(f,n,((1,1),(2,.16),(3,.05)),.013,5.6)*env(n,.07,.09)
    if kind=='pad':return lp(harm(f*1.004,n,SAW)+harm(f*.996,n,SAW),1300)*env(n,.35,.45)
    if kind=='choir':return (lp(harm(f*1.003,n,SAW,.004)+harm(f*.996,n,SAW,.005,4.7),900)+.4*sg.sosfilt(sg.butter(2,(900,1400),'band',fs=SR,output='sos'),harm(f,n,SAW)))*env(n,.3,.45)
    if kind=='bass':n=int(min(d+.08,.6)*SR);return harm(f,n,((1,1),(2,.6),(3,.35),(4,.2),(5,.1)))*env(n,.006,.05)*np.exp(-np.arange(n)/SR*3.5)
    raise ValueError(kind)
@lru_cache(None)
def drum(k):
    R=np.random.default_rng(len(k)*31+ord(k[0]));t=lambda s:np.arange(int(s*SR))/SR;N=lambda s:R.standard_normal(int(s*SR))
    sw=lambda s,a,b,q,d:np.sin(2*np.pi*np.cumsum(b+(a-b)*np.exp(-t(s)*q))/SR)*np.exp(-t(s)*d)
    x={'kick':lambda:sw(.3,190,62,28,13)+.25*lp(N(.3),2500)*np.exp(-t(.3)*130),'tom':lambda:sw(.35,190,120,16,11)+.1*lp(N(.35),1500)*np.exp(-t(.35)*60),'bongo':lambda:sw(.18,420,330,30,24),'bongo2':lambda:sw(.22,300,235,30,19),
       'snare':lambda:.6*hp(N(.18),1300)*np.exp(-t(.18)*24)+.6*sw(.18,240,190,20,24),'tick':lambda:.6*hp(N(.09),1300)*np.exp(-t(.09)*48)+.3*sw(.09,240,200,20,40),'hat':lambda:hp(N(.05),6000)*np.exp(-t(.05)*85),
       'shaker':lambda:hp(N(.09),4500)*np.sin(np.pi*t(.09)/.09)**2,'tamb':lambda:hp(N(.16),6500)*np.exp(-t(.16)*26)*(1+.6*np.sin(2*np.pi*37*t(.16))),'wood':lambda:sw(.09,1150,980,60,55),'clap':lambda:sg.sosfilt(sg.butter(2,(900,3500),'band',fs=SR,output='sos'),N(.14))*np.exp(-t(.14)*30),
       'sleigh':lambda:sum(np.sin(2*np.pi*f*t(.2)+f) for f in(4300,5150,6100,7350,8200))*np.exp(-t(.2)*20)*(1+.5*np.sin(2*np.pi*31*t(.2)))+hp(N(.2),7000)*np.exp(-t(.2)*24),'timp':lambda:sw(.7,120,98,20,6)+.4*sw(.7,190,147,20,8)}[k]()
    return x/abs(x).max()*env(len(x),.0008,.01)
# speed, first note, scale, swing, tune (first time / middle / last), chords' way and instrument, long notes, drums {name: sixteen places to a bar, louder when 2}
P=lambda s:[(i,int(c)) for i,c in enumerate(s.replace(' ','')) if c!='.' ]
SONG={
 'winter':(108,72,'major',.5,('box','flute','bell'),('off','pizz'),'choir',{'sleigh':'2.1.2.1.2.1.2.1.','kick':'1.......1.......','wood':'....1.......1.1.'}),
 'stadium':(118,67,'major',.5,('brass','fiddle','brass'),('off','pizz'),'pad',{'snare':'2..12.112..12.1.','timp':'2.......1.......','clap':'....1.......1...','kick':'1.......1.......'}),
 'fort':(104,67,'dorian',.54,('flute','lute','brass'),('strum','lute'),None,{'tom':'2.....1.2.......','tamb':'....1.......1.1.','tick':'..........1.....'}),
 'clouds':(92,65,'major',.5,('harp','flute','bell'),('arp','harp'),'choir',{'shaker':'1...1...1...1...'}),
 'rocket':(114,62,'minor',.5,('saw3','theremin','saw3'),('arp','lute'),'pad',{'kick':'2...2...2...2...','clap':'....1.......1...','hat':'..1...1...1...1.'}),
 'lava':(106,64,'dorian',.5,('marimba','flute','marimba'),('off','pizz'),None,{'tom':'2..1..1.2..1....','bongo':'..1.1..1..1.1.11','bongo2':'1.....1.....1...','shaker':'1.1.1.1.1.1.1.1.'}),
 'attic':(98,64,'minor',.56,('box','theremin','organ'),('off','organ'),None,{'wood':'1...2...1...2...','kick':'1.......1.......','tick':'......1.......1.'}),
 'bay':(112,62,'minor',.667,('accordion','fiddle','accordion'),('off','lute'),None,{'kick':'2.......2.......','clap':'....1.......1...','tamb':'..1...1...1...1.'}),
 'trenches':(110,65,'major',.5,('whistle','brass','whistle'),('off','pizz'),None,{'tick':'2..12.112..12222','snare':'....1.......1...','kick':'2.......2.......'}),
 'pool':(110,67,'major',.5,('steel','marimba','steel'),('off','uke'),None,{'shaker':'2.1.2.1.2.1.2.1.','kick':'2.....1.2.......','bongo':'...1..1....1..1.','wood':'....1.......1...'}),
 'hills':(112,69,'major',.6,('flute','fiddle','whistle'),('strum','lute'),None,{'tom':'2..1..1.2..1..1.','tamb':'....1.......1...'})}
def make(k):
    bpm,root,mode,swing,lead,(way,inst),held,drums=SONG[k];R=np.random.default_rng(5);e=30/bpm;bar=8*e;N=int(round(32*bar*SR))
    note=lambda s,o=0:root+12*(s//7)+MODE[mode][s%7]+12*o;stem={n:np.zeros(N) for n in('lead','second','chords','bass','held','drums')}
    def at(b,x16):q=x16/2;w=q%2;return b*bar+e*(q-q%2+((w*2*swing) if w<=1 else 2*swing+(w-1)*(2-2*swing)))
    def put(s,x,t,g=1):
        i=int(t*SR)%N;x=x*g;o=stem[s]
        while len(x):n=min(len(x),N-i);o[i:i+n]+=x[:n];x=x[n:];i=0
    up=1 if root<66 and lead[0] not in('brass','accordion','saw3') else 0
    for b in range(32):
        part=b//8;B_=part==2;who=lead[(0,1,1,2)[part]];p=0;cs=(CB if B_ else CA)[b%8]
        for s,d in(B if B_ else A)[b%8]:
            if s is not None:
                t=at(b,p*2);l=at(b,(p+d)*2)-t;o=up if who!='brass' else 0
                x=tone(who,note(s,o),round(l*(.82 if d<3 else .92),3));put('lead',x/(x.std()+1e-9)*.2,t+R.normal(0,.003),R.uniform(.88,1)*(1.1 if p in(0,4) else 1))
                if part==3:x=tone(lead[1] if lead[1]!=who else 'bell',note(s-2,o),round(l*.8,3));put('second',x/(x.std()+1e-9)*.2,t,.8)
            p+=d
        CH=[[c,c+2,c+4] for c in cs];lo=lambda s:note(s,-1)+(12 if note(s,-1)<52 else 0)
        for i,x16 in enumerate((0,8)):x=tone('bass',(lambda m:m if m>=38 else m+12)(note(CH[i][0] if i==0 or cs[0]!=cs[1] else CH[i][2],-2)),round(e*1.7,3));put('bass',x,at(b,x16))
        if b%8 in(3,7):put('bass',tone('bass',(lambda m:m if m>=38 else m+12)(note(CH[1][1],-2)),round(e*.8,3)),at(b,14),.8)
        if way=='off':
            for x16 in(4,12) if swing<.6 else(4,6,12,14):
                for s in CH[x16//8]:put('chords',tone(inst,lo(s),round(e*.7,3)),at(b,x16),.9)
            if inst in('uke','pizz') :
                for s in CH[0]:put('chords',tone(inst,lo(s),round(e*.7,3)),at(b,6),.6)
        elif way=='strum':
            for x16,g in((0,1),(6,.7),(8,.9),(12,.8)):
                for j,s in enumerate(CH[x16//8]+[CH[x16//8][0]+7]):put('chords',tone(inst,lo(s),.5),at(b,x16)+j*.014,g)
        else:
            for i in range(8):ch=CH[i//4];put('chords',tone(inst,lo((ch+[ch[0]+7,ch[2],ch[1],ch[2],ch[0]+7])[i])+(12 if k=='clouds' else 0),.3),at(b,i*2),1 if i%4==0 else .7)
        if held:
            for h in((0,1) if cs[0]!=cs[1] else(0,)):
                for s in CH[h]:put('held',tone(held,lo(s),round(bar/(1+(cs[0]!=cs[1])),3)),b*bar+h*bar/2)
        for n,pat in drums.items():
            if part==0 and b<1 and n in('clap','snare'):continue
            for x16,v in P(pat):put('drums',drum(n),at(b,x16)+abs(R.normal(0,.002)),{'hat':.3,'shaker':.28,'tamb':.4,'sleigh':.4,'wood':.35,'clap':.6,'tick':.45,'snare':.6,'bongo':.5,'bongo2':.5}.get(n,.9)*(.6 if v==1 else 1)*R.uniform(.85,1))
        if b%8==7:
            for i in range(4):put('drums',drum('tom' if 'tom' in drums else 'tick' if 'tick' in drums or 'snare' in drums else next(iter(drums))),at(b,12+i),.3+.12*i)
    loud=lambda x:np.sqrt((sg.sosfilt(sg.butter(1,(350,6000),'band',fs=SR,output='sos'),x)**2).mean())+1e-9  # as a phone's little speaker plays it
    mix={'lead':1,'second':.32,'chords':.42,'bass':.3,'held':.24,'drums':.36};dry={n:x/loud(x)*g if n!='second' else x/loud(stem['lead'])*g for (n,x),g in((i,mix[i[0]]) for i in stem.items()) if abs(x).max()>0}
    wet=sum(x*{'bass':.1,'drums':.35}.get(n,1) for n,x in dry.items());dry=sum(dry.values());out=[]
    for ear in(1,2):  # a room, a little different for each ear
        n=int(1.3*SR);ir=np.zeros(N);ir[:n]=np.random.default_rng(ear).standard_normal(n)*np.exp(-np.arange(n)/SR*5);ir[:n]=hp(lp(ir[:n],4500),250);ir/=np.sqrt((ir**2).sum());out.append(dry+.3*np.fft.irfft(np.fft.rfft(wet)*np.fft.rfft(ir),N))
    o=np.stack(out,1);o=o/loud(o.mean(1))*.085;o=np.tanh(o/.7)*.7
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','96k',f'{sys.argv[1]}/{k}.mp3'],input=o.astype(np.float32).tobytes(),check=True);o.astype(np.float32).tofile(f'{sys.argv[1]}/{k}.f32')
    return f'{k:9s} {N/SR:.1f} s  peak {abs(o).max():.2f}  join {abs(o[0]-o[-1]).max():.3f}'
if __name__=='__main__':
    with ProcessPoolExecutor(4) as p:
        for l in p.map(make,SONG):print(l)
