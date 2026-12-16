import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
// Pass a local reference manifest, licensed clip folder and source ledger.
// No audio download, transcript correction, or forwarding the clips to a model service.
const [manifest,folder,ledger,home=fileURLToPath(new URL('../../plugins/voices/dictation/',import.meta.url))]=process.argv.slice(2)
if(!manifest||!folder||!ledger)throw Error('Expected MANIFEST CLIP_DIR LEDGER [DICTATION_DIR]')
const {pcmBytes}=await import(pathToFileURL(resolve(home,'../lib/audio.mjs')))
const cases=JSON.parse(fs.readFileSync(manifest,'utf8')).evidence
const selected=JSON.parse(fs.readFileSync(ledger,'utf8'))
assert(cases.length>0&&new Set(cases.map(c=>c.id)).size===cases.length)
for(const c of cases)assert(/^[0-9]+$/u.test(c.id)&&['rus','ukr'].includes(c.lang)&&typeof c.text==='string')
const proc=spawn(process.execPath,[join(home,'server.mjs')],{windowsHide:true,stdio:['pipe','pipe','inherit']})
const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
let id=0
async function rpc(name,args={}){
 proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id:++id,method:'tools/call',params:{name:'voices_hybrid_'+name,arguments:args}})+'\n')
 const r=JSON.parse((await lines.next()).value)
 assert(!r.error)
 return r.result._meta.voices
}
const norm=s=>(s.toLowerCase().replace(/ё/g,'е').match(/[\p{L}\d]+/gu)||[]).join(' ')
try{
 console.log(await rpc('ready'))
 for(const fast of [false,true]){
  const t=Date.now()
  assert.equal((await rpc('prepare',{fast})).status,'ready')
  console.log({fast,ms:Date.now()-t})
  for(const lng of ['rus','ukr']){
   let n=0,exact=0,negative=0,kept=0,whole=0,added=0
   for(const c of cases.filter(x=>x.lang===lng)){
    const ref=selected.find(x=>x.id===c.id)
    assert(['CC0 1.0','CC BY 4.0'].includes(ref.a.license))
    const b=fs.readFileSync(join(folder,c.id+'.wav'))
    assert.equal(createHash('sha256').update(b).digest('hex'),c.pcmWavSha256.toLowerCase())
    const r=await rpc(fast?'fast':'decode',{lang:fast?'auto':lng==='rus'?'ru':'uk',pcm:pcmBytes(b).toString('base64')})
    const heard=norm((r.parts||[]).map(p=>p.text).join(' '))
    const yes=norm(c.text)===heard
    n++;exact+=+yes
    if(norm(c.text).split(' ').includes('не')){negative++;kept+=+heard.split(' ').includes('не');whole+=+yes}
    else added+=+heard.split(' ').includes('не')
   }
   console.log({lng,n,exact,negative,kept,whole,added})
  }
 }
}finally{proc.stdin.end()}
