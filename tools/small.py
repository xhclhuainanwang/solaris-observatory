import json,subprocess,time
out={}
for id,code in zip("ceres pluto eris haumea makemake halley bennu ryugu vesta".split(),['1','134340','136199','136108','136472','1P','101955','162173','4']):
 u='https://ssd-api.jpl.nasa.gov/sbdb.api?sstr='+code+'&full-prec=true&phys-par=true'
 time.sleep(1)
 obj=json.loads(subprocess.check_output(['curl','-fsSL','--max-time','75',u]))
 print(id,obj.get('object',{}).get('fullname'),flush=True)
 o=obj['orbit']
 out[id]=dict(source=u,epoch=float(o['epoch']),ref=o['orbit_id'],**{k['name']:float(k['value']) for k in o['elements'] if k['value'] is not None},phys={k['name']:k['value'] for k in obj['phys_par']})
 json.dump(out,open('dist/sbdb.json','w'),indent=1)
