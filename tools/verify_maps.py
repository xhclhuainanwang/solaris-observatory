"""Run python tools/verify_maps.py [optional original source cache].
Verifies file hashes, decodability, projection shape, and two DEM samples.
With a source cache, also verifies all upstream images and full-grid roundoff.
"""
from pathlib import Path
import hashlib
import json
import sys
import numpy as np
from PIL import Image

p = Path(__file__).resolve().parents[1]/'dist'/'maps'
items = json.loads((p/'credits.json').read_text(encoding='utf-8'))
cache = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else None
assert len(items) == len({i['file'] for i in items}) == 39
for item in items:
    f=p/item['file']
    assert item['sha256']==hashlib.sha256(f.read_bytes()).hexdigest(),f
    with Image.open(f) as im:
        im.load()
        if item['file']=='ring.png':
            assert im.size==(4096,8) and im.mode=='RGBA'
        else:
            assert im.width==im.height*2
        assert item['resolution']=='%d × %d'%im.size
        if cache:
            original=cache/item['url'].split('/')[-1]
            assert item['sourceSha256']==hashlib.sha256(original.read_bytes()).hexdigest(),original
            if f.stem.endswith('_dem'):
                if f.stem=='moon_dem':
                    grid=np.array(Image.open(original),dtype=np.float64)*.5-10000
                else:
                    grid=np.roll(np.fromfile(original,dtype='>i2').reshape(720,1440),720,axis=1)
                error=np.abs((np.array(im,dtype=float)-80)*125-grid)
                assert error.max()<=62.5
                print(f.name,error.size,'cells, max rounding error',error.max(),'m')
for body,lat,lon,expected in [('moon',.675,23.47,-1.875),('mars',18.65,-133.8,20.0)]:
    with Image.open(p/(body+'_dem.png')) as dem:
        result=(dem.getpixel((int((lon+180)*4),int((90-lat)*4)))-80)*.125
        assert result==expected,(body,result)
        print(body,lat,lon,result,'km')
print('Verified',len(items),'textures,',sum(i['bytes'] for i in items),'bytes total')
