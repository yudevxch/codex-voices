import test from 'node:test'
import assert from 'node:assert/strict'
import { phraseProsody } from '../plugins/voices/lib/prosody.mjs'

// Synthetic tracks in semitones relative to 160 Hz, with the audio reader's 20 ms hop.
function track(shape, n=27, start=0) {
  return Array.from({length:n}, (_,i) => ({
    ms:start+20*i, hz:160*2**(shape(i/(n-1),i)/12)
  }))
}

test('flat, rising and falling trends use relative pitch', () => {
  const [steady] = phraseProsody(track((_,i) => (i%2 ? 0.2 : -0.2)))
  assert.equal(steady.contour,'level')
  assert.equal(steady.rangeSemitones,0.4)
  for (const slope of [5,-5]) {
    const [part] = phraseProsody(track(t => t*slope))
    assert.equal(part.contour, slope>0 ? 'rising' : 'falling')
    assert.equal(part.rangeSemitones,4)
    assert.equal(Math.sign(part.semitones),Math.sign(slope))
  }
})

test('a substantial turn can survive matching endpoints', () => {
  for (const amplitude of [6,-6]) {
    const [part] = phraseProsody(track(t => amplitude*Math.sin(Math.PI*t)))
    assert.equal(part.contour,amplitude>0 ? 'rise-fall' : 'fall-rise')
    assert.equal(part.semitones,0)
  }
})

test('one isolated octave error survives as a level track, repeated ones are unstable', () => {
  const [stable] = phraseProsody(track((_,i) => i===13 ? 12 : 0))
  assert.equal(stable.medianPitchHz,160)
  assert.equal(stable.rangeSemitones,0)
  assert.equal(stable.contour,'level')
  const [jumps] = phraseProsody(track((_,i) => i%2 ? 12 : 0))
  assert.equal(jumps.contour,'unstable')
  const [turns] = phraseProsody(track(t => 4*Math.sin(4*Math.PI*t)))
  assert.equal(turns.contour,'unstable')
})

test('pauses split phrases, skip empty segments and include the first frame after silence', () => {
  const voiced = [...track(t => 6*t,12),{ms:240,hz:120},...track(t => -6*t,12,680)]
  const parts = phraseProsody(voiced,[{startMs:240,durationMs:200},{startMs:460,durationMs:220}])
  assert.deepEqual(parts.map(p=>[p.startMs,p.endMs,p.voicedFrames,p.contour]),[
    [0,220,12,'rising'],[680,900,12,'falling']
  ])
})

test('lack of usable frames or time is explicit', () => {
  assert.deepEqual(phraseProsody([]),[])
  assert.deepEqual(phraseProsody([{ms:0,hz:0},{ms:10,hz:NaN}]),[])
  const [short] = phraseProsody([{ms:0,hz:175},{ms:20,hz:145}])
  assert.equal(short.medianPitchHz,160)
  assert.equal(short.contour,'unknown')
  assert.equal(short.semitones,null)
  const [dense] = phraseProsody(track(t=>t*5,10).map(p=>({...p,ms:p.ms/2})))
  assert.equal(dense.contour,'unknown')
})

test('only the final 30 phrases are returned in time order', () => {
  const voiced = Array.from({length:35},(_,i)=>({ms:300*i,hz:120+i}))
  const pauses = voiced.map(({ms})=>({startMs:ms+20,durationMs:280}))
  const parts = phraseProsody(voiced,pauses)
  assert.equal(parts.length,30)
  assert.equal(parts[0].startMs,1500)
  assert.equal(parts.at(-1).startMs,10200)
})
