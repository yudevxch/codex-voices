import {draftSpelling} from './spelling.mjs'
import fs from 'node:fs'
import {join,isAbsolute} from 'node:path'
import {acoustic,transcribe} from '../lib/audio.mjs'
import {asWave} from './wave.mjs'
import {pack} from './review.mjs'

import {model,binary,readiness,packaged as cache} from '../lib/runtime.mjs'
import {options,prepare,recognize} from './session.mjs'
const cpu=process.env.VOICES_WHISPER
const cudaDir='speech-cuda-b5907/Release/whisper-cli.exe'
const accelerated=!cpu&&process.platform==='win32'&&process.env.VOICES_CPU_ONLY!=='1'&&[
 join(cache,'..',cudaDir),
 join(process.env.LOCALAPPDATA||'','CodexVoices',cudaDir)
].find(file=>isAbsolute(file)&&fs.existsSync(file))
let cudaActive=!!accelerated
const config=fast=>options(cudaActive?accelerated:binary,model,fast)
export async function warm(fast){
 const cfg=config(fast)
 if(!cfg)return {status:"unavailable"}
 await prepare(cfg)
 return {status:"ready"}
}
export function check(){
 let r=readiness(cudaActive?accelerated:binary)
 if(!r.hasWhisper&&cudaActive){cudaActive=false;r=readiness(binary)}
 return {dictionary:true,warm:!!config(false),fast:!!config(true),status:!r.hasModel?'model':!r.hasWhisper?'engine':'ready',engine:cudaActive?'Whisper CUDA':'Whisper'}
}
function run(file,model,lang){
 if(cudaActive){
  try{return transcribe(file,model,lang,accelerated)}
  catch{cudaActive=false}
 }
 return transcribe(file,model,lang,binary)
}
// Trust only a complete alignment: one or more adjacent segments per
// acoustic interval, in order, without losing any recognized text.
function align({transcript,segments},edges){
 const groups=Array.from({length:edges.length-1},()=>[])
 if(!segments||segments.length<groups.length)return null
 let cursor=0,i=0
 for(const s of segments){
  const center=(s.startMs+s.endMs)/2
  if(!Number.isFinite(center)||s.startMs<0||s.endMs<=s.startMs||
     s.from!==cursor||s.to<=s.from||s.to>transcript.length)return null
  while(i+1<groups.length&&center>=edges[i+1])i++
  if(s.startMs<edges[i]-350||s.endMs>edges[i+1]+350)return null
  groups[i].push(s)
  cursor=s.to+1
 }
 if(cursor!==transcript.length+1||groups.some(g=>!g.length))return null
 const aligned=groups.map(group=>{
  const from=group[0].from
  return {transcript:transcript.slice(from,group.at(-1).to),
   segments:group.map(s=>({...s,from:s.from-from,to:s.to-from}))}
 })
 return aligned.every(part=>/\p{L}/u.test(part.transcript))?aligned:null
}

// Give isolated short utterances a consistent quiet margin. Never trim
// the input: even a very soft onset may contain a negation.
function padded(raw){
 if(raw.length>=96000)return asWave(raw)
 const target=19200
 let left=0,right=0
 while(left<Math.min(raw.length,target)&&Math.abs(raw.readInt16LE(left))<128)left+=2
 while(right<Math.min(raw.length,target)&&Math.abs(raw.readInt16LE(raw.length-right-2))<128)right+=2
 const b=Buffer.alloc(raw.length+2*target-left-right)
 raw.copy(b,target-left)
 try{return asWave(b)}finally{b.fill(0)}
}
function* pipeline({lang,pcm}){
 if(!['ru','uk','en','auto'].includes(lang)||typeof pcm!=='string'||pcm.length>512000||!(/^[A-Za-z0-9+/]+={0,2}$/).test(pcm))throw Error()
 const raw=Buffer.from(pcm,'base64')
 try{
  if(raw.length>384000||raw.length%2||raw.length<8000)return {status:'quiet'}
  const wav=asWave(raw)
  let a,context
  try{
   a=acoustic(wav)
   if(a.voicedFrames>=6&&a.pauses.some(g=>g.durationMs>=700))context=yield wav
  }finally{wav.fill(0)}
  if(a.voicedFrames<6)return {status:'quiet'}
  const pauses=a.pauses.filter(g=>g.durationMs>=700)

  const edges=[0,...pauses.map(p=>p.startMs+p.durationMs/2),raw.length/32]
  const aligned=context&&align(context,edges)
  const parts=[]
  for(let i=1;i<edges.length;i++){
   const startMs=edges[i-1],clip=asWave(raw.subarray(startMs*32,edges[i]*32))
   try{
    const audio=acoustic(clip)
    if(audio.voicedFrames<6){parts.push({startMs,endMs:edges[i],text:'[неразборчиво]',marks:[],unknown:true,unclear:true});continue}
    let recognition=aligned?.[i-1]
    if(!recognition){
     const input=context?padded(clip.subarray(44)):clip
     try{recognition=yield input}finally{if(input!==clip)input.fill(0)}
    }
    const {transcript,segments}=recognition
    if(!transcript||!/\p{L}/u.test(transcript)||transcript.length>4000)return {status:'unclear'}
    const packed=pack({transcript,recognition:{segments}})
    const spans=packed.slice(0,packed.indexOf('\n')).split(';').map(s=>s.split(',').map(Number))
    const marks=spans.filter(s=>[1,3,4].includes(s[4])).map(s=>[s[0],s[0]+s[1],s[4]===4?'слово':'фраза'])
    parts.push({startMs,endMs:edges[i],text:transcript.replace(/[\r\n]/g,' '),marks,unknown:spans.some(s=>s[4]===2),
      pauseBeforeMs:pauses[i-2]?.durationMs||0,
      db:audio.clipped?null:audio.activeDbFS,
      hz:audio.clipped?null:audio.medianPitchHz,
      rate:audio.activeMs>=800&&/^(ru|uk|en)$/.test(lang)?Math.round((transcript.match(/[\p{L}\p{N}]+/gu)||[]).length*60000/audio.activeMs):null,
      contour:audio.clipped?'unknown':audio.contour})
   }finally{clip.fill(0)}
  }
  return {status:'ok',parts:draftSpelling(parts,lang),engine:cudaActive?'Whisper CUDA':'Whisper',mode:aligned?'context':context?'separate':'single'}
 }finally{raw.fill(0)}
}

// The CLI, local worker and injected QA recognizer share identical boundaries.

export function decode(args,fn=run){
 const it=pipeline(args)
 try{
  let step=it.next()
  while(!step.done)step=it.next(fn(step.value,model,args.lang==='auto'?undefined:args.lang,binary))
  return step.value
 }finally{it.return()}
}
export async function decodeLocal(args,fast=false){
 const cfg=config(fast)
 if(fast&&(!cfg||args.lang!=='auto'))throw Error('Fast auto unavailable')
 if(!cfg)return decode(args)
 const it=pipeline(args)
 try{
  let step=it.next()
  while(!step.done)step=it.next(await recognize(cfg,step.value,args.lang))
  const result=step.value
  if(result.status==='ok')result.engine=(fast?'Parakeet': 'Whisper')+(cudaActive?' CUDA':'')+' · сессия'
  return result
 }catch(e){
  if(fast)throw e
  return decode(args)
 }finally{it.return()}
}
