import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const win=process.platform==='win32'
const mac=process.platform==='darwin'
const source=fileURLToPath(new URL('Microphone.cs',import.meta.url))
const windowsCommand=method=>['-NoProfile','-NonInteractive','-Command',
  "$ErrorActionPreference='Stop'; Add-Type -Path $env:VOICES_CAPTURE_SOURCE; [VoicesMicrophone]::"+method+'()']
const options={windowsHide:true,env:{...process.env,VOICES_CAPTURE_SOURCE:source}}

export function devices() {
  const cmd=win?'powershell.exe':mac?'rec':'arecord'
  const result=spawnSync(cmd,win?windowsCommand('Devices'):['--version'],{...options,encoding:'utf8',timeout:15000})
  if (result.status!==0) throw Error('Cannot initialize '+cmd+': '+(result.stderr||result.error?.message||'unavailable'))
  return win?{backend:'Windows waveIn',inputDevices:Number(result.stdout.trim())}:{backend:cmd}
}

export function asWave(raw) {
  const out=Buffer.alloc(44+raw.length)
  out.write('RIFF'); out.writeUInt32LE(out.length-8,4); out.write('WAVEfmt ',8)
  out.writeUInt32LE(16,16); out.writeUInt16LE(1,20); out.writeUInt16LE(1,22)
  out.writeUInt32LE(16000,24); out.writeUInt32LE(32000,28); out.writeUInt16LE(2,32)
  out.writeUInt16LE(16,34); out.write('data',36); out.writeUInt32LE(raw.length,40)
  raw.copy(out,44)
  return out
}

// A turn ends after 1.8 s of quiet. Silence, a stuck recorder and continuous
// noise all have independent timeouts. Nothing here identifies an emotion.
export function endpoint(seconds=30) {
  if (!Number.isInteger(seconds)||seconds<3||seconds>30) throw Error('Choose a limit between 3 and 30 seconds')
  let pending=Buffer.alloc(0), loud=0, quiet=0, total=0
  const frames=[]
  return chunk=>{
    pending=Buffer.concat([pending,chunk])
    while (pending.length>=3200) {
      const frame=pending.subarray(0,3200)
      pending=pending.subarray(3200)
      let energy=0
      for (let i=0;i<3200;i+=2) energy+=(frame.readInt16LE(i)/32768)**2
      const active=energy/1600>0.009**2
      if (active) loud++
      quiet=active?0:quiet+1
      total++
      frames.push(frame)
      if (loud<2 && frames.length>6) frames.shift()
      if (loud<2 && total>=Math.min(80,seconds*10)) throw Error('No clear voice detected')
      if ((loud>=2 && quiet>=18) || total>=seconds*10)
        return asWave(Buffer.concat(frames.slice(0,frames.length-Math.max(0,quiet-3))))
    }
  }
}

export function record(seconds=30) {
  const processChunk=endpoint(seconds)
  const bin=win?'powershell.exe':mac?'rec':'arecord'
  const args=win?windowsCommand('Record'):mac?
    ['-q','-r','16000','-c','1','-b','16','-e','signed-integer','-L','-t','raw','-','trim','0','30']:
    ['-q','-r','16000','-c','1','-f','S16_LE','-t','raw','-d','30']
  return new Promise((resolve,reject)=>{
    const child=spawn(bin,args,{...options,stdio:['ignore','pipe','pipe']})
    let done=false,diagnostic=''
    const timer=setTimeout(()=>end(Error('Microphone timeout')),35000)
    const stop=()=>end(Error('Recording cancelled'))
    function end(error,wav) {
      if (done) return
      done=true
      clearTimeout(timer)
      process.removeListener('SIGINT',stop)
      process.removeListener('SIGTERM',stop)
      if (child.exitCode===null) child.kill()
      if (error) reject(error)
      else resolve(wav)
    }
    process.once('SIGINT',stop)
    process.once('SIGTERM',stop)
    child.on('error',e=>end(e))
    child.stderr.on('data',b=>{diagnostic=(diagnostic+b).slice(0,400)})
    child.stdout.on('data',b=>{
      if (done) return
      try {
        const wav=processChunk(b)
        if (wav) end(null,wav)
      } catch (e) {end(e)}
    })
    child.on('close',()=>end(Error('Microphone failed or was interrupted. Check input device and permission. '+diagnostic)))
  })
}
