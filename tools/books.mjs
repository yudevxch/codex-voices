// Read unmodified UTF-8 transcriptions. Never execute SQL from a dictionary.
import fs from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { pack } from './pack.mjs'

const [, , source, output, scratch, option] = process.argv
if (!scratch || fs.existsSync(output))
  throw Error('Usage: node tools/books.mjs source-dir new-output-dir new-scratch-dir [--dal-only]')
fs.mkdirSync(scratch)
const hashes = {}
const groups = new Map()
const books = {}
function read(file) {
  const b = fs.readFileSync(join(source, file))
  hashes[file] = createHash('sha256').update(b).digest('hex')
  return b.toString('utf8').replace(/\r/g, '')
}
function book(id) {
  const text = read(id + '.txt')
  const match = text.match(/\*\*\* START OF [^\n]+\*\*\*([\s\S]+?)\*\*\* END OF /)
  if (!match) throw Error('Check edition of ' + id)
  return match[1]
}
function add(lang, name, word, body) {
  word = word.trim().normalize('NFC')
  body = body.replace(/\s+/g, ' ').trim()
  if (!word || !body || !/\p{L}/u.test(word)) return
  const row = [word, name, [[[body], ['historical']]], []]
  if (!groups.has(lang)) groups.set(lang, [])
  groups.get(lang).push(JSON.stringify(row))
  books[name] = (books[name] || 0) + 1
}
function section(text, start, end) {
  const a = text.indexOf(start)
  const b = text.indexOf(end, a + 1)
  if (a < 0 || b < 0) throw Error('Missing book delimiter ' + start)
  return text.slice(a, b)
}
function marked(text, lang, name) {
  for (const p of text.split(/\n{2,}/)) {
    const m = p.trim().match(/^=([^=\n]+)=[, ]+([\s\S]+)/)
    if (m) add(lang, name, m[1].replace(/´/g, ''), m[2].replace(/[=_]/g, ''))
  }
}
if (option === '--dal-only') {
  for (const line of read('dal.sql').split('\n')) {
    const m = line.match(/^INSERT INTO word VALUES\((?:NULL|\d+),\d+,'((?:[^']|'')*)','((?:[^']|'')*)','/)
    if (m) add('ru', 'dal', m[1].replaceAll("''", "'").replaceAll('\u0301',''), m[2].replaceAll("''", "'"))
  }
} else {
  const webster = book(29765)
  const heads = [...webster.matchAll(/(?:^|\n\n)([A-Z][A-Z '\-,;]{0,80})\n(?=\S)/g)]
  for (const [i, match] of heads.entries()) {
    const text = webster.slice(match.index + match[0].length, heads[i+1]?.index)
    for (const word of match[1].split('; ')) add('en', 'webster', word, text)
  }
  for (const p of book(5402).split('\nABBESS, or').at(-1).split(/\n{2,}/)) {
    const m = p.trim().match(/^([A-Z][A-Z ',&-]+)\.\s+([\s\S]+)/)
    if (m) add('en', 'grose', m[1], m[2])
  }
  for (const p of book(20738).split(/\n{2,}/)) {
    const m = p.trim().match(/^([A-Z][a-zA-Z '-]+), ([^\n]*\[[^\n]*\]\n[\s\S]+)/)
    if (m) add('en', 'calderon', m[1], m[2])
  }
  marked(section(book(58782), '=A=, f. A,', 'Nombres de países'), 'es', 'stromer')
  const heath = book(74672)
  marked(section(heath, 'A GENERAL FRENCH-ENGLISH DICTIONARY.', '\nVOCABULARY'), 'fr', 'heath-fr')
  marked(section(heath, 'A GENERAL ENGLISH-FRENCH DICTIONARY.', '\nVOCABULARY'), 'en', 'heath-en')
}
if (!groups.size) throw Error('No entries')
fs.mkdirSync(output)
const languages = {}
for (const [lang, rows] of groups) {
  fs.writeFileSync(join(scratch, lang+'-0'), rows.join('\n') + '\n')
  languages[lang] = pack(lang, scratch, 1, output)
}
fs.writeFileSync(join(output,'index.json'), JSON.stringify({ hashes, books, languages }, null, 2)+'\n')
console.log(books)
