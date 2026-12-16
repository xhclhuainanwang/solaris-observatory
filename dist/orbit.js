import {B,approx,pos,D,J,PI} from './astro.js'
// Recover the affine ellipse from E=0, π and π/2 once, then sample uniformly in E.
const cosE=Float64Array.from({length:289},(_,i)=>Math.cos(i*PI/144))
const sinE=Float64Array.from({length:289},(_,i)=>Math.sin(i*PI/144))
export function basis(id,t){
 const b=B[id],e=b.elements?b.elements[1]+b.rates[1]*(t-J)/36525:b.e
 const p=pos(approx(id,t,0)),q=pos(approx(id,t,180)),r=pos(approx(id,t,90-e/D))
 const o=p.map((x,i)=>(x+q[i])*.5),a=p.map((x,i)=>x-o[i]),v=r.map((x,i)=>x-o[i])
 return {o,a,v}
}
export function orbit(id,t,center,transform){
 const {o,a,v}=basis(id,t)
 const x=center[0]+o[0],y=center[1]+o[1],z=center[2]+o[2],out=[]
 for(let i=0;i<=288;i++){
  const c=cosE[i],s=sinE[i]
  out.push(transform([x+c*a[0]+s*v[0],y+c*a[1]+s*v[1],z+c*a[2]+s*v[2]]))
 }
 return out
}
