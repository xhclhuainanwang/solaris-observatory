import assert from 'node:assert/strict'
globalThis.innerWidth=1363
const {summarize}=await import('../dist/perf.js')
const row=(t,body='earth',busy=true)=>({t,body,busy,quality:1,view:'close',backend:'Canvas 2D',sceneMs:4})
const [earth,moon]=summarize({frames:[row(0),row(10),row(30),row(40,'moon'),row(100,'moon'),row(110,'earth',false),row(400),row(430)]})
assert.equal(earth.n,3)
assert.equal(earth.fps,50)
assert.equal(earth.p50ms,20)
assert.equal(earth.p95ms,30)
assert.equal(moon.over50ms,1)
assert.equal(moon.sceneP95ms,4)
assert.equal(summarize({frames:[]}).length,0)
assert.equal(summarize({frames:[row(1)]})[0].fps,null)
console.log('Performance groups, inactive periods and quantiles verified')
