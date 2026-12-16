// Pure functions shared by the panel (injected at resource load) and the text hook.
export function personalRules(){
 const kinds={term:'своё значение',quality:'просьба о качестве',soft:'мягкая просьба',emphasis:'усиление',positive:'одобрение',correction:'поправка',joke:'возможная шутка'}
 const norm=s=>s.normalize('NFC').trim().toLowerCase().replace(/\s+/gu,' ')
 const marker=/[\p{L}\p{N}\p{M}_\u200c\u200d]/u
 function match(text,terms){
  if(!terms.length||text.length>8000)return []
  // Ambiguous quotation delimiters or illustrative language disable suggestions.
  const body=text.replace(/\x60{3}[\s\S]*?\x60{3}|\x60[^\x60]*\x60|https?:\/\/\S+|«[^»]*»|“[^”]*”|「[^」]*」|"[^"]*"|(?:^|\s)'[^'\n]+'(?=\s|$|[.,?!])/gu,' \0 ')
  if(/["«»“”„「」\x60]|(?:^|\s)'|'(?:$|\s)|(?:^|[^\p{L}])(?:пример(?:а|ы|ом)?|например|цитирую|для наглядности|сказал[аи]?|написал[аи]?|приклад|наприклад|сказав|сказала|example|for instance|said|quoted?)(?!\p{L})/iu.test(body))return []
  const s=norm(body),hits=[]
  for(const entry of terms){
   const key=norm(entry.key)
   if(!key)continue
   let i=-1
   while((i=s.indexOf(key,i+1))>=0){
    const j=i+key.length
    if(marker.test(s[i-1]||'')||marker.test(s[j]||''))continue
    if(entry.kind!=='term'&&/(?:^|[^\p{L}])(?:не|ні|нет|без|нельзя|no|not|never|don't|do not)\s+$/u.test(s.slice(0,i)))continue
    hits.push({i,j,entry});break
   }
  }
  hits.sort((a,b)=>a.i-b.i||b.j-a.j)
  const keep=[]
  for(const h of hits){
   if(hits.some(g=>g.i===h.i&&g.j===h.j&&(g.entry.meaning!==h.entry.meaning||g.entry.kind!==h.entry.kind)))continue
   if(keep.some(g=>g.j>h.i))continue
   keep.push(h)
   if(keep.length===4)break
  }
  return keep.map(h=>h.entry)
 }
 function measure(text,parts=[]){
  const words=text.match(/[\p{L}\p{N}]+/gu)||[]
  const writing={words:Math.min(words.length,1000),emph:+/[!！]{1,}/u.test(text),ask:+/[?？]/u.test(text)}
  const good=parts.filter(p=>!p.unclear&&p.hz>=55&&p.hz<=480&&Number.isFinite(p.db)&&p.db>=-80&&p.db<=0&&['rising','falling','level'].includes(p.contour))
  if(!good.length)return {writing,voice:null}
  const median=values=>{
   if(!values.length)return null
   const sorted=values.sort((a,b)=>a-b)
   return Math.round(sorted[Math.floor(sorted.length/2)])
  }
  const voice={
   hz:median(good.map(p=>p.hz)),db:median(good.map(p=>p.db)),
   rate:median(good.map(p=>p.rate).filter(n=>Number.isFinite(n)&&n>=30&&n<=500)),
   pause:median(good.map(p=>p.pauseBeforeMs).filter(n=>Number.isFinite(n)&&n>0&&n<=12000)),
   rise:good.filter(p=>p.contour==='rising').length/good.length,
   fall:good.filter(p=>p.contour==='falling').length/good.length
  }
  return {writing,voice}
 }
 function contrast(profile,sample){
  const {voice:b,writing:w}=profile,v=sample.voice,t=sample.writing
  const clues=[]
  if(v&&b.n>=3){
   const change=12*Math.log2(v.hz/b.hz)
   if(Math.abs(change)>=2&&Math.abs(change)<=10)clues.push(change>0?'выше':'ниже')
   if(Math.abs(v.db-b.db)>=5)clues.push(v.db>b.db?'громче':'тише')
   if(v.rate&&b.rateN>=3&&Math.abs(v.rate/b.rate-1)>=.25)clues.push(v.rate>b.rate?'быстрее':'медленнее')
   if(clues.length&&Math.abs(v.rise-b.rise)>.65)clues.push(v.rise>b.rise?'чаще с повышением в конце':'реже с повышением в конце')
  }
  const voice=clues.length>=2?'По сравнению с обычной подачей прозвучало '+clues.join(', ')+'. Причина неизвестна.':''
  const writing=w.n>=3&&t.emph&&w.emph>=.6?'Восклицания для вас привычны. Сами по себе они не означают недовольство.':''
  return {voice,writing}
 }
 return {kinds,norm,match,measure,contrast}
}
