// Compare synthetic samples through the same local MCP entrypoint. No microphone or HTTP.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto')
const source=process.argv[3]||path.resolve(__dirname,'../plugins/voices-hybrid')
const dir=path.resolve(process.argv[2]||'.')
const profiles=['manifest','holdout'].flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,f+'.json'))).files)
const norm=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\d]+/gu,' ').trim()
const info=profiles.map(({file,sha256,segments})=>{
 if(!/^[a-z]+\.wav$/.test(file))throw Error('filename')
 const bytes=fs.readFileSync(path.join(dir,file))
 if(crypto.createHash('sha256').update(bytes).digest('hex')!==sha256)throw Error('sha')
 const pcm=bytes.subarray(44).toString('base64')
 const req={jsonrpc:'2.0',id:1,method:'tools/call',params:{name:'voices_hybrid_decode',arguments:{lang:'ru',pcm}}}
 const t=Date.now()
 const output=cp.execFileSync(process.execPath,[path.join(source,'server.mjs')],{input:JSON.stringify(req)+'\n',windowsHide:true,timeout:300000,encoding:'utf8'})
 const ms=Date.now()-t
 const result=JSON.parse(output).result._meta.voices
 if(result.status!=='ok')throw Error(result.status)
 const matches=fn=>segments.filter((seg,i)=>norm(seg.text)===norm(fn(result.parts[i]||{})||'')).length
 return {file,ms,sha256,ref:segments.map(p=>p.text),raw:matches(p=>p.text),withChunkSuggestions:matches(p=>p.draft||p.text),...result}
})
console.log(JSON.stringify(info,null,2))
