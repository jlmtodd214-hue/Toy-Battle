"""The game's sounds, one after another in a single file: assets/sounds7.mp3, and where each one is: js/sounds.js.
  python3 tools/sounds.py <folder with the unpacked recordings>
Recordings, all CC0, from opengameart.org: Kenney's "54 Casino sound effects", "50 RPG sound effects" and "Interface sounds"
(folders kenney_casino-audio, RPGsounds_Kenney, iface), rubberduck's "100 CC0 SFX" (100-CC0-SFX_0) and "12 coin sound effects" (coin).
The bells, the blaster and the whoosh are made here."""
import sys,glob,subprocess,json,numpy as np,scipy.signal as sg
SR=44100;D=sys.argv[1];rng=np.random.default_rng(5)
def rec(name,rate=1.,lo=None,hi=None,cut=None):
    f=glob.glob(f'{D}/**/{name}.*',recursive=True);f=[x for x in f if x.endswith(('.ogg','.wav','.mp3')) and '__MACOSX' not in x][0]
    a=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
    if rate!=1: a=np.interp(np.arange(0,len(a)-1,rate),np.arange(len(a)),a)
    a=a[max(0,np.argmax(abs(a)>abs(a).max()*.08)-int(.002*SR)):] # it starts at once
    if hi: a=sg.sosfilt(sg.butter(2,hi,'low',fs=SR,output='sos'),a)
    a=sg.sosfilt(sg.butter(2,lo or 70,'high',fs=SR,output='sos'),a)
    if cut: a=a[:int(cut*SR)];a=a*np.minimum(1,np.arange(len(a),0,-1)/(.06*SR))
    return a/abs(a).max()
def mix(*parts): # (sound, level, starts at s)
    n=max(int(t*SR)+len(a) for a,_,t in parts);o=np.zeros(n)
    for a,g,t in parts: i=int(t*SR);o[i:i+len(a)]+=a*g
    return o
def bell(f,s=.9,wood=.35): # a toy glockenspiel with some marimba in it
    t=np.arange(int(s*SR))/SR;o=0
    for k,a,d in ((1,1,.34),(2.0,.16,.22),(2.76,.26,.12),(5.4,.12,.05),(4,wood,.035)): o=o+a*np.sin(2*np.pi*f*k*t)*np.exp(-t/d/s*1.3)*(f*k<15000)
    return o*np.minimum(1,t/.0015)*np.minimum(1,(s-t)/(.2*s))
N=lambda n:440*2**((n-69)/12) # notes by their MIDI number
def noise(s,f0,f1,q=.5): # a whoosh that goes from one pitch to another
    n=int(s*SR);x=rng.normal(0,1,n);o=np.zeros(n);p=np.linspace(0,1,n);f=f0*(f1/f0)**p;lo=bp=0.
    for i in range(n): h=x[i]-lo-q*bp;g=2*np.sin(np.pi*f[i]/SR);bp+=g*h;lo+=g*bp;o[i]=bp
    return o/abs(o).max()*np.sin(np.pi*p**.8)**1.5
def zap():
    t=np.arange(int(.2*SR))/SR;ph=2*np.pi*np.cumsum(260+1900*np.exp(-t/.045))/SR
    return (np.sin(ph)+.35*np.sin(2*ph)+.15*np.sin(3*ph))*np.exp(-t/.07)*np.minimum(1,t/.002)
thud=lambda f:(lambda t:np.sin(2*np.pi*(f*t+14*(1-np.exp(-t/.02))*.12))*np.exp(-t/.045))(np.arange(int(.2*SR))/SR)
place=lambda b,c,f:mix((rec(b,hi=5200,cut=.26),1,0),(rec(c,.8,hi=6000,cut=.12),.3,.004),(thud(f),.55,0))
def win():
    p=[(bell(N(n),1.),.62,i*.105) for i,n in enumerate((72,76,79,84))]+[(bell(N(n),1.7),g,.46) for n,g in ((72,.4),(79,.42),(84,.5),(88,.55))]
    return mix(*p,(thud(N(48)),.5,.46),(rec('handleCoins',.75,hi=9000,cut=.6),.16,.5),(bell(N(91),1.3),.3,.62),(bell(N(96),1.3),.26,.74))
