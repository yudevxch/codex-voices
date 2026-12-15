// Read source files locally. See docs/speech.md for revisions and credits.
import fs from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { pack } from './pack.mjs'
import { normalize } from '../plugins/voices/lib/normalize.mjs'

const [, , source, output, scratch] = process.argv
if (!scratch || fs.existsSync(output))
  throw Error('Usage: node tools/speech-data.mjs source-dir new-output-dir new-scratch-dir')

fs.mkdirSync(scratch)
fs.mkdirSync(output)
fs.mkdirSync(join(output,'licenses'))
const sources={}, counts={}, hashes={}, langs=new Set()
function read(file) {
  const b=fs.readFileSync(join(source,file))
  hashes[file]=createHash('sha256').update(b).digest('hex')
  return b.toString('utf8').replace(/\r/g,'')
}
function license(code,body) {
  fs.writeFileSync(join(output,'licenses',code+'.txt'),body.trim().split('\n').map(l=>l.replaceAll('\t','    ').trimEnd()).join('\n')+'\n')
}
function flush(lang,rows) {
  langs.add(lang)
  fs.appendFileSync(join(scratch,lang+'-0'),rows.join('\n')+'\n')
}
function add(rows,term,code,senses=[],pronunciations=[],family='speech',meta=null) {
  if (!term?.trim()) return
  rows.push(JSON.stringify([term,code,senses,pronunciations,family,meta]))
  counts[code]=(counts[code]||0)+1
}

license('ipa-dict',read('ipa.LICENSE'))
license('cmudict',read('cmu.LICENSE'))
license('openrussian',read('LICENSE'))
const ipaRev='972cd67dd5f96bc5660e28070cde26e3928abcd7'
const datasets='ar de en_US es_ES es_MX fr_FR fr_QC ja ko ma nb nl sv sw vi_C vi_N vi_S cmu'.split(' ')
for (const code of datasets) {
  const lang=code==='cmu'?'en':code==='ma'?'ms':code.split('_')[0]
  const cmu=code==='cmu'
  const file=cmu?'cmu.cmudict.dict':code+'.txt'
  sources[code]=cmu?'https://github.com/cmusphinx/cmudict/tree/74790861f652b15e4ac49015a90074ad62a27690':
    'https://github.com/open-dict-data/ipa-dict/blob/'+ipaRev+'/data/'+file
  const forms=new Map()
  for (const line of read(file).split('\n')) {
    if (!line.trim()) continue
    const [word,p]=cmu?line.split(' #')[0].replace(/\(\d+\) /,' ').split(/ (.*)/):line.split('\t')
    if (!word || !p) continue
    if (!forms.has(word)) forms.set(word,new Set())
    for (const phone of p.split(/,\s+(?=\/)/)) if (phone.trim()) forms.get(word).add(phone.trim())
  }
  const rows=[], reverse=new Map()
  for (const [term,values] of forms) {
    add(rows,term,code,[],[...values])
    for (const phone of values) {
      if (!reverse.has(phone)) reverse.set(phone,new Set())
      reverse.get(phone).add(normalize(term,lang))
    }
  }
  // Store only distinct homophones. Keep IPA and ARPABET case intact.
  for (const [phone,set] of reverse) if (set.size>1) {
    for (const term of set) add(rows,term,code+'-peers',[],[],'peers',{phone,words:[...set].filter(w=>w!==term)})
  }
  console.log(code,forms.size)
  flush(lang,rows)
}

