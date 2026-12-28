"""The game's own background music, for every board: a playful toy-army march for a small orchestra. Our own tunes.
Instruments: FluidR3 GM by Frank Wen and others (MIT licence; apt-get install fluidsynth fluid-soundfont-gm).
Run: python3 tools/theme.py <out folder> [which …]   (writes <name>.mp3, a loop with no seam, and <name>.f32 for tools)"""
import sys,struct,subprocess,numpy as np,scipy.signal as sg
FONT='/usr/share/sounds/sf2/FluidR3_GM.sf2';SR=44100;TPQ=480
STEP={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def num(n):return STEP[n[0]]+n.count('#')-n[1:].count('b')+12*(int(n[-1])+1)
def line(s):  # "D5 .:1 …": note:eighths, one eighth if not said, '.' a rest; bars parted by |
    out=[]
    for b,bar in enumerate(s.split('|')):
        p=0
        for w in bar.split():
            n,_,d=w.partition(':');d=float(d or 1)
            if n!='.':out.append((b*8+p,num(n),d))
            p+=d
        assert abs(p-8)<1e-6,(b+1,bar,p)
    return out
def chord(c):r=STEP[c[0]]+('#' in c)-('b' in c[1:]);return [r,r+(3 if 'm' in c else 4),r+7]
def chords(s):return [(w.split('/')*2)[:2] for w in s.split()]
def near(pc,low):return low+(pc-low)%12  # the first such note from `low` up
SONGS={
 # quick and cheeky: plucked strings and bassoon, horns take the tune, piccolo answers
 'march':dict(bpm=116,swing=.5,A="D5 . D5:.5 E5:.5 F5 A5 . F5:2|E5 . E5:.5 F5:.5 G5 E5 . C5:2|D5 . D5:.5 E5:.5 F5 D5 . Bb4:2|A4 C#5 E5 G5 A5:2 .:2|D5 . D5:.5 E5:.5 F5 A5 . F5:2|G5 . G5:.5 F5:.5 E5 G5 . C6:2|Bb5 A5 G5 F5 E5 F5 G5 E5|D5 . D5 . D5:2 .:2",
  Ac='Dm C Bb A Dm C Bb/A Dm',B="Bb5:3 A5 G5:2 D5:2|A5:3 G5 F5:2 D5:2|G5:1.5 A5:.5 Bb5 G5 D5:2 Bb5:2|A5 . A5 G5 E5 C#5 A4:2|D5 F5 Bb5:2 A5 G5 F5:2|C5 F5 A5:2 G5 F5 C5:2|Bb4 D5 G5 Bb5 A5 G5 E5 C#5|D5:2 A5 . D6 .:3",Bc='Gm Dm Gm A Bb F Gm/A Dm',
  tune=('pizz','clarinet'),full=('horn','trumpet'),mid=('oboe','flute'),drive=False),
 # tiptoeing: swung, clarinet and bassoon, xylophone, lots of air
 'sneak':dict(bpm=106,swing=.62,A="G4 . Bb4 D5 C#5 D5 .:2|G5 . F#5 G5 D5 Bb4 .:2|C5 . Eb5 G5 F5 Eb5 .:2|D5 C5 A4 F#4 D5:2 .:2|G4 . Bb4 D5 C#5 D5 .:2|G5 . Bb5 G5 Eb5 D5 .:2|C5 Eb5 D5 C5 A4 C5 F#4 A4|G4 . D5 . G4:2 .:2",
  Ac='Gm Gm Cm D Gm Eb Cm/D Gm',B="G5:2 Bb5:2 G5 Eb5 G5:2|F5:2 D5 F5 Bb5:2 F5:2|Eb5:2 G5:2 Eb5 C5 Eb5:2|D5:4 . D5 G5 A5|Bb5:2 G5 Bb5 Eb6:2 Bb5:2|A5 Bb5 F5:2 D5:2 F5:2|Eb5 D5 C5 D5 Eb5 F5 G5 Eb5|D5 . D5 . D5 E5 F#5 .",Bc='Eb Bb Cm Gm Eb Bb Cm D',
  tune=('bassoon+','xylo'),full=('clarinet','pizz'),mid=('horn','glock'),drive=False),
 # bright and brave: busy strings underneath, big drums, brass out in front
 'brave':dict(bpm=124,swing=.5,A="C5:2 G4 C5 D5 E5 G5:2|F5:3 D5 Bb4:2 D5:2|C5:2 A4 C5 F5 G5 A5:2|G5:6 .:2|C5:2 G4 C5 D5 E5 G5:2|Bb5:3 A5 F5:2 D5:2|Eb5:2 C5 Eb5 F5:2 D5 F5|C5:5 .:3",
  Ac='C Bb F C C Bb Ab/Bb C',B="E5 . E5 D5 C5 D5 E5:2|F5 . F5 E5 C5 E5 F5:2|G5 . G5 E5 C5 E5 G5:2|D5:2 B4:2 G4:2 .:2|A5:3 G5 E5:2 C5:2|A5:3 G5 F5:2 A5:2|B5:2 G5:2 D5:2 G5:2|G5 . G5 . G5:.5 G5:.5 G5:.5 G5:.5 .:2",Bc='Am F C G Am F G G',
  tune=('horn','clarinet'),full=('trumpet','horn'),mid=('flute','oboe'),drive=True)}
# instrument: (channel, General MIDI number, loudness, place left–right, octave)
BAND={'pizz':(0,45,112,50,0),'clarinet':(1,71,92,76,0),'horn':(2,60,104,44,-1),'trumpet':(3,56,82,78,0),'oboe':(4,68,84,58,0),'flute':(5,73,92,72,0),'bassoon':(6,70,100,80,-2),'bassoon+':(6,70,108,80,-1),'xylo':(7,13,84,40,1),'glock':(8,9,58,84,1),
      'cello':(10,48,84,88,0),'bass':(11,45,116,70,0),'spic':(12,48,74,34,0),'tuba':(13,58,92,64,0),'taiko':(14,116,104,64,0),'timp':(15,47,104,56,0)}
def score(S):
    ev=[];R=np.random.default_rng(3);sw=S['swing']
    def tick(p):q=p%2;return (p-q+(q*2*sw if q<=1 else 2*sw+(q-1)*(2-2*sw)))*TPQ/2
    def play(who,p,m,d,v=1.,short=.72):
        ch,_,loud,_,o=BAND[who];a=tick(p);b=tick(p+d);a+=R.normal(0,4);ev.append((max(0,a),max(a+40,a+(b-a)*short),ch,int(m+12*o),int(np.clip(loud*v*R.uniform(.93,1.05),8,127))))
    def hit(k,p,v):a=max(0,tick(p)+R.normal(0,3));ev.append((a,a+100,9,k,int(np.clip(v*R.uniform(.92,1.06),6,127))))
    form=[('A',0),('A',1),('B',2),('A',3)]
    for sec,(which,lvl) in enumerate(form):
        T=line(S[which]);C=chords(S[which+'c']);t0=sec*64;who={0:S['tune'],1:(S['tune'][0],S['tune'][1],S['mid'][1]),2:S['mid'],3:S['full']}[lvl]
        for i,(p,m,d) in enumerate(T):
            acc=1.1 if p%4==0 else 1
            for j,w in enumerate(who):
                if lvl==0 and j==1:continue               # begins with one instrument alone
                if lvl==1 and j==2 and p%64<32:continue
                play(w,t0+p,m,d,acc*(1 if j==0 else .74),.62 if d<=1 else .88)
            if lvl==3 and d>=1:play('glock',t0+p,m,d,.8)
        for b,(c1,c2) in enumerate(C):
            for h,c in((0,c1),(4,c2)):
                r,th,fi=chord(c);p=t0+b*8+h;lo=near(r,38);hi=near(fi,38) if near(fi,38)<lo+8 else near(fi,33);bs=lo if h==0 or c1!=c2 else hi
                play('bass',p,bs,1.2,1,.8);play('bassoon',p,bs+24,1,.62 if lvl else .75,.5)
                if lvl==3:play('tuba',p,bs,1,.8,.6)
                tri=[near(x,55) for x in(r,th,fi)]
                for q,v in((2,1),(3,.55)) if (b%2 or lvl==3) else((2,1),):
                    for m in tri:play('pizz',p+q,m,1,(.6 if S['swing']>.5 else .8)*v,.6)
                if S['drive'] or lvl>=2:                      # strings that keep running
                    run=[r,r,fi,r,th,r,fi,r] if S['drive'] else [r,None,fi,r,None,None,fi,None]
                    for i,x in enumerate(run):
                        if x is not None:play('spic',p+i*.5,near(x,50),.5,(.95 if i%4==0 else .7)*(.8 if lvl<2 else 1),.55)
                if lvl>=2:
                    for m in tri:play('cello',p,m,4 if c1!=c2 or h==0 else 4,.42,.97)
                if lvl==3 and h==0 and b%2==0:
                    for m in tri:play('trumpet',p+3,m,.5,.5,.5)
            p=t0+b*8;end=b==7
            for q in((0,4) if lvl<3 else(0,3,4)):play('taiko',p+q,45,1,(.62,.78,.8,1)[lvl]*(1 if q!=3 else .6))
            if lvl:hit(36,p,60+12*lvl)
            pat='2.11..2.1.11.2..' if sw==.5 else '1...2...1..12...'   # the little drum, soft
            for i,c in enumerate(pat):
                if c!='.' and (lvl or b>=4):hit(38,p+i*.5,(38 if c=='1' else 60)+6*lvl)
            if lvl in(1,3):
                for q in(2,6):hit(54,p+q,44+6*lvl)
            if lvl==2 or not S['drive']:
                for q in(2,6):hit(76 if q==2 else 77,p+q,50)
            if end:
                for i in range(6):hit(38,p+5+i*.5,40+9*i)
                for q in(5,6,7):play('timp',p+q,near(chord(c2)[0],41),1,.55+.15*(q-5))
        if sec in(1,2,3):hit(49,t0,46 if sec<3 else 62)
        if sec==3:hit(57,t0,40)
    return ev,len(form)*64
def midi(ev,beats8,bpm,path):
    L=beats8*TPQ//2;m=[]
    for a,b,ch,n,v in ev:
        for k in(0,1):m+=[(round(a)+k*L,1,bytes((0x90|ch,n,v))),(round(b)+k*L,0,bytes((0x80|ch,n,0)))]  # twice: the second time round is what we keep
    head=[(0,-1,b'\xff\x51\x03'+int(6e7/bpm).to_bytes(3,'big')),(0,-1,bytes((0xC9,48)))]+[(0,-1,x) for ch,pr,_,pan,_ in BAND.values() for x in(bytes((0xC0|ch,pr)),bytes((0xB0|ch,10,pan)),bytes((0xB0|ch,91,58)))]+[(0,-1,bytes((0xB9,91,50)))]
    out=b'';last=0
    def vl(n):
        s=bytes((n&127,));n>>=7
        while n:s=bytes((n&127|128,))+s;n>>=7
        return s
    for t,_,d in sorted(head+m,key=lambda x:(x[0],x[1])):out+=vl(t-last)+d;last=t
    out+=vl(TPQ*8)+b'\xff\x2f\x00';open(path,'wb').write(b'MThd'+struct.pack('>IHHH',6,0,1,TPQ)+b'MTrk'+struct.pack('>I',len(out))+out)
def make(name,out):
    S=SONGS[name];ev,n=score(S);midi(ev,n,S['bpm'],f'{out}/{name}.mid')
    subprocess.run(['fluidsynth','-ni','-q','-g','.5','-r',str(SR),'-R','1','-C','0','-o','synth.reverb.room-size=0.55','-o','synth.reverb.damp=0.35','-o','synth.reverb.level=0.7','-o','synth.reverb.width=0.8','-T','raw','-O','float','-F',f'{out}/{name}.raw',FONT,f'{out}/{name}.mid'],check=True,capture_output=True)
    x=np.fromfile(f'{out}/{name}.raw',np.float32).reshape(-1,2).astype(float);L=round(n*30/S['bpm']*SR);n=SR//25;w=np.linspace(0,1,n)[:,None];before=x[L-n:L].copy();x=x[L:2*L].copy();x[-n:]=x[-n:]*(1-w)+before*w  # ends exactly as what came before its beginning
    x=np.concatenate([x[-SR:],x,x[:SR]]);x=sg.sosfilt(sg.butter(2,55,'high',fs=SR,output='sos'),x,axis=0)
    k=sg.sosfilt(sg.butter(1,(300,6000),'band',fs=SR,output='sos'),x.mean(1));x=x/np.sqrt((k**2).mean())*.09
    pk=sg.oaconvolve(abs(x).max(1)**4,np.ones(882)/882,'same').clip(0)**.25;g=np.minimum(1,.5/(pk+1e-9));g=np.convolve(g,np.hanning(2205)/np.hanning(2205).sum(),'same');x=np.tanh(x*g[:,None]/.85)*.85;x=x[SR:-SR]
    subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','128k',f'{out}/{name}.mp3'],input=x.astype(np.float32).tobytes(),check=True);x.astype(np.float32).tofile(f'{out}/{name}.f32')
    w=x.mean(1)[:L//SR*SR].reshape(-1,SR//2);r=np.sqrt((w**2).mean(1));q=len(r)//4
    print(f'{name:6s} {L/SR:.1f} s  peak {abs(x).max():.2f}  join {abs(x[0]-x[-1]).max():.3f}  loudness by part',[round(float(r[i*q:(i+1)*q].mean()),3) for i in range(4)])
if __name__=='__main__':
    for n in sys.argv[2:] or SONGS:make(n,sys.argv[1])
