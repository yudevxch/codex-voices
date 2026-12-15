export function normalize(text, lang) {
  const clean = text.normalize('NFKC').replace(/[’‘]/gu, "'").replace(/\s+/gu, ' ').trim()
  return lang === 'tr' || lang === 'az' ? clean.toLocaleLowerCase(lang) : clean.toLowerCase()
}
