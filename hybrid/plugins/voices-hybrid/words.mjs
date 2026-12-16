// Offsets are UTF-16 indices, shared by JS slice and Windows TextBox.Select.
// Fail closed to segment review when a weak token has no single lexical owner.
export function weakWords(text,tokens){
  const joined=tokens.map(t=>t.text).join('')
  if(joined.trim()!==text||text.includes('\uFFFD'))return
  const words=[...text.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}_]*(?:[-'’ʼ‑‐][\p{L}\p{N}][\p{L}\p{M}\p{N}_]*)*/gu)]
  let pos=joined.trimStart().length-joined.length,index=0
  const ranges=[]
  for(const token of tokens){
    const from=pos+token.text.length-token.text.trimStart().length
    const to=pos+token.text.trimEnd().length
    pos+=token.text.length
    if(token.p>=0.35||!/[\p{L}\p{M}\p{N}]/u.test(token.text))continue
    if(from>=to)return
    while(index<words.length&&words[index].index+words[index][0].length<=from)index++
    const word=words[index]
    if(!word||from<word.index||to>word.index+word[0].length)return
    // A regex match next to a join control can be only half of a word.
    if(/[\u200c\u200d]/u.test((text[word.index-1]||'')+(text[word.index+word[0].length]||'')))return
    // Scripts without spaces need language-specific segmentation.
    if(/[\p{Script=Han}\p{Script=Thai}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word[0]))return
    if(ranges.at(-1)?.[0]!==word.index)ranges.push([word.index,word.index+word[0].length])
  }
  return ranges.length?ranges:undefined
}
