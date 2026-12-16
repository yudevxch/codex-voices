import fs from 'node:fs'
import { join,resolve } from 'node:path'
import { homedir } from 'node:os'
import { spawnSync } from 'node:child_process'

export const windows=process.platform==='win32'
export const root=join(windows && process.env.LOCALAPPDATA || process.env.XDG_DATA_HOME || join(homedir(),'.local','share'),'CodexVoices','speech-v1')
export const packaged=join(process.env.LOCALAPPDATA||'','Packages','OpenAI.Codex_2p2nqsd0c76g0','LocalCache','Local','CodexVoices','speech-v1')
const installed=name=>windows&&process.env.LOCALAPPDATA&&fs.existsSync(join(packaged,name))?join(packaged,name):join(root,name)
export const model=process.env.VOICES_MODEL || installed('ggml-large-v3-turbo-q5_0.bin')
export const binary=process.env.VOICES_WHISPER || (windows?installed('Release/whisper-cli.exe'):'whisper-cli')
export function readiness(exe=binary) {
  const hasModel=fs.existsSync(model) && fs.statSync(model).isFile()
  if (process.env.VOICES_WHISPER && binary!==resolve(binary)) throw Error('Use an absolute VOICES_WHISPER path')
  const cli=spawnSync(exe,['--help'],{windowsHide:true,encoding:'utf8',timeout:12000})
  const help=(cli.stdout||'')+(cli.stderr||'')
  return {hasModel,hasWhisper:cli.status===0 && help.includes('--output-json-full')}
}
