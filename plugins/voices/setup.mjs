// Deliberate one-time setup. Never called by the message hook.
import fs from 'node:fs'
import { join,dirname } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { windows,root } from './lib/runtime.mjs'

const assets=[
  ['ggml-large-v3-turbo-q5_0.bin','https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-large-v3-turbo-q5_0.bin','394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2']
]
if (windows) assets.push(['whisper.zip','https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip','ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b'])

const [mode,source]=process.argv.slice(2)
if (mode!=='--download' && !(mode==='--from' && source))
  throw Error('Choose --download or --from DIR with the verified files listed in setup.mjs')
if (windows && process.arch!=='x64') throw Error('Install a native whisper-cli and use VOICES_MODEL and VOICES_WHISPER')
if (fs.existsSync(root)) throw Error('Existing speech runtime left untouched. Run listen.mjs --check.')
fs.mkdirSync(dirname(root),{recursive:true})
const staging=fs.mkdtempSync(join(dirname(root),'prepare-'))
for (const [file,url,digest] of assets) {
  const target=join(staging,file)
  if (source) fs.copyFileSync(join(source,file),target,fs.constants.COPYFILE_EXCL)
  else execFileSync(windows?'curl.exe':'curl',['--fail','--silent','--show-error','--location','--proto','=https','--retry','2','--output',target,url],
    {windowsHide:true,stdio:'inherit'})
  const hash=createHash('sha256')
  for await (const chunk of fs.createReadStream(target)) hash.update(chunk)
  if (hash.digest('hex')!==digest) throw Error('Checksum mismatch for '+file)
  if (file.endsWith('.zip')) {
    execFileSync(join(process.env.SystemRoot,'System32','tar.exe'),['-xf',target,'-C',staging],{windowsHide:true})
    fs.unlinkSync(target)
    const cli=join(staging,'Release','whisper-cli.exe')
    execFileSync(cli,['--help'],{windowsHide:true,stdio:'ignore'})
  }
}
fs.renameSync(staging,root)
console.log('Verified runtime prepared. Run listen.mjs --check before recording.')
