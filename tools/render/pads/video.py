import sys,subprocess,glob,numpy as np,wave
from PIL import Image,ImageDraw,ImageFont
S='/tmp/claude-0/s/429118098718/scratchpad/'
src=open('tools/sounds.py').read();src=src[:src.index('SOUNDS={')];sys.argv=['x',S+'snd'];g={};exec(src,g);rec,mix,thud=g['rec'],g['mix'],g['thud']
clack=mix((rec('chip-lay-3',.8,hi=6500,cut=.12),.8,0),(rec('bookPlace2',1.15,hi=4200,cut=.18),.7,0),(thud(190),.4,0))
latch=lambda r,b:mix((rec('metalClick',r,lo=300,hi=9000,cut=.13),1,0),(rec('chip-lay-1',r*.9,hi=7000,cut=.09),.45,0),(thud(230*r),b,0))
def lev(a,l):
    n=int(.03*44100);e=np.sqrt(np.convolve(a*a,np.ones(n)/n,'same').max());return a*l/e
for n in ('metalClick','metalLatch'):a=rec(n);print(n,len(a)/44100)
P=[(0,'Normal speed',1),(0,'Close up',1),(0,'Half speed',2)];F=ImageFont.truetype(S+'l.ttf',42);W,H=860,900;L=190
p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','60','-i','-','-c:v','libx264','-crf','18','-pix_fmt','yuv420p',S+'cl.mp4'],stdin=subprocess.PIPE)
snd=np.zeros(44100*20);t0=0
for (_,t,k),box in zip(P,((0,310,860,1138),(185,560,585,945),(185,560,585,945))):
    end=L if k==1 else 135
    for i in range(end):
        o=Image.new('RGB',(W,H),(30,14,6));o.paste(Image.open(f'{S}pf_click/{i:03d}.jpg').crop(box).resize((860,828),Image.LANCZOS),(0,72));ImageDraw.Draw(o).text((430,36),t,font=F,fill=(247,192,74),anchor='mm')
        for _ in range(k):p.stdin.write(o.tobytes())
    def put(a,at):i=int((t0+(8/60+at)*k)*44100);snd[i:i+len(a)]+=a
    for at,l in ((.22,.13),(.42,.15),(.75,.14),(1.07,.14)):put(lev(clack,l),at-.005)
    for at,r,b,l in ((.65,1.,.25,.12),(.97,1.06,.25,.12),(1.30,1.12,.25,.12),(1.46,.92,.7,.18)):put(lev(latch(r,b),l),at-.005)
    t0+=end*k/60
p.stdin.close();p.wait();snd=snd[:int(t0*44100)];w=wave.open(S+'cl.wav','wb');w.setparams((1,2,44100,0,'NONE',''));w.writeframes((snd.clip(-1,1)*32000).astype('<i2').tobytes());w.close();print('peak',abs(snd).max(),t0)
