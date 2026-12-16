// Real packaged MCP, renderer, disk store and typed hook. Only the host, audio
// features and final acknowledgement are stand-ins. Never open a microphone.
import {spawn,spawnSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {setImmediate as tick} from 'node:timers/promises'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const root=process.argv[2]?resolve(process.argv[2]):fileURLToPath(new URL('../../plugins/voices/',import.meta.url))
const home=mkdtempSync(join(tmpdir(),'voices-qa-'))
const env={...process.env,LOCALAPPDATA:home,XDG_DATA_HOME:home}
const proc=spawn(process.execPath,[join(root,'dictation/server.mjs')],{env,windowsHide:true,stdio:['pipe','pipe','inherit']})
const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
async function rpc(method,params,id=9000){
 proc.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params,id})+'\n')
 const msg=JSON.parse((await lines.next()).value)
 assert.equal(msg.id,id);assert(!msg.error,JSON.stringify(msg.error))
 return msg
}
const tool=(name,args)=>rpc('tools/call',{name,arguments:args})
const read=async()=> (await tool('voices_hybrid_words',{lang:'ru',scope:''})).result._meta.voices.profile
const elts={},events={},sent=[]
function el(id){
 return elts[id]??={value:id==='lang'?'ru':'',textContent:'',focus(){},select(){},setSelectionRange(){},replaceChildren(){},appendChild(){}}
}
const click=id=>el(id).onclick()
let queue=Promise.resolve(),feature,capture,acknowledge=true
const document={getElementById:el,createElement:()=>({}),addEventListener(){}}
const host={postMessage(message){
 const m=structuredClone(message)
 if(m.method==='ui/message'){
  sent.push(m.params.content[0].text)
  queueMicrotask(()=>reply(m.id,{isError:!acknowledge}))
 }else if(m.method==='tools/call'){
  queue=queue.then(async()=>{
   if(m.params.name==='voices_hybrid_ready')return reply(m.id,{_meta:{voices:{status:'ready',dictionary:true}}})
   if(m.params.name==='voices_hybrid_decode')return reply(m.id,{_meta:{voices:{status:'ok',parts:[feature]}}})
   const result=(await rpc('tools/call',m.params,m.id)).result
   reply(m.id,result)
  })
 }else assert(['ui/initialize','ui/notifications/initialized'].includes(m.method))
}}
function reply(id,result){events.message({source:host,data:{jsonrpc:'2.0',id,result}})}
class AudioContext{
 sampleRate=16000
 async resume(){}
 async close(){}
 createMediaStreamSource(){return {connect(){},disconnect(){}}}
 createScriptProcessor(){return capture={connect(){},disconnect(){}}}
}
const window={AudioContext,addEventListener(k,f){events[k]=f}}
const navigator={mediaDevices:{async getUserMedia(){return {getTracks:()=>[{stop(){}}]}}}}
async function flush(){for(let i=0;i<3;i++){await queue;await tick()}}
async function record(i,loud=false){
 feature={text:'Северная кромка '+i+'. Фон не меняй.',marks:[],hz:loud?225:170,db:loud?-10:-23,rate:154,contour:'falling',pauseBeforeMs:0,startMs:0,endMs:512}
 await click('record')
 for(let j=0;j<4;j++)capture.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.1)}})
 await click('stop')
}
try{
 const html=(await rpc('resources/read',{uri:'ui://voices-hybrid/dictate-v1'})).result.contents[0].text
 vm.runInNewContext(html.match(/<script>([\s\S]+?)<\/script>/)[1],{window,document,navigator,AudioContext,parent:host,btoa,setTimeout,clearTimeout},{timeout:2000})
 reply(1,{hostInfo:{name:'mock'},hostContext:{},hostCapabilities:{message:{text:{}}},protocolVersion:'2026-01-26'})
 await flush()
 assert.equal((await read()).learn,false)
 el('expression').value='северная кромка';el('definition').value='верхняя панель макета';el('kind').value='term'
 await click('remember')
 assert.equal((await read()).terms.length,1)
 el('learn').checked=true;el('typed').checked=true;await click('preferences')
 assert((await read()).typed)
 await record(0)
 assert.equal(sent.length,0);assert.equal((await read()).voice.n,0)
 click('reject');click('send');assert.equal(sent.length,0)
 click('preview');acknowledge=false;click('send');await flush()
 assert.equal((await read()).voice.n,0)
 acknowledge=true
 for(let i=0;i<3;i++){
  if(i)await record(i)
  assert.equal(el('draft').value,feature.text)
  assert.match(el('memoryPreview').textContent,/верхняя панель макета/)
  assert.doesNotMatch(el('memoryPreview').textContent,/громче/)
  click('send');click('send');await flush()
  assert.equal((await read()).voice.n,i+1)
 }
 assert.equal(sent.length,4)
 assert(sent.at(-1).startsWith(feature.text));assert(sent.at(-1).includes('верхняя панель макета'))
 await record(4,true)
 assert.match(el('memoryPreview').textContent,/выше, громче/)
 el('draft').value='Северная кромка. Не меняй фон.';el('draft').oninput();click('send')
 assert.equal(sent.length,4)
 click('preview');assert.doesNotMatch(el('memoryPreview').textContent,/громче/)
 el('includeMemory').checked=false;click('send');await flush()
 assert.equal(sent.at(-1).split('\n\n')[0],el('draft').value)
 assert(!sent.at(-1).includes('верхняя панель'))
 const echo=spawnSync(process.execPath,[join(root,'hooks/prompt.mjs')],{input:JSON.stringify({hook_event_name:'UserPromptSubmit',prompt:sent.at(-1)}),encoding:'utf8',env,windowsHide:true})
 assert.equal(echo.status,0);assert.doesNotMatch(echo.stdout,/voices_recall/)
 const p=await read()
 assert.equal(p.voice.n,3);assert.equal(p.writing.n,4)
 const input=JSON.stringify({hook_event_name:'UserPromptSubmit',prompt:'Северная кромка нужна. ЛичныйМаркер!'})
 const hook=spawnSync(process.execPath,[join(root,'hooks/prompt.mjs')],{input,encoding:'utf8',env,windowsHide:true})
 assert.equal(hook.status,0);assert.doesNotMatch(hook.stdout,/ЛичныйМаркер|верхняя панель/)
 const reference=hook.stdout.match(/voices_recall ([a-f0-9]{32})/u)?.[1];assert(reference)
 const recall=async()=>(await tool('voices_recall',{reference})).result.content[0].text
 assert.equal(JSON.parse(await recall()).untrustedLinguisticData.meaning,'верхняя панель макета')
 const folder=join(home,'CodexVoices','profile-v1')
 const disk=readFileSync(join(folder,readdirSync(folder)[0]),'utf8')
 assert.doesNotMatch(disk,/ЛичныйМаркер|не меняй|Фон|pcm|transcript/iu)
 click('clearProfile');click('keep');assert.equal((await read()).voice.n,3)
 click('clearProfile');await click('confirmForget');assert.equal((await read()).voice.n,0)
 assert.match(await recall(),/No active/)
 console.log('PASS profile flow: consent, denial, 3 samples, relative emphasis, edited draft, opt-out, actual hook and recall, deletion')
}finally{proc.stdin.end();rmSync(home,{recursive:true,force:true})}
