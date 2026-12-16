// First line is a numeric index, never a transcript or a probability.
// Kind 0 = ordinary, 1 = existing review, 2 = unknown, 3 = weak token, 4 = aligned word.
export function pack(result){
 const parts=result.utterances||[result],rows=[]
 let offset=0
 const lines=parts.map(u=>{
  const text=u.transcript||'', start=u.startMs??0
  const segs=u.recognition?.segments||[]
  let last=0,time=0
  const spans=[]
  for(const s of segs){
   const from=segs.length===1?0:s.from,to=segs.length===1?text.length:s.to
   if(![from,to,start,s.startMs,s.endMs,s.weakTokens].every(Number.isInteger) ||
     typeof s.review!=='boolean'||s.weakTokens<0||start<0||from!==last||to<=from||to>text.length||
     s.startMs<time||s.endMs<=s.startMs||start+s.endMs>31000)break
   const words=s.weakTokens && Array.isArray(s.words) && s.words.length && s.words.every(
    w=>Array.isArray(w)&&w.length===2&&w.every(Number.isInteger)&&w[0]>=0&&w[1]>w[0]&&w[1]<=to-from)
   spans.push(words?s.words.map(([a,b])=>[offset+from+a,b-a,start+s.startMs,start+s.endMs,4]):
    [[offset+from,to-from,start+s.startMs,start+s.endMs,s.scored===false?2:s.review?1:s.weakTokens?3:0]])
   last=to+1
   time=s.endMs
  }
  if(text.length){
   if(spans.length===segs.length&&last===text.length+1)rows.push(...spans.flat())
   else rows.push([offset,text.length,0,0,2])
  }
  offset+=text.length+2
  return text
 })
 return rows.map(a=>a.join(',')).join(';')+'\n'+lines.join('\r\n')
}
