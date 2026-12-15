import fs from 'node:fs'
import { profiles } from '../plugins/voices/lib/interpret.mjs'
const plugin=new URL('../plugins/voices/',import.meta.url)
const load=path=>fs.readFileSync(new URL(path,plugin),'utf8')
const json=path=>JSON.parse(load(path))
const [base,extra,books,pan,speech]=['dictionaries','editions','books','varieties','speech'].map(p=>json(p+'/index.json'))
const result=[
  '# Coverage by language','',
  'Counts describe this snapshot. Senses overlap across editions. A normalized key can be a phrase or inflected form. PanLex rows are attestations with no definition. Books count automatically parsed entries, including homonyms. The speech column counts pronunciation, homophone, stress, historical and WordNet rows together. A zero indicates no bundled data in that layer.','',
  '| Code | Language | English edition senses | Other editions’ senses | Book entries | PanLex rows | Conversation entries | Forms | Tone cues | Regional entries | Speech pack |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|'
]
const total=Array(9).fill(0)
const names=new Intl.DisplayNames('en',{type:'language'})
for (const [lang,info] of Object.entries(base.languages)) {
  const tsv=type=>profiles.includes(lang)?load(type+'/'+lang+'.tsv').trim().split(/\r?\n/).slice(1):[]
  const data=tsv('data'), regions=tsv('regions')
  const counts=[info.senses,extra.languages[lang]?.senses||0,books.languages[lang]?.records||0,pan.languages[lang]?.records||0,data.length,
    data.reduce((n,r)=>n+r.split('\t')[0].split('|').length,0),
    profiles.includes(lang)?Object.values(json('tone/'+lang+'.json')).flat().length:0,regions.length,speech.languages[lang]?.records||0]
  for (const [i,n] of counts.entries()) total[i]+=n
  result.push('| '+[lang,lang==='sh'?'Serbo-Croatian':names.of(lang),...counts].join(' | ')+' |')
}
result.push('| | **Total** | '+total.join(' | ')+' |','',
  '## Historical dictionaries','',
  ...Object.entries(books.books).map(([name,n])=>'- '+name+' · '+n+' entries'),'',
  '## Additional Wiktionary editions','',
  'These counts use lexical records. Each record can have several senses. The filter is described in [Sources](../plugins/voices/NOTICE.md).','',
  ...Object.entries(extra.counts).map(([ed,n])=>'- '+ed+' · '+n+' records'),'')
fs.writeFileSync(new URL('../docs/coverage.md',import.meta.url),result.join('\n'))
console.log(total, Object.keys(pan.varieties).length, 'PanLex varieties')
