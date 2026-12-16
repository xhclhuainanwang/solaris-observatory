import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {setup,init,B} from '../dist/astro.js'
import * as render from '../dist/render.js'
import {course,destination,elevation,transect,landscape} from '../dist/terrain.js'
const read=n=>JSON.parse(readFileSync('dist/'+n+'.json'))
setup(read('catalog'),read('sbdb'));await init()
const old=process.argv[2]?await import(process.argv[2]):null
const results={node:process.version,profiles:{},medianMs:{}}
for(const id of ['moon','mars','moon_dem','mars_dem','saturn','ring','earth','night','clouds']){
 const {file,resolution}=read('maps/credits').find(x=>x.file.split('.')[0]===id)
 const [w,h]=resolution.split(' × ').map(Number)
 const d=execFileSync('python',['-c','from PIL import Image;import sys;sys.stdout.buffer.write(Image.open(sys.argv[1]).convert("RGBA").tobytes())','dist/maps/'+file],{maxBuffer:48*1024*1024})
 assert.equal(d.length,w*h*4)
 render.maps[id]={d,w,h}
 if(old)old.maps[id]=render.maps[id]
}
const eq=(a,b)=>assert(Math.abs(a-b)<1e-8,[a,b])
const flat={d:new Uint8Array(4*8*4).fill(96),w:8,h:4}
for(const a of [0,89,-80,90])for(const b of [-179,180,0,359,720])eq(elevation(flat,a,b),2)
eq(destination(0,179,90,Math.PI/90*1000,1000)[1],-179)
eq(destination(0,0,0,Math.PI/3*1000,1000)[0],60)
function median(fn,n){
 const times=[]
 for(let k=-3;k<n;k++){
  const start=performance.now();fn()
  if(k>=0)times.push(performance.now()-start)
 }
 return +times.sort((a,b)=>a-b)[n>>1].toFixed(3)
}
for(const [id,lat,lon,ref] of [['moon',.675,23.47,-1.875],['mars',18.65,-133.8,20]]){
 const R=B[id].r,dem=render.maps[id+'_dem'],tex=render.maps[id]
 const o={id,lat,lon,bearing:0,R,alt:55,exag:1.5,range:400,w:960,h:430}
 const point=(x,y)=>elevation(dem,90-(y+.5)/4,(x+.5)/4-180)
 eq(point(Math.floor((lon+180)*4),Math.floor((90-lat)*4)),ref)
 eq(elevation(dem,20,179.999),elevation(dem,20,-180.001))
 eq(elevation(dem,0,0),[point(719,359),point(720,359),point(719,360),point(720,360)].reduce((s,n)=>s+n,0)/4)
 const km=id==='moon'?100:300,[a,b]=destination(lat,lon,210,km,R)
 const aim=course(a,b,lat,lon)
 const target=destination(a,b,aim,km,R)
 eq(target[0],lat);eq(target[1],lon)
 const line=transect(dem,o)
 assert.equal(line.length,201)
 assert.deepEqual(line,transect(dem,{...o,exag:5,alt:4}))
 eq(line.at(-1)[0],400);eq(line.at(-1)[1],lat+400/R*180/Math.PI)
 assert(line.flat().every(Number.isFinite))
 const heights=line.map(x=>x[3])
 results.profiles[id]={startKm:heights[0],minKm:Math.min(...heights),maxKm:Math.max(...heights),samples:line.length}
 for(const w of [480,960]){
  const options={...o,w,h:w*430/960}
  const pixels=landscape(dem,tex,options)
  assert.equal(pixels.length,w*options.h*4)
  assert(pixels.every((x,i)=>i%4!==3||x===255))
  assert(pixels[0]!==pixels.at(-4))
  results.medianMs[id+w]=median(()=>landscape(dem,tex,options),5)
 }
}
for(const id of ['saturn','earth']){
 const cam=render.camera(id,2461387,1.12,-.34,-.37),r=id==='saturn'?151:265
 const w=id==='saturn'?670:606,h=id==='saturn'?406:606
 const run=(engine,scale)=>{
  const x=Math.ceil(w*scale),y=Math.ceil(h*scale),buf=new Uint8ClampedArray(x*y*4)
  const fn=()=>engine.pixels(buf,x,y,id,cam,r*scale,x*.5,y*.5,{style:1})
  const medianMs=median(fn,17)
  assert.equal(buf[4*((y>>1)*x+(x>>1))+3],255)
  return {x,y,medianMs}
 }
 const test={fixed:run(render,.63),adaptive:run(render,Math.min(.63,Math.sqrt(96000/(w*h))))}
 if(old)test.previous=run(old,.63)
 results[id]=test
}
console.log(JSON.stringify(results,null,2))
