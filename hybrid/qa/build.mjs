// Dependency-free ZIP32 store with fixed order, UTF-8 names and UTC-independent dates.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {crc32} from 'node:zlib'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('../',import.meta.url))
const [output,revision,bundle]=process.argv.slice(2)
if(!output)throw Error('Provide an unused output path')
const bytes=name=>fs.readFileSync(resolve(here,name))
const list=JSON.parse(bytes('qa/files.json'))
const info=revision?{revision,bundle:Boolean(bundle)}:JSON.parse(bytes('BUILD.json'))
if(!/^[a-f0-9]{40}$/.test(info.revision))throw Error('Expected Git commit')
const files=new Map()
for(const path of list){
  if(!/^[A-Za-z0-9_./-]+$/.test(path)||path.startsWith('/')||path.includes('..'))throw Error(path)
  if(fs.lstatSync(resolve(here,path)).isSymbolicLink())throw Error('Symlink '+path)
  files.set(path,bytes(path))
}
if(info.bundle)files.set('candidate.bundle',bundle?fs.readFileSync(bundle):bytes('candidate.bundle'))
files.set('BUILD.json',Buffer.from(JSON.stringify(info,null,2)+'\n'))
files.set('SHA256SUMS',Buffer.from([...files].map(([n,b])=>createHash('sha256').update(b).digest('hex')+'  '+n).join('\n')+'\n'))
const local=[],central=[]
let offset=0
for(const [path,b] of files){
 const name=Buffer.from('Voices/'+path)
 const h=Buffer.alloc(30)
 h.writeUInt32LE(0x04034b50); h.writeUInt16LE(20,4); h.writeUInt16LE(2048,6)
 h.writeUInt16LE(33,12); h.writeUInt32LE(crc32(b),14)
 h.writeUInt32LE(b.length,18); h.writeUInt32LE(b.length,22);h.writeUInt16LE(name.length,26)
 const d=Buffer.alloc(46)
 d.writeUInt32LE(0x02014b50);d.writeUInt16LE(20,4);h.copy(d,6,4)
 d.writeUInt32LE(offset,42)
 central.push(d,name);local.push(h,name,b);offset+=h.length+name.length+b.length
}
const cd=Buffer.concat(central),end=Buffer.alloc(22)
end.writeUInt32LE(0x06054b50);end.writeUInt16LE(files.size,8);end.writeUInt16LE(files.size,10)
end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16)
const zip=Buffer.concat([...local,cd,end])
fs.writeFileSync(output,zip,{flag:'wx'})
console.log(createHash('sha256').update(zip).digest('hex'),zip.length,files.size)
