import meta from './moons.js'
export {meta}
let data,promise
export function loadSatellites(){
 return promise??=(async()=>{
  const url=new URL('moons.bin',import.meta.url)
  let bytes
  if(url.protocol==='file:'&&typeof process!=='undefined'){
   const {readFile}=await import('node:fs/promises')
   bytes=new Uint8Array(await readFile(url))
  }else{
   const r=await fetch(url)
   if(!r.ok)throw Error('Horizons HTTP '+r.status)
   bytes=new Uint8Array(await r.arrayBuffer())
  }
  if(bytes.length!==meta.bytes)throw Error('Horizons size')
  if(globalThis.crypto?.subtle){
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
   if(Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')!==meta.sha256)throw Error('Horizons integrity')
  }
  data=new Float64Array(bytes.buffer)
 })().catch(e=>{console.warn('Horizons fallback',e);promise=null})
}
export const ready=()=>!!data
export const precise=(id,t)=>!!data&&!!meta.data[id]&&t>=meta.start&&t<=meta.end
// Four node Hermite interpolation of both position and its analytic derivative.
// Stride 2 is for withheld-sample testing only.
export function sample(id,t,stride=1){
 if(!precise(id,t))return null
 const m=meta.data[id],h=m.stepMinutes*60*stride
 const u=(t-meta.start)*86400/h
 const k=Math.min(Math.max(0,Math.floor(u)-1),Math.floor((m.count-1)/stride)-3)
 const x=u-k,r=[0,0,0,0,0,0]
 for(let i=0;i<4;i++){
  let L=1,dL=0,A=0
  for(let j=0;j<4;j++)if(i!==j){
   const a=1/(i-j),b=(x-j)*a
   dL=dL*b+L*a;L*=b;A+=a
  }
  const c=x-i,l2=L*L,d2=2*L*dL,f=1-2*c*A,p=f*l2,v=h*c*l2,dp=(f*d2-2*A*l2)/h,dv=l2+c*d2
  const idx=m.offset+6*stride*(i+k)
  for(let j=0;j<3;j++){
   const a=data[idx+j],b=data[idx+j+3]
   r[j]+=p*a+v*b;r[j+3]+=dp*a+dv*b
  }
 }
 return r
}
