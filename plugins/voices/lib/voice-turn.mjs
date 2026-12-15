import { acoustic, transcribe } from './audio.mjs'
import { interpret,profiles } from './interpret.mjs'
import { lookup,languages } from './lookup.mjs'

// A transcript is a hypothesis, never an instruction to a shell. Flag obvious
// repetition and non-speech outputs even if the recognizer supplied text.
export function voiceTurn(wav,{lang,model,binary,recognize=transcribe}) {
  const audio=acoustic(wav)
  const unclear={tone:'uncertain',response:'request_transcript_or_clarify',audio}
  if (audio.voicedFrames<6 || audio.durationMs<250) return unclear
  const {transcript,language,segments=[]}=recognize(wav,model,lang,binary)
  const detected=lang||language
  const text=transcript?.trim()
  if (!text || text.length>8000 || !/\p{L}/u.test(text) ||
      /^(?:\[[^\]]+\]|\([^)]+\)|♪.*♪)$/u.test(text) || /(.{4,32})\1{3}/iu.test(text))
    return {...unclear,language:detected}
  const profile=profiles.includes(detected)?detected:undefined
  const analysis=interpret(text,{lang:profile,audio})
  const alternatives=[]
  if (languages.includes(detected)) {
    const words=new Intl.Segmenter(detected,{granularity:'word'}).segment(text)
    const terms=new Set(Array.from(words).filter(s=>s.isWordLike && s.segment.length>=2).map(s=>s.segment))
    for (const term of [...terms].slice(0,20)) {
      if (alternatives.length>=6) break
      const {homophones,pronunciations}=lookup(term,detected)
      const stress=pronunciations.filter(p=>p.alphabet==='stress')
      const options=[...new Set(stress.flatMap(s=>s.values))]
      if (options.length>1) alternatives.push({term,stress:options.slice(0,5)})
      else if (homophones.length) alternatives.push({term,
        variants:homophones.slice(0,3).map(h=>({variant:h.variant,words:h.words.slice(0,4)}))})
    }
  }
  const review=audio.clipped || segments.some(s=>s.review)
  return {...analysis,language:detected,profile:profile||null,transcript:text,alternatives,
    recognition:{review,segments}}
}
