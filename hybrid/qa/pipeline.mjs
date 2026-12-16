// Full local protocol. Timings start after a recording and (if available) warm-up.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [dir,mode='warm',plugin=fileURLToPath(new URL('../../plugins/voices/dictation/',import.meta.url)),count='1']=process.argv.slice(2)
const files=['manifest','holdout'].flatMap(f=>JSON.parse(read(join(dir,f+'.json'))).files)
const norm=s=>s.toLowerCase().replace(/ё/g,'е').match(/[\p{L}\d]+/gu)||[]
function wer(a,b){
 let prev=Array.from({length:b.length+1},(_,i)=>i)
 for(const x of a){
  const next=[prev[0]+1]
  for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,prev[j+1]+1,prev[j]+(x!==b[j])))
  prev=next
 }
 return prev.at(-1)
}
for(let round=0;round<Number(count);round++){
 const proc=spawn(process.execPath,[resolve(plugin,'server.mjs')],{windowsHide:true,stdio:['pipe','pipe','inherit']})
 const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
 let id=0
 const call=async(name,args={})=>{
  proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id:++id,method:'tools/call',params:{name:'voices_hybrid_'+name,arguments:args}})+'\n')
  const row=JSON.parse((await lines.next()).value)
  assert.equal(row.id,id);assert(!row.error,JSON.stringify(row.error))
  return row.result._meta.voices
 }
 try{
  const ready=await call('ready')
  assert.equal(ready.status,'ready')
  const fast=mode==='fast'
  let init=0
  if(mode!=='cli'){
   const t=performance.now()
   assert.equal((await call('prepare',{fast})).status,'ready')
   init=Math.round(performance.now()-t)
  }
  const scores=[]
  for(const {file,sha256,segments} of files){
   const wav=read(join(dir,file))
   assert.equal(createHash('sha256').update(wav).digest('hex'),sha256)
   const start=performance.now()
   const result=await call(fast?'fast':'decode',{lang:fast?'auto':'ru',pcm:wav.subarray(44).toString('base64')})
   const ms=Math.round(performance.now()-start)
   if(mode!=='cli'&&result.status==='ok')assert(result.engine.includes('сессия'))
   const parts=result.parts||[]
   const lines=segments.map((p,i)=>{
    const text=parts[i]?.text||'',a=norm(p.text),b=norm(text)
    return {e:wer(a,b),marked:!!parts[i]?.marks.length,neg:a.includes('не'),has:b.includes('не'),text}
   })
   const extra=parts.slice(segments.length).reduce((n,p)=>n+norm(p.text).length,0)
   scores.push({file,ms,mode:result.mode,exact:lines.filter(x=>!x.e).length,errors:lines.reduce((n,x)=>n+x.e,extra),
    kept:lines.filter(x=>x.neg&&x.has).length,whole:lines.filter(x=>x.neg&&!x.e).length,
    added:lines.filter(x=>!x.neg&&x.has).length,missed:lines.filter(x=>x.e&&!x.marked).length,falseMarks:lines.filter(x=>!x.e&&x.marked).length,extra,text:lines.map(x=>x.text)})
  }
  console.log(JSON.stringify({mode,round,init,scores}))
 }finally{proc.stdin.end()}
}
