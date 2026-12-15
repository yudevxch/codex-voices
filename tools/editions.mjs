// Supplement English entries with local definitions and other editions' usage notes.
import fs from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { createGunzip } from 'node:zlib'
import { pack } from './pack.mjs'

const [, , source, output, scratch] = process.argv
if (!scratch || fs.existsSync(output))
  throw Error('Usage: node tools/editions.mjs source-dir new-output-dir new-scratch-dir')
const base = JSON.parse(fs.readFileSync(new URL('../plugins/voices/dictionaries/index.json', import.meta.url)))
const editions = 'zh cs nl fr de el id it ja ko ku ms pl pt ru simple es th tr vi'.split(' ')
const usage = /^(slang|vulgar|derogatory|offensive|informal|colloquial|Internet|dialectal|regional|dated|archaic|historical|obsolete|idiomatic|figuratively|proverb|humorous|ironic|sarcastic|familiar|poetic|euphemistic)$/i
fs.mkdirSync(scratch)
const hashes = {}, counts = {}
for (const ed of editions) {
  const file = join(source, ed+'.gz')
  const hash = createHash('sha256')
  const stream = fs.createReadStream(file)
  const gzip = createGunzip({chunkSize: 524288})
  stream.on('data', b => hash.update(b))
  stream.on('error', e => gzip.destroy(e))
  const pending = new Map()
  function flush() {
    for (const [lang,rows] of pending)
      fs.appendFileSync(join(scratch, lang+'-0'), rows.join('\n')+'\n')
    pending.clear()
  }
  let rest = '', n = 0
  stream.pipe(gzip).setEncoding('utf8')
  for await (const chunk of gzip) {
    const lines = (rest+chunk).split('\n')
    rest = lines.pop()
    for (const line of lines) {
      if (!line) continue
      const r = JSON.parse(line)
      const {word, lang_code: lang, pos} = r
      if (!word || !Object.hasOwn(base.languages, lang)) continue
      const local = lang === ed || (lang === 'en' && ed === 'simple')
      const senses = []
      for (const s of r.senses || []) {
        const tags = [...new Set([...(s.tags||[]), ...(s.raw_tags||[]), ...(r.tags||[]), ...(r.raw_tags||[])])]
        if (!s.glosses?.length) continue
        if (!local && !tags.some(t=>usage.test(t)) &&
            (editions.includes(lang) || lang === 'en' || tags.includes('form-of'))) continue
        senses.push([s.glosses,tags])
      }
      if (!senses.length) continue
      const ipa = [...new Set((r.sounds||[]).map(s=>s.ipa).filter(Boolean))]
      if (!pending.has(lang)) pending.set(lang,[])
      pending.get(lang).push(JSON.stringify([word,pos,senses,ipa,ed]))
      if (++n % 25000 === 0) flush()
    }
  }
  if (rest.trim()) throw Error('Unexpected unterminated record for '+ed)
  flush()
  hashes[ed] = hash.digest('hex')
  counts[ed] = n
  console.log(ed, n)
}
fs.mkdirSync(output)
const languages = {}
for (const lang of Object.keys(base.languages)) {
  const info = pack(lang, scratch, 1, output)
  if (info) languages[lang] = info
}
fs.writeFileSync(join(output,'index.json'),JSON.stringify({hashes,counts,languages},null,2)+'\n')
