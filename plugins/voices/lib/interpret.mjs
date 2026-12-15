import { vocalCues } from './vocal.mjs'
import fs from 'node:fs'
import { normalize } from './normalize.mjs'

const here = path => new URL('../'+path,import.meta.url)
export const profiles = fs.readdirSync(here('data')).filter(f=>f.endsWith('.tsv')).map(f=>f.slice(0,-4)).sort()
const cache = new Map()
const taskVerbs=JSON.parse(fs.readFileSync(here('lib/task-verbs.json')))
const wordChar = /[\p{L}\p{N}\p{M}_]/u
const compact = /[\p{Script=Han}\p{Script=Thai}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}]/u
const quoted = /[\x60]{3}[\s\S]*?[\x60]{3}|\x60[^\x60\n]+\x60|https?:\/\/\S+|«[^»]+»|“[^”]+”|「[^」]+」|„[^“]+“|"[^"\n]+"|(?:^|\s)'[^'\n]+'(?=\s|$|[.,?!])/gu
const negative = /(?:^|\s)(?:не|ні|не надо|not|never|isn't|wasn't|no|não|pas|nicht|non|niet|nie|bukan|tidak|không)\s+$/u

function profile(lang) {
  if (cache.has(lang)) return cache.get(lang)
  const entries=[]
  const table = path => fs.readFileSync(here(path),'utf8').trimEnd().split(/\r?\n/).slice(1).map(l=>l.split('\t'))
  function add(forms, payload) {
    for (const f of forms.split('|')) {
      const form = normalize(f,lang)
      if (!form) throw Error('Empty form in '+lang)
      entries.push({form,payload:{lang,...(form!==f?{spelling:f}:{}),...payload}})
    }
  }
  for (const [forms,intent,register,gloss,note] of table('data/'+lang+'.tsv'))
    add(forms,{intent,register,gloss,note})
  const regions = 'regions/'+lang+'.tsv'
  if (fs.existsSync(here(regions)))
    for (const [forms,region,period,gloss,source] of table(regions))
      add(forms,{region,period,gloss,source})
  const tone = JSON.parse(fs.readFileSync(here('tone/'+lang+'.json')))
  for (const [signal,forms] of Object.entries(tone)) for (const f of forms) add(f,{signal})
  for (const verb of taskVerbs[lang]||[]) add(verb,{signal:'taskVerb'})
  cache.set(lang,entries)
  return entries
}

// Each profile contributes hypotheses. Keep tied meanings, prefer longer phrases.
// Latin abbreviations and numeric laughter need context if language is unknown.
function occurrences(text, lang, automatic) {
  const hits=[]
  for (const {form,payload} of profile(lang)) {
    if (automatic && /^(?:\d+|w{2,})$/u.test(form) && !compact.test(text)) continue
    let at = -1
    while ((at=text.indexOf(form,at+1))>=0) {
      const end=at+form.length
      const left=text[at-1]||'', right=text[end]||''
      if (wordChar.test(form[0]) && wordChar.test(left) && !(compact.test(form[0]) && compact.test(left))) continue
      if (wordChar.test(form.at(-1)) && wordChar.test(right) && !(compact.test(form.at(-1)) && compact.test(right))) continue
      const negated = negative.test(text.slice(Math.max(0,at-16),at))
      hits.push({at,end,form,...payload,...(negated ? {negated:true} : {})})
    }
  }
  return hits
}

function select(hits) {
  const result=[]
  for (const hit of hits.sort((a,b)=>a.at-b.at || b.end-a.end)) {
    if (result.some(h => h.at <= hit.at && h.end >= hit.end && (h.at!==hit.at || h.end!==hit.end))) continue
    result.push(hit)
  }
  return result
}

export function interpret(input,{lang,priorMisses=0,audio}={}) {
  if (lang && !profiles.includes(lang)) throw Error('No tone profile for '+lang+'. Use --word for dictionary lookup.')
  if (!Number.isInteger(priorMisses) || priorMisses<0) throw Error('priorMisses must be a nonnegative integer')
  if (input.length>8000) throw Error('Analyze one utterance at a time (max 8000 characters)')
  const body=input.replace(quoted,' ')
  const ignoredQuotes=body!==input
  const vocal=vocalCues(body,lang)
  const hits=[]
  for (const l of lang?[lang]:profiles) {
    const text=normalize(body,l)
    hits.push(...occurrences(text,l,!lang))
  }
  const lexical=select(hits.filter(h=>h.intent))
  const regional=select(hits.filter(h=>h.region))
  const cues=hits.filter(h=>h.signal && !h.negated)
  const has = key=>cues.some(h=>h.signal===key)
  const is = key=>lexical.some(h=>!h.negated && h.intent===key)
  const correction=has('correction')
  const directed=has('directed')
  const repeat=has('repeat') || (priorMisses>0 && (directed || correction || has('harsh')))
  const polite=has('soft') || is('request')
  const harsh=has('harsh') || is('frustration')
  const positive=has('positive') || is('praise')
  const emphatic=/[!！?？]{2,}/u.test(body) || /\p{Lu}{5,}/u.test(body)
  const urgent=has('urgent') || is('hurry')
  const ambiguous = is('ambiguous')
  const evidence = [...new Set(cues.filter(h=>h.signal!=='taskVerb').map(h=>h.signal+' · '+h.form))]
  if (emphatic) evidence.push('emphatic typography')
  if (audio?.louderThanReference) evidence.push('higher level than reference, recording gain may differ')
  const forceful = Boolean(audio?.louderThanReference && !audio.clipped && audio.voicedFrames>=8)
  const quality = is('quality') || lexical.some(h=>!h.negated && h.intent==='praise' &&
    cues.some(c=>c.signal==='taskVerb' && c.lang===h.lang && Math.abs(h.at-c.at)<64 &&
      !/[.!?。！？]/u.test(body.slice(Math.min(c.at,h.at),Math.max(c.at,h.at)))))
  const ironyPossible = vocal.includes('sarcasm_possible') || (positive || ambiguous) && (correction || directed || (repeat && !has('positive')))
  let tone='uncertain', response='follow_task'
  if (directed || (harsh && (correction || repeat)) || (correction && repeat && !polite)) {
    tone='frustrated'
    response='recheck_expectations'
  } else if (forceful && correction && !polite) {
    tone='emphatic_correction'
    response='recheck_expectations'
  } else if (correction) {
    tone=polite?'gentle_correction':'correction'
    response=repeat?'recheck_expectations':'revise'
  } else if (ironyPossible) {
    tone='mixed'
    response='check_context'
  } else if (quality) {
    tone=polite?'polite_request':'quality_request'
    response='verify_quality'
  } else if (positive) tone='positive'
  else if (harsh) tone='possible_frustration'
  else if (urgent) tone='urgent'
  else if (polite) tone='polite_request'
  else if (ambiguous) response='check_context'
  else if (!lexical.length && !regional.length && !cues.length) response='use_context_or_clarify'
  const signals = {correction,directed,repeat,polite,urgent,emphatic,ironyPossible}
  if (audio) signals.strongerDelivery=forceful
  const simplify = ({at,end,...record})=>record
  return {tone,response,signals,vocal,evidence,ignoredQuotes,priorMisses,
    matches:lexical.slice(0,30).map(simplify),regional:regional.slice(0,20).map(simplify),
    ...(audio ? {audio} : {})}
}
