// Narrow Russian spelling variants in a request. Never infer the action
// from other lines or fill blanks. Raw recognition stays in text/marks.
export function draftSpelling(parts,lang){
 if(lang!=='ru'||parts.some(p=>/[«»"“”„\x60]/u.test(p.text)))return parts
 return parts.map(part=>{
  const {text,marks}=part
  if(part.unclear||/[?]/.test(text))return part
  const m=/^((?:ну[,\s]+)?)(зайбашь?|заебаш)(?=\s+(?:мне|нам)\s+\p{L})/iu.exec(text)
  if(!m)return part
  const from=m[1].length,to=from+m[2].length
  const word=m[2][0]==='З'?'Заебашь':'заебашь'
  const shift=word.length-m[2].length
  const draftMarks=marks.map(([a,b,k])=>[a>=to?a+shift:a,b>=to?b+shift:b,k])
  if(!draftMarks.some(([a,b])=>a===from&&b===from+word.length))
   draftMarks.unshift([from,from+word.length,'вариант написания'])
  return {...part,draftMarks,draft:text.slice(0,from)+word+text.slice(to),change:m[2]+' → '+word}
 })
}
