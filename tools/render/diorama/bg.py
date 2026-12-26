from PIL import Image,ImageFilter
import numpy as np
A='/home/user/Toy-Battle/assets/boards/';W,H=860,1600
for n in('bay2d','winter2d','clouds2d'):
    f=lambda p:(lambda i:i.resize((W,round(i.height*W/i.width)),Image.LANCZOS))(Image.open(A+f'{n}-r{p}.webp').convert('RGB'))
    t,b=f('-top'),f('-bot');t=t.crop((0,12,W,t.height-90));b=b.crop((0,24,W,b.height-24));T=H+400;o=Image.new('RGB',(W,T));o.paste(t,(0,0));fl=b.transpose(Image.FLIP_TOP_BOTTOM) if n!='winter2d' else b.transpose(Image.FLIP_LEFT_RIGHT);y=t.height-30;k=0
    while y<T:
        s=b if k%2==0 else fl;m=Image.fromarray(np.repeat((np.clip(np.arange(s.height)/60,0,1)*255).astype('uint8')[:,None],W,1));o.paste(s,(0,y),m);y+=s.height-60;k+=1
    s=160 if n=='winter2d' else t.height+70;o=o.crop((0,s,W,s+H)) # start below the join with the top strip
    o.filter(ImageFilter.GaussianBlur(4)).save(f'bg-{n}.jpg',quality=90)
