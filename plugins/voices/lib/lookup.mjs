import fs from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { normalize } from './normalize.mjs'

const root = dirname(fileURLToPath(new URL('../voices.mjs', import.meta.url)))
const catalog = {
  webster: 29765, grose: 5402, calderon: 20738,
  'heath-fr': 74672, 'heath-en': 74672, stromer: 58782
}
const packs = new Map()
const indexes = new Map()
let varieties={}, sources={}
for (const name of ['dictionaries', 'editions', 'books', 'private-books', 'varieties', 'speech']) {
  const dir = join(root, name)
  if (fs.existsSync(join(dir,'index.json'))) {
    const index=JSON.parse(fs.readFileSync(join(dir,'index.json')))
    packs.set(dir, index.languages)
    if (name==='speech') sources=index.sources
    if (index.varieties) varieties=index.varieties
  }
}
export const languages = [...new Set([...packs.values()].flatMap(p=>Object.keys(p)))].sort()

function rows(dir, lang, key) {
  const file = join(dir, lang+'.json')
  if (!indexes.has(file)) indexes.set(file, JSON.parse(fs.readFileSync(file)))
  const blocks = indexes.get(file)
  let a = 0, b = blocks.length
  while (a < b) {
    const mid = (a+b) >>> 1
    if (blocks[mid][0] <= key) a = mid+1
    else b = mid
  }
  if (!a) return []
  const [, part, offset, length] = blocks[a-1]
  const fd = fs.openSync(join(dir, lang+'-'+part+'.gz'), 'r')
  const buf = Buffer.alloc(length)
  try {
    let n=0
    while (n < length) {
      const read = fs.readSync(fd,buf,n,length-n,offset+n)
      if (!read) throw Error('Truncated pack for '+lang)
      n += read
    }
  } finally { fs.closeSync(fd) }
  return gunzipSync(buf).toString('utf8').trimEnd().split('\n').map(l=>JSON.parse(l))
    .filter(([word])=>normalize(word,lang) === key)
}

export function lookup(word, lang, {full=false}={}) {
  if (!languages.includes(lang)) throw Error('Choose a supported --lang for dictionary lookup')
  const key = normalize(word, lang).replace(/(?<=[а-яё])\u0301/gu,'')
  const entries = [], attestations=[], pronunciations=[], homophones=[], concepts=[]
  for (const [dir, data] of packs) {
    if (!Object.hasOwn(data,lang)) continue
    for (const [term, pos, senses, ipa, ed='en',origin] of rows(dir, lang, key)) {
      if (ed==='speech' || ed==='stress') {
        const alphabet = ed==='stress'?'stress':pos==='cmu'?'ARPABET':'IPA'
        pronunciations.push({term,variant:pos,alphabet,values:ipa,source:sources[pos],...origin})
      } else if (ed==='peers') {
        const variant=pos.replace(/-peers$/,'')
        homophones.push({variant,source:sources[variant],phone:origin.phone,words:origin.words})
      } else if (ed==='wordnet') {
        concepts.push({term,lexicon:pos,source:sources[pos],english:senses[0][0][0],...origin})
      } else if (ed==='historical') {
        const definition=senses[0][0][0]
        entries.push({term,book:pos,historical:true,source:sources[pos],
          definition:full||definition.length<=640?definition:definition.slice(0,640)+'…'})
      } else if (ed==='private') {
        const [[[definition],[region,period]]]=senses
        entries.push({term,source:origin,definition,region,period,personal:true})
      } else if (ed==='panlex') {
        attestations.push({term,code:pos,variety:varieties[pos].name,source:'https://vocab.panlex.org/'+pos})
      } else if (Object.hasOwn(catalog,pos) || pos === 'dal') {
        const definition = senses[0][0][0]
        entries.push({term, book:pos, historical:true,
          source:pos === 'dal' ? 'local Dal transcription' : 'https://www.gutenberg.org/ebooks/'+catalog[pos],
          definition:full || definition.length <= 640 ? definition : definition.slice(0,640)+'…'})
      } else {
        const article = encodeURIComponent(term.replaceAll(' ','_'))
        entries.push({term, pos, edition:ed, ipa,
          source:'https://'+ed+'.wiktionary.org/wiki/'+article,
          senses:senses.map(([glosses,tags])=>({glosses,tags}))})
      }
    }
  }
  const rank = item => (item.term===word ? 0 : 4)+(item.edition===lang ? 0 : item.book ? 2 : 1)
  entries.sort((a,b)=>rank(a)-rank(b))
  return {word,lang,entries,attestations,pronunciations,homophones,concepts,attribution:'Adapted from Wiktionary contributors, CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/ . PanLex vocabulary under CC0. Speech and concept data have separate licenses in speech/licenses. Historical books credited separately.'}
}
