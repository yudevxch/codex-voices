import test from 'node:test'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mkdtempSync, writeFileSync, unlinkSync, rmdirSync } from 'node:fs'
import { acoustic } from '../plugins/voices/lib/audio.mjs'

function clip(t,name,frequency,level=0.25) {
  const b=Buffer.alloc(44+32000)
  b.write('RIFF'); b.writeUInt32LE(b.length-8,4); b.write('WAVEfmt ',8)
  b.writeUInt32LE(16,16); b.writeUInt16LE(1,20); b.writeUInt16LE(1,22)
  b.writeUInt32LE(16000,24); b.writeUInt32LE(32000,28); b.writeUInt16LE(2,32)
  b.writeUInt16LE(16,34); b.write('data',36); b.writeUInt32LE(32000,40)
  let phase=0
  for (let i=0;i<16000;i++) {
    const f=frequency(i/16000)
    phase+=2*Math.PI*f/16000
    b.writeInt16LE(f?Math.round(Math.sin(phase)*32767*level):0,44+2*i)
  }
  const dir=mkdtempSync(join(tmpdir(),'voices-test-')), file=join(dir,name+'.wav')
  writeFileSync(file,b)
  t.after(()=>{unlinkSync(file); rmdirSync(dir)})
  return file
}

test('pitch and level describe signal properties only',t=>{
  const soft=clip(t,'reference',()=>180,0.06)
  const rising=acoustic(clip(t,'rise',s=>120+s*160),soft)
  assert.equal(rising.contour,'rising')
  assert.equal(rising.louderThanReference,true)
  assert.equal(acoustic(clip(t,'fall',s=>290-s*140)).contour,'falling')
  assert.equal(acoustic(soft).contour,'level')
  assert.equal(acoustic(clip(t,'silence',()=>0)).contour,'unknown')
  assert.equal(acoustic(clip(t,'pauses',s=>s>0.3&&s<0.7?0:180)).pauses.length,1)
  assert.throws(()=>acoustic(new URL(import.meta.url)),/WAV/)
})
