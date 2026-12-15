import fs from 'node:fs'
import { join } from 'node:path'

import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'


import { normalize } from '../plugins/voices/lib/normalize.mjs'

export function pack(lang, dir, count, output) {
  const rows = []
  let senses = 0, marked = 0, pronunciations = 0
  for (let id = 0; id < count; id++) {
    const file = join(dir, lang + '-' + id)
    if (!fs.existsSync(file)) continue
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line) continue
      const [word, , meanings, ipa] = JSON.parse(line)
      senses += meanings.length
      pronunciations += ipa.length
      for (const [, tags] of meanings) {
        if (tags.some(t => ['slang', 'vulgar', 'offensive', 'informal', 'colloquial', 'Internet'].includes(t))) marked++
      }
      rows.push(normalize(word, lang) + '\x00' + line)
    }
  }
  if (!rows.length) return
  rows.sort()
  const blocks = []
  let keys = 0, previous, offset = 0, file = 0
  const hash = createHash('sha256')
  let block = [], first
  function flush() {
    const gz = gzipSync(block.join('\n') + '\n', { level: 7 })
    if (offset + gz.length > 48 * 1024 * 1024) { file++; offset = 0 }
    const filename = join(output, lang + '-' + file + '.gz')
    fs.writeFileSync(filename, gz, { flag: offset ? 'a' : 'wx' })
    hash.update(gz)
    blocks.push([first, file, offset, gz.length])
    offset += gz.length
    block = []
  }
  for (const item of rows) {
    const sep = item.indexOf('\x00')
    const key = item.slice(0, sep)
    if (previous !== key) {
      if (block.length >= 512) flush()
      previous = key
      keys++
    }
    if (!block.length) first = key
    block.push(item.slice(sep + 1))
  }
  flush()
  fs.writeFileSync(join(output, lang + '.json'), JSON.stringify(blocks) + '\n')
  return { keys, records: rows.length, senses, marked, pronunciations, sha256: hash.digest('hex') }
}
