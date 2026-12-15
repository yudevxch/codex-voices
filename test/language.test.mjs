import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { interpret, profiles } from '../plugins/voices/lib/interpret.mjs'
import { languages,lookup } from '../plugins/voices/lib/lookup.mjs'

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
for (const group of ['asia','south','west','asia2','south2','west2']) {
  for (const {lang,text,expected} of JSON.parse(read('./'+group+'.json'))) {
    test(lang+' · '+expected,()=>{
      assert.equal(interpret(text,{lang}).tone,expected,text)
      assert.equal(interpret(text).tone,expected,text)
    })
  }
}
for (const lang of profiles) {
  test(lang+' · round-trip every local form',()=>{
    for (const kind of ['data','regions']) {
      const data=read('../plugins/voices/'+kind+'/'+lang+'.tsv').trimEnd().split(/\r?\n/)
      const header=kind==='data'?'forms\tintent\tregister\tgloss\tnote':'forms\tregion\tperiod\tgloss\tsource'
      assert.equal(data.shift(),header)
      assert.ok(data.length>=5)
      if (kind==='data') assert.ok(data.some(r=>r.includes('\tvulgar\t')))
      for (const row of data) {
        const fields=row.split('\t')
        assert.equal(fields.length,5,row)
        assert.ok(fields.every(s=>s.trim()),row)
        if (kind==='regions') assert.ok(/^https?:\/\//.test(fields[4]),row)
        for (const form of fields[0].split('|')) {
          const result=interpret(form,{lang})
          const matches=kind==='data'?result.matches:result.regional
          assert.ok(matches.some(hit=>hit.gloss===fields[3]),lang+' '+form+' '+fields[3])
        }
      }
    }
  })
}
test('corrections, profanity, ambiguity and explicitly reported history',()=>{
  const analyze=(s,n)=>interpret(s,{lang:'ru',priorMisses:n})
  assert.equal(analyze('Пж, сделай заебок').response,'verify_quality')
  assert.equal(analyze('Бля, сделай заебись мне работу, пж.').tone,'polite_request')
  assert.equal(analyze('Да блядь, сделай уже!').response,'recheck_expectations')
  assert.equal(analyze('Ты сейчас делаешь неправильно, сделай по-другому').response,'revise')
  assert.equal(analyze('Пожалуйста, сделай по-другому',2).response,'recheck_expectations')
  assert.equal(analyze('Блядь, да ты заебал. Я заебался уже за тобой исправлять!').tone,'frustrated')
  assert.equal(analyze('ну заебись, опять всё упало').signals.ironyPossible,true)
  assert.equal(analyze('что значит «да ты заебал»?').signals.directed,false)
  assert.equal(analyze('ты не заебал').signals.directed,false)
  assert.equal(analyze('бур-бабаба-ба').response,'use_context_or_clarify')
  assert.equal(analyze('грязнулька').matches[0].intent,'ambiguous')
  assert.ok(analyze('Купи синенькие и жерделы').regional.length>=2)
  const audio={louderThanReference:true,voicedFrames:90,clipped:false}
  assert.equal(interpret('Сделай по-другому',{lang:'ru',audio}).tone,'emphatic_correction')
  assert.equal(interpret('Отличная работа',{lang:'ru',audio}).tone,'positive')
  assert.equal(analyze('Сделай чтобы всё было заебись').response,'verify_quality')
  assert.equal(interpret('https://example.net/wtf').tone,'uncertain')
  assert.equal(interpret('build 555').matches.length,0)
  assert.equal(interpret('Пж, make it rock solid').response,'verify_quality')
  assert.equal(interpret('not great job',{lang:'en'}).tone,'uncertain')
})
test('multilingual dictionaries and historical sources',()=>{
  assert.equal(languages.length,64)
  assert.equal(profiles.length,25)
  assert.ok(lookup('кочет','ru').entries.some(e=>e.edition==='ru' && JSON.stringify(e.senses).includes('петух')))
  for (const [lang,word,source] of [
    ['en','thread','webster'],['en','thread','calderon'],['en','thread','heath-en'],
    ['fr','chat','heath-fr'],['es','hablar','stromer'],['en','zany','grose']
  ]) assert.ok(lookup(word,lang).entries.some(e=>e.book===source),source)
  assert.ok(lookup('house','en').attestations.some(x=>x.code.startsWith('eng-')))
  assert.throws(()=>lookup('test','../en'))
  assert.throws(()=>interpret('test',{lang:'../../'}))
})
test('CLI accepts stdin without interpreting shell syntax',()=>{
  const script=fileURLToPath(new URL('../plugins/voices/voices.mjs',import.meta.url))
  const child=spawnSync(process.execPath,[script,'--lang','ru','--stdin'],{input:'Сделай заебок $PATH & |',encoding:'utf8'})
  assert.equal(child.status,0,child.stderr)
  assert.equal(JSON.parse(child.stdout).response,'verify_quality')
})
