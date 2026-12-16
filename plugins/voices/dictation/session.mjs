// One local decoder per MCP process. Only weights are reused. The protocol is
// request/response over private pipes. No network listener or temp recording.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join,dirname,isAbsolute} from 'node:path'
import {parseReport} from '../lib/audio.mjs'
import {root,packaged} from '../lib/runtime.mjs'

const roots=[root,packaged].filter(isAbsolute).map(r=>join(dirname(r),'hybrid-050'))
const home=roots.find(p=>existsSync(join(p,'whisper.exe')))||roots[0]
// Struct layouts are version-dependent. Use the CLI for an unfamiliar library.
const hashes={
 whisper:['9b97c86cc0980bf630c673916b2ab7a3f8f591bc8ed59361210d21d111b61e79','c7d9775804955884e1a12bb2cdefb92d66150e5ddd15fee9d665737cc380c842'],
 parakeet:['47147bf1605db00afafce3a580b6a49d87b7e296d31c1b4862505f699a2f86b7','b6eee996231ea539416e252b84504930231d3dcf7a86df5d89e1ed25b3fd4dfa']
}
const verified=new Set()
let active=null
export function options(binary,model,fast=false){
 const name=fast?'parakeet':'whisper'
 const exe=join(home,name+'.exe'),dir=dirname(binary)
 const path=fast?join(home,'parakeet.bin'):model
 if(process.platform!=='win32'||process.arch!=='x64'||!isAbsolute(dir)||
    process.env.VOICES_WHISPER||process.env.VOICES_CLI_ONLY==='1'||
    ![exe,path,join(dir,name+'.dll')].every(f=>existsSync(f)))return null
 const dll=join(dir,name+'.dll')
 if(!verified.has(dll)){
  try{if(!hashes[name].includes(createHash('sha256').update(readFileSync(dll)).digest('hex')))return null}
  catch{return null}
  verified.add(dll)
 }
 return {name,exe,dir,path}
}
function report(rows,lang,fast){
 // Merge split UTF-8 bytes before mapping confidence to a written word.
 const transcription=rows.map(([from,to,hex,raw])=>{
  const tokens=[]
  let bytes=[],min=1
  for(const [p,part] of raw){
   if(p<0||part.startsWith('5b5f'))continue
   bytes.push(Buffer.from(part,'hex'));min=Math.min(p,min)
   const text=Buffer.concat(bytes).toString('utf8')
   if(text.includes('\ufffd'))continue
   tokens.push({text:fast?text.replaceAll('▁',' '):text,p:min})
   min=1;bytes=[]
  }
  return {text:Buffer.from(hex,'hex').toString('utf8'),offsets:{from:from*10,to:to*10},tokens}
 })
 return parseReport({transcription},lang)
}
export function dispose(s=active){
 if(!s)return
 if(active===s)active=null
 clearTimeout(s.idle)
 s.child.kill()
 s.reject?.(Error('Decoder stopped'))
}
function waitFor(s){
 if(s.reject)throw Error('Busy')
 clearTimeout(s.idle)
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>dispose(s),90000)
  s.reject=e=>{clearTimeout(timer);s.reject=s.accept=null;reject(e)}
  s.accept=data=>{
   clearTimeout(timer);s.reject=s.accept=null
   s.idle=setTimeout(()=>dispose(s),90000);s.idle.unref()
   resolve(data)
  }
 })
}
export async function prepare(cfg){
 if(active&&active.cfg.exe===cfg.exe&&active.cfg.dir===cfg.dir&&!active.child.killed){
  const s=active
  clearTimeout(s.idle);s.idle=setTimeout(()=>dispose(s),90000);s.idle.unref()
  return active
 }
 dispose()
 const child=spawn(cfg.exe,[cfg.dir,cfg.path],{windowsHide:true,stdio:['pipe','pipe','ignore']})
 const s=active={child,cfg}
 const stop=()=>dispose(s)
 child.once('error',stop);child.once('exit',stop);child.stdin.on('error',stop)
 createInterface({input:child.stdout}).on('line',line=>{
  if(line.length>2000000||!s.accept)return stop()
  try{s.accept(JSON.parse(line))}catch{stop()}
 })
 if(!(await waitFor(s)).ready){stop();throw Error('Decoder failed')}
 return s
}
export async function recognize(cfg,wav,lang){
 const s=await prepare(cfg)
 const request=Buffer.alloc(5+wav.length-44)
 request.writeUInt32LE((wav.length-44)/2)
 request[4]=['auto','ru','uk','en'].indexOf(lang||'auto')
 wav.copy(request,5,44)
 const result=waitFor(s)
 s.child.stdin.write(request,()=>request.fill(0))
 return report((await result).rows,lang,cfg.name==='parakeet')
}
