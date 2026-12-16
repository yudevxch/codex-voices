import {words,dictionaryPath} from './lexicon.mjs'
import {dispose} from './session.mjs'
import {createInterface} from 'node:readline'
import {readFileSync} from 'node:fs'
import {check,decodeLocal,warm} from './engine.mjs'
const uri='ui://voices-hybrid/dictate-v1',mimeType='text/html;profile=mcp-app'
const local={ui:{visibility:['app']}}
function spec(name,title,properties={},_meta=local){
 return {name,title,description:title,inputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false},
 annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false},_meta}
}
const tools=[
 spec('voices_hybrid_recording','Voices Hybrid',{}, {ui:{...local.ui,resourceUri:uri},'openai/ui':{entrypoints:[{type:'thread'}]}}),
 spec('voices_hybrid_ready','Check local speech engine'),
 spec('voices_hybrid_decode','Transcribe a manually submitted short PCM clip locally',{lang:{type:'string',enum:['ru','uk','en','auto']},pcm:{type:'string',maxLength:512000}})
]
const auto=spec('voices_hybrid_fast','Parakeet multilingual auto detection',tools[2].inputSchema.properties)
const load=spec('voices_hybrid_prepare','Prepare the selected offline model',{fast:{type:'boolean'}})
const profile={lang:tools[2].inputSchema.properties.lang,scope:{type:'string',maxLength:48}}
const list=spec('voices_hybrid_words','Read approved word pairs',profile)
const save=spec('voices_hybrid_save','Change local personal dictionary',{...profile,action:{type:'string',enum:['save','clear']},from:{type:'string',maxLength:48},to:{type:'string',maxLength:48}})
save.annotations={readOnlyHint:false,destructiveHint:true,openWorldHint:false}
tools.push(auto,load,list,save)
const resource={uri,name:'voices-hybrid',mimeType}
const html=readFileSync(new URL('./panel.html',import.meta.url),'utf8')
async function handle(method,p){
 switch(method){
 case 'initialize':return {protocolVersion:p.protocolVersion,serverInfo:{name:'voices-hybrid',version:'0.5.0'},capabilities:{tools:{},resources:{}}}
 case 'ping':return {}
 case 'tools/list':return {tools}
 case 'resources/list':return {resources:[resource]}
 case 'resources/templates/list':return {resourceTemplates:[]}
 case 'resources/read':
  if(p.uri!==uri)break
  return {contents:[{uri,mimeType,text:html,_meta:{ui:{permissions:{microphone:{},clipboardWrite:{}},csp:{connectDomains:[],resourceDomains:[]}}}}]}
 case 'tools/call':{
  const t=tools.find(t=>t.name===p.name),args=p.arguments??{}
  if(!t||Object.keys(args).sort().join()!==t.inputSchema.required.slice().sort().join())break
  if(t===tools[0])return {content:[],structuredContent:{ready:true},_meta:t._meta}
  let out
  if(t===tools[1])out=check()
  else if(t===load&&typeof args.fast==='boolean')out=await warm(args.fast)
  else if(t===list)out={pairs:words('list','','',dictionaryPath(args.lang,args.scope))}
  else if(t===save&&['save','clear'].includes(args.action))out={pairs:words(args.action,args.from,args.to,dictionaryPath(args.lang,args.scope))}
  else if(t===tools[2]||t===auto)out=await decodeLocal(args,t===auto)
  else break
  return {content:[],_meta:{voices:out}}
 }
 default:throw -32601
 }
 throw -32602
}
for await(const line of createInterface({input:process.stdin})){
 let id=null
 try{
  const req=JSON.parse(line)
  if(req.id==null)continue
  id=req.id
  console.log(JSON.stringify({jsonrpc:'2.0',id,result:await handle(req.method,req.params||{})}))
 }catch(e){console.log(JSON.stringify({jsonrpc:'2.0',id,error:{code:Number.isInteger(e)?e:-32603,message:'Local operation unavailable'}}))}
}

dispose()
