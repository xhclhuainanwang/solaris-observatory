import {B,AU,pos,state,add,sub,mul,dot,norm,clamp,D} from './astro.js'
import {camera} from './render.js'
import {Matrix4,Vector3,Quaternion} from './lib/three.module.min.js'

const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)}
const mix=(a,b,r)=>a+(b-a)*r
const expMix=(a,b,r)=>Math.exp(mix(Math.log(a),Math.log(b),r))
export function smoothZoom(current,end,dt){
 const d=Math.log(end/current)
 return Math.abs(d)<.0008?end:current*Math.exp(d*(1-Math.exp(-dt/83)))
}
export function coast(speed,dt){
 const factor=Math.exp(-dt/150)
 return [speed*150*(1-factor),speed*factor]
}
export function pose(s){
 const {id,yaw,pitch,roll,zoom,off}=s
 return {id,yaw,pitch,roll,zoom,off:[...off]}
}
function orientation(cam){
 return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(...[cam.x,cam.y,cam.k].map(a=>new Vector3(...a))))
}
function axes(q){return [[1,0,0],[0,1,0],[0,0,1]].map(v=>new Vector3(...v).applyQuaternion(q).toArray())}
export function framing(s,t,w,h,available,offset){
 const f=h/(2*Math.tan(31.5*D))
 function endpoint(p){
  const cam=camera(p.id,t,p.yaw,p.pitch,p.roll)
  const size=Math.min(h*.35,available*(p.id==='saturn'?.208:p.id==='uranus'?.228:.378))
  const distance=f*B[p.id].r/(size*p.zoom)
  return {cam,distance,base:pos(state(p.id,t)),cx:w*(.5+p.off[0])+offset,cy:h*(.5+p.off[1])}
 }
 const end=endpoint(s)
 let {base,cx,cy,distance,cam}=end
 let {x,y,k:back}=cam
 if(s.journey){
  const start=endpoint(s.journey.from),u=s.progress
  // Logarithmic pull-out, then a translation in one inertial frame, then descent.
  const high=Math.max(start.distance,end.distance,norm(sub(end.base,start.base))*1.34)
  const across=ease((u-.29)/.42)
  base=start.base.map((v,i)=>mix(v,end.base[i],across))
  distance=u<.5?expMix(start.distance,high,ease(u/.45)):expMix(high,end.distance,ease((u-.55)/.45))
  cx=mix(start.cx,end.cx,ease(u));cy=mix(start.cy,end.cy,ease(u))
  ;[x,y,back]=axes(orientation(start.cam).slerp(orientation(end.cam),ease((u-.08)/.84)))
 }
 const k=mul(back,-1),eye=mul(back,distance/AU)
 function project(v){return [dot(v,x),dot(v,y),dot(v,k)]}
 function map(p){
  const [a,b,z]=project(sub(p,eye)),factor=f/z
  return [cx+a*factor,cy-b*factor,z,factor]
 }
 return {base,distance,view:{x,y,k,eye,map,project,lens:[2*f/w,2*f/h],shift:[cx*2/w-1,1-cy*2/h]}}
}
