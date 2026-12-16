import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,existsSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {dictionaryPath} from '../../plugins/voices/dictation/lexicon.mjs'
import {weakWords} from '../../plugins/voices/lib/words.mjs'
import {parseReport} from '../../plugins/voices/lib/audio.mjs'
import {pack} from '../../plugins/voices/dictation/review.mjs'
import {decode} from '../../plugins/voices/dictation/engine.mjs'
const folder=mkdtempSync(join(tmpdir(),'voice-rules-'))
try{
 const path=dictionaryPath('ru','project')
 assert.notEqual(path,dictionaryPath('uk','project'))
 assert.notEqual(path,dictionaryPath('ru','other'))
 assert.throws(()=>dictionaryPath('xx'))
 const profile={lang:'ru',scope:'project'}
 const save={...profile,action:'save',from:'Гитхап',to:'GitHub'}
 const cases=[['words',profile],['save',save],['words',profile],['words',{...profile,lang:'uk'}],
  ['words',{...profile,scope:'other'}],['save',{...save,from:'не'}],['save',{...save,to:'не'}],
  ['save',{...save,to:'Два слова'}],['save',{...save,to:'../out'}],['words',profile],
  ['save',{...profile,action:'clear',from:'',to:''}],['words',profile],
  ['cloud',{}],['fast',{lang:'ru',pcm:'AAAA'}],['decode',{lang:'ru',pcm:'!!!'}]]
 const input=cases.map(([op,args],id)=>JSON.stringify({jsonrpc:'2.0',id,method:'tools/call',params:{name:'voices_hybrid_'+op,arguments:args}})).join('\n')+'\n'
 const res=spawnSync(process.execPath,[fileURLToPath(new URL('../../plugins/voices/dictation/server.mjs',import.meta.url))],{
  input,encoding:'utf8',timeout:12000,windowsHide:true,env:{...process.env,LOCALAPPDATA:folder,XDG_DATA_HOME:folder}})
 assert.equal(res.status,0)
 const rows=res.stdout.trim().split('\n').map(JSON.parse)
 assert.equal(rows.length,cases.length)
 for(const i of [0,3,4,10,11])assert.deepEqual(rows[i].result._meta.voices.pairs,[])
 for(const i of [1,2,9])assert.deepEqual(rows[i].result._meta.voices.pairs,[['Гитхап','GitHub']])
 for(const i of [5,6,7,8,12,13,14])assert(rows[i].error)
 assert(!existsSync(join(folder,'CodexVoices','words-v1',path.split(/[\\/]/).at(-1))))
}finally{rmSync(folder,{force:true,recursive:true})}
console.log('PASS dictionary isolation, explicit updates, constraints, no paid endpoint, no silent language switch')
for(const joiner of ['\u200D','\u200C']){
 assert.equal(weakWords('क्'+joiner+'षेत्र',[{text:'क्'+joiner,p:.9},{text:'षेत्र',p:.1}]),undefined)
}
const raw='😀 меню меню не меняй.'
const pieces=['😀 меню',' меню',' не',' меняй','.']
const recognition=parseReport({transcription:[{text:raw,offsets:{from:0,to:1300},tokens:pieces.map((text,i)=>({text,p:[1,2,4].includes(i)?.20:.99}))}]},'ru')
assert.deepEqual(recognition.segments[0].words.map(([a,b])=>raw.slice(a,b)),['меню','не'])
assert.equal(recognition.segments[0].words[0][0],raw.lastIndexOf('меню'))
const empty=parseReport({transcription:[{text:'слово.',offsets:{from:0,to:600},tokens:[{text:'.',p:.001}]}]})
assert.match(pack({transcript:empty.transcript,recognition:empty}),/^0,6,0,600,2/)
const pcm=Buffer.alloc(32*3000)
for(const [start,amplitude] of [[0,1000],[32000,12000]]){
 for(let i=0;i<16000;i++)pcm.writeInt16LE(Math.round(amplitude*Math.sin(i*.065)),2*(start+i))
}
let n=0
const result=decode({lang:'ru',pcm:pcm.toString('base64')},()=>({transcript:['Слитно','Не','Меняй меню.'][n++],segments:[]}))
assert.deepEqual(result.parts.map(p=>p.text),['Не','Меняй меню.'])
assert.equal(result.parts[0].startMs,0)
assert.equal(result.parts[0].endMs,result.parts[1].startMs)
assert.equal(result.parts[1].endMs,3000)
const html=readFileSync(new URL('../../plugins/voices/dictation/panel.html',import.meta.url),'utf8')
assert.equal(html.match(/method:'ui\/message'/g)?.length,1)
assert.doesNotMatch(html,/https?:|WebSocket|update-model-context|MediaRecorder|localStorage/)
console.log('PASS repeated word, emoji, join controls, unscored token, soft onset, contiguous playback windows, no cloud code')
