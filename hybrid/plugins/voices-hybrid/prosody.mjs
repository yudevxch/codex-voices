// Input timestamps are frame starts, in chronological order, as in audio.mjs.
// The labels describe a pitch trace. They carry no fixed emotional meaning.
const round = value => Math.round(value * 10) / 10
const interval = (from, to) => 12 * Math.log2(to / from)

function percentile(sorted, fraction) {
  const index = (sorted.length - 1) * fraction
  const low = Math.floor(index)
  return sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low)
}

function median(values) {
  return percentile(values.slice().sort((a,b) => a-b), 0.5)
}

// Keep a turning point only after at least two semitones of movement.
// Alternating large jumps often indicate octave errors in the pitch tracker.
function classify(hz, range, delta) {
  const steps = hz.map(value => interval(hz[0],value))
  const jumps = steps.filter((v,i) => i && Math.abs(v-steps[i-1]) > 8).length
  if (range > 10 || Math.abs(delta) > 10 || jumps > Math.max(2, steps.length/5))
    return 'unstable'

  // Use three to nine local medians so single-frame errors don't create turns.
  const count = Math.min(9, Math.max(3, Math.floor(steps.length/3)))
  const width = Math.max(3, Math.floor(steps.length/count))
  let extreme = median(steps.slice(0,width)), direction = 0, turns = 0
  for (let i=1; i<count; i++) {
    const start = Math.round(i*(steps.length-width)/(count-1))
    const value = median(steps.slice(start,start+width))
    const change = value-extreme
    if (direction*change > 0) extreme = value
    else if (Math.abs(change) >= 2) {
      if (direction) turns++
      direction = Math.sign(change)
      extreme = value
    }
  }
  if (turns > 1) return 'unstable'
  if (turns === 1) return direction < 0 ? 'rise-fall' : 'fall-rise'
  return delta >= 2 ? 'rising' : delta <= -2 ? 'falling' : 'level'
}

function summarize(frames) {
  const hz = frames.map(v => v.hz)
  const sorted = hz.slice().sort((a,b) => a-b)
  const startMs = frames[0].ms, endMs = frames.at(-1).ms
  // P10–P90 limits the effect of isolated outliers on the reported span.
  const range = interval(percentile(sorted,0.1),percentile(sorted,0.9))
  const result = {
    startMs, endMs, voicedFrames: frames.length,
    medianPitchHz: round(percentile(sorted,0.5)), rangeSemitones: round(range),
    semitones: null, contour: 'unknown'
  }
  if (hz.length < 7 || endMs-startMs < 120) return result
  const width = Math.min(5, Math.max(3, Math.floor(hz.length/3)))
  const delta = interval(median(hz.slice(0,width)), median(hz.slice(-width)))
  result.semitones = round(delta)
  result.contour = classify(hz,range,delta)
  return result
}

export function phraseProsody(voiced, pauses = []) {
  const parts = []
  let part = [], p = 0
  for (const frame of voiced) {
    const {ms,hz} = frame
    if (!Number.isFinite(ms) || !Number.isFinite(hz) || hz <= 0) continue
    while (p < pauses.length && ms >= pauses[p].startMs + pauses[p].durationMs) {
      if (part.length) parts.push(part)
      part = []
      p++
    }
    if (p < pauses.length && ms >= pauses[p].startMs) continue
    part.push(frame)
  }
  if (part.length) parts.push(part)
  return parts.slice(-30).map(summarize)
}