sources.openrussian='https://github.com/Badestrand/russian-dictionary/tree/50e210c4803237779cb562bc1abcea529066031c'
for (const [file,start] of [['nouns',10],['adjectives',4],['verbs',6],['others',4]]) {
  const rows=[]
  for (const line of read(file+'.csv').split('\n').slice(1)) {
    const cols=line.split('\t')
    const [lemma,marked,en,de]=cols
    if (!lemma || !marked) continue
    const distinct=new Set()
    for (const item of [marked,...cols.slice(start)]) for (const form of item.split(/,\s*/)) {
      if (!/^[а-яёА-ЯЁ '-]+$/u.test(form) || !/[а-яё]/iu.test(form)) continue
      const stressed=form.replaceAll("'",'\u0301').trim()
      if (distinct.has(stressed)) continue
      distinct.add(stressed)
      add(rows,stressed.replaceAll('\u0301',''),'openrussian',[],[stressed],'stress',{lemma,en,de})
    }
  }
  flush('ru',rows)
}

const synsets=new Map()
sources.princeton='https://wordnet.princeton.edu/'
for (const suffix of ['noun','verb','adj','adv']) {
  const rows=[], lines=read('dict/data.'+suffix).split('\n')
  if (suffix==='noun') license('princeton',lines.slice(0,29).map(l=>l.replace(/^\s*\d+ /,'')).join('\n'))
  for (const line of lines) {
    if (!/^\d{8} /.test(line)) continue
    const [part,gloss]=line.split(' | ')
    if (!gloss) continue
    const fields=part.split(' ')
    const key=fields[0]+'-'+(fields[2]==='s'?'a':fields[2])
    const words=[]
    for (let i=0;i<parseInt(fields[3],16);i++) words.push(fields[4+2*i].replaceAll('_',' ').replace(/\((a|p|ip)\)$/,''))
    const definition=gloss.split('; "')[0].trim()
    synsets.set(key,[definition,words])
    for (const term of words) add(rows,term,'princeton',[[[definition],[]]],[],'wordnet',{key,words})
  }
  flush('en',rows)
}
const omw='https://omwn.org/omw1.html'
for (const entry of (
  'arb:arb:ar bul:bul:bg cow:cmn:zh dan:dan:da ell:ell:el fin:fin:fi heb:heb:he hrv:hrv:sh '+
  'ita:ita:it jpn:jpn:ja mcr:cat:ca mcr:eus:eu mcr:glg:gl mcr:spa:es msa:ind:id msa:zsm:ms '+
  'nld:nld:nl nor:nob:nb nor:nno:nn pol:pol:pl por:por:pt ron:ron:ro slk:lit:lt slk:slk:sk '+
  'slv:slv:sl swe:swe:sv tha:tha:th').split(' ')) {
  const [dir,id,lang]=entry.split(':'), code='omw-'+id
  const prefix='omw-1.4/'+dir+'/'
  const lines=read(prefix+'wn-data-'+id+'.tab').split('\n')
  const rows=[]
  sources[code]=omw
  license('omw-'+dir,lines[0]+'\n'+read(prefix+'LICENSE'))
  const definitions=new Map()
  for (const line of lines) {
    const [key,field,,value]=line.split('\t')
    if (value && (field===id+':def'||field==='def') && !definitions.has(key)) definitions.set(key,value)
  }
  for (const line of lines) {
    const [key,field,word]=line.split('\t')
    if (!word || (field!==id+':lemma' && field!=='lemma')) continue
    const syn=synsets.get(key)
    if (!syn) continue
    const [definition,words]=syn
    add(rows,word.replaceAll('_',' '),code,[[[definition],[]]],[],'wordnet',{key,words,local:definitions.get(key)})
  }
  if (!rows.length) throw Error(code+' has no entries')
  flush(lang,rows)
}

for (const [id,lang,pattern] of [
  [50354,'fr',/^([\p{Lu} ’'-]{2,50}), (.+)/u],
  [42108,'en',/^~([^~]{2,55})~[, ]+(.+)/],
  [47018,'en',/^([A-Z ’'-]{2,50}), (.+)/],
  ...[78263,77292,74870,79663].map(id=>[id,'en',/^([A-Z][\p{L} ’'-]{1,55}), ((?:subs\.|verb|adj\.|adv\.|intj\.|phr\.).{0,85}?—.+)/u])
]) {
  const rows=[], code='pg-'+id
  sources[code]='https://www.gutenberg.org/ebooks/'+id
  const text=read(id+'.txt').split(/\*\*\* START OF [^\n]+\*\*\*/)[1].split('*** END OF')[0]
  for (const p of text.split(/\n{2,}/)) {
    if (/^\s/.test(p)) continue
    const match=p.replace(/\s+/g,' ').match(pattern)
    if (match) add(rows,match[1].trim(),code,[[[match[2].replace(/[_~]/g,'')],['historical']]],[],'historical')
  }
  if (!rows.length) throw Error('No rows for '+id)
  flush(lang,rows)
}
const languages={}
for (const lang of [...langs].sort()) {
  languages[lang]=pack(lang,scratch,1,output)
  console.log(lang,languages[lang]?.records)
}
fs.writeFileSync(join(output,'index.json'),JSON.stringify({sources,hashes,counts,languages},null,2)+'\n')
