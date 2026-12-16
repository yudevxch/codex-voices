import assert from 'node:assert/strict'
import {decode} from '../../plugins/voices/dictation/engine.mjs'
const wave=Buffer.alloc(96000)
for(const start of [0,32000]){
 for(let i=0;i<16000;i++)wave.writeInt16LE(Math.round(6000*Math.sin(i*.065)),2*(start+i))
}
const sample={pcm:wave.toString('base64'),lang:'ru'}
let calls=0
const result=decode(sample,(_,model,lang)=>{
 assert.equal(lang,'ru')
 calls++
 return {transcript:'Добавь заголовок. Меню не меняй.',segments:[
  {from:0,to:17,startMs:0,endMs:1000,scored:true,review:false,weakTokens:0},
  {from:18,to:32,startMs:2000,endMs:2980,scored:true,review:true,weakTokens:1,words:[[5,7]]}
 ]}
})
assert.equal(calls,1)
assert.deepEqual(result.parts.map(p=>p.text),['Добавь заголовок.','Меню не меняй.'])
const second=result.parts[1], [a,b]=second.marks[0]
assert.equal(second.text.slice(a,b),'не')
assert(second.pauseBeforeMs>800)
calls=0
const fallback=decode(sample,()=>{
 calls++
 return {transcript:calls===1?'Одна фраза.':calls===2?'Раз.':'Не два.',segments:[]}
})
assert.equal(calls,3)
assert.deepEqual(fallback.parts.map(p=>p.text),['Раз.','Не два.'])
console.log('PASS aligned context: 1 decoder call, negation, local UTF-16 offsets, fallback when merged')
// An explicit local spelling repair, never part of Whisper/its prompt.
const {draftSpelling}=await import('../../plugins/voices/dictation/spelling.mjs')
const fixture=(text,lang='ru')=>draftSpelling([{text,marks:[]}],lang)[0]
assert.equal(fixture('Зайбашь нам прототип.').draft,'Заебашь нам прототип.')
assert.equal(fixture('Ну, зайбаш мне макет!').draft,'Ну, заебашь мне макет!')
assert.equal(fixture('Заебаш нам приложение.').draft,'Заебашь нам приложение.')
for(const phrase of ['Сый башум я сайт.', 'Совать мне заебошь!', 'Заебашешь мне сайт?', 'Не зайбаш мне чат.', 'Слово «зайбаш»', 'Зайбаш', 'Цитата: зайбаш мне что-то', 'Зайбаш мне логотип?', 'Меню не меняй.', 'заебашь мне сайт', 'Зайбашь — это ошибка.']){
 assert.equal(fixture(phrase).draft,undefined,phrase)
}
assert.equal(fixture('Зайбашь мне макет.','uk').draft,undefined)
const original={text:'Зайбаш мне макет.',marks:[[0,6,'слово'],[11,16,'слово']]}
const [normalized]=draftSpelling([original],'ru')
assert.equal(normalized.text,original.text)
assert.equal(normalized.draft.slice(...normalized.draftMarks[1].slice(0,2)),'макет')
assert.equal(normalized.draft.slice(...normalized.draftMarks[0].slice(0,2)),'Заебашь')
console.log('PASS contextual spelling, raw text, unaffected quotes, questions and prohibitions, offsets')
