// Build the compact dictionaries offline from an English-edition Wiktextract JSONL.gz.
import fs from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createGunzip } from 'node:zlib'
import { createHash } from 'node:crypto'
import { isMainThread, Worker, parentPort, workerData } from 'node:worker_threads'
import { once } from 'node:events'
import { pack } from './pack.mjs'

const languages = new Set((
  'en ru uk pl tr de nl es pt fr it ar fa he zh ja ko hi bn id vi th ' +
  'sv no nb nn da fi el ro hu cs sk bg sr hr sh sl lt lv et ca eu gl ' +
  'ur mr gu pa te ta ml kn ne ms tl sw af am az hy ka kk uz my km yue'
).split(' '))
const target = join(dirname(fileURLToPath(import.meta.url)), '../plugins/voices/dictionaries')
const chunkBytes = 8 * 1024 * 1024

function project(record) {
  const { word, pos, senses, sounds, lang_code: lang } = record
  if (!languages.has(lang) || !word) return
  const meanings = (senses || []).map(s => [s.glosses || [], s.tags || []])
  const ipa = [...new Set((sounds || []).map(s => s.ipa).filter(Boolean))]
  return [lang, JSON.stringify([word, pos, meanings, ipa])]
}

// Each worker owns a separate spool. Sorting the projected records makes output
// independent of scheduling. Do not copy examples, quotations or audio.
function extract() {
  const { dir, id } = workerData
  parentPort.on('message', buffer => {
    const groups = new Map()
    const lines = Buffer.from(buffer).toString('utf8').split('\n')
    for (const line of lines) {
      if (!line) continue
      const result = project(JSON.parse(line))
      if (!result) continue
      const [lang, row] = result
      if (!groups.has(lang)) groups.set(lang, [])
      groups.get(lang).push(row)
    }
    for (const [lang, rows] of groups) {
      fs.appendFileSync(join(dir, lang + '-' + id), rows.join('\n') + '\n')
    }
    parentPort.postMessage(true)
  })
}

async function unpack(input, dir, count) {
  const workers = Array.from({ length: count }, (_, id) =>
    new Worker(new URL(import.meta.url), { workerData: { dir, id } }))
  const hash = createHash('sha256')
  const stream = input === '-' ? process.stdin : fs.createReadStream(input, { highWaterMark: 512 * 1024 })
  const gzip = createGunzip({ chunkSize: 512 * 1024 })
  stream.on('data', data => hash.update(data))
  stream.on('error', e => gzip.destroy(e))
  const pending = new Map()
  let parts = [], size = 0, batches = 0
  async function submit(data) {
    if (pending.size === count) await Promise.race(pending.values())
    const worker = workers.find(w => !pending.has(w))
    const ready = once(worker, 'message').then(() => pending.delete(worker))
    // Surface worker errors even if decompression is still underway.
    ready.catch(e => gzip.destroy(e))
    pending.set(worker, ready)
    worker.postMessage(data)
    if (++batches % 100 === 0) console.log(batches, 'batches')
  }
  try {
    for await (const chunk of stream.pipe(gzip)) {
      parts.push(chunk)
      size += chunk.length
      if (size < chunkBytes) continue
      const data = Buffer.concat(parts)
      const boundary = data.lastIndexOf(10) + 1
      if (!boundary) continue
      await submit(data.subarray(0, boundary))
      parts = [data.subarray(boundary)]
      size = data.length - boundary
    }
    if (size) await submit(Buffer.concat(parts))
    await Promise.all(pending.values())
    return hash.digest('hex')
  } finally {
    await Promise.all(workers.map(w => w.terminate()))
  }
}

if (!isMainThread) extract()
else {
  const [, , source, scratch, destination, n = '4'] = process.argv
  if (!scratch || !source || !Number.isInteger(+n) || +n < 1 || +n > 12)
    throw Error('Usage: node tools/build.mjs input.jsonl.gz new-scratch-dir [new-output-dir] [workers]')
  const dir = resolve(scratch)
  const output = destination ? resolve(destination) : target
  if (fs.existsSync(output)) throw Error('Use an unused output path')
  fs.mkdirSync(dir)
  const sha256 = await unpack(source, dir, +n)
  console.log('Source SHA-256', sha256)
  fs.mkdirSync(output, { recursive: true })
  const stats = {}
  for (const lang of [...languages].sort()) {
    const result = pack(lang, dir, +n, output)
    if (!result) continue
    stats[lang] = result
    console.log(lang, result.keys, result.senses)
  }
  fs.writeFileSync(join(output, 'index.json'), JSON.stringify({ sha256, languages: stats }, null, 2) + '\n')
}
