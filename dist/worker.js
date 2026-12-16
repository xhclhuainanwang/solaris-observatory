import {integrate,compare,MU} from './physics.js'
import {norm,sub,dot} from './astro.js'
self.onmessage=({data:{input,span,dt,opt,type}})=>{
 try{
 if(type==='scan'){
 let rows=[]
 for(let j=0;j<12;j++)for(let i=0;i<22;i++){
 let b=structuredClone(input),p=b.at(-1),k=.6+i*.05,f=.45+j*.1
 b[0].m*=f;p.v=p.v.map((v,m)=>b[0].v[m]+k*(v-b[0].v[m]))
 let r=integrate(b,span,dt,{...opt,points:2},Math.min(10000,Math.ceil(200000/b.length**2)))
 let x=sub(r.b.at(-1).x,r.b[0].x),v=sub(r.b.at(-1).v,r.b[0].v)
 let E=dot(v,v)/2-MU*(r.b[0].m+p.m)/norm(x)
 rows.push({f,k,E,stop:r.stop,error:r.error})
 }
 postMessage({rows});return
 }
 let result=integrate(input,span,dt,opt)
 if(type==='lyap')result.lyap=compare(input,span,dt,opt)
 postMessage(result)
 }catch(e){postMessage({exception:String(e)})}
}
