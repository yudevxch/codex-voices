// Personal dictionaries remain separate from redistributable data.
import fs from 'node:fs'
import { join } from 'node:path'
import { pack } from './pack.mjs'
import { languages } from '../plugins/voices/lib/lookup.mjs'

const [, , source, output, scratch] = process.argv
if (!scratch || fs.existsSync(output))
  throw Error('Usage: node tools/import.mjs lexicon.tsv new-output-dir new-scratch-dir')
const lines=fs.readFileSync(source,'utf8').replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/)
if (lines.shift()!=='lang\tterm\tgloss\tregion\tperiod\tsource') throw Error('Wrong TSV header')
const groups=new Map()
for (const [i,line] of lines.entries()) {
  const fields=line.split('\t').map(s=>s.trim())
  const [lang,term,gloss,region,period,source]=fields
  if (fields.length!==6 || !fields.every(Boolean) || !languages.includes(lang)) throw Error('Check line '+(i+2))
  if (!groups.has(lang)) groups.set(lang,[])
  groups.get(lang).push(JSON.stringify([term,'local',[[[gloss],[region,period]]],[],'private',source]))
}
if (!groups.size) throw Error('No entries')
fs.mkdirSync(scratch)
fs.mkdirSync(output)
const index={}
for (const [lang,rows] of groups) {
  fs.writeFileSync(join(scratch,lang+'-0'),rows.join('\n')+'\n')
  index[lang]=pack(lang,scratch,1,output)
}
fs.writeFileSync(join(output,'index.json'),JSON.stringify({languages:index},null,2)+'\n')
