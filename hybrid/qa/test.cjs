const cp=require('node:child_process'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm')
const root=path.resolve(__dirname,'../../plugins/voices/dictation')
const uri='ui://voices-hybrid/dictate-v1'
const input=[['initialize',{protocolVersion:'2025-06-18'}],['tools/list'],['resources/read',{uri}],['tools/call',{name:'voices_hybrid_recording',arguments:{}}],['tools/call',{name:'voices_hybrid_decode',arguments:{pcm:'!',lang:'ru'}}]].map(([method,params],id)=>JSON.stringify({jsonrpc:'2.0',id,method,params})).join('\n')+'\n'
const wire=cp.execFileSync(process.execPath,[path.join(root,'server.mjs')],{input,encoding:'utf8',timeout:10000,windowsHide:true})
const [,tools,res,entry,bad]=wire.trim().split('\n').map(l=>JSON.parse(l))
assert.equal(tools.result.tools.length,9)
for(const tool of tools.result.tools)assert.deepEqual(tool._meta.ui.visibility,[tool.name==='voices_recall'?'model':'app'])
assert(!tools.result.tools.some(x=>x.name.includes('cloud')))
assert(entry.result.structuredContent.ready&&bad.error)
const html=res.result.contents[0].text
assert.doesNotMatch(html,/update-model-context|fetch\(|localStorage|sendBeacon|WebSocket/)
const script=html.match(/<script>([\s\S]+?)<\/script>/)[1]
async function run(blocked=false,freeTest=false){
 const handlers={},els={},log=[],timers=new Map()
 const el=id=>els[id]??={value:id==='lang'?'ru':'',focus(){},select(){},setSelectionRange(a,b){this.selected=this.value.slice(a,b)}}
 let played=0,opens=0,stops=0,processor,clipboard,grant
 const mediaDevices={getUserMedia(){opens++;return new Promise(ok=>grant=()=>ok({getTracks:()=>[{stop(){stops++}}]}))}}
 const parent={postMessage(m){log.push(structuredClone(m))}}
 const window={addEventListener(k,f){handlers[k]=f}}
 const document={featurePolicy:{allowsFeature:()=>!blocked},getElementById:el,addEventListener:window.addEventListener}
 window.AudioContext=class{
  sampleRate=16000
  createBuffer(c,n,hz){assert.equal(hz,16000);return {n,getChannelData:()=>new Float32Array(n)}}
  createBufferSource(){return {connect(){},disconnect(){},stop(){},start(){played=this.buffer.n}}}
  resume(){return Promise.resolve()}
  close(){return Promise.resolve()}
  createMediaStreamSource(){return {connect(){},disconnect(){}}}
  createScriptProcessor(){return processor={connect(){},disconnect(){}}}
 }
 const ctx={window,document,parent,btoa,AudioContext:window.AudioContext,navigator:{mediaDevices,clipboard:{writeText:s=>clipboard=s}},setTimeout(f,n){timers.set(n,f);return n},clearTimeout(n){timers.delete(n)}}
 vm.runInNewContext(script,ctx,{timeout:1000})
 const reply=(id,result)=>handlers.message({source:parent,data:{jsonrpc:'2.0',id,result}})
 const tick=()=>new Promise(r=>setImmediate(r))
 const draft=el('draft')
 draft.value='UNSENT';draft.oninput()
 reply(1,{hostInfo:{name:'mock'},hostContext:{},hostCapabilities:blocked?{}:{experimental:{'openai/message':{}},message:{text:{}}},protocolVersion:'2026-01-26'})
 assert.equal(log.at(-1).params.name,'voices_hybrid_ready')
 reply(2,{_meta:{voices:{status:'ready',warm:freeTest,dictionary:freeTest}}});await tick()
 if(freeTest){assert.equal(log.at(-1).params.name,'voices_hybrid_words');reply(log.at(-1).id,{_meta:{voices:{pairs:[]}}});await tick()}
 assert.equal(opens,0)
 const click=k=>el(k).onclick()
 if(blocked){await click('record');assert.equal(opens,0);assert(el('record').disabled);click('preview');click('send');assert(el('send').disabled);assert(!log.some(m=>m.method==='ui/message'));return}
 let start=click('record');click('record');click('cancel');grant();await start
 assert.equal(stops,1);assert.equal(opens,1)
 async function record(){
  const start=click('record');grant();await start
  assert(el('stop').hidden)
  for(let i=0;i<5;i++)processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.1)}})
  assert(!el('stop').hidden)
 }
 if(freeTest){
  draft.value='';draft.oninput()
  const response={_meta:{voices:{status:'ok',parts:[
   {text:'Гитхап.',marks:[[0,6,'слово']],startMs:0,endMs:240,contour:'rising',db:-16,hz:201},
   {text:'Меню не меняй.',marks:[[5,7,'слово']],startMs:240,endMs:640,contour:'level',db:-22,hz:162}
  ]}}}
  await record()
  assert.equal(log.at(-1).params.name,'voices_hybrid_prepare')
  assert.equal(log.at(-1).params.arguments.fast,false)
  reply(log.at(-1).id,{_meta:{voices:{status:'ready'}}})
  const done=click('stop')
  assert.equal(log.at(-1).params.name,'voices_hybrid_decode')
  reply(log.at(-1).id,response);await done
  assert(!el('listen').hidden)
  assert.match(el('insight').textContent,/тише и ниже/)
  click('review');assert.equal(draft.selected,'Гитхап')
  await click('play');assert.equal(played,3840)
  click('review');assert.equal(draft.selected,'не')
  await click('play');assert.equal(played,6400)
  assert.equal(opens,2)
  assert.equal(log.filter(m=>m.method==='ui/message').length,0)
  el('heard').value='Гитхап';el('wanted').value='GitHub'
  const save=click('save')
  assert.equal(log.at(-1).params.name,'voices_hybrid_save')
  assert.deepEqual(log.at(-1).params.arguments,{lang:'ru',scope:'',action:'save',from:'Гитхап',to:'GitHub'})
  reply(log.at(-1).id,{_meta:{voices:{pairs:[['Гитхап','GitHub']]}}});await save
  assert.equal(draft.value,'Гитхап.\nМеню не меняй.')
  click('apply');click('send')
  assert.equal(draft.value,'GitHub.\nМеню не меняй.')
  assert.equal(el('original').textContent,'Гитхап.\nМеню не меняй.')
  assert(el('listen').hidden&&el('send').disabled)
  assert.equal(log.filter(m=>m.method==='ui/message').length,0)
  click('preview');click('send');click('send')
  assert.equal(log.filter(m=>m.method==='ui/message').length,1)
  assert.equal(log.at(-1).params.content[0].text,draft.value)
  console.log('PASS warm-up on first buffer, playback by phrase, relative tone, personal word opt-in, edit invalidation, one send')
  return
 }
 await record();handlers.keydown({key:'Escape'});assert.equal(stops,2);assert.equal(log.length,3)
 await record();for(let i=0;i<200;i++)processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048)}});assert.equal(stops,2);assert(!timers.has(12000));assert.equal(log.length,3)
 const result={_meta:{voices:{status:'ok',parts:[{text:'Не меняй',marks:[[0,2,'слово']],contour:'level'}]}}}
 const late=click('stop');click('cancel');reply(log.at(-1).id,result);await late
 assert.equal(draft.value,'UNSENT')
 await record();const done=click('stop');click('stop')
 assert.equal(stops,4)
 draft.value='UNSENT2';draft.oninput()
 reply(log.at(-1).id,result);await done
 assert.equal(draft.value,'UNSENT2\nНе меняй')
 click('review');assert.equal(draft.selected,'Не')
 await click('copy');assert.equal(clipboard,draft.value)
 draft.oninput();assert(el('review').disabled)
 assert(!JSON.stringify(log).includes('UNSENT'))
 assert.deepEqual(log.map(m=>m.params.name||m.method),['ui/initialize','ui/notifications/initialized','voices_hybrid_ready','voices_hybrid_decode','voices_hybrid_decode'])
 const count=()=>log.filter(m=>m.method==='ui/message').length
 assert.doesNotMatch(html,/submitStop|openai-paid|voices_hybrid_cloud/)
 draft.value='';draft.oninput();click('preview');click('send');assert.equal(count(),0)
 await record()
 for(let i=0;i<190;i++)processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.1)}})
 const doneLong=click('stop');click('stop')
 for(let i=0;i<3;i++){assert.equal(log.at(-1).params.name,'voices_hybrid_decode');reply(log.at(-1).id,result);await tick()}
 await doneLong
 assert.equal(count(),0)
 assert(el('pitch').textContent.includes('ровно'));assert(!log.some(m=>m.params.name==='voices_hybrid_cloud'))
 assert(log.every(m=>['ui/initialize','ui/notifications/initialized','tools/call'].includes(m.method)))
 assert.equal(draft.value,'Не меняй\nНе меняй\nНе меняй')
 assert.equal(el('original').textContent,draft.value)
 assert.match(el('notes').textContent,/Не меняй/)
 click('reject');click('send');assert.equal(count(),0)
 draft.value='Исправь заголовок. Меню не меняй.';draft.oninput()
 click('send');assert.equal(count(),0)
 click('preview');assert.match(el('notes').textContent,/Меню не меняй/);assert.match(el('notes').textContent,/Возможная просьба/)
 draft.value='Исправь заголовок. Фон не меняй.';draft.oninput()
 assert.equal(el('original').textContent,'Не меняй\nНе меняй\nНе меняй')
 click('send');assert.equal(count(),0)
 click('preview');assert.equal(count(),0)
 click('send');click('send')
 assert.equal(count(),1)
 const msg=log.at(-1).params
 assert.equal(msg._meta['openai/message'].target,'active')
 assert.equal(msg._meta['openai/message'].send,true)
 assert.equal(msg.content[0].text,draft.value)
 reply(log.at(-1).id,{});await tick()
 click('send');assert.equal(count(),1)
 draft.value='нет';draft.oninput();click('preview');click('send');assert.equal(count(),1)
 draft.value='В заметке написано «не меняй». Приложение не открывается.'
 draft.oninput();click('preview')
 assert.match(el('notes').textContent,/не подтверждены/)
 click('send');reply(log.at(-1).id,{isError:true})
 assert(!el('send').disabled)
 click('send');timers.get(20000)()
 assert(el('send').disabled)
 assert(el('delivery').textContent.includes('Проверьте чат'))
 draft.value='';draft.oninput()
 await record()
 const spelling=click('stop')
 const countBefore=log.filter(m=>m.method==='ui/message').length
 reply(log.at(-1).id,{_meta:{voices:{status:'ok',engine:'Whisper CUDA',parts:[{text:'Зайбаш нам макет.',draft:'Заебашь нам макет.',change:'Зайбаш → Заебашь',marks:[],draftMarks:[[0,7,'вариант написания']]}]}}})
 await spelling
 assert.equal(draft.value,'Заебашь нам макет.')
 assert.equal(el('original').textContent,'Зайбаш нам макет.')
 assert(!el('fix').hidden&&el('changes').textContent.includes('Зайбаш → Заебашь'))
 click('review');assert.equal(draft.selected,'Заебашь')
 click('undo');click('send')
 assert.equal(draft.value,'Зайбаш нам макет.')
 assert(el('send').disabled)
 assert.equal(log.filter(m=>m.method==='ui/message').length,countBefore)
 // Each RPC processes a separate piece of the recording. Only the panel
 // can see delimiters or example exclusions in a different response.
 const {draftSpelling}=await import('../../plugins/voices/dictation/spelling.mjs')
 const word='Зайбаш нам эскиз.'
 const cases=[
  ['В заметке «',word,'» конец.'],
  ['«Начало.',word,'Конец»'],
  [word,'Он добавил:', '»'],
  ['Текст','«',word],
  ['«',word,'Продолжение'],
  ['Один',word,'Закрываю ”'],
  ['Вот пример.',word,'Не делай именно это.'],
  ['Не делай','именно это.',word],
  [word,'Это просто','пример.'],
  ['Цитата',word,'Конец цитаты.'],
  ['Он написал "',word,'".'],
  ['Начало',word,'Это пример, не повторяй.']
 ]
 async function assemble(lines,split){
  draft.value='';draft.oninput()
  const start=log.length
  await record()
  if(split)for(let i=0;i<(lines.length===2?100:190);i++)processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.1)}})
  const pending=click('stop')
  for(const group of split?lines.map(x=>[x]):[lines]){
   const parts=draftSpelling(group.map(text=>({text,marks:text===word?[[0,6,'слово']]:[],contour:'level'})),'ru')
   const call=log.at(-1)
   assert.equal(call.params.name,'voices_hybrid_decode')
   reply(call.id,{_meta:{voices:{status:'ok',parts}}});await tick()
  }
  await pending
  assert.equal(log.length-start,split?lines.length:1)
  assert.equal(el('original').textContent,lines.join('\n'))
  assert.equal(count(),countBefore)
 }
 const failures=[]
 for(const [i,lines] of cases.entries()){
  for(const split of [false,true]){
   await assemble(lines,split)
   if(draft.value!==lines.join('\n')||!el('fix').hidden)failures.push([i,split?'split':'single'])
   else {click('review');assert.equal(draft.selected,'Зайбаш')}
  }
 }
 assert.deepEqual(failures,[],'quoted or excluded draft was changed')
 const boundary=[
  ['Не',word],
  ['Скажу для наглядности.',word,'Так не надо.'],
  ['«Начало',word,'конец»']
 ]
 const altered=[]
 for(const [i,lines] of boundary.entries()){
  for(const split of [true,false]){
   await assemble(lines,split)
   if(draft.value!==el('original').textContent||!el('fix').hidden)altered.push([i,split?'split':'single'])
   else{click('review');assert.equal(draft.selected,'Зайбаш')}
  }
 }
 assert.deepEqual(altered,[],'ambiguous boundary changed the original')
 // A second transport chunk that contains no speech still counts.
 draft.value='';draft.oninput()
 await record()
 for(let i=0;i<100;i++)processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(.1)}})
 const withQuiet=click('stop')
 reply(log.at(-1).id,{_meta:{voices:{status:'quiet'}}});await tick()
 reply(log.at(-1).id,{_meta:{voices:{status:'ok',parts:draftSpelling([{text:word,marks:[]}],'ru')}}})
 await withQuiet
 assert.equal(draft.value,word)
 assert(el('fix').hidden)
 assert.equal(count(),countBefore)
 await assemble([word,word],false)
 assert(!el('advice').hidden)
 click('apply');assert.equal(draft.value,'Заебашь нам эскиз.\n'+word)
 assert(el('send').disabled)
 await assemble(['Сначала подготовь фон.',word,'Меню не меняй.'],true)
 assert.equal(draft.value,el('original').textContent)
 assert(el('fix').hidden)
 draft.value=draft.value.replace('эскиз','план');draft.oninput()
 click('send');assert.equal(count(),countBefore)
 assert(el('original').textContent.includes('эскиз'))
 assert(el('send').disabled)
 el('share').checked=false
 click('preview');assert.equal(count(),countBefore)
 click('send');click('send')
 assert.equal(count(),countBefore+1)
 assert.equal(log.at(-1).params.content[0].text,draft.value)
 assert(!log.some(m=>m.params.name==='voices_hybrid_cloud'))
 console.log('PASS 12 contexts x 2 layouts + 3 boundary cases x 2 layouts, original marks, direct request, undo, one confirmed mock send')
}
;(async()=>{
 await run(true);await run();await run(false,true)
 const {decode}=await import('../../plugins/voices/dictation/engine.mjs')
 const pcm=Buffer.alloc(64000)
 for(let i=0;i<32000;i++)if(i<8800||i>22500)pcm.writeInt16LE(Math.round(10000*Math.sin(i*.084)),i*2)
 let n=0
 const r=decode({pcm:pcm.toString('base64'),lang:'uk'},()=>({transcript:++n===1?'Слитно':n===2?'Раз':'Два',segments:[]}))
 const four=Buffer.concat([pcm,pcm,pcm])
 const multi=decode({pcm:four.toString('base64'),lang:'ru'},()=>({transcript:'Фраза',segments:[]}))
 assert.equal(multi.parts.length,4)
 assert.equal(r.parts[0].pauseBeforeMs,0);assert(r.parts[1].pauseBeforeMs>700);assert(Number.isFinite(r.parts[1].db));assert.equal(n,3);assert.equal(r.parts.length,2)
 assert.equal(decode({pcm:Buffer.alloc(16000).toString('base64'),lang:'ru'}).status,'quiet')
 console.log('PASS stdio, simulated panel, policy, cancellation, long pause, four phrases, three chunks, spelling undo, confirmation message, rejection, timeout, late result, review, clipboard stub, edits, two phrases, silence')
})()
