// Compare ASR directly without a dictionary, correction or text prompt.
// node qa/compare.mjs fixtures_dir dll_dir whisper_model parakeet_model lab_dir [human_manifest human_dir]
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {readFileSync as read} from 'node:fs'
import {join,resolve} from 'node:path'
import {pcmBytes} from '../../plugins/voices/lib/audio.mjs'
import assert from 'node:assert/strict'
const [fixtures,dll,wm,pm,lab,manifest,dir]=process.argv.slice(2).map(p=>resolve(p))
const cases=[],groups=[]
function verified(p,sha){
 const wav=read(p)
 assert.equal(createHash('sha256').update(wav).digest('hex'),sha.toLowerCase())
 return pcmBytes(wav)
}
for(const file of ['manifest','holdout']){
 for(const row of JSON.parse(read(join(fixtures,file+'.json'))).files){
  const raw=verified(join(fixtures,row.file),row.sha256)
  groups.push({pcm:raw,ref:row.segments.map(s=>s.text).join(' '),group:'continuous',lang:'ru'})
  for(const s of row.segments){
   const rawClip=raw.subarray(s.start*2,s.end*2)
   cases.push({group:file,lang:'ru',ref:s.text,pcm:Buffer.concat([Buffer.alloc(19200),rawClip,Buffer.alloc(19200)])})
  }
 }
}
if(manifest)for(const e of JSON.parse(read(manifest)).evidence){
 const lang={rus:'ru',ukr:'uk'}[e.lang]
 assert(lang&&Number.isInteger(+e.id))
 cases.push({lang,ref:e.text,group:lang,pcm:verified(join(dir,e.id+'.wav'),e.pcmWavSha256)})
}
function distance(a,b){
 let prev=Array.from({length:b.length+1},(_,i)=>i)
 for(const x of a){
  const next=[prev[0]+1]
  for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,prev[j+1]+1,prev[j]+(x!==b[j])))
  prev=next
 }
 return prev.at(-1)
}
const norm=s=>s.toLowerCase().replace(/ё/g,'е').match(/[\p{L}\d]+/gu)||[]
function score(rows){
 let words=0,errors=0,exact=0,neg=0,kept=0,whole=0,empty=0,added=0
 for(const {ref,text} of rows){
  const a=norm(ref),b=norm(text),diff=distance(a,b)
  errors+=diff;words+=a.length;exact+=+(diff===0);empty+=+!b.length
  const refN=a.filter(x=>x==='не').length,outN=b.filter(x=>x==='не').length
  neg+=refN;kept+=Math.min(refN,outN);whole+=diff===0?refN:0;added+=Math.max(0,outN-refN)
 }
 const times=rows.map(r=>r.ms).sort((a,b)=>a-b)
 const pct=p=>Math.round(times[Math.ceil(p*times.length)-1])
 return {n:rows.length,words,errors,exact,neg,kept,whole,added,empty,p50:pct(.5),p95:pct(.95)}
}
async function bench(name,model){
 const t=performance.now()
 let decode,proc
 if(model){
  proc=spawn(join(lab,name+'.exe'),[dll,model],{windowsHide:true,stdio:['pipe','pipe','ignore']})
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
  const next=async()=>JSON.parse((await lines.next()).value)
  assert((await next()).ready)
  decode=async(pcm,lang)=>{
   const head=Buffer.alloc(5);head.writeUInt32LE(pcm.length/2);head[4]=lang==='ru'?1:2
   proc.stdin.write(Buffer.concat([head,pcm]))
   return (await next()).rows.map(r=>Buffer.from(r[2],'hex').toString('utf8').trim()).join(' ')
  }
 }else{
  const {OfflineRecognizer}=createRequire(join(lab,'package.json'))('sherpa-onnx-node')
  const file=name=>join(lab,'giga',name)
  const giga=new OfflineRecognizer({featConfig:{sampleRate:16000,featureDim:64},modelConfig:{
   transducer:{encoder:file('encoder.int8.onnx'),decoder:file('decoder.onnx'),joiner:file('joiner.onnx')},
   tokens:file('tokens.txt'),modelType:'nemo_transducer',numThreads:6,provider:'cpu',debug:0},decodingMethod:'greedy_search'})
  decode=pcm=>{
   const stream=giga.createStream()
   stream.acceptWaveform({sampleRate:16000,samples:Float32Array.from(new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2),x=>x/32768)})
   giga.decode(stream)
   return giga.getResult(stream).text
  }
 }
 const load=Math.round(performance.now()-t)
 const rows=[]
 try{
  for(const {group,pcm,ref,lang} of cases.concat(groups)){
   if(!model&&lang==='uk')continue
   const start=performance.now()
   const text=await decode(pcm,lang)
   rows.push({group,text,ref,ms:performance.now()-start})
  }
 }finally{proc?.stdin.end()}
 const result={name,load,first:Math.round(rows[0].ms)}
 for(const group of ['manifest','holdout','ru','uk','continuous','allRu']){
  const part=rows.filter(r=>group==='allRu'?!['uk','continuous'].includes(r.group):r.group===group)
  if(part.length)result[group]=score(part)
 }
 result.synthetic=rows.slice(0,22).map(r=>r.text)
 result.joined=rows.slice(-5).map(r=>r.text)
 console.log(JSON.stringify(result))
}
for(const [name,model] of [['whisper',wm],['parakeet',pm],['giga',null]])await bench(name,model)
