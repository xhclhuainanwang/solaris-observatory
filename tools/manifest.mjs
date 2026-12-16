import satellites from '../dist/ephem/moons.js'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import kernel from '../dist/ephem/index.js'
const load=x=>JSON.parse(fs.readFileSync(x)), missions=load('dist/missions.json'),catalog=load('dist/catalog.json'),small=load('dist/sbdb.json')
const manifest={release:'SOLARIS 2.0.4',dataDate:'2026-12-13',units:'ECLIPJ2000 geometric state in km and km/s, JD TDB. Catalog radius km, mass kg, density g/cm3, periods d. SBDB a in au. Mission samples heliocentric.',scope:'1850 to 2149 UTC. DE440s centres for Sun Mercury Venus Earth Moon. Jupiter and Saturn centres plus 13 moons use geometric Horizons offsets from 2026-11-01 to 2027-03-01 00:00 TDB. Otherwise use DE440s system barycentres for Mars through Neptune and Pluto. Other satellites use mean elements. Discontinuities possible at cache edges. SBDB two-body estimates except Pluto positions. Visual belts and Oort cloud illustrative. Internal layers schematic.',links:[
'https://naif.jpl.nasa.gov/naif/credit.html','https://doi.org/10.3847/1538-3881/abd414','https://ssd.jpl.nasa.gov/planets/phys_par.html','https://ssd.jpl.nasa.gov/planets/approx_pos.html','https://ssd.jpl.nasa.gov/sats/elem/','https://ssd.jpl.nasa.gov/sats/phys_par/','https://ssd-api.jpl.nasa.gov/doc/sbdb.html','https://ssd.jpl.nasa.gov/horizons/manual.html','https://ssd-api.jpl.nasa.gov/doc/index.php','https://github.com/ofrohn/d3-celestial/blob/master/data/stars.6.json','https://ntrs.nasa.gov/citations/20230014603','https://angeo.copernicus.org/articles/40/641/2022/','https://pmc.ncbi.nlm.nih.gov/articles/PMC12999714/'],
satellites,relief:load('dist/relief/index.json'),observatory:load('tools/observatory.json'),kernel,catalog,small,stars:{count:load('dist/stars.json').length,credit:'Olaf Frohn, D3 Celestial, stars.6, see dist/lib/stars.txt'},missions:missions.map(({samples,...m})=>({...m,count:samples.length,from:samples[0]?.[0],until:samples.at(-1)?.[0]})),horizons:load('tools/missions/audit.json'),maps:load('dist/maps/credits.json'),survey:load('tools/survey.json'),navigation:load('tools/navigation.json'),performance:load('tools/performance.json'),validation:load('tools/validation.json'),files:{}}
for(const f of fs.readdirSync('dist',{recursive:true}).sort()){
 let p='dist/'+f
 if(f.startsWith('downloads')||!fs.statSync(p).isFile())continue
 manifest.files[f]={bytes:fs.statSync(p).size,sha256:createHash('sha256').update(fs.readFileSync(p)).digest('hex')}
}
fs.writeFileSync('dist/downloads/SOLARIS_Data.json',JSON.stringify(manifest,null,2))
