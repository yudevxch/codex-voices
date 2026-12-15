import { normalize } from './normalize.mjs'

// Only the first five columns require stage directions. A question mark,
// stretched spelling or emoji is evidence about the text, never measured pitch.
const labels = ['laughter', 'sigh', 'pause', 'hesitation', 'sarcasm_possible', 'laughter', 'hesitation']
const rows = {
  ru: 'смех|смеётся|смеется|смешок|смех в зале|смеются;вздох|вздыхает|тяжёлый вздох|тяжелый вздох;пауза|молчание|долгая пауза;заминка|запинается|замялся|замялась;сарказм|ирония|саркастично;ахаха|хаха|хахаха|хехе;эм|эээ|эмм|хмм|ээ|ммм',
  uk: 'сміх|сміється;зітхання|зітхає;пауза|мовчання;вагання;сарказм|іронія;ахаха|хаха;еее|емм|хмм',
  en: 'laughs|laugh|laughter|laughing|chuckles|giggles;sigh|sighs|sighing;pause|pauses|silence|long pause;hesitates|hesitation;sarcasm|sarcastic|sarcastically;haha|hahaha|hehe|lol|lmao;uh|uhh|um|umm|erm|hmm|hmmm',
  es: 'risas|risa|se ríe;suspiro|suspira;pausa|silencio;duda|vacila;sarcasmo|ironía;jaja|jajaja|jeje|jijiji;ehh|mmm|emmm',
  pt: 'risos|ri|rindo;suspiro|suspira;pausa|silêncio;hesita|hesitação;sarcasmo|ironia;kkkk|kkk|rsrs|haha;hmm|ééé',
  fr: 'rire|rires|rit;soupir|soupire;pause|silence;hésite|hésitation;sarcasme|ironie;mdr|ptdr|haha;euh|heu|hmm',
  it: 'ride|risate|risata;sospiro|sospira;pausa|silenzio;esita|esitazione;sarcasmo|ironia;ahah|ahahah|ahaha;ehm|mmm',
  de: 'lachen|lacht|gelächter;seufzt|seufzer;pause|stille;zögert;ironie|sarkasmus;haha|hihi;äh|ähm|hm',
  nl: 'lacht|gelach;zucht;stilte|pauze;aarzelt;sarcasme|ironie;haha|hihi;ehm|uhm',
  pl: 'śmiech|śmieje się;wzdycha|westchnienie;pauza|cisza;wahanie;sarkazm|ironia;haha|hehe;yyy|eee|hmm',
  tr: 'gülüyor|kahkaha;iç çeker|iç çekiş;duraklama|sessizlik;tereddüt;alay|ironi;ahaha|hahaha;ııı|eee',
  ro: 'râde|râsete;oftează|oftat;pauză|tăcere;ezită;sarcasm|ironie;haha|hehe;ăăă|îîî',
  cs: 'smích|směje se;vzdychá|povzdech;pauza|ticho;váhá;sarkasmus|ironie;haha|hehe;ehm|hmm',
  ar: 'ضحك|يضحك;تنهد|يتنهد;صمت|وقفة;تردد;سخرية;هههه|ههههه|ههه;اممم|أممم',
  fa: 'خنده|می‌خندد;آه|آه می‌کشد;مکث|سکوت;تردید;طعنه|کنایه;خخخ|خخخخ;اممم|هوم',
  he: 'צחוק|צוחק|צוחקת;אנחה|נאנח;הפסקה|שתיקה;היסוס;סרקזם|ציניות;חחח|חחחח;אממ|אמממ',
  zh: '笑|大笑|笑声|笑聲;叹气|嘆氣;停顿|停頓|沉默;犹豫|猶豫;讽刺|諷刺;哈哈|哈哈哈|嘻嘻;呃|呃呃',
  ja: '笑|笑い|笑い声;ため息|溜息;間|沈黙;言いよどみ;皮肉;わはは|あはは;えっと|えーと|うーん',
  ko: '웃음|웃는다;한숨;침묵|정적;머뭇거림;비꼼;ㅋㅋ|ㅋㅋㅋ|ㅎㅎ|ㅎㅎㅎ;으음|음음',
  hi: 'हँसी|हंसी|हँसते हुए;आह|लंबी साँस;विराम|चुप्पी;झिझक;व्यंग्य;हाहा|हाहाहा;हम्म|उम्म',
  bn: 'হাসি|হাসছে;দীর্ঘশ্বাস;বিরতি|নীরবতা;দ্বিধা;ব্যঙ্গ;হাহা|হিহি;হুমম',
  id: 'tertawa|tawa;menghela napas|helaan napas;jeda|hening;ragu;sarkasme|sindiran;wkwk|wkwkwk|haha;hmm|anu',
  vi: 'cười|tiếng cười;thở dài;tạm dừng|im lặng;ngập ngừng;mỉa mai;hihi|haha;ừm|ờm',
  th: 'หัวเราะ|เสียงหัวเราะ;ถอนหายใจ;หยุด|เงียบ;ลังเล;ประชด;ฮ่าๆ|ฮ่า;เอ่อ|อืมม',
  ms: 'ketawa|gelak;mengeluh|menghela nafas;jeda|senyap;teragak-agak;sindiran|sarkasme;kahkah|haha;ermm|hmm'
}

