// Manual Windows setup. Never imported by the panel, MCP server or a hook.
import fs from 'node:fs'
import {join,dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {root,model,binary,packaged} from './lib/runtime.mjs'
const args=process.argv.slice(2)
if(!['--download','--from'].includes(args[0])||args[0]==='--from'&&!args[1])
 throw Error('Run node setup.mjs --download [--cuda] [--parakeet] or --from DIR')
const windows=process.platform==='win32'
if(windows&&process.arch!=='x64')throw Error('Set VOICES_WHISPER and VOICES_MODEL for your platform')
const offline=args[0]==='--from'?resolve(args[1]):null
const parent=dirname(root),home=join(parent,'hybrid-050')
fs.mkdirSync(parent,{recursive:true})
const stage=fs.mkdtempSync(join(parent,'setup-050-'))
const sys=name=>join(process.env.SystemRoot,'System32',name+'.exe')
const run=(bin,argv)=>execFileSync(bin,argv,{windowsHide:true,stdio:'inherit',timeout:900000})
async function verify(file,digest){
 const hash=createHash('sha256')
 for await(const chunk of fs.createReadStream(file))hash.update(chunk)
 if(hash.digest('hex')!==digest)throw Error('SHA-256 mismatch: '+file)
}
async function asset(filename,url,digest){
 const target=join(stage,filename)
 if(offline)fs.copyFileSync(join(offline,filename),target,fs.constants.COPYFILE_EXCL)
 else run(windows?sys('curl'):'curl',['--fail','--silent','--show-error','--location','--proto','=https','--proto-redir','=https','--retry','2','--output',target,url])
 await verify(target,digest)
 return target
}
const base='https://github.com/ggml-org/whisper.cpp/releases/download/b5907/'
async function runtime(dest,cuda){
 if(fs.existsSync(dest))throw Error('Existing runtime preserved. Check '+dest)
 const folder=join(stage,cuda?'gpu':'cpu')
 fs.mkdirSync(folder)
 const archive=cuda?await asset('cuda.zip',base+'whisper-bin-win-cuda-12.4.0-x64.zip','34f872ce724ca1ff0a4afca481853e5ee74250f8cb22153e499f953562846039'):
  await asset('whisper.zip',base+'whisper-bin-x64.zip','ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b')
 run(sys('tar'),['-xf',archive,'-C',folder])
 execFileSync(join(folder,'Release','whisper-cli.exe'),['--help'],{windowsHide:true,stdio:'ignore',timeout:15000})
 if(!cuda){
  const name='ggml-large-v3-turbo-q5_0.bin'
  const f=await asset(name,'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/'+name,'394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2')
  fs.renameSync(f,join(folder,name))
 }
 fs.renameSync(folder,dest)
}
async function build(){
 const headers={
  'include/whisper.h':'a7d19f7feb5be52426628ff07e0602de28a30dc4312d0d0603e1e536753f76dd',
  'include/parakeet.h':'fa5e1bcfcb36924fe560a169defab72fc3cf360f585402f454eab4763717edee',
  'ggml/include/ggml.h':'bdb0e75be8eeb1fc14a742015025505f5810d8200cbb40bda7e981101413440b',
  'ggml/include/ggml-cpu.h':'316279e004cdeb8e6ef78599acb602bf79a8abdf897fed9fd1914808c1518c6e',
  'ggml/include/ggml-backend.h':'34464da4b46314c710cd634626578c6f2a6811431d41eddaf5e8aa77082fea2a',
  'ggml/include/ggml-alloc.h':'d114067f9099c4a0e2bbc0625c676d4894d9cf0ea27168ee072c7de0e71bb51d'
 }
 for(const [name,hash] of Object.entries(headers))
  await asset(name.split('/').at(-1),'https://raw.githubusercontent.com/ggml-org/whisper.cpp/b5907/'+name,hash)
 const zip=await asset('zig.zip','https://files.pythonhosted.org/packages/9d/53/b15661c6f4442c0e1ec1223c17f7a47e5cc108cb171bbdadbc675479582d/ziglang-0.14.1-py3-none-win_amd64.whl','e4f7e089a44d5ce34181853a90cdb8456e63c6640f5d44b844a117055326c375')
 run(sys('tar'),['-xf',zip,'-C',stage])
 const dest=join(stage,'workers')
 fs.mkdirSync(dest)
 for(const name of ['whisper','parakeet']){
  run(join(stage,'ziglang','zig.exe'),['cc','-target','x86_64-windows-gnu','-municode','-std=gnu11','-O2','-s','-I'+stage,name==='parakeet'?'-DPARAKEET':'-DWHISPER_BACKEND',fileURLToPath(new URL('./dictation/recognizer.c',import.meta.url)),'-o',join(dest,name+'.exe')])
 }
 fs.renameSync(dest,home)
}
try{
 if(!windows){
  if(!fs.existsSync(model)){
   const name='ggml-large-v3-turbo-q5_0.bin'
   const file=await asset(name,'https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/'+name,'394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2')
   fs.mkdirSync(root,{recursive:true});fs.copyFileSync(file,join(root,name),fs.constants.COPYFILE_EXCL)
  }
  console.log('Use a local whisper-cli to finish setup.')
 }else{
 if(!fs.existsSync(binary)||!fs.existsSync(model))await runtime(root,false)
 const gpu='speech-cuda-b5907'
 if(args.includes('--cuda')&&![root,packaged].some(r=>fs.existsSync(join(dirname(r),gpu,'Release','whisper-cli.exe'))))await runtime(join(parent,gpu),true)
 if(!fs.existsSync(home))await build()
 if(!fs.existsSync(join(home,'whisper.exe')))throw Error('Incomplete setup. Existing files preserved.')
 const pk=join(home,'parakeet.bin')
 if(args.includes('--parakeet')&&!fs.existsSync(pk)){
  const f=await asset('parakeet.bin','https://huggingface.co/ggml-org/parakeet-GGUF/resolve/35156454d1a39de06863303dd209fd2bed6ee079/ggml-parakeet-tdt-0.6b-v3-f16.bin','833bffc9513b2cae867ee9e51633cfd11e4d51aaa5597c8ac02159385a2b426f')
  fs.renameSync(f,pk)
 }
 console.log('Local runtime ready. No microphone or Codex settings accessed.')
 }
}finally{
 if(dirname(stage)===parent)fs.rmSync(stage,{recursive:true,force:true})
}
