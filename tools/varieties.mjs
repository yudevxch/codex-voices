// PanLex supplies spellings and variety names. These are attestations only.
import fs from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline'
import { pack } from './pack.mjs'

const [, , source, output, scratch] = process.argv
if (!scratch || fs.existsSync(output))
  throw Error('Usage: node tools/varieties.mjs panlex.csv new-output-dir new-scratch-dir')

const iso = new Map((
  'afr:af amh:am ara:ar arb:ar aze:az azj:az bul:bg ben:bn cat:ca ces:cs dan:da deu:de ell:el '+
  'eng:en spa:es est:et ekk:et eus:eu fas:fa pes:fa fin:fi fra:fr glg:gl guj:gu heb:he hin:hi hun:hu '+
  'hye:hy ind:id ita:it jpn:ja kat:ka kaz:kk khm:km kan:kn kor:ko lit:lt lav:lv lvs:lv mal:ml mar:mr '+
  'msa:ms zsm:ms mya:my nob:nb nep:ne npi:ne nld:nl nno:nn nor:no pan:pa pol:pl por:pt ron:ro '+
  'rus:ru hbs:sh bos:sh hrv:sh srp:sh slk:sk slv:sl swe:sv swa:sw swh:sw tam:ta tel:te tha:th '+
  'tgl:tl tur:tr ukr:uk urd:ur uzb:uz uzn:uz vie:vi yue:yue zho:zh cmn:zh'
).split(' ').map(item=>item.split(':')))

function parse(line) {
  if (!line.includes('"')) return line.split(';')
  const result=[]
  let quoted=false, value=''
  for (let i=0;i<line.length;i++) {
    if (line[i]==='"') {
      if (quoted && line[i+1]==='"') {value+='"'; i++}
      else quoted=!quoted
    } else if (line[i]===';' && !quoted) {result.push(value); value=''}
    else value+=line[i]
  }
  if (!quoted) return [...result,value]
}

fs.mkdirSync(scratch)
const varieties={}, pending=new Map(), hash=createHash('sha256')
const input=fs.createReadStream(source)
input.on('data', b=>hash.update(b))
const lines=createInterface({input,crlfDelay:Infinity})
function flush() {
  for (const [lang,rows] of pending)
    fs.appendFileSync(join(scratch,lang+'-0'),rows.join('\n')+'\n')
  pending.clear()
}
let partial='', count=0, skipped=0, processed=0
for await (const line of lines) {
  const full=partial+line
  const fields=parse(full)
  if (!fields) {partial=full+'\n';continue}
  partial=''
  if (fields[0]==='vocab' && fields[1]==='639-3') continue
  processed++
  const [word,id,,code,name]=fields
  const lang=iso.get(id)
  if (!lang) continue
  if (fields.length!==5 || !word.trim() || !/^[a-z]{3}-[0-9]+$/.test(code)) {skipped++;continue}
  if (!varieties[code]) varieties[code]={name,lang,records:0}
  varieties[code].records++
  if (!pending.has(lang)) pending.set(lang,[])
  pending.get(lang).push(JSON.stringify([word,code,[],[],'panlex']))
  if (++count%50000===0) flush()
}
if (partial) throw Error('Incomplete CSV')
flush()
console.log({processed,count,skipped,variants:Object.keys(varieties).length})
fs.mkdirSync(output)
const languages={}
for (const lang of new Set(iso.values())) {
  const info=pack(lang,scratch,1,output)
  if (info) languages[lang]=info
}
fs.writeFileSync(join(output,'index.json'),JSON.stringify({
  sha256:hash.digest('hex'),processed,skipped,varieties,languages
},null,2)+'\n')
