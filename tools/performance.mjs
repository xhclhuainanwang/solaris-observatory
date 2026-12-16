import {orbit} from '../dist/orbit.js'
import {setup,init,list,B,approx,pos,PI,D,norm,sub,J} from '../dist/astro.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const json=n=>JSON.parse(readFileSync('dist/'+n+'.json'))
setup(json('catalog'),json('sbdb'));await init()
const bodies=list.filter(id=>B[id].a)
const zero=[0,0,0],pass=p=>p
function scalar(id,t){
 const b=B[id],e=b.elements?b.elements[1]+b.rates[1]*(t-J)/36525:b.e,pts=[]
 for(let j=0;j<=288;j++){let E=j*PI/144;pts.push(pos(approx(id,t,(E-e*Math.sin(E))/D)))}
 return pts
}
let max=0
for(let id of bodies)for(let t of [2396759,2451545,2461387,2506330]){
 const ref=scalar(id,t),fast=orbit(id,t,zero,pass)
 for(let i=0;i<ref.length;i++)max=Math.max(max,norm(sub(ref[i],fast[i])))
}
assert(max<.002)
let checksum=0
function trial(fn){
 let times=[]
 for(let k=0;k<25;k++){
  const a=performance.now()
  for(let id of bodies)checksum+=fn(id,2461387+k/6,zero,pass)[100][1]
  if(k>=5)times.push(performance.now()-a)
 }
 return times.sort((a,b)=>a-b)[10]
}
let before=trial(scalar),after=trial(orbit)
console.log(JSON.stringify({node:process.version,bodies:bodies.length,pointsEach:289,maxDifferenceKm:max,scalarMs:before,basisMs:after,ratio:before/after,checksum},null,2))
