"""Sequential, local JPL Horizons cache. No calls from the client. Python 3.10+."""
from pathlib import Path
import urllib.request,urllib.parse,sys,time,json,re,os
ENDPOINT='https://ssd.jpl.nasa.gov/api/horizons.api'
JOBS={
 'voyager1':(-31,'1977-09-06','2026-12-12','15 d'),
 'voyager2':(-32,'1977-08-21','2026-12-12','5 d'),
 'pioneer10':(-23,'1972-03-04','2003-01-24','10 d'),
 'pioneer11':(-24,'1973-04-07','1995-09-30','7 d'),
 'newhorizons':(-98,'2006-01-20','2025-01-01','5 d'),
 'cassini':(-82,'1997-10-16','2017-09-15 10:00','12 h'),
 'juno':(-61,'2011-08-06','2025-05-01','12 h'),
 'parker':(-96,'2018-08-13','2025-06-20','12 h'),
 'webb':(-170,'2021-12-26','2025-06-20','2 d'),
 'iss':(-125544,'2024-01-01','2024-01-02','3 m'),
 'hubble':(-48,'2024-01-01','2024-01-02','3 m')
}
def query(job):
 id,start,stop,step=job
 data={'format':'json','COMMAND':str(id),'EPHEM_TYPE':'VECTORS','CENTER':'500@10','START_TIME':f"'{start}'",'STOP_TIME':f"'{stop}'",'STEP_SIZE':f"'{step}'",'OUT_UNITS':'KM-S','REF_PLANE':'ECLIPTIC','REF_SYSTEM':'ICRF','VEC_CORR':'NONE','CSV_FORMAT':'YES','VEC_TABLE':'2','VEC_LABELS':'NO','OBJ_DATA':'YES'}
 return ENDPOINT+'?'+urllib.parse.urlencode(data)
def validate(data):
 if data.get('signature',{}).get('version') not in ('1.2','1.3'): raise ValueError('Inspect Horizons API version')
 r=data['result']
 if 'error' in data or '$$SOE' not in r: raise ValueError(data.get('error') or r[-500:])
 for k in ['Sun (10)','KM-S','GEOMETRIC cartesian states','Ecliptic of J2000.0','JDTDB,']:
  if k not in r: raise ValueError('Bad history for '+k)
 return r
def localfile(cache,id):
 return cache / (id+'.json')
if __name__=='__main__':
 cache=Path(sys.argv[1]); cache.mkdir(parents=True,exist_ok=True)
 user=os.environ.get('HORIZONS_CONTACT') or sys.exit('Set HORIZONS_CONTACT to your contact URL or e-mail. See https://ssd-api.jpl.nasa.gov/doc/index.php')
 for id,args in JOBS.items():
  target=localfile(cache,id)
  if target.exists(): continue
  time.sleep(2)
  print(id,flush=True)
  url=query(args)
  req=urllib.request.Request(url,headers={'User-Agent':f'SOLARIS-Digital-Twin/1.0 (+{user})'})
  try:
   with urllib.request.urlopen(req, timeout=85) as body: text=body.read().decode()
  except urllib.error.HTTPError as e:
   if e.code in (429,503): raise
   print('HTTP error',e,flush=True)
   time.sleep(5)
   continue
  try:
   r=validate(json.loads(text)); print(re.search('Target body name: .*',r).group(),len(r),flush=True)
  except ValueError as e:
   print('Invalid result:',e,flush=True); continue
  target.write_text(text)
