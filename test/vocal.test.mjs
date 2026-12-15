import test from 'node:test'
import assert from 'node:assert/strict'
import { vocalCues } from '../plugins/voices/lib/vocal.mjs'

const laughs = {
  ru: 'смех', uk: 'сміх', en: 'laughs', es: 'risas', pt: 'risos', fr: 'rires',
  it: 'risata', de: 'lacht', nl: 'gelach', pl: 'śmiech', tr: 'gülüyor',
  ro: 'râsete', cs: 'smích', ar: 'ضحك', fa: 'خنده', he: 'צחוק',
  zh: '笑声', ja: '笑い', ko: '웃음', hi: 'हँसी', bn: 'হাসি', id: 'tertawa',
  vi: 'tiếng cười', th: 'หัวเราะ', ms: 'ketawa'
}

test('transcript annotations across 25 language profiles', () => {
  for (const [lang, word] of Object.entries(laughs)) {
    assert.deepEqual(vocalCues('[' + word + ']', lang), ['laughter'], lang)
    assert.deepEqual(vocalCues('(' + word + ')'), ['laughter'], lang)
  }
})

test('combine independent signals without echoing or counting repeated cues', () => {
  const found = vocalCues('(laughs) [ВЗДОХ] Эмм… ну дааа? 🙄 😂 [чужой текст]', 'ru-RU')
  assert.deepEqual(found.sort(), ['hesitation','laughter','pause','question','sarcasm_possible','sigh','stretched'])
  assert.deepEqual(vocalCues('🤔😮‍💨🤣❓'), ['laughter','sigh','hesitation','question'])
  assert.deepEqual(vocalCues('【ため息】本当に？', 'ja').sort(), ['question','sigh'])
  assert.deepEqual(vocalCues('خلصنا؟', 'ar'), ['question'])
  assert.deepEqual(vocalCues('Sure /s'), ['sarcasm_possible'])
})

test('avoid interpreting literal mentions as stage directions', () => {
  assert.deepEqual(vocalCues('смех и пауза'), [])
  assert.deepEqual(vocalCues('build 555, version 1.2.3'), [])
  assert.deepEqual(vocalCues('ok!'), [])
  assert.deepEqual(vocalCues('jajaja', 'es'), ['laughter'])
  assert.deepEqual(vocalCues('jajaja', 'de'), [])
  assert.deepEqual(vocalCues('음ㅋㅋ', 'ko'), ['laughter'])
  assert.deepEqual(vocalCues('ㅋㅋㅋㅋㅋ', 'ko'), ['laughter'])
  assert.deepEqual(vocalCues('www.example.org https://example.org/?q=hahaha'), [])
  assert.deepEqual(vocalCues('Хахахахаха [пауза: 1,5 сек.] да-а-а', 'ru').sort(), ['laughter','pause','stretched'])
  assert.deepEqual(vocalCues('ummmmm (pause 2s)').sort(), ['hesitation','pause'])
})

test('malformed markers and long input stay bounded with cues near the end', () => {
  const text = '['.repeat(80_000) + 'hello '.repeat(50_000) + '[sighs]'
  assert.deepEqual(vocalCues(text), ['sigh'])
})
