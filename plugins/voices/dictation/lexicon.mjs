// User-approved word pairs only. No audio, prompts, implicit learning or execution.
import {mkdirSync,readFileSync,writeFileSync,renameSync,rmSync,lstatSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {root} from '../lib/runtime.mjs'
export function dictionaryPath(lang,scope=''){
 if(!['ru','uk','en','auto'].includes(lang)||typeof scope!=='string'||scope.length>48)throw Error('Profile')
 const id=createHash('sha256').update(lang+'\n'+scope.trim()).digest('hex')
 return join(dirname(root),'words-v1',id+'.json')
}
const word=/^[\p{L}\p{N}][\p{L}\p{M}\p{N}'’_+-]{0,47}$/u
const guard=/^(?:не|ні|нет|no|not|never|don't|нельзя|без|только|лише|тільки|only|отмена|cancel)$/iu
function valid(pair){
 return Array.isArray(pair)&&pair.length===2&&pair[0]!==pair[1]&&
  pair.every(x=>typeof x==='string'&&word.test(x)&&!guard.test(x))
}
export function words(action='list',from='',to='',path=dictionaryPath('ru')){
 let pairs=[]
 try{
  const stat=lstatSync(path)
  if(!stat.isFile()||stat.size>65536)throw Error('Invalid vocabulary')
  pairs=JSON.parse(readFileSync(path,'utf8'))
  if(!Array.isArray(pairs)||pairs.length>64||!pairs.every(valid))throw Error('Invalid vocabulary')
 }catch(e){if(e.code!=='ENOENT')throw e}
 if(action==='list')return pairs
 if(action==='clear'){rmSync(path,{force:true});return []}
 else if(action==='save'&&valid([from,to])){
  pairs=pairs.filter(p=>p[0]!==from)
  if(pairs.length>=64)throw Error('Vocabulary full')
  pairs.push([from,to])
 }else throw Error('Invalid word pair')
 mkdirSync(dirname(path),{recursive:true})
 const tmp=path+'.'+randomUUID()
 try{
  writeFileSync(tmp,JSON.stringify(pairs),{flag:'wx',mode:0o600})
  renameSync(tmp,path)
 }finally{rmSync(tmp,{force:true})}
 return pairs
}
