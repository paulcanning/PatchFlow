// Waveform peaks for WAV files read as a stream: no decoding and almost no memory, so a 2-hour, multi-GB mix is fine.
// Pure (no DOM) so it's unit-tested in test/wavpeaks.test.ts.

const ascii = (b: Uint8Array, o: number) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3])

/**
 * `n` peak values (0..1, normalised to the loudest) from a WAV byte stream, or null if it isn't a WAV this understands.
 * Handles 8/16/24/32-bit PCM and 32-bit float (incl. WAVE_FORMAT_EXTENSIBLE), any channel count (first channel used),
 * extra chunks (JUNK, LIST, bext…) before or after the audio.
 */
export async function wavPeaks(stream: ReadableStream<Uint8Array>, n = 600, stride = 8): Promise<Float32Array | null> {
  const reader = stream.getReader()
  let buf: Uint8Array = new Uint8Array(0)
  const more = async () => {
    const r = await reader.read()
    if (r.done) return false
    const b = new Uint8Array(buf.length + r.value.length)
    b.set(buf)
    b.set(r.value, buf.length)
    buf = b
    return true
  }
  const need = async (len: number) => {
    while (buf.length < len) if (!(await more())) return false
    return true
  }
  try {
    if (!(await need(12)) || ascii(buf, 0) !== 'RIFF' || ascii(buf, 8) !== 'WAVE') return null
    const dv = () => new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
    let pos = 12, fmt: { float: boolean; ch: number; bits: number } | null = null, dataStart = 0, dataSize = 0
    for (;;) {
      if (!(await need(pos + 8))) return null
      const id = ascii(buf, pos), size = dv().getUint32(pos + 4, true)
      if (id === 'fmt ') {
        if (!(await need(pos + 8 + 16))) return null
        let tag = dv().getUint16(pos + 8, true)
        const ch = dv().getUint16(pos + 10, true), bits = dv().getUint16(pos + 22, true)
        if (tag === 0xfffe && (await need(pos + 8 + 26))) tag = dv().getUint16(pos + 8 + 24, true) // extensible: sub-format
        fmt = { float: tag === 3, ch, bits }
      }
      if (id === 'data') {
        dataStart = pos + 8
        dataSize = size
        break
      }
      pos += 8 + size + (size & 1) // chunks are word-aligned
    }
    if (!fmt || ![8, 16, 24, 32].includes(fmt.bits) || !fmt.ch) return null

    const bytes = fmt.bits / 8, frameBytes = bytes * fmt.ch
    const per = Math.max(1, Math.floor(dataSize / frameBytes) / n)
    const read = fmt.float
      ? (d: DataView, o: number) => d.getFloat32(o, true)
      : bytes === 1
        ? (d: DataView, o: number) => (d.getUint8(o) - 128) / 128
        : bytes === 2
          ? (d: DataView, o: number) => d.getInt16(o, true) / 32768
          : bytes === 3
            ? (d: DataView, o: number) => (d.getUint8(o) | (d.getUint8(o + 1) << 8) | (d.getInt8(o + 2) << 16)) / 8388608
            : (d: DataView, o: number) => d.getInt32(o, true) / 2147483648
    const out = new Float32Array(n)
    let frame = 0, left = dataSize
    let carry: Uint8Array = buf.subarray(dataStart)
    const take = (chunk: Uint8Array) => {
      if (chunk.length > left) chunk = chunk.subarray(0, left) // ignore chunks after the audio
      left -= chunk.length
      let data = chunk
      if (carry.length) (data = new Uint8Array(carry.length + chunk.length)), data.set(carry), data.set(chunk, carry.length)
      const frames = Math.floor(data.length / frameBytes), d = new DataView(data.buffer, data.byteOffset, data.byteLength)
      for (let i = (stride - (frame % stride)) % stride; i < frames; i += stride) {
        const b = Math.min(n - 1, Math.floor((frame + i) / per)), v = Math.abs(read(d, i * frameBytes))
        if (v > out[b]) out[b] = v
      }
      frame += frames
      carry = data.subarray(frames * frameBytes) // half a frame at the chunk edge waits for the next chunk
    }
    const first = carry
    carry = new Uint8Array(0)
    take(first)
    while (left > 0) {
      const r = await reader.read()
      if (r.done) break
      take(r.value)
    }
    const max = out.reduce((m, v) => Math.max(m, v), 1e-6)
    return out.map((v) => v / max)
  } finally {
    reader.cancel().catch(() => {})
  }
}
