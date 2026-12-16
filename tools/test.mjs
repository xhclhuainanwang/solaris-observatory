// Run with Node 22.18+ from the project root. No network or npm packages.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as a from '../dist/astro.js'
import * as p from '../dist/physics.js'
import * as r from '../dist/render.js'
import meta from '../dist/ephem/index.js'
const {norm,pos,sub,add,mul,AU,day,jd,GM,C,relative,state}=a
const load=x=>JSON.parse(readFileSync('dist/'+x+'.json'))
const report={node:process.version}, ms=Date.parse('2026-12-12T17:26:21Z'),t=jd(ms)
a.setup(load('catalog'),load('sbdb'),load('missions'))
await a.init()
const ids=a.list
assert.equal(ids.length,43)
let maxFrame=0,maxTime=0
for(const m of [Date.UTC(1850,0),Date.UTC(1969,6,20),Date.UTC(2000,0,1,12),ms,Date.UTC(2149,11,31,23,59,59)]){
 const u=jd(m);maxTime=Math.max(maxTime,Math.abs(m-a.utc(u)))
 for(const id of ids){
  assert(state(id,u).every(Number.isFinite),id)
  assert(a.bodyFrame(id,u).flat().every(Number.isFinite),id)
  const q=relative(id,'earth',u)
  maxFrame=Math.max(maxFrame,norm(sub(q,add(relative(id,'sun',u),relative('sun','earth',u)))))
 }
}
assert(maxFrame<.00001);assert(maxTime<=1)
assert.equal(state('earth',meta.end+.01),null)
const q=a.observe('earth','mars',t,true,23.1,113.3)
const geonorm=norm(pos(sub(state('mars',t-q.dt/day),a.observer('earth',t,23.1,113.3).s)))
const closure=Math.abs(geonorm/C-q.dt)
assert(closure<1e-7&&q.dt>530&&q.dt<540)
Object.assign(report,{epochUTC:new Date(ms),statesChecked:ids.length*5,maxFrameTranslation_km:maxFrame,maxTimeRoundTrip_ms:maxTime,AU_c_s:AU/C,oneWay_s:q.dt,lightTimeResidual_s:closure})
let samples=0,maxNode=0
for(let {samples:s} of a.missions)if(s.length){
 assert.equal(a.hermite(s,s[0][0]-.1),null)
 for(let row of s){const res=a.hermite(s,row[0]);maxNode=Math.max(maxNode,norm(sub(pos(res),row.slice(1,4))));samples++}
}
assert(maxNode<.0001&&samples===39681)
Object.assign(report,{samples,maxHermiteNode_km:maxNode})
const initial=[{m:1,r:0,x:[0,0,0],v:[0,0,0]},{m:1e-12,r:0,x:[1,0,0],v:[0,Math.sqrt(p.MU),0]}]
const start=performance.now(),run=p.integrate(initial,3652.56,.1)
const driftL=norm(sub(run.d.L,run.d0.L))/norm(run.d0.L)
assert(!run.stop&&run.error<1e-9&&driftL<1e-10)
assert.equal(initial[1].x[0],1)
let hit=structuredClone(initial);hit[0].r=.1;hit[1].v=[-.05,0,0]
const collision=p.integrate(hit,100,.02);assert.equal(collision.stop,'contact')
Object.assign(report,{twoBodySteps:run.steps,twoBodyAndImpact_ms:performance.now()-start,maxRelativeEnergy:run.error,finalRelativeAngularMomentum:driftL,poincare:run.section.length,impactStop_d:collision.t})
let hand=p.hohmann(AU,1.52371*AU),gr=p.perihelion(a.B.mercury.a,a.B.mercury.e)*36525/a.B.mercury.period
assert(Math.abs(hand.dt/day-258.87)<.02&&Math.abs(gr-42.98)<.01)
let r1=pos(relative('earth','sun',t)),r2=pos(relative('mars','sun',t+250)),T=day*250
function transfer(x,y,dt,long=false){
 let sol=p.lambert(x,y,dt,long);assert(sol)
 return norm(sub(p.conic(x,sol.v1,dt).at(-1),y))
}
let short=transfer(r1,r2,T),long=transfer(r1,r2,T,true),quarter=transfer([AU,0,0],[0,AU,0],Math.PI/2*Math.sqrt(AU**3/GM))
assert(short<.001&&long<.001&&quarter<.001)
assert.equal(p.lambert(r1,r1,T),null)
Object.assign(report,{Hohmann_d:hand.dt/day,Hohmann_dv_kms:hand.dv,mercury_arcsec_century:gr,shortLambert_m:short*1e3,longLambert_m:long*1e3,quarterLambert_m:quarter*1e3})
for(let i=0;i<8;i++){
 let cam=r.orbitCam(.12*i,.18*i,8,1400,800,[1,2,3])
 let [x,y,z]=cam.map([1,2,3])
 assert(Math.hypot(x-700,y-400,z-8)<1e-8)
}
const buf=new Uint8ClampedArray(96*96*4)
for(let id of ids){
 buf.fill(0);r.pixels(buf,96,96,id,r.camera(id,t),32,48,48)
 assert(buf[4*(48*96+48)+3]===255,id)
}
report.cameraViews=8;report.rasterizedBodies=ids.length;report.stars=load('stars').length
const start2=performance.now()
let checksum=0
for(let i=0;i<100000;i++)checksum+=state('earth',t+i*.01)[0]
assert(Number.isFinite(checksum))
report.earth100k_ms=performance.now()-start2
console.log(JSON.stringify(report,null,2))
