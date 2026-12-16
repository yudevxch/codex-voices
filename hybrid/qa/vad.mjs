// Compare the optional Silero filter with the same unfiltered b5907 CLI.
// Aggregate edit counts over each whole file, not per utterance.
import {spawnSync} from 'node:child_process'
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [fixtures,exe,model,vad]=process.argv.slice(2)
const norm=s=>s.toLowerCase().replace(/ё/g,'е').match(/[\p{L}\d]+/gu)||[]
function distance(a,b){
 let prev=Array.from({length:b.length+1},(_,i)=>i)
 for(const x of a){
  const next=[prev[0]+1]
  for(let j=0;j<b.length;j++)next.push(Math.min(next[j]+1,prev[j+1]+1,prev[j]+(x!==b[j])))
  prev=next
 }
 return prev.at(-1)
}
for(const f of ['manifest','holdout'])for(const row of JSON.parse(read(join(fixtures,f+'.json'))).files){
 const input=read(join(fixtures,row.file))
 assert.equal(createHash('sha256').update(input).digest('hex'),row.sha256)
 const ref=norm(row.segments.map(x=>x.text).join(' '))
 for(const use of [false,true]){
  const t=Date.now()
  const run=spawnSync(exe,['-m',model,'-f','-','-l','ru','-t','6','-np','-ojf','-of','-',...(use?['--vad','-vm',vad,'-vsd','700']:[])],{input,encoding:'utf8',timeout:120000,windowsHide:true})
  assert.equal(run.status,0,run.stderr?.slice(-250))
  const tokens=norm(JSON.parse(run.stdout).transcription.map(t=>t.text).join(' '))
  console.log(row.file,!!use,Date.now()-t,distance(ref,tokens),tokens.filter(w=>w==='не').length,tokens.filter(w=>w==='сайт').length)
 }
}
