// Isolate all generated personal profiles. No microphone, host settings or model.
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
const temp=mkdtempSync(join(tmpdir(),'voices-personal-'))
process.env.LOCALAPPDATA=temp
process.env.XDG_DATA_HOME=temp
try{
 const {readProfile,changeProfile,profilePath,recall,typed}=await import('../../plugins/voices/lib/personal.mjs')
 const {personalRules}=await import('../../plugins/voices/lib/personal-rules.mjs')
 const {match,measure,contrast}=personalRules()
 const hook=fileURLToPath(new URL('../../plugins/voices/hooks/prompt.mjs',import.meta.url))
 function submit(prompt){
  const r=spawnSync(process.execPath,[hook],{input:JSON.stringify({hook_event_name:'UserPromptSubmit',prompt}),encoding:'utf8',timeout:12000,windowsHide:true})
  assert.equal(r.status,0,r.stderr)
  return r.stdout?JSON.parse(r.stdout).hookSpecificOutput.additionalContext:''
 }
 const lang='ru', scope='', read=()=>readProfile(lang,scope), update=data=>changeProfile(lang,scope,data)
 assert(!existsSync(profilePath(lang,scope)))
 assert.equal(submit('северная кромка'),'')
 assert(!existsSync(profilePath(lang,scope)))
 update({op:'set',key:'северная кромка',meaning:'верхняя панель макета',kind:'term'})
 update({op:'set',key:'Без фанатизма',meaning:'оставить простым',kind:'soft'})
 assert.equal(read().terms.length,2)
 assert.equal(submit('северная кромка'),'')
 assert.equal(readProfile('uk',scope).terms.length,0)
 assert.equal(readProfile(lang,'Другое').terms.length,0)
 assert.throws(()=>changeProfile('ru','Личное',{op:'settings',learn:true,typed:true}))
 assert.throws(()=>update({op:'set',key:'не',meaning:'да',kind:'term'}))
 assert.throws(()=>update({op:'set',key:'x',meaning:'x\nbad',kind:'term'}))
 const terms=read().terms
 assert.equal(match('СЕВЕРНАЯ   кромка!',terms)[0].meaning,'верхняя панель макета')
 for(const s of ['«северная кромка»','"северная кромка"','северная кромкактус','Покажи пример: северная кромка','Он сказал: северная кромка','https://x/северная-кромка','«без фанатизма','префиксбез фанатизма','Слово '+String.fromCharCode(96)+'без фанатизма'+String.fromCharCode(96)])assert.equal(match(s,terms).length,0,s)
 assert.equal(match('Не без фанатизма',terms).length,0)
 assert.equal(match('Северная кромка, не трогай её',terms)[0].kind,'term')
 assert.equal(match('бери шапку меню',[{key:'шапку',kind:'term'},{key:'шапку меню',kind:'term'}]).length,1)
 update({op:'settings',learn:true,typed:true})
 const ctx=submit('Северная кромка, не трогай её. ТестЛичное!!!')
 assert(!/кромка|ТестЛичное|макета/.test(ctx))
 const token=ctx.match(/voices_recall[^a-f0-9]+([a-f0-9]{32})/u)?.[1]
 assert(token,ctx)
 assert.equal(recall(token).meaning,'верхняя панель макета')
 assert.equal(recall('0'.repeat(32)),null)
 assert.equal(recall(token,Date.now()+300000),null)
 const raw=readFileSync(profilePath(lang,scope),'utf8')
 assert(!raw.includes('ТестЛичное'))
 assert.equal(read().writing.n,1)
 assert.equal(read().voice.n,0)
 assert(!submit('Пример «северная кромка»').includes('voices_recall'))
 assert(!submit('Обычный голос, спасибо.').includes('voices_recall'))
 assert.equal(typed('обычная фраза\n\n[Измерения Voices по порядку фраз.]'), '')
 update({op:'remove',key:'северная кромка'})
 assert.equal(recall(token),null)
 assert.equal(read().terms.length,1)
 assert.equal(typed('без фанатизма').includes('soft'),true)
 update({op:'set',key:'без фанатизма',meaning:'спокойно',kind:'positive'})
 assert.equal(read().terms.length,1)
 const part={hz:175,db:-22,rate:154,contour:'falling',pauseBeforeMs:820}
 const sample=measure('хорошая короткая фраза',[part])
 assert.equal(measure('текст',[]).voice,null)
 assert.equal(measure('нет данных',[{...part,hz:null}]).voice,null)
 const observe=()=>update({op:'observe',sample})
 assert.throws(()=>update({op:'observe',sample:{...sample,raw:'never'}}))
 observe();observe()
 const high=measure('обычные слова',[{...part,db:-12,hz:225}])
 assert.equal(contrast(read(),high).voice,'')
 observe()
 assert.match(contrast(read(),high).voice,/громче.*выше|выше.*громче/)
 assert.equal(contrast(read(),measure('ещё',[{...part,db:-10}])).voice,'')
 assert.equal(contrast(read(),measure('ещё',[{...part,pauseBeforeMs:3200}])).voice,'')
 assert(!/хорошая|короткая|фраза/.test(readFileSync(profilePath(lang,scope),'utf8')))
 update({op:'settings',learn:false,typed:false})
 assert.throws(observe)
 assert.equal(read().voice.n,3)
 update({op:'reset'})
 assert.equal(read().voice.n,0);assert.equal(read().writing.n,0)
 assert.equal(read().terms.length,1)
 update({op:'clear'})
 assert(!existsSync(profilePath(lang,scope)))
 console.log('PASS profile lifecycle, typed hook, no free text in context, expiring lookup, language, scope, quotes, no raw archive, 3 samples and two cues')
}finally{rmSync(temp,{recursive:true,force:true})}
