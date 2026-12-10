import { mediaUrl } from './media'
import { wavPeaks } from './wavpeaks'

// Waveform scrubber + transport bar (custom canvas widgets) for nodes that play an <audio> / <video> file.

const M = 2 // side margin inside the widget's canvas
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const mmss = (s: number) => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '-:--')

/** ~600 normalised peak values for the file's audio, or null (no audio track / undecodable / too big). */
async function loadPeaks(path: string, n = 600): Promise<Float32Array | null> {
  try {
    const res = await fetch(mediaUrl(path))
    // WAV: read the samples as they stream in, any length (long mixes are often huge WAVs)
    if (/\.wav$/i.test(path)) return await wavPeaks(res.body, n)
    // anything else is decoded whole (at 8 kHz: plenty for a waveform, a sixth of the memory)
    // shortcut: compressed files over 300 MB (hours long) get a plain progress bar instead of a waveform
    if (Number(res.headers.get('content-length')) > 300e6) return res.body?.cancel(), null
    const ch = (await new OfflineAudioContext(1, 1, 8000).decodeAudioData(await res.arrayBuffer())).getChannelData(0)
    const out = new Float32Array(n), per = ch.length / n, stride = Math.max(1, Math.floor(per / 64))
    let max = 1e-6
    for (let i = 0; i < n; i++) {
      let p = 0
      for (let j = Math.floor(i * per), e = Math.floor((i + 1) * per); j < e; j += stride) p = Math.max(p, Math.abs(ch[j]))
      out[i] = p
      max = Math.max(max, p)
    }
    return out.map((p) => p / max)
  } catch {
    return null // e.g. a video with no audio track
  }
}

function icon(ctx: CanvasRenderingContext2D, kind: string, cx: number, cy: number) {
  const s = 5
  const tri = (x: number, dir: 1 | -1) => {
    ctx.beginPath()
    ctx.moveTo(x - s * dir, cy - s)
    ctx.lineTo(x + s * dir, cy)
    ctx.lineTo(x - s * dir, cy + s)
    ctx.fill()
  }
  if (kind === 'play') tri(cx + 1, 1)
  else if (kind === 'pause') ctx.fillRect(cx - 5, cy - s, 3.5, s * 2), ctx.fillRect(cx + 1.5, cy - s, 3.5, s * 2)
  else if (kind === 'stop') ctx.fillRect(cx - s + 1, cy - s + 1, s * 2 - 2, s * 2 - 2)
  else if (kind === 'start') ctx.fillRect(cx - s - 1, cy - s, 2, s * 2), tri(cx + 2, -1)
  else if (kind === 'back') tri(cx - 3, -1), tri(cx + 4, -1)
  else if (kind === 'fwd') tri(cx - 4, 1), tri(cx + 3, 1)
}

/**
 * Start the music for a recording: if nothing is playing, every Audio In / Video In file goes back to the start and plays.
 * If something already is (recording mid-set), nothing is touched. Returns whether it started anything.
 */
export function startPlayers(nodes: any[]) {
  const els = nodes.map((n) => n.transportMedia?.()).filter((el): el is HTMLMediaElement => !!el?.src)
  if (!els.length || els.some((el) => !el.paused)) return false
  for (const el of els) (el.currentTime = 0), el.play().catch(() => {})
  return true
}

export function addTransport(node: any, media: () => HTMLMediaElement | null) {
  node.transportMedia = media // for startPlayers()
  let peaks: Float32Array | null = null
  let loading = ''

  node.addCustomWidget({
    name: 'scrub',
    type: 'scrub',
    value: null,
    computeSize: (w: number) => [w, 44],
    draw(ctx: CanvasRenderingContext2D, _n: any, width: number, y: number) {
      const el = media(), w = width - M * 2, h = 44
      const frac = el && isFinite(el.duration) && el.duration > 0 ? el.currentTime / el.duration : 0
      ctx.fillStyle = '#1b1b1b'
      ctx.fillRect(M, y, w, h)
      const mid = y + h / 2 + 4
      for (let px = 0; px < w; px += 2) {
        const p = peaks ? peaks[Math.floor((px / w) * peaks.length)] : 0.04 // flat line without a waveform
        ctx.fillStyle = px / w < frac ? '#6cf' : '#4a5560'
        const bh = Math.max(1, p * (h - 16))
        ctx.fillRect(M + px, mid - bh / 2, 1.5, bh)
      }
      ctx.fillStyle = '#fff'
      ctx.fillRect(M + frac * w - 1, y, 2, h)
      ctx.font = '11px Arial'
      ctx.textAlign = 'left'
      ctx.fillStyle = '#aaa'
      ctx.fillText(el ? `${mmss(el.currentTime)} / ${mmss(el.duration)}` : 'no file', M + 4, y + 11)
      ctx.strokeStyle = '#555'
      ctx.strokeRect(M, y, w, h)
    },
    mouse(e: { type: string }, [x]: number[], _n: any, width: number) {
      const el = media()
      if (el && isFinite(el.duration) && (e.type.endsWith('down') || e.type.endsWith('move')))
        el.currentTime = clamp01((x - M) / (width - M * 2)) * el.duration
      return true
    }
  })

  const BUTTONS = ['start', 'back', 'play', 'stop', 'fwd']
  node.addCustomWidget({
    name: 'transport',
    type: 'transport',
    value: null,
    computeSize: (w: number) => [w, 24],
    draw(ctx: CanvasRenderingContext2D, _n: any, width: number, y: number) {
      const el = media(), cw = (width - M * 2) / BUTTONS.length
      BUTTONS.forEach((b, i) => {
        const x = M + i * cw
        ctx.fillStyle = '#222'
        ctx.fillRect(x + 1, y, cw - 2, 22)
        ctx.strokeStyle = '#555'
        ctx.strokeRect(x + 1, y, cw - 2, 22)
        ctx.fillStyle = el ? '#ddd' : '#666'
        icon(ctx, b === 'play' && el && !el.paused ? 'pause' : b, x + cw / 2, y + 11)
      })
    },
    mouse(e: { type: string }, [x]: number[], _n: any, width: number) {
      const el = media()
      if (!el || !e.type.endsWith('down')) return true
      const b = BUTTONS[Math.floor(clamp01((x - M) / (width - M * 2)) * BUTTONS.length * 0.9999)]
      if (b === 'start') el.currentTime = 0
      else if (b === 'back') el.currentTime = Math.max(0, el.currentTime - 10)
      else if (b === 'play') el.paused ? el.play() : el.pause()
      else if (b === 'stop') el.pause(), (el.currentTime = 0)
      else if (b === 'fwd') el.currentTime = Math.min(el.duration || 0, el.currentTime + 10)
      return true
    }
  })

  /** Call when the file changes ('' = no file). */
  return async (path: string) => {
    loading = path
    peaks = null
    if (!path) return
    const p = await loadPeaks(path)
    if (loading === path) peaks = p // ignore a slow decode of a file that was since replaced
  }
}
