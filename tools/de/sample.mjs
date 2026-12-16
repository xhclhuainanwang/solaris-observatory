/** Node entry point for verify.py. Uses the exact module shipped to browsers. */
import {init, state, range, ids, status} from '../../dist/ephem/ephem.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {dates,targets} = JSON.parse(readFileSync(0,'utf8'))
assert.equal(status(),'idle')
assert.equal(state('earth',2451545),null)
await Promise.all([init(),init()])
assert.equal(status(),'ready')
assert.equal(state('earth',range[0]-1e-6),null)
assert.equal(state('earth',range[1]+1e-6),null)
assert.equal(state('earth',NaN),null)
assert.equal(state('missing',2451545),null)
assert.deepEqual(state('ssb',2451545),[0,0,0,0,0,0])
assert.deepEqual([...targets,'ssb'].sort(),[...ids].sort())
const buffer=Buffer.alloc(48*dates.length*targets.length)
let p=0
for(const id of targets)
  for(const jd of dates)
    for(const val of state(id,jd)) p=buffer.writeDoubleLE(val,p)
process.stdout.write(buffer)
