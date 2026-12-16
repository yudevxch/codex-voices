// Text-only and best effort. No recording, raw message logs, subprocesses or requests.
// Return only fixed labels and packaged advice, never interpolate the prompt,
// a transcript, a definition or an external URL into developer context.
import { readFileSync } from 'node:fs'
import { typed } from '../lib/personal.mjs'
import { interpret } from '../lib/interpret.mjs'

const advice={
  recheck_expectations:'Check the previous result against the request. Fix a clear mismatch; ask one narrow question only if needed.',
  verify_quality:'A quality intensifier may be present. Verify the requested work and respect its scope.',
  revise:'This may be a correction. Apply the specific change while preserving accepted details.',
  check_context:'Consider irony, quotation or a regional meaning before choosing a reading.'
}
try {
  const {hook_event_name,prompt}=JSON.parse(readFileSync(0,'utf8'))
  if (hook_event_name==='UserPromptSubmit' && typeof prompt==='string' && prompt.length<=8000) {
    const r=interpret(prompt)
    const hints=[]
    if (Object.hasOwn(advice,r.response)) hints.push(advice[r.response])
    if (r.regional.length) hints.push('A regional usage may fit. Check context or use the Voices dictionary before assuming a literal meaning.')
    if (r.signals.ironyPossible) hints.push('Praise may be ironic in context.')
    if (r.matches.some(m=>m.register==='vulgar')) hints.push('Profanity may be an intensifier. It does not by itself establish hostility.')
    if (r.vocal?.includes('hesitation')) hints.push('A written hesitation marker may qualify the request.')
    try {const personal=typed(prompt);if(personal)hints.push(personal)} catch {}
    if (hints.length) {
      const additionalContext='Voices, tentative wording cues only. Follow explicit user meaning. '+hints.join(' ')
      console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'UserPromptSubmit',additionalContext}}))
    }
  }
} catch {
  // A malformed event must neither block a turn nor leak the submitted text.
}
