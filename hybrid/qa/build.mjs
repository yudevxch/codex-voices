// Package only the Git snapshot. Local settings, models and working files stay out.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,createReadStream,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,basename} from 'node:path'

const cwd=fileURLToPath(new URL('../../',import.meta.url))
const [output,revision='HEAD']=process.argv.slice(2)
if(!output?.endsWith('.zip')||!/^([0-9a-f]{40}|HEAD)$/u.test(revision))
 throw Error('Run node hybrid/qa/build.mjs OUTPUT.zip [full commit SHA]')
const dest=resolve(output)
if(existsSync(dest)||existsSync(dest+'.sha256'))throw Error('Use an unused output path')
const git=(...args)=>execFileSync('git',['-c','core.autocrlf=false','-c','core.eol=lf',...args],{cwd,encoding:'utf8',windowsHide:true})
const commit=git('rev-parse','--verify',revision+'^{commit}').trim()
const release=JSON.parse(git('show',commit+':plugins/voices/plugin.json'))
if(!release.version||!git('ls-tree',commit,'plugins/voices/dictation/panel.html'))
 throw Error('Expected the unified Voices plugin')
git('archive','--format=zip','-0','--prefix=Voices/','--output='+dest,commit)
const hash=createHash('sha256')
for await (const data of createReadStream(dest))hash.update(data)
const sha256=hash.digest('hex')
writeFileSync(dest+'.sha256',sha256+'  '+basename(dest)+'\n',{flag:'wx'})
console.log(JSON.stringify({version:release.version,commit,sha256,output:dest}))
