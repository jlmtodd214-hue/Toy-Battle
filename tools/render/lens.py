"""The light in the red XB-42's blaster, in the red of its laser (255, 59, 66): python3 tools/render/lens.py
From assets/cards/robot-red.webp (whose light is blue-green) to robot3-red.webp; then: toy2d.py robot3 --red --front"""
import numpy as np
from PIL import Image
im=Image.open('assets/cards/robot-red.webp').convert('RGBA');a=np.array(im).astype(float);y,x=np.mgrid[0:im.height,0:im.width]
near=np.clip((1.12-np.hypot((x-334)/22,(y-204)/29))*8,0,1);r,g,b=a[...,0],a[...,1],a[...,2]
cyan=np.clip((np.minimum(g,b)-r-6)/26,0,1);w=(near*cyan)[...,None];v=np.maximum(g,b)/255;hot=np.clip((r-120)/110,0,1)*np.clip(1.15-np.hypot((x-334)/13,(y-204)/19),0,1)
new=np.stack([v*255,v*(59+125*hot),v*(66+112*hot)],-1);new[v<.75]*=.8
a[...,:3]=a[...,:3]*(1-w)+new*w;Image.fromarray(a.clip(0,255).astype(np.uint8)).save('assets/cards/robot3-red.webp',quality=94,method=6,exact=True)
