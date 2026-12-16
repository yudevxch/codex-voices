import assert from 'node:assert/strict'

import {decode} from '../../plugins/voices/dictation/engine.mjs'
const raw=Buffer.alloc(32000*3)
for(const [start,f,step,amp] of [[0,145,85,11000],[32000,220,-80,5500]]){
 let phase=0
 for(let i=0;i<16000;i++){
  phase+=2*Math.PI*(f+step*i/16000)/16000
  raw.writeInt16LE(Math.round(amp*Math.sin(phase)),(i+start)*2)
 }
}
const pcm=raw.toString('base64')
const result=decode({pcm,lang:'ru'},()=>({transcript:'Та же фраза',segments:[]}))
const [a,b]=result.parts
assert.equal(a.contour,'rising');assert.equal(b.contour,'falling')
assert(b.pauseBeforeMs>800&&b.pauseBeforeMs<1100)
assert(a.db-b.db>5&&a.db-b.db<7)
console.log('PASS synthetic contours, pause and level',a.contour,b.contour,b.pauseBeforeMs,a.db-b.db)
