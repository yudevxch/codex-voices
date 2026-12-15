// Check SHA-256, byte ranges, block keys and readable edge records of every pack.
import { readFileSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { normalize } from '../plugins/voices/lib/normalize.mjs'
import assert from 'node:assert/strict'

for (const name of ['dictionaries','editions','books','varieties','speech']) {
  const dir=new URL('../plugins/voices/'+name+'/',import.meta.url)
  const index=JSON.parse(readFileSync(new URL('index.json',dir)))
  let checked=0
  for (const [lang,meta] of Object.entries(index.languages)) {
    const hash=createHash('sha256')
    const blocks=JSON.parse(readFileSync(new URL(lang+'.json',dir)))
    let part=-1, data, end=0, prev, records=0
    for (const [key,file,start,length] of blocks) {
      if (file!==part) {
        if (data) assert.equal(end,data.length)
        assert.equal(file,part+1)
        part=file
        const url=new URL(lang+'-'+file+'.gz',dir)
        assert.ok(statSync(url).size < 50*1024*1024)
        data=readFileSync(url)
        hash.update(data)
        end=0
      }
      assert.equal(start,end)
      end+=length
      assert.ok(prev===undefined || key>prev)
      const block=gunzipSync(data.subarray(start,end)).toString('utf8').trimEnd().split('\n')
      const first=normalize(JSON.parse(block[0])[0],lang)
      assert.equal(first,key)
      prev=normalize(JSON.parse(block.at(-1))[0],lang)
      records+=block.length
    }
    assert.equal(end,data.length)
    assert.equal(hash.digest('hex'),meta.sha256)
    assert.equal(records,meta.records)
    checked+=records
  }
  console.log(name,Object.keys(index.languages).length,'language sections,',checked,'records')
}