lose=lambda:mix(*[(sg.sosfilt(sg.butter(2,2600,'low',fs=SR,output='sos'),bell(N(n),s,.5)),.8,t) for n,s,t in ((67,.8,0),(63,.8,.24),(60,1.6,.48),(55,1.6,.5))])
latch=lambda r,b:mix((rec('metalClick',r,lo=300,hi=9000,cut=.13),1,0),(rec('chip-lay-1',r*.9,hi=7000,cut=.09),.45,0),(thud(230*r),b,0))
SOUNDS={ # name: the sound (or several, played in turn), how loud its strongest 30 ms are
 'tap':([rec('select_002',.9,hi=5000)],.10),
 'spot':([rec('chip-lay-1',.85,hi=8000,cut=.12)],.13), # a base chosen, before the toy is put there
 'pick':([rec('card-slide-3',cut=.16),rec('card-slide-1',cut=.16)],.13),
 'deal':([rec('card-slide-4',cut=.18),rec('card-slide-6',cut=.18),rec('card-slide-8',cut=.18)],.12),
 'place':([place('bookPlace1','chip-lay-3',150),place('bookPlace2','chip-lay-1',140),place('bookPlace3','chip-lay-3',160)],.30),
 'smash':([mix((rec('hit_03',hi=6000,cut=.3),1,0),(rec('wooden_01',cut=.3),.6,.01),(noise(.32,500,2600),.22,.05))],.30),
 'lift':([noise(.34,420,1900)],.09),
 'push':([mix((rec('card-shove-4',.8,hi=4500,cut=.4),.6,0),(place('bookPlace2','chip-lay-3',150),.8,.46))],.20),
 'zap':([mix((zap(),.8,0),(noise(.18,2600,700),.3,0))],.17),
 'hit':([mix((rec('hit_04',hi=7000,cut=.3),1,0),(rec('card-place-2',cut=.2),.6,.01))],.24),
 'coin':([mix((rec('coin.4',.55,hi=9000,cut=.3),.5,0),(bell(N(84),.55,.15),.6,.002)),mix((rec('coin.5',.55,hi=9000,cut=.3),.5,0),(bell(N(84),.55,.15),.6,.002))],.15),
 'turn':([mix((bell(N(79),.7),.8,0),(bell(N(84),1.),1,.13))],.14),
 'win':([win()],.24),'lose':([lose()],.17),
 'roll':([rec('dice-shake-3',hi=8000,cut=1.35)],.15),'stop':([mix((rec('die-throw-4',cut=.3),1,0),(thud(150),.4,0))],.24),
 'land':([mix((rec(b,.86,hi=2600,cut=.3),1,0),(thud(f),.85,0),(rec('card-place-2',.8,hi=4500,cut=.15),.2,.004)) for b,f in (('bookPlace2',150),('bookPlace3',138))],.24), # a drawn card drops into the chest
 'flick':([mix((rec(a,r,lo=220,hi=6500,cut=.12),1,0),(rec(c,.95,lo=160,hi=4500,cut=.07),.22,.035)) for a,r,c in (('card-slide-2',1.,'card-place-4'),('card-slide-5',.94,'card-place-2'),('card-slide-8',.97,'card-place-1'))],.075), # swiping: one card slides off a stack and onto the other
 # the ring built round a base: a length of wood drops, a clasp shuts, the last clasp shuts
 'wood':([mix((rec('chip-lay-3',.8,hi=6500,cut=.12),.8,0),(rec('bookPlace2',1.15,hi=4200,cut=.18),.7,0),(thud(190),.4,0))],.14),
 'clasp':([latch(1.,.25)],.12),'clamp':([latch(.92,.7)],.18),
 # the Ice Castle's burst: cold air with splinters ringing in it; and the card that freezes over: glass that cracks and sets
 'ice':([mix((noise(.62,1500,6200),.8,0),*[(bell(f,.3,0),.16,t) for f,t in ((2637,.10),(3520,.17),(3136,.24),(4186,.31),(3729,.38),(4699,.44))])],.12),
 'freeze':([mix((rec('glass_02',1.15,lo=500,cut=.4),.8,0),(rec('glass_005',1.,lo=400),.45,.03),(noise(.3,6500,2200),.3,0),*[(bell(f,.7,0),.17,t) for f,t in ((2093,.02),(3136,.08),(4186,.15))])],.17),
 # the castle's rose: a petal comes home (played higher for each one); and the flower flashes
 'petal':([mix((bell(N(76),1.1,.08),.8,0),(bell(N(88),.8,0),.16,.01))],.055),
 'bloom':([mix((noise(1.1,900,5200),.22,0),*[(bell(N(n),2.2,.06),.5,.05*i) for i,n in enumerate((64,71,76,80,83,88))],*[(bell(N(n),1.5,0),.15,.34+.075*i) for i,n in enumerate((88,92,95,100,104,107))])],.17)}
for k in ('wood','clasp','clamp'): SOUNDS.pop(k) # (that ring is not in the game)
def room(a): # a touch of the room around it
    o=np.r_[a,np.zeros(int(.07*SR))]
    for t,g in ((.011,.13),(.019,.10),(.031,.07),(.047,.045)): i=int(t*SR);o[i:i+len(a)]+=a*g
    return o
GAP=.05;MARK=.05;out=[np.zeros(int(MARK*SR)),np.sin(np.arange(220)*.35)*.8,np.zeros(int(GAP*SR))];at=sum(map(len,out));where={}
for name,(takes,level) in SOUNDS.items():
    where[name]=[]
    for a in takes:
        a=room(a);w=int(.03*SR);r=np.sqrt(np.convolve(a**2,np.ones(w)/w,'same').max());a=a*level/r;pk=abs(a).max()
        if pk>.7: a=np.where(abs(a)>.5,np.sign(a)*(.5+.42*np.tanh((abs(a)-.5)/.42)),a) # soft, not clipped
        e=np.nonzero(abs(a)>.0012)[0][-1];a=a[:e+1];a[-200:]*=np.linspace(1,0,200)
        where[name].append([round(at/SR,4),round(len(a)/SR,3)]);out+=[a,np.zeros(int(GAP*SR))];at+=len(a)+int(GAP*SR)
        print(f'{name:6s} {len(a)/SR:5.2f} s  peak {abs(a).max():.2f}')
a=np.concatenate(out);enc=lambda x,f:subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','112k',f],input=x.astype(np.float32).tobytes(),check=True)
enc(a,'assets/sounds7.mp3')
open('js/sounds.js','w').write('// Made by tools/sounds.py: where each sound is in assets/sounds7.mp3, in seconds from its beginning: [start, length]. MARK: when the short tone at the front comes.\n'
 f'export const MARK = {MARK};\nexport const WHERE = {{\n'+''.join(f"  {k}: {json.dumps(v)},\n" for k,v in where.items())+'};\n')
print('all',round(len(a)/SR,1),'s')
