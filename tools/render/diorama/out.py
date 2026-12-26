# Saves the models for the game: assets/home/<map>.webp, what moves on it as <map>-1.webp…, and js/models.js, which says where those go
import json
from PIL import Image
R='/home/user/Toy-Battle/';import os;os.makedirs(R+'assets/home',exist_ok=True)
N=['fort2d','winter2d','stadium2d','clouds2d','rocket2d','lava2d','attic2d','bay2d','trenches2d','hills2d','pool2d','random'];t=0;L=[]
for n in N:
    d=json.load(open(f'o-{n}.json'))
    for a in['',*[f'-{i+1}' for i in range(len(d))]]:p=f'{R}assets/home/{n}{a}.webp';Image.open(f'o-{n}{a}.png').save(p,quality=84,method=6);t+=os.path.getsize(p)
    L.append(f"  {n}: {json.dumps(d,separators=(', ',': '))},".replace('"',"'"))
open(R+'js/models.js','w').write("// What moves on the home screen's little models of the maps (made by tools/render/diorama/out.py):\n// [how, left %, top %, width %, its picture's width, height]; the pictures are assets/home/<map>-1.webp, -2 …\nexport const MODELS = {\n"+'\n'.join(L)+"\n};\n");print(t//1024,'KB in all')