const tags = new Map()
const words = new Map()
for (const [lang, row] of Object.entries(rows)) {
  row.split(';').forEach((group, i) => {
    for (const form of group.split('|')) {
      const key = normalize(form, lang)
      if (i < 5) tags.set(key, labels[i])
      else {
        if (!words.has(key)) words.set(key, new Map())
        words.get(key).set(lang, labels[i])
      }
    }
  })
}

export function vocalCues(text, lang) {
  const found = new Set()
  const language = lang?.toLowerCase().split(/[-_]/u)[0]
  const body = normalize(text, language).replace(/(?:https?:\/\/|www\.)\S+/gu, ' ')
  // Keep the annotation span bounded even for damaged transcripts.
  for (const match of body.matchAll(/\[([^\]\n]{1,60})\]|\(([^)\n]{1,60})\)|【([^】\n]{1,60})】/gu)) {
    const tag = (match[1] ?? match[2] ?? match[3]).trim()
    const cue = tags.get(tag.replace(/[: ]+\d+(?:[.,]\d+)? *(?:с|сек|s|sec|ms|мс)\.?$/u, ''))
    if (cue) found.add(cue)
  }
  for (const [word] of body.matchAll(/[\p{L}\p{M}\d_]+/gu)) {
    const cues = words.get(word)
    if (cues) {
      const cue = language ? cues.get(language) : cues.values().next().value
      if (cue) found.add(cue)
    } else if (/^(?:а?(?:ха){2,}|(?:ha){2,}|(?:wk){2,}|ح?ه{3,}|ח{3,}|خ{3,})$/u.test(word)) {
      found.add('laughter')
    } else if (/^(?:э{2,}|эм{2,}|hmm+|umm+|uhh+)$/u.test(word)) {
      found.add('hesitation')
    } else if (/(\p{L})\1{2}/u.test(word) && !/[_\d哈ᄏᄒ]/u.test(word)) {
      found.add('stretched')
    }
  }
  if (/(\p{L})[-–]\1[-–]\1/u.test(body)) found.add('stretched')
  if (/э[-–]э[-–]э|эм[-–]м|えーと/u.test(body)) found.add('hesitation')
  if (/😂|🤣|😆|😹/u.test(body) || /哈{2}|ᄏ{2}|ᄒ{2}|ฮ่าๆ/u.test(body)) found.add('laughter')
  if (/😮‍💨/u.test(body)) found.add('sigh')
  if (/🤔/u.test(body)) found.add('hesitation')
  if (/\.{3}|⏸/u.test(body)) found.add('pause')
  if (/[?¿؟❔❓]/u.test(body)) found.add('question')
  if (/🙄|(?:^|\s)\/s(?:$|\s)/u.test(body)) found.add('sarcasm_possible')
  return [...found]
}
