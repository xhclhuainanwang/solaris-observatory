import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {B,init,setup,sub,norm,pos,vel,state,relative,utc,day} from '../dist/astro.js'
import {precise,sample,meta} from '../dist/ephem/sat.js'
import {elevation,transect} from '../dist/terrain.js'
import {unpack} from '../dist/relief.js'
import {camera,pixels,maps} from '../dist/render.js'
globalThis.innerWidth=1363
const {shadow,nextShadow}=await import('../dist/satellite.js')
const json=p=>JSON.parse(readFileSync('dist/'+p+'.json'))
setup(json('catalog'),json('sbdb'));await init()
const report={sampleCount:0,holdoutCount:0,positionKm:0,velocityKmS:0,series:{},tiles:0,highDEM:{},eclipses:{}}
const raw=new Float64Array(new Uint8Array(readFileSync('dist/ephem/moons.bin')).buffer)
for(const [id,m] of Object.entries(meta.data)){
 let p=0,v=0,k=0
 assert(!precise(id,meta.start-1e-5)&&!precise(id,meta.end+1e-5))
 assert(precise(id,meta.start)&&precise(id,meta.end))
 for(let i=0;i<m.count;i++){
  const t=meta.start+i*m.stepMinutes/1440
  const ref=Array.from(raw.slice(m.offset+6*i,m.offset+6*i+6))
  const residual=sub(sample(id,t),ref)
  assert(norm(pos(residual))<.001&&norm(vel(residual))<.00001)
  report.sampleCount++
  if(i%2){
   const r=sub(sample(id,t,2),ref)
   p=Math.max(p,norm(pos(r)));v=Math.max(v,norm(vel(r)));k++
  }
 }
 report.series[id]={withheld:k,maxPositionKm:p,maxVelocityKmS:v}
 report.holdoutCount+=k
 report.positionKm=Math.max(p,report.positionKm);report.velocityKmS=Math.max(v,report.velocityKmS)
 if(id!==m.host){
  const t=meta.start+42.5
  const residual=sub(relative(id,m.host,t),sub(sample(id,t),sample(m.host,t)))
  assert(norm(pos(residual))<.000002)
 }
}
for(const id of ['io','europa','amalthea','enceladus']){
 const t=await nextShadow(id,meta.start+42.5)
 if(!t)continue
 assert.equal(shadow(id,t-1/day).phase,0);assert(shadow(id,t+1/day).phase>0)
 report.eclipses[id]=new Date(utc(t)).toISOString()
}
assert.equal(report.eclipses.io.slice(0,19),'2026-12-14T12:25:52')
assert(report.positionKm<.01 && report.velocityKmS<4e-6 && report.holdoutCount===28560)
assert.equal(await nextShadow('io',meta.end-1/86400),null)
assert.equal(await nextShadow('io',meta.start-1),null)
for(const [id,info] of Object.entries(json('relief/index'))){
 const dem={tiles:{},unit:info.metresPerUnit*.001}
 for(const [key,entry] of Object.entries(info.tiles)){
  const buf=readFileSync('dist/relief/'+key)
  assert.equal(createHash('sha256').update(buf).digest('hex'),entry.sha256)
  dem.tiles[parseInt(key.split('-')[1])]=await unpack(buf);report.tiles++
 }
 for(const [label,km] of Object.entries(info.samples)){
  const [lat,lon]=label.split(',').map(Number),h=elevation(dem,lat,lon)
  assert(Math.abs(h-km)<1e-9)
  report.highDEM[id+' '+label]=h
  const o={lat,lon,bearing:90,R:B[id].r,range:800}
  assert.deepEqual(transect(dem,o),transect(dem,{...o,exag:5}))
 }
 for(let x=-180;x<180;x+=45)for(let y=-89;y<90;y+=7)
  assert(Math.abs(elevation(dem,y,x-1e-9)-elevation(dem,y,x+1e-9))<1e-5)
 for(let y=-45;y<90;y+=45)for(let x=-180;x<=180;x+=8)
  assert(Math.abs(elevation(dem,y-1e-9,x)-elevation(dem,y+1e-9,x))<1e-5)
}
assert.equal(report.tiles,64)
const cam=camera('earth',meta.start+42,2.6,1.08,0)
const draw=opt=>{let data=new Uint8ClampedArray(256*256*4);pixels(data,256,256,'earth',cam,120,128,128,opt);return data}
const a=draw({aurora:false}),b=draw({aurora:true,time:0}),c=draw({aurora:true,time:7000})
report.auroraChangedChannels=a.filter((x,i)=>x!==b[i]).length
assert(report.auroraChangedChannels>100);assert.notDeepEqual(b,c)
maps.clouds={w:256,h:128,d:Uint8Array.from({length:256*128*4},(_,i)=>i>>2&255)}
assert.notDeepEqual(draw({time:0}),draw({time:36000}))
assert.deepEqual(draw({clouds:false,time:0}),draw({clouds:false,time:36000}))
console.log(JSON.stringify(report,null,2))
