// Real packaged server and decoder, mock host and Web Audio. Never uses the microphone.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {readFileSync as read} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'
const [dir,root=fileURLToPath(new URL('../../plugins/voices/dictation/',import.meta.url))]=process.argv.slice(2)
const proc=spawn(process.execPath,[resolve(root,'server.mjs')],{windowsHide:true,stdio:['pipe','pipe','inherit']})
const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
let chain=Promise.resolve()
async function request(req){
 proc.stdin.write(JSON.stringify(req)+'\n')
 const res=JSON.parse((await lines.next()).value)
 assert.equal(req.id,res.id);assert(!res.error)
 return res
}
const pending={},els={},sent=[],calls=[]
const el=id=>els[id]??={value:id==='lang'?'ru':'',focus(){},select(){},setSelectionRange(a,b){this.selected=this.value.slice(a,b)}}
let capture,played=0,stops=0
class AudioContext{
 sampleRate=16000
 async resume(){}
 async close(){}
 createMediaStreamSource(){return {connect(){},disconnect(){}}}
 createScriptProcessor(){return capture={connect(){},disconnect(){}}}
 createBuffer(c,n){return {n,getChannelData:()=>new Float32Array(n)}}
 createBufferSource(){return {connect(){},disconnect(){},stop(){},start(){played=this.buffer.n}}}
}
const window={AudioContext,addEventListener(k,f){pending[k]=f}}
const parent={postMessage(m){
 const req=structuredClone(m)
 if(req.method==='tools/call'){
  // Keep the mock host away from real personal dictionaries.
  calls.push(req.params.name)
  chain=chain.then(async()=>{
   const data=req.params.name==='voices_hybrid_words'?{jsonrpc:'2.0',id:req.id,result:{_meta:{voices:{pairs:[]}}}}:await request(req)
   pending.message({source:parent,data})
  })
 }else if(req.method==='ui/message'){
  sent.push(req.params.content[0].text)
  queueMicrotask(()=>pending.message({source:parent,data:{jsonrpc:'2.0',id:req.id,result:{}}}))
 }else assert(['ui/initialize','ui/notifications/initialized'].includes(req.method))
}}
const navigator={mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){stops++}}]}}}}
const document={getElementById:el,addEventListener(){}}
try{
 const meta=await request({id:900,jsonrpc:'2.0',method:'resources/read',params:{uri:'ui://voices-hybrid/dictate-v1'}})
 const script=meta.result.contents[0].text.match(/<script>([\s\S]+?)<\/script>/)[1]
 vm.runInNewContext(script,{window,parent,navigator,document,btoa,AudioContext,setTimeout,clearTimeout},{timeout:2000})
 pending.message({source:parent,data:{jsonrpc:'2.0',id:1,result:{hostInfo:{name:'mock'},hostContext:{},hostCapabilities:{message:{text:{}}},protocolVersion:'2026-01-26'}}})
 await chain;await delay(5);await chain
 const file=JSON.parse(read(join(dir,'manifest.json'))).files[0]
 const data=read(join(dir,file.file))
 assert.equal(createHash('sha256').update(data).digest('hex'),file.sha256)
 const pcm=data.subarray(44)
 const click=x=>el(x).onclick()
 assert(!el('record').disabled)
 await click('record')
 for(let pos=0;pos<pcm.length;pos+=4096){
  const block=pcm.subarray(pos,pos+4096)
  const samples=Float32Array.from(new Int16Array(block.buffer,block.byteOffset,block.length/2),x=>x/32767)
  capture.onaudioprocess({inputBuffer:{getChannelData:()=>samples}})
 }
 await chain
 assert.equal(calls.filter(n=>n.endsWith('_prepare')).length,1)
 assert.equal(calls.filter(n=>n.endsWith('_decode')).length,0)
 const done=click('stop');click('stop');await done
 assert.equal(stops,1);assert.equal(calls.filter(n=>n.endsWith('_decode')).length,1)
 assert.equal(sent.length,0);assert(!el('listen').hidden)
 const original=el('original').textContent
 assert.equal(el('draft').value,original)
 assert.equal(original.split('\n').length,5)
 click('review');assert(el('draft').selected)
 await click('play');assert(played>1000&&played<pcm.length/2)
 let fixes=0
 while(!el('advice').hidden&&fixes<5){click('apply');fixes++}
 assert.equal(el('original').textContent,original)
 assert.equal(fixes,5)
 assert.equal(el('draft').value.toLowerCase().replace(/[.!?]/g,''),file.segments.map(x=>x.text.toLowerCase().replace(/[.!?]/g,'')).join('\n'))
 click('send');assert.equal(sent.length,0)
 click('preview');click('send');click('send')
 assert.deepEqual(sent,[el('draft').value])
 console.log('PASS real MCP + local decoder, mock audio and host, 5 repeated phrases, playback, 5 explicit choices, 1 mock send')
}finally{proc.stdin.end()}
