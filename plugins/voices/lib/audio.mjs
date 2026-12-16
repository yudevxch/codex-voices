import {availableParallelism} from 'node:os'
import { phraseProsody } from './prosody.mjs'
import fs from 'node:fs'
import {weakWords} from './words.mjs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const rate=16000, hop=320, frame=800
const median = xs => xs.length ? xs.toSorted((a,b)=>a-b)[Math.floor(xs.length/2)] : null
const round = value => Math.round(value*10)/10

export function pcmBytes(file) {
  if ((Buffer.isBuffer(file)?file.length:fs.statSync(file).size)>5000000) throw Error('Use a WAV clip up to 120 seconds')
  const b=Buffer.isBuffer(file)?file:fs.readFileSync(file)
  const id = pos => b.toString('ascii', pos, pos+4)
  if (id(0)!=='RIFF' || id(8)!=='WAVE') throw Error('Expected a RIFF WAV file')
  let valid=false, data
  for (let i=12; i+8<=b.length;) {
    const n=b.readUInt32LE(i+4), p=i+8
    if (p+n>b.length) throw Error('Truncated WAV chunk')
    if (id(i)==='fmt ' && n>=16)
      valid=b.readUInt16LE(p)===1 && b.readUInt16LE(p+2)===1 &&
        b.readUInt32LE(p+4)===rate && b.readUInt16LE(p+14)===16
    if (id(i)==='data') data=b.subarray(p,p+n)
    i=p+n+(n%2)
  }
  if (!valid || !data || data.length%2) throw Error('Expected 16 kHz mono 16-bit PCM WAV')
  if (data.length<2*frame || data.length>2*120*rate) throw Error('Expected 0.05 to 120 seconds of audio')
  return data
}

function pcm(file) {
  const data=pcmBytes(file)
  const out=new Float32Array(data.length/2)
  for (let i=0;i<out.length;i++) out[i]=data.readInt16LE(2*i)/32768
  return out
}

// Normalized autocorrelation on downsampled windows. Prefer the shortest
// near-best local peak to limit octave errors in roughly periodic frames.
function pitch(samples) {
  const x=new Float64Array(frame/2)
  let mean=0
  for (let i=0;i<x.length;i++) {
    x[i]=(samples[2*i]+samples[2*i+1])/2
    mean+=x[i]
  }
  for (let i=0;i<x.length;i++) x[i]-=mean/x.length
  const scores=[]
  let best=0
  for (let lag=15;lag<=124;lag++) {
    let cross=0,a=0,b=0
    for (let i=lag;i<x.length;i++) {
      cross+=x[i]*x[i-lag]
      a+=x[i]**2
      b+=x[i-lag]**2
    }
    const score=cross/Math.sqrt(a*b+1e-20)
    scores[lag]=score
    if (lag>15 && lag<124) best=Math.max(best,score)
  }
  if (best<0.6) return null
  for (let k=16;k<124;k++)
    if (scores[k]>=best*0.94 && scores[k]>=scores[k-1] && scores[k]>scores[k+1]) return 8000/k
  return null
}

export function acoustic(file, reference) {
  const x=pcm(file), frames=[]
  let max=0, clipped=0
  for (const sample of x) if (Math.abs(sample)>=0.999) clipped++
  for (let i=0;i+frame<=x.length;i+=hop) {
    let energy=0
    for (let j=i;j<i+frame;j++) energy+=x[j]**2
    const level=Math.sqrt(energy/frame)
    max=Math.max(max,level)
    frames.push({i,level})
  }
  const threshold=Math.max(0.003,max*0.06)
  const voiced=[], levels=[], pauses=[]
  let quiet=0
  for (const {i,level} of frames) {
    if (level<threshold) {quiet++;continue}
    if (levels.length && quiet>=10) pauses.push({startMs:(i-quiet*hop)/16,durationMs:quiet*20})
    quiet=0
    levels.push(20*Math.log10(level))
    const hz=pitch(x.subarray(i,i+frame))
    if (hz) voiced.push({ms:i/16,hz})
  }
  const end=voiced.at(-1)?.ms
  const tail=voiced.filter(v=>v.ms>=end-480)
  const width=Math.min(5,Math.floor(tail.length/3))
  let contour='unknown', semitones=null
  if (width>=2 && tail.at(-1).ms-tail[0].ms>=120) {
    const startHz=median(tail.slice(0,width).map(v=>v.hz))
    const endHz=median(tail.slice(-width).map(v=>v.hz))
    semitones=round(12*Math.log2(endHz/startHz))
    contour=Math.abs(semitones)>10?'unstable':semitones>=2?'rising':semitones<=-2?'falling':'level'
  }
  const result={durationMs:Math.round(x.length/16), pauses, contour, semitones,
    medianPitchHz:voiced.length?round(median(voiced.map(v=>v.hz))):null,
    activeMs:levels.length*20,activeDbFS:levels.length?round(median(levels)):null,
    phrases:phraseProsody(voiced,pauses),voicedFrames:voiced.length, clipped:clipped>x.length*0.005}
  if (reference) {
    const base=acoustic(reference)
    if (base.activeDbFS!=null && result.activeDbFS!=null) {
      result.levelChangeDb=round(result.activeDbFS-base.activeDbFS)
      result.louderThanReference=result.levelChangeDb>=6
    }
  }
  return result
}

export function transcribe(file,model,lang,executable) {
  const bin=executable || process.env.VOICES_WHISPER || 'whisper-cli'
  const input=Buffer.isBuffer(file)?file:fs.readFileSync(file)
  const run=spawnSync(bin,['-m',resolve(model),'-f','-','-l',lang || 'auto','-t',String(Math.min(6,availableParallelism())),'-np','-ojf','-of','-'],
    {shell:false,windowsHide:true,encoding:'utf8',timeout:240000,maxBuffer:4194304,input})
  if (run.error) throw run.error
  if (run.status!==0) throw Error('Whisper could not decode the recording. Check model, language and binary.')
  let report
  try {report=JSON.parse(run.stdout)} catch {throw Error('Use whisper-cli with JSON output to stdout.')}
  return parseReport(report,lang)
}

export function parseReport(report,lang){
  const transcript=report.transcription.map(t=>t.text.trim()).join(' ').trim()
  const language=report.result?.language || lang
  let cursor=0
  const segments=report.transcription.map(part=>{
    const from=cursor,to=from+part.text.trim().length
    cursor=to+1
    const tokens=(part.tokens||[]).filter(t=>Number.isFinite(t.p) && typeof t.text==='string' && !t.text.startsWith('[_'))
    const scored=tokens.some(t=>/[\p{L}\p{N}]/u.test(t.text))
    // Low token scores are warning signs, never calibrated probabilities of intent.
    const weak=scored?tokens.filter(t=>t.p<0.35&&/[\p{L}\p{M}\p{N}\ufffd]/u.test(t.text)):[]
    const words=weak.length?weakWords(part.text.trim(),tokens):undefined
    return {from,to,startMs:part.offsets?.from,endMs:part.offsets?.to,scored,weakTokens:weak.length,
      ...(words?{words}:{}),
      review:weak.length>=2 || weak.some(t=>t.p<0.1)}
  })
  return {transcript,language,segments}
}
