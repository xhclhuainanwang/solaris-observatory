"""Pack Horizons vectors with times reconstructed from the declared integer minute step."""
from pathlib import Path
from moon_cache import targets,url
import hashlib,json,re,sys
import numpy as np
out=Path('dist/ephem')
folder=Path(sys.argv[1])
start=2461345.5;end=2461465.5
meta=dict(start=start,end=end,frame='Ecliptic of J2000.0, geometric, TDB, km, km/s, Jupiter or Saturn system barycentre',source='NASA/JPL Horizons',terms='https://ssd-api.jpl.nasa.gov/doc/index.php',data={})
buf=bytearray()
for name,(id,center,step) in targets.items():
 raw=(folder/(name+'.json')).read_bytes()
 doc=json.loads(raw)
 r=doc['result']
 assert doc['signature']['version'] in ['1.2','1.3']
 for term in ['GEOMETRIC cartesian states','KM-S','Ecliptic of J2000.0','JDTDB,',f'Barycenter ({center})']: assert term in r
 line=next(l for l in r.splitlines() if 'Target body name:' in l)
 assert f'({id})' in line
 rows=[x.split(',') for x in r.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines()]
 n=len(rows)
 assert n==int((end-start)*1440/step)+1
 jd=np.array([float(x[0]) for x in rows])
 assert np.max(np.abs(jd-(start+np.arange(n)*step/1440)))<1.2e-9
 data=np.array([list(map(float,x[2:8])) for x in rows],dtype='<f8')
 assert np.isfinite(data).all() and data.shape==(n,6)
 meta['data'][name]=dict(id=id,host='jupiter' if center==5 else 'saturn',source=line.split('{source: ')[1].split('}')[0],stepMinutes=step,count=n,offset=len(buf)//8,url=url(id,center,step),responseSHA256=hashlib.sha256(raw).hexdigest(),api=doc['signature'])
 buf.extend(data.tobytes())
meta['bytes']=len(buf);meta['sha256']=hashlib.sha256(buf).hexdigest()
(out/'moons.bin').write_bytes(buf)
(out/'moons.js').write_text('export default '+json.dumps(meta,indent=2)+'\n')
print(len(buf)//48,'vectors in',len(targets),'series')
