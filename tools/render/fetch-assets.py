#!/usr/bin/env python3
"""Download the free CC0 photo textures and HDRI lighting used by the renderer (Poly Haven).

Usage: python3 fetch-assets.py   (from tools/render). Files go to tex/ and hdri/ (git-ignored).
"""
import json, os, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = {
    # id: resolution
    'leafy_grass': '2k', 'dirt_floor': '1k', 'cobblestone_floor_01': '1k',
    'aerial_beach_01': '2k', 'wood_planks': '1k', 'brown_planks_05': '1k', 'brown_planks_04': '1k',
    'dark_rock': '2k', 'cobblestone_05': '1k',
    'old_wood_floor': '2k', 'dirty_carpet': '1k',
    'metal_plate': '2k', 'metal_plate_02': '1k',
    'denim_fabric': '1k', 'brown_leather': '1k', 'faux_fur_geometric': '1k', 'terry_cloth': '1k',
}
HDRI = {'outdoor': 'kloofendal_48d_partly_cloudy_puresky', 'studio': 'studio_small_09'}
MAPS = {'diff': ['Diffuse'], 'nor': ['nor_gl'], 'rough': ['Rough', 'Roughness']}


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'toy-renderer'})
    with urllib.request.urlopen(req) as r:
        return r.read()


def main():
    os.makedirs(os.path.join(HERE, 'tex'), exist_ok=True)
    os.makedirs(os.path.join(HERE, 'hdri'), exist_ok=True)
    for tid, res in TEX.items():
        files = json.loads(get(f'https://api.polyhaven.com/files/{tid}'))
        for short, keys in MAPS.items():
            out = os.path.join(HERE, 'tex', f'{tid}_{short}.jpg')
            if os.path.exists(out):
                continue
            key = next((k for k in keys if k in files), None)
            if not key:
                print('missing', tid, short); continue
            url = files[key][res]['jpg']['url']
            open(out, 'wb').write(get(url))
            print('got', os.path.basename(out))
    for name, hid in HDRI.items():
        out = os.path.join(HERE, 'hdri', f'{name}.hdr')
        if os.path.exists(out):
            continue
        files = json.loads(get(f'https://api.polyhaven.com/files/{hid}'))
        open(out, 'wb').write(get(files['hdri']['1k']['hdr']['url']))
        print('got', os.path.basename(out))


if __name__ == '__main__':
    main()
