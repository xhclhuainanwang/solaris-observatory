import {destination,tileNumber} from './terrain.js'
const cache=new Map(),pending=new Map()
let meta
export async function unpack(bytes){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 const buffer=await new Response(stream).arrayBuffer()
 if(buffer.byteLength!==724*724*2)throw Error('DEM length')
 const v=new DataView(buffer),data=new Int16Array(724*724)
 for(let k=0;k<data.length;k++)data[k]=v.getInt16(k*2,true)+(k%724?data[k-1]:0)
 return data
}
async function file(name){
 const r=await fetch(new URL('./relief/'+name,import.meta.url))
 if(!r.ok)throw Error('DEM '+r.status)
 return r
}
async function tile(id,k){
 const name=id+'-'+k+'.bin'
 if(cache.has(name)){
  const item=cache.get(name);cache.delete(name);cache.set(name,item);return item
 }
 if(pending.has(name))return pending.get(name)
 const load=(async()=>{
  const bytes=await (await file(name)).arrayBuffer()
  const check=meta[id].tiles[name]
  if(bytes.byteLength!==check.bytes)throw Error('DEM size')
  if(globalThis.crypto?.subtle){
   const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
   if(Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')!==check.sha256)throw Error('DEM integrity')
  }
  const data=await unpack(bytes)
  if(cache.size>=12)cache.delete(cache.keys().next().value)
  cache.set(name,data);return data
 })()
 pending.set(name,load)
 try{return await load}finally{pending.delete(name)}
}
export function coverage(o,line){
 const keys=new Set(line.map(([,a,b])=>tileNumber(a,b)))
 for(let offset=-33;offset<=33;offset+=11){
  for(let d=0;d<Math.min(1500,.69*o.R);d+=50){
   const k=tileNumber(...destination(o.lat,o.lon,o.bearing+offset,d,o.R))
   if(keys.size<12)keys.add(k)
  }
 }
 return [...keys]
}
export async function regional(o,keys){
 meta??=await (await file('index.json')).json()
 const tiles={}
 for(let i=0;i<keys.length;i+=3){
  await Promise.all(keys.slice(i,i+3).map(async k=>{tiles[k]=await tile(o.id,k)}))
 }
 return tiles
}
