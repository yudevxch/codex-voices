#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { record,devices } from './lib/capture.mjs'
import { readiness,binary,model } from './lib/runtime.mjs'
import { voiceTurn } from './lib/voice-turn.mjs'
import { languages } from './lib/lookup.mjs'

async function run() {
  const {values:v}=parseArgs({options:{
    check:{type:'boolean'},once:{type:'boolean'},lang:{type:'string'},seconds:{type:'string'}
  }})
  if (v.check===v.once || (!v.check&&!v.once)) throw Error('Choose --check (no recording) or --once (one microphone turn).')
  const lang=v.lang?.split('-')[0].toLowerCase()
  if (v.lang && !languages.includes(lang)) throw Error('Unknown language hint. Omit --lang to auto-detect.')
  const state=readiness()
  if (v.check) return {...state,...devices()}
  if (!state.hasModel || !state.hasWhisper) throw Error('Voice runtime missing. See setup.mjs and docs/voice.md.')
  const wav=await record(Number(v.seconds||30))
  return voiceTurn(wav,{lang,binary,model})
}
try {console.log(JSON.stringify(await run()))}
catch (error) {console.error(error.message);process.exitCode=1}
