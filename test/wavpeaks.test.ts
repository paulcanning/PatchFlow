import { describe, expect, it } from 'vitest'
import { wavPeaks } from '../src/renderer/engine/wavpeaks'

/** Build a WAV: a quiet first half and a loud second half, with a JUNK chunk before and a LIST chunk after the audio. */
function wav({ bits = 16, ch = 2, float = false, extensible = false, frames = 48000 } = {}) {
  const bytes = bits / 8, data = new DataView(new ArrayBuffer(frames * ch * bytes))
  for (let f = 0; f < frames; f++)
    for (let c = 0; c < ch; c++) {
      const v = (f < frames / 2 ? 0.1 : 0.8) * Math.sin(f / 7), o = (f * ch + c) * bytes
      if (float) data.setFloat32(o, v, true)
      else if (bits === 16) data.setInt16(o, v * 32767, true)
      else if (bits === 24) {
        const i = Math.round(v * 8388607)
        data.setUint8(o, i & 255), data.setUint8(o + 1, (i >> 8) & 255), data.setInt8(o + 2, i >> 16)
      }
    }
  const fmtLen = extensible ? 40 : 16
  const head = new DataView(new ArrayBuffer(12 + 8 + 28 + 8 + fmtLen + 8))
  const str = (o: number, s: string) => [...s].forEach((c, i) => head.setUint8(o + i, c.charCodeAt(0)))
  str(0, 'RIFF'), str(8, 'WAVE')
  str(12, 'JUNK'), head.setUint32(16, 28, true)
  let o = 12 + 8 + 28
  str(o, 'fmt '), head.setUint32(o + 4, fmtLen, true)
  head.setUint16(o + 8, extensible ? 0xfffe : float ? 3 : 1, true), head.setUint16(o + 10, ch, true), head.setUint16(o + 22, bits, true)
  if (extensible) head.setUint16(o + 8 + 24, float ? 3 : 1, true)
  o += 8 + fmtLen
  str(o, 'data'), head.setUint32(o + 4, data.byteLength, true)
  const tail = new Uint8Array([..."LIST"].map((c) => c.charCodeAt(0)).concat([4, 0, 0, 0, 255, 255, 255, 255]))
  const all = new Uint8Array(head.byteLength + data.byteLength + tail.length)
  all.set(new Uint8Array(head.buffer)), all.set(new Uint8Array(data.buffer), head.byteLength), all.set(tail, head.byteLength + data.byteLength)
  return all
}
/** Stream it in awkward chunk sizes so frames get split across chunks. */
const stream = (b: Uint8Array, size = 1001) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (let i = 0; i < b.length; i += size) c.enqueue(b.slice(i, i + size))
      c.close()
    }
  })

describe('wavPeaks', () => {
  for (const [name, opts] of Object.entries({
    '16-bit stereo': {},
    '24-bit stereo': { bits: 24 },
    '32-bit float mono': { bits: 32, float: true, ch: 1 },
    'extensible 24-bit': { bits: 24, extensible: true },
    'extensible float': { bits: 32, float: true, extensible: true }
  }))
    it(name, async () => {
      const p = await wavPeaks(stream(wav(opts)), 100, 1)
      expect(p).not.toBeNull()
      const quiet = Math.max(...p.slice(0, 48)), loud = Math.min(...p.slice(52, 100))
      expect(loud).toBeGreaterThan(0.95) // the loud half fills the waveform…
      expect(quiet).toBeGreaterThan(0.1) // …the quiet half shows at ~1/8 height
      expect(quiet).toBeLessThan(0.15)
    })
  it('not a WAV → null', async () => expect(await wavPeaks(stream(new TextEncoder().encode('ID3 this is an mp3'), 4))).toBeNull())
})
