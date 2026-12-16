export function asWave(raw) {
  const out=Buffer.alloc(44+raw.length)
  out.write('RIFF'); out.writeUInt32LE(out.length-8,4); out.write('WAVEfmt ',8)
  out.writeUInt32LE(16,16); out.writeUInt16LE(1,20); out.writeUInt16LE(1,22)
  out.writeUInt32LE(16000,24); out.writeUInt32LE(32000,28); out.writeUInt16LE(2,32)
  out.writeUInt16LE(16,34); out.write('data',36); out.writeUInt32LE(raw.length,40)
  raw.copy(out,44)
  return out
}
