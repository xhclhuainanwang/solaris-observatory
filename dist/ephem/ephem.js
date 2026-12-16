// Geometric states from NASA/JPL DE440s. See tools/de/README.md for provenance.
// TDB Julian date in, SSB ECLIPJ2000 states out [km, km, km, km/s, km/s, km/s].
import meta from './index.js'
export const range = Object.freeze([meta.start,meta.end])
export const ids = Object.freeze([...Object.keys(meta.segments),'earth','ssb'])
let data, loading, phase='idle'
export function status() { return phase }
async function load(part) {
  const url = new URL(part.file,import.meta.url)
  let bytes
  if (url.protocol === 'file:' && typeof process !== 'undefined' && process.versions?.node) {
    const {readFile} = await import('node:fs/promises')
    bytes = await readFile(url)
  } else {
    const response = await fetch(url)
    if (!response.ok) throw Error('DE440s · '+part.file+' · HTTP '+response.status)
    bytes = new Uint8Array(await response.arrayBuffer())
  }
  if (bytes.byteLength !== part.size) throw Error('DE440s · '+part.file+' · incorrect size')
  if (globalThis.crypto?.subtle) {
    const digest = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes))
    const sha256 = [...digest].map(n=>n.toString(16).padStart(2,'0')).join('')
    if(sha256!==part.sha256) throw Error('DE440s · '+part.file+' · invalid SHA-256')
  }
  return bytes
}
export async function init() {
  if(data) return true
  try {
    phase='loading'
    loading ??= Promise.all(meta.chunks.map(load))
    data = await loading
    phase='ready'
    return true
  } catch(e) { loading=undefined; phase='error'; throw e }
}

// Resolve one original type-2 record. Evaluate T_n and dT_n/dx together.
// The derivative does not depend on subtracting nearby large position vectors.
function evaluate(seg,jd) {
  const f = (jd - meta.start)/seg.days
  const block = jd===meta.end ? f-1 : Math.floor(f)
  const x = 2*(f-block)-1
  const arr = data[seg.chunk]
  const out = [0,0,0,0,0,0]
  let p = seg.off + block*3*seg.size
  for(let axis=0;axis<3;axis++) {
    let t0=0,t=1,d0=0,d=0,r=0,v=0
    for(let k=0;k<seg.widths.length;k++) {
      let a=(arr[p++]<<24)>>24
      for(let m=1;m<seg.widths[k];m++) a = a*256 + arr[p++]
      r += a*t
      v += a*d
      const next = k ? 2*x*t-t0 : x
      const grad = k ? 2*(t+x*d)-d0 : 1
      t0=t; t=next; d0=d; d=grad
    }
    out[axis] = r*meta.unit
    out[axis+3] = v*(2*meta.unit/(seg.days*86400))
  }
  return out
}

// Same mean obliquity at J2000 as the SPICE ECLIPJ2000 frame.
const eps=84381.448*Math.PI/648000, c=Math.cos(eps), s=Math.sin(eps)
export function state(id,jdTDB) {
  if(!data || !Number.isFinite(jdTDB) || jdTDB<meta.start || jdTDB>meta.end || !ids.includes(id)) return null
  if(id==='ssb') return [0,0,0,0,0,0]
  const seg = meta.segments
  let vec
  if(id==='moon' || id==='earth') {
    vec=evaluate(seg.emb,jdTDB)
    const lunar=evaluate(seg.moon,jdTDB)
    const scale=id==='moon'?1:-1/meta.emrat
    for(let i=0;i<6;i++) vec[i]+=scale*lunar[i]
  } else vec=evaluate(seg[id],jdTDB)
  for(let k=1;k<6;k+=3) {
    const y=vec[k], z=vec[k+1]
    vec[k]=c*y+s*z
    vec[k+1]=c*z-s*y
  }
  return vec
}
