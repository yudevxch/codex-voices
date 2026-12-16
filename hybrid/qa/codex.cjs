const cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../..'),temp=fs.mkdtempSync(path.join(process.env.VOICES_QA_HOME||require('node:os').homedir(),'voices-hybrid-'))
const cwd=path.join(temp,'empty'),env={...process.env,CODEX_HOME:path.join(temp,'home')}
for(const k in env)if(k.startsWith('CODEX_')&&k!=='CODEX_HOME')delete env[k]
fs.mkdirSync(cwd);fs.mkdirSync(env.CODEX_HOME)
console.log(temp)
const opts={env,cwd,windowsHide:true}
const useRtk=!cp.spawnSync('rtk',['--version'],opts).error
const bin=useRtk?'rtk':'codex',prefix=useRtk?['proxy','codex']:[]
const cli=(...args)=>cp.execFileSync(bin,[...prefix,...args],{...opts,timeout:100000,encoding:'utf8'})
const direct=process.argv.includes('--direct')
const config='mcp_servers.voices_hybrid={command='+JSON.stringify(process.execPath)+',args=['+JSON.stringify(path.join(root,'plugins/voices/dictation/server.mjs'))+']}'
const market='voices-community'
if(!direct){
 cli('plugin','marketplace','add',root)
 cli('plugin','add','voices@'+market)
 const listed=JSON.parse(cli('plugin','list','--marketplace',market,'--json'))
 assert(listed.installed.some(x=>x.enabled&&x.name==='voices'&&x.version==='0.6.0'))
 console.log('installed in isolated profile')
}
const proc=cp.spawn(bin,[...prefix,'app-server',...(direct?['-c',config]:[]),'--listen','stdio://'],{...opts,stdio:['pipe','pipe','ignore']})
const send=(id,method,params)=>proc.stdin.write(JSON.stringify({id,method,params})+'\n')
const timer=setTimeout(()=>{process.exitCode=1;proc.stdin.end()},60000)
const uri='ui://voices-hybrid/dictate-v1',tool='voices_hybrid_recording'
let server
process.exitCode=1
send(1,'initialize',{clientInfo:{name:'voices_hybrid_probe',version:'1.0'}})
require('node:readline').createInterface({input:proc.stdout}).on('line',line=>{
 if(!line.startsWith('{'))return
 const {id,result,error}=JSON.parse(line)
 if(!id)return
 try{
  if(error)throw Error(error.message.slice(0,200))
  if(id===1){send(undefined,'initialized',{});send(2,'mcpServerStatus/list',{})}
  if(id===2){
   console.log('servers',result.data.map(x=>x.name))
   const found=result.data.find(x=>x.tools?.[tool])
   assert(found,'missing preview tool')
   server=found.name
   assert(found.tools.voices_recall?.annotations?.readOnlyHint,'read-only definition lookup missing')
   assert(found.tools.voices_profile,'profile controller missing')
   assert.equal(result.data.filter(r=>r.tools?.[tool]).length,1)
   console.log('One panel, profile controls and read-only meaning lookup found')
   const meta=found.tools[tool]._meta
   assert.equal(meta.ui.resourceUri,uri)
   assert.deepEqual(meta['openai/ui'].entrypoints,[{type:'thread'}])
   send(3,'mcpServer/resource/read',{server,uri})
  }
  if(id===3){
   const item=result.contents[0]
   assert.equal(item.mimeType,'text/html;profile=mcp-app')
   assert(item.text.includes('Voices · 0.6.0')&&item.text.includes('Моя речь')&&item.text.includes('function personalRules('))
   assert(item.text.includes('Проверить слово')&&item.text.includes('ui/initialize'))
   assert.deepEqual(item._meta.ui.permissions,{microphone:{},clipboardWrite:{}})
   console.log('thread entrypoint + HTML',item.text.length)
   process.exitCode=0;clearTimeout(timer);proc.stdin.end()
  }

 }catch(e){console.error(e.message);clearTimeout(timer);proc.stdin.end()}
})
