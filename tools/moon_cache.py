"""Sequential geometric vector cache. Run offline, never from the public browser."""
import sys,json,time,os,urllib.request,urllib.parse
from pathlib import Path
from urllib.error import HTTPError
targets={'jupiter':(599,5,60),'io':(501,5,30),'europa':(502,5,60),'ganymede':(503,5,90),'callisto':(504,5,120),'amalthea':(505,5,15),'saturn':(699,6,60),'titan':(606,6,120),'enceladus':(602,6,30),'mimas':(601,6,20),'tethys':(603,6,40),'dione':(604,6,60),'rhea':(605,6,90),'hyperion':(607,6,120),'iapetus':(608,6,120)}
def url(id,center,step):
 p=dict(format='json',COMMAND=id,EPHEM_TYPE='VECTORS',CENTER=f'500@{center}',START_TIME="'2026-11-01'",STOP_TIME="'2027-03-01'",STEP_SIZE=f"'{step} m'",OUT_UNITS='KM-S',REF_PLANE='ECLIPTIC',REF_SYSTEM='ICRF',VEC_CORR='NONE',CSV_FORMAT='YES',VEC_TABLE='2',VEC_LABELS='NO',OBJ_DATA='NO')
 return 'https://ssd.jpl.nasa.gov/api/horizons.api?'+urllib.parse.urlencode(p)
if __name__=='__main__':
 folder=Path(sys.argv[1]);folder.mkdir(exist_ok=True,parents=True)
 contact=os.environ.get('HORIZONS_CONTACT','https://solaris-observatory.lnmanifold.chatgpt.site')
 for name,job in targets.items():
  path=folder/(name+'.json')
  if path.exists():continue
  time.sleep(2)
  req=urllib.request.Request(url(*job),headers={'User-Agent':f'SOLARIS-Observatory/2.0.4 (+{contact})'})
  try:
   with urllib.request.urlopen(req,timeout=90) as r:raw=r.read()
  except HTTPError as e:
   if e.code in [429,503]:raise
   print(name,e,flush=True);continue
  doc=json.loads(raw)
  assert doc['signature']['version'] in ['1.2','1.3']
  if 'error' in doc or '$$SOE' not in doc['result']:raise RuntimeError(str(doc)[:400])
  path.write_bytes(raw)
  print(name,len(raw),flush=True)
