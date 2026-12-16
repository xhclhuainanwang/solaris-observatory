import {B,pos,setup,init,state,sub,norm,dot,AU,mul,add,list} from '../dist/astro.js'
import {coast,smoothZoom,framing} from '../dist/navigation.js'
import {fieldFrame,makeField,prepareField} from '../dist/field.js'
import {orbitCam,camera} from '../dist/render.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const json=n=>JSON.parse(readFileSync('dist/'+n+'.json'))
setup(json('catalog'),json('sbdb'));await init()
const t=2461387.25
const pose=(id,zoom=1)=>({id,zoom,yaw:1.12,pitch:id==='saturn'?-.34:.23,roll:.22,off:[0,0]})
const view=(s)=>framing(s,t,1363,757,780,-35)
let maxCenterPx=0,maxAxis=0,frames=0
for(const id of list){
 for(let z of [1,.64,.03,B[id].r/(AU*120000)]){
 const {view:v}=view(pose(id,z))
 const [x,y,d]=v.map([0,0,0]);assert(d>0)
 maxCenterPx=Math.max(maxCenterPx,Math.hypot(x-646.5,y-378.5))
 }
}
for(const [a,b] of [['saturn','earth'],['earth','moon'],['moon','mars'],['uranus','pluto'],['bennu','sun']]){
 const from=pose(a),to=pose(b)
 for(let j=0;j<=120;j++){
  let u=j/120,q=view({...to,journey:{from},progress:u}),v=q.view
  assert(q.base.every(Number.isFinite)&&q.distance>0)
  maxAxis=Math.max(maxAxis,Math.abs(dot(v.x,v.y)),Math.abs(dot(v.k,v.y)),Math.abs(dot(v.k,v.x)),Math.abs(norm(v.k)-1))
  if(j===0||j===120){
   let target=view(j===0?from:to)
   assert(norm(sub(q.base,target.base))<1e-4&&norm(sub(v.k,target.view.k))<1e-9)
   assert(Math.abs(q.distance/target.distance-1)<1e-10)
  }
  frames++
 }
}
assert(maxAxis<1e-12&&maxCenterPx<1e-8)
for(const dt of [8,16,50,160]){
 let z=1,angle=0,w=.001
 for(let i=0;i<2000/dt;i++){
  z=smoothZoom(z,1e-12,dt)
  const [delta,speed]=coast(w,dt);w=speed;angle+=delta
 }
 assert(z===1e-12&&Math.abs(angle-.15)<.00001)
}
const field=makeField(),ready=prepareField(field),buf=new Float64Array(field.length*5)
assert.equal(field.length,13050)
const offset=[.1,-.2,.01]
const count=fieldFrame(ready,buf,offset,true,t,.74,1,true)
let maxDeviation=0
for(let i=0;i<count;i+=5){
 let [d,a,z,k,b]=field[i/5],r=d*Math.sqrt(1-z*z)
 a+=k===1?.74:k===4?0:(t-2451545)*.0172021/d**1.5
 let p=add([r*Math.cos(a),r*Math.sin(a),d*z],offset)
 p=mul(p,Math.log1p(3*norm(p))/norm(p))
 maxDeviation=Math.max(maxDeviation,norm(sub(p,buf.slice(i,i+3))))
}
assert(maxDeviation<1e-11)
let maxProjectionPx=0
for(let a=0;a<30;a++){
 const v=orbitCam(a*.3,a*.05,43,1363,757,[.2,.3,-.1])
 for(let i=0;i<count;i+=250){
  const p=buf.slice(i,i+3),[x,y,z]=v.map(p),d=sub(p,v.eye)
  const u=1363/2*(1+v.lens[0]*dot(v.x,d)/dot(v.k,d)),w=757/2*(1-v.lens[1]*dot(v.y,d)/dot(v.k,d))
  maxProjectionPx=Math.max(maxProjectionPx,Math.hypot(x-u,y-w))
 }
}
assert(maxProjectionPx<1e-8)
console.log(JSON.stringify({maxCenterPx,maxAxis,frames,points:field.length,maxDeviation,maxProjectionPx},null,2))
