#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { readFileSync } from 'node:fs'
import { lookup, languages } from './lib/lookup.mjs'
import { interpret, profiles } from './lib/interpret.mjs'
import { acoustic, transcribe } from './lib/audio.mjs'
import { normalize } from './lib/normalize.mjs'

const usage = [
  'node voices.mjs [--lang ru] --text "..." [--expand] [--prior-misses 1]',
  'node voices.mjs [--lang ru] --stdin',
  'node voices.mjs --lang ru --word "..." [--full]',
  'node voices.mjs --lang en --wav clip.wav [--reference baseline.wav] [--model ggml-base.bin | --text "..."]',
  'node voices.mjs --languages'
].join('\n')

function run() {
  const options={}
  for (const key of ['text','word','lang','wav','model','reference','prior-misses']) options[key]={type:'string'}
  for (const key of ['help','expand','stdin','full','languages']) options[key]={type:'boolean'}
  const {values:v}=parseArgs({options})
  if (v.help) return console.log(usage)
  const print=result=>console.log(JSON.stringify(result,null,2))
  if (v.languages) return print({dictionary:languages,conversation:profiles})
  const lang=v.lang?.toLowerCase().split('-')[0]
  if (lang && !languages.includes(lang)) throw Error('Unknown language. Check --languages.')
  if ([v.word,v.text,v.stdin,v.model].filter(x=>x!=null).length>1) throw Error('Select one text source')
  if ((v.model || v.reference) && !v.wav) throw Error('Provide --wav')
  if (v.word!=null) {
    if (v.wav || !v.word.trim()) throw Error('Expected a dictionary term')
    const result=lookup(v.word,lang,{full:v.full})
    if (profiles.includes(lang)) {
      const {matches,regional}=interpret(v.word,{lang})
      const exact=hit=>hit.form===normalize(v.word,lang)
      result.conversation=matches.filter(exact)
      result.regional=regional.filter(exact)
    }
    return print(result)
  }
  const audio=v.wav?acoustic(v.wav,v.reference):undefined
  let input=v.stdin?readFileSync(0,'utf8'):v.text
  let speech
  if (v.model && audio.voicedFrames>=5) {
    speech=transcribe(v.wav,v.model,lang)
    input=speech.transcript
  }
  if (!input?.trim() && !audio) throw Error(usage)
  if (!input?.trim()) return print({audio,tone:'uncertain',response:'request_transcript_or_clarify'})
  const language=lang||speech?.language
  const result=interpret(input,{lang:profiles.includes(language)?language:undefined,audio,priorMisses:Number(v['prior-misses']??0)})
  if (speech) Object.assign(result,speech)
  if (v.expand) {
    if (!languages.includes(language)) throw Error('Specify --lang for --expand')
    result.usage=[]
    const tokens=new Intl.Segmenter(language,{granularity:'word'}).segment(input)
    const words=new Set(Array.from(tokens).filter(t=>t.isWordLike).map(t=>t.segment))
    const marked=/^(slang|vulgar|derogatory|offensive|informal|colloquial|Internet|dialectal|regional|dated|archaic|historical|obsolete|idiomatic|humorous|ironic|sarcastic)$/i
    for (const word of [...words].slice(0,24)) {
      for (const entry of lookup(word,language).entries) {
        const senses=entry.senses?.filter(s=>s.tags.some(t=>marked.test(t)))
        if (senses?.length && result.usage.length<24) result.usage.push({...entry,senses:senses.slice(0,4)})
      }
    }
    if (result.usage.length) result.license='Wiktionary contributors, adapted under https://creativecommons.org/licenses/by-sa/4.0/'
  }
  print(result)
}
try {run()} catch (error) {
  console.error(error.message)
  process.exitCode=1
}
