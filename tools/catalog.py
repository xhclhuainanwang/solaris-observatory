import json,sys,requests,pathlib
from bs4 import BeautifulSoup as BS
d=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else '.cache')
d.mkdir(exist_ok=True)
def get(f,url=None):
 p=d/f
 if not p.exists():
  r=requests.get(url or 'https://ssd.jpl.nasa.gov/'+('planets/'+f if f.endswith('html') else 'sats/'+f+'/'),timeout=90);r.raise_for_status();p.write_bytes(r.content)
 return p.read_bytes()
def rows(f,i=0):
 s=BS(get(f),'html.parser')
 return [[' '.join(c.stripped_strings).strip() for c in r.select('td')] for r in s.select('table')[i].select('tr') if r.select('td')]
def num(s):
 try:return float(s.split()[0])
 except:return None
stars=json.loads(get('stars.json','https://raw.githubusercontent.com/ofrohn/d3-celestial/master/data/stars.6.json'))['features']
json.dump([[*a['geometry']['coordinates'],a['properties']['mag'],num(a['properties']['bv'])] for a in stars],open('dist/stars.json','w'),separators=(',',':'))
a=BS(get('approx_pos.html'),'html.parser').select('pre')[0].text
orb=[list(map(float,r.split()[-6:])) for r in a.splitlines() if len(r.split())>=6 and num(r.split()[-1])!=None]
data={}
for j in [0,1]:
 for i,r in enumerate(rows('phys_par.html',j)[1:]):
  id=r[0].lower()
  data[id]=dict(name=r[0],r=num(r[2]),mass=num(r[3])*[1e24,1e18][j],density=num(r[4]),spin=num(r[5]),period=num(r[6])*365.25,g=num(r[9]),esc=num(r[10]))
  if not j:
   k=2*i
   data[id].update(elements=orb[k],rates=orb[k+1],e=orb[k][1],a=orb[k][0]*149597870.7)
physical={r[1]:r for r in rows('phys_par') if len(r)>9}
for r in rows('elem'):
 if r[2] not in 'Moon Phobos Deimos Io Europa Ganymede Callisto Amalthea Titan Enceladus Rhea Iapetus Mimas Tethys Dione Hyperion Ariel Umbriel Titania Oberon Miranda Triton Proteus Nereid Charon'.split():continue
 q=physical[r[2]]
 data[r[2].lower()]=dict(name=r[2],parent=r[1].lower(),r=num(q[6]),mass=(num(q[3]) or 0)/6.67430e-20,density=num(q[9]),spin=num(r[13]),period=num(r[13]),a=num(r[7]),e=num(r[8]),sat=list(map(num,r[9:19])),frame=r[5],epoch=r[6],ref=r[4])
print(len(stars),len(data));json.dump(data,open('dist/catalog.json','w'),indent=1)
