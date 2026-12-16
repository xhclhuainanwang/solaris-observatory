"""Build lossless 45 degree local height tiles, with two halo cells. Python, Pillow, numpy."""
from pathlib import Path
import hashlib,json,sys,gzip,subprocess
import numpy as np
from PIL import Image
folder=Path(sys.argv[1]);folder.mkdir(exist_ok=True,parents=True)
out=Path('dist/relief');out.mkdir(exist_ok=True)
inputs={'moon':('https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_16_uint.tif','NASA SVS 4720 / Ernie Wright, LRO LOLA 2019','1737.4 km sphere',.5),
        'mars':('https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/mgsl_300x/meg016/megt90n000eb.img','NASA PDS / MGS MOLA Team, MEGT90N000EB 2.0, 2003-04-03','GMM3 areoid',1)}
sha=lambda b:hashlib.sha256(b).hexdigest()
info={}
for id,(url,credit,datum,scale) in inputs.items():
 f=folder/url.split('/')[-1]
 if not f.exists():subprocess.run(['curl','-fLsS','--retry','2','-o',str(f),url],check=True)
 if id=='moon':h=np.asarray(Image.open(f)).astype('i4')-20000
 else:h=np.roll(np.fromfile(f,dtype='>i2').reshape(2880,5760),2880,axis=1)
 assert h.shape==(2880,5760) and h.min()>-32768 and h.max()<32768
 m=info[id]=dict(url=url,sourceSHA256=sha(f.read_bytes()),credit=credit,datum=datum,metresPerUnit=scale,resolution=[5760,2880],stepDeg=.0625,terms='https://www.nasa.gov/nasa-brand-center/images-and-media/',conditions='Credit source. No endorsement. Original DEM includes interpolated values.',format='gzip, little endian int16 horizontal differences modulo 65536, 724 x 724, 2-cell halo. North up, east right from -180 deg. First value on each row absolute.',tiles={},samples={})
 for y in range(4):
  for x in range(8):
   tile=h[np.ix_(np.clip(np.arange(-2,722)+720*y,0,2879),(np.arange(-2,722)+720*x)%5760)].astype('<i2')
   delta=tile.copy()
   delta[:,1:]-=tile[:,:-1]
   data=gzip.compress(delta.tobytes(),compresslevel=6,mtime=0)
   restored=np.frombuffer(gzip.decompress(data),'<i2').reshape(724,724).cumsum(axis=1,dtype='<i2')
   assert np.array_equal(tile,restored)
   name=f'{id}-{8*y+x}.bin'
   (out/name).write_bytes(data)
   m['tiles'][name]=dict(bytes=len(data),sha256=sha(data))
 for lat,lon in ([(.675,23.47),(-43.3,-11.36)] if id=='moon' else [(18.65,-133.8),(-13.9,-59.2)]):
  xx,yy=(lon+180)*16-.5,(90-lat)*16-.5
  i,j=int(xx),int(yy);u,v=xx-i,yy-j
  m['samples'][f'{lat},{lon}']=float(np.array([1-v,v])@h[j:j+2,i:i+2]@np.array([1-u,u])*scale*.001)
 print(id,m['samples'],sum(q['bytes'] for q in m['tiles'].values()))
(out/'index.json').write_text(json.dumps(info,indent=2)+'\n')
