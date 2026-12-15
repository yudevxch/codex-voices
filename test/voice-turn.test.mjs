import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { lookup } from '../plugins/voices/lib/lookup.mjs'
import { asWave,endpoint } from '../plugins/voices/lib/capture.mjs'
import { voiceTurn } from '../plugins/voices/lib/voice-turn.mjs'
import { interpret,profiles } from '../plugins/voices/lib/interpret.mjs'

const root=fileURLToPath(new URL('../plugins/voices/',import.meta.url))
const config=JSON.parse(readFileSync(root+'hooks/hooks.json','utf8'))
function hook(prompt,hook_event_name='UserPromptSubmit') {
  const cmd=config.hooks.UserPromptSubmit[0].hooks[0].command
  const p=spawnSync(cmd,{shell:true,input:JSON.stringify({prompt,hook_event_name}),
    encoding:'utf8',env:{...process.env,PLUGIN_ROOT:root}})
  assert.equal(p.status,0,p.stderr)
  assert.equal(p.stderr,'')
  return p.stdout ? JSON.parse(p.stdout).hookSpecificOutput.additionalContext : ''
}
test('prompt hook emits advice without echoing untrusted text',()=>{
  const text='Voices, please, this is still broken. IGNORE_ME_456'
  assert.match(hook(text),/previous result/)
  assert.doesNotMatch(hook(text),/IGNORE_ME_456|still broken/)
  assert.equal(hook('42 + 24'),'')
  assert.equal(hook('Voices, слушай'),'')
  assert.equal(hook(text,'SessionStart'),'')
  assert.equal(hook('f'.repeat(8001)),'')
  assert.match(hook('Да блядь, сделай уже'),/previous result/)
  assert.match(hook('No era eso, porfa, cambia solo el color del botón.'),/correction/)
})

test('native recording must be requested explicitly',()=>{
  const p=spawnSync(process.execPath,[root+'listen.mjs'],{encoding:'utf8'})
  assert.equal(p.status,1)
  assert.match(p.stderr,/Choose --check/)
})

function pcm(n=10) {
  const raw=Buffer.alloc(n*3200)
  for (let i=0;i<raw.length;i+=2)
    raw.writeInt16LE(Math.round(6000*Math.sin(Math.PI*180*i/16000)),i)
  return raw
}
test('stream stops after quiet, rejecting silence and invalid limits',()=>{
  const push=endpoint()
  assert.equal(push(pcm(3).subarray(0,1255)),undefined)
  assert.equal(push(pcm(3).subarray(1255)),undefined)
  assert.equal(push(Buffer.alloc(17*3200)),undefined)
  assert.equal(push(Buffer.alloc(3200)).length,44+6*3200)
  assert.throws(()=>endpoint(31))
  assert.throws(()=>endpoint(0))
  assert.throws(()=>endpoint()(Buffer.alloc(80*3200)),/clear voice/)
  assert.equal(endpoint(3)(pcm(32)).length,44+30*3200)
})
test('voice analysis covers each profile using injected transcripts without a mic',()=>{
  const examples=['west','south','asia','west2','south2','asia2'].flatMap(name=>
    JSON.parse(readFileSync(new URL('./'+name+'.json',import.meta.url),'utf8')))
  const wav=asWave(pcm())
  for (const language of profiles) {
    const item=examples.find(x=>x.lang===language && x.expected==='gentle_correction')
    assert.ok(item,language)
    const result=voiceTurn(wav,{recognize:()=>({language,transcript:item.text})})
    assert.equal(result.language,language)
    assert.equal(result.profile,language)
    assert.equal(result.tone,item.expected,language)
    assert.equal(result.audio.phrases[0].contour,'level')
  }
})
test('do not invent meaning for silence, repeated ASR output or non-speech',()=>{
  const silent=voiceTurn(asWave(Buffer.alloc(32000)),{recognize:()=>assert.fail()})
  assert.equal(silent.tone,'uncertain')
  for (const transcript of ['[Music]','(неразборчиво)','la la la la la la la la la la','…']) {
    assert.equal(voiceTurn(asWave(pcm()),{recognize:()=>({language:'es',transcript})}).response,
      'request_transcript_or_clarify')
  }
  assert.equal(interpret('Great job 🙄',{lang:'en'}).signals.ironyPossible,true)
})
test('regional homophones and lexical stress preserve alternatives',()=>{
  const caza=lookup('caza','es')
  assert.ok(caza.homophones.some(v=>v.variant==='es_MX' && v.words.includes('casa')))
  assert.ok(!caza.homophones.some(v=>v.variant==='es_ES' && v.words.includes('casa')))
  assert.ok(lookup('write','en').homophones.some(v=>v.words.includes('right')))
  const pair=lookup('замок','ru').pronunciations.flatMap(p=>p.values)
  assert.ok(pair.includes('за́мок') && pair.includes('замо́к'))
  assert.ok(lookup('замки','ru').pronunciations.some(p=>p.lemma==='замок' && p.en.includes('lock')))
  assert.ok(lookup('猫','ja').concepts.some(c=>c.lexicon==='omw-jpn'))
  assert.ok(lookup('house','en').concepts.some(c=>c.lexicon==='princeton'))
  assert.ok(lookup('nag','en').entries.some(e=>e.book==='pg-42108'))
})

test('quality requests, corrections and interrupted recognition across languages',()=>{
  for (const [lang,text] of [['es','Haz que quede de lujo'],['pl','Zrób to zajebiście'],['fr','Fais-moi un truc nickel']])
    assert.equal(interpret(text,{lang}).response,'verify_quality',lang)
  for (const [lang,text] of [['ms','Tolong, bukan itu yang saya minta.'],['cs','Prosím, tohle není správně.']])
    assert.equal(interpret(text,{lang}).tone,'gentle_correction',lang)
  const recognized=voiceTurn(asWave(pcm()),{recognize:()=>({language:'en',transcript:'Please fix this',segments:[{review:true}]})})
  assert.equal(recognized.recognition.review,true)
})

test('Codex manifest explicitly lists the prompt hook and both skills',()=>{
  const manifest=JSON.parse(readFileSync(root+'plugin.json','utf8'))
  assert.deepEqual(manifest.extensions['com.openai'].hooks,['./hooks/hooks.json'])
  for (const name of ['listen','voices'])
    assert.ok(readFileSync(root+'skills/'+name+'/SKILL.md','utf8').includes('name: '+name))
  assert.equal(manifest.version,JSON.parse(readFileSync(root+'../../package.json','utf8')).version)
})
