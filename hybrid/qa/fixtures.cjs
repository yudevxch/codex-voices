const fs = require('node:fs'), cp = require('node:child_process'), path = require('node:path')
const assert = require('node:assert/strict')
const sha256 = b => require('node:crypto').createHash('sha256').update(b).digest('hex')
const dir=process.argv[2];if(!dir)throw Error('Provide an eSpeak NG directory')
const exe = path.join(dir,'espeak-ng.exe')
function synth(args, input='') {
  const result=cp.spawnSync(exe,['--path='+dir,...args],{windowsHide:true,input:Buffer.from(input+'\n')})
  assert.equal(result.status,0,result.stderr?.toString())
  return result.stdout
}
const files = [
 ['repeat', [33, 50, 67, 43, 58].map(pitch=>['Заебашь мне сайт.',pitch])],
 ['control', [['Сделай мне сайт.',50], ['Меню не меняй.',43], ['Поменяй шрифт.',58], ['Запили мне чат.',33], ['Не добавляй кнопку.',67]]]
]
const controls=[["hold",[["Сделай кнопку синей.",55],["Не трогай меню.",47],["Поменяй только цвет.",61],["Оставь фон как есть.",42]]],["other",[["Покажи мне список.",42],["Открой мне сайт.",61],["Собери мне макет.",48],["Запусти мой проект.",58]]],["slang",[["Запили тёмную тему.",44],["Сделай всё заебись.",57],["Не меняй заголовок.",49],["Пофикси баг.",42]]]]
function make(files,manifest){
const meta = {source:'Original synthetic Russian speech, one eSpeak NG voice, not user recordings',exeSHA256:sha256(fs.readFileSync(exe)),voice:'ru',speed:160,format:'mono PCM16LE 16000Hz',gapMs:800,files:[]}
function speech(text,pitch) {
  const bytes=synth(['-v','ru','-s',String(meta.speed),'-p',String(pitch),'--stdout','--stdin'],text)
  assert.equal(bytes.indexOf('data'),36)
  const hz=bytes.readUInt32LE(24),n=(bytes.length-44)/2
  assert.equal(hz,22050)
  const raw=Buffer.alloc(2*Math.floor(n*16000/hz))
  for(let i=0;i<raw.length/2;i++){
    const t=i*hz/16000,j=Math.floor(t),a=bytes.readInt16LE(44+2*j),b=bytes.readInt16LE(44+2*Math.min(j+1,n-1))
    raw.writeInt16LE(Math.round(a+(b-a)*(t-j)),i*2)
  }
  let first=0, last=raw.length
  while(first<last&&raw.readInt16LE(first)===0)first+=2
  while(last>first&&raw.readInt16LE(last-2)===0)last-=2
  assert(last-first>16000)
  return raw.subarray(first,last)
}
for (const [id,lines] of files) {
  const audio=[], segments=[]
  let count=0
  function add(bytes){audio.push(bytes);count+=bytes.length/2}
  add(Buffer.alloc(3200))
  for(const [text,pitch] of lines){
    if(segments.length)add(Buffer.alloc(meta.gapMs*32))
    const start=count
    add(speech(text,pitch))
    segments.push({text,pitch,start,end:count})
  }
  add(Buffer.alloc(3200))
  const pcm=Buffer.concat(audio)
  const header=Buffer.alloc(44)
  header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8)
  for(const [pos,num] of [[16,16],[24,16000],[28,32000],[40,pcm.length]]) header.writeUInt32LE(num,pos)
  for(const [pos,num] of [[20,1],[22,1],[32,2],[34,16]])header.writeUInt16LE(num,pos)
  header.write('data',36)
  const wav=Buffer.concat([header,pcm])
  const file=id+'.wav'
  fs.writeFileSync(path.join(process.cwd(),file),wav)
  meta.files.push({file,segments,sha256:sha256(wav),seconds:count/16000})
  console.log(file,count/16000,sha256(wav))
}
fs.writeFileSync(path.join(process.cwd(),manifest),JSON.stringify(meta,null,2)+'\n')


}
make(files,'manifest.json')
make(controls,'holdout.json')
