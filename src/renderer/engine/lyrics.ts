// Timed lyrics / subtitles: LRC, SRT and WebVTT read into one list of cues (pure; tested in test/lyrics.test.ts).
// The Text node keeps them in its text box as LRC lines ("[01:02.50]words"), so they're saved with the scene and editable.

/** Shown from `t` (seconds) until the next cue; an empty text clears the screen. Sorted by time. */
export type Cue = { t: number; text: string }

/** Where timed text follows: the last Audio In playing a file (its playhead), else the master clock. */
export const playhead = { el: null as HTMLMediaElement | null }

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim()

/** The cues in an LRC, SRT or WebVTT text, or null if it has no timings (plain lines). */
export function parseTimed(src: string): Cue[] | null {
  const text = src.replace(/^﻿/, '')
  const cues = /-->/.test(text) ? blocks(text) : /^\s*\[\d+:\d/m.test(text) ? lrc(text) : []
  return cues.length ? cues : null
}

// LRC: "[mm:ss.xx]words", several stamps on a line for a repeated line, "[offset:+500]" (ms; + = sooner)
function lrc(text: string): Cue[] {
  let offset = 0
  const cues: Cue[] = []
  for (const raw of text.split(/\r?\n/)) {
    const off = /^\s*\[offset:\s*([+-]?\d+)\s*\]/i.exec(raw)
    if (off) offset = Number(off[1]) / 1000
    const times: number[] = []
    let rest = raw.trim(), m: RegExpExecArray | null
    while ((m = /^\[(\d+):(\d{1,2}(?:[.:]\d+)?)\]/.exec(rest))) times.push(Number(m[1]) * 60 + Number(m[2].replace(':', '.'))), (rest = rest.slice(m[0].length).trimStart())
    const words = tidy(rest.replace(/<\d+:\d+(?:[.:]\d+)?>/g, '')) // enhanced LRC's word stamps: shown as the whole line
    for (const t of times) cues.push({ t, text: words }) // a line with no stamp (metadata like [ar:…]) adds nothing
  }
  return cues.map((c) => ({ ...c, t: Math.max(0, c.t - offset) })).sort((a, b) => a.t - b.t)
}

// SRT / VTT: blocks of "start --> end" then the text; the screen clears at the end unless the next starts first
function blocks(text: string): Cue[] {
  const secs = (s: string) => s.trim().replace(',', '.').split(':').map(Number).reduce((a, b) => a * 60 + b, 0) // [hh:]mm:ss.mmm
  const shown: (Cue & { end: number })[] = []
  for (const block of text.split(/\r?\n\s*\r?\n/)) {
    const lines = block.split(/\r?\n/), i = lines.findIndex((l) => l.includes('-->'))
    if (i < 0) continue
    const [a, b] = lines[i].split('-->')
    const t = secs(a), end = secs(b.trim().split(/\s+/)[0]) // VTT cue settings follow the end time
    const words = tidy(lines.slice(i + 1).join(' ').replace(/<[^>]*>/g, '').replace(/\{\\[^}]*\}/g, '')) // VTT / SRT styling tags
    if (isFinite(t) && isFinite(end) && words) shown.push({ t, end, text: words })
  }
  shown.sort((a, b) => a.t - b.t)
  return shown.flatMap((c, i) => [{ t: c.t, text: c.text }, ...(i + 1 < shown.length && shown[i + 1].t <= c.end ? [] : [{ t: c.end, text: '' }])])
}

/** The text showing at time `t`. */
export function cueAt(cues: Cue[], t: number) {
  let lo = 0, hi = cues.length - 1, found = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (cues[mid].t <= t) (found = mid), (lo = mid + 1)
    else hi = mid - 1
  }
  return found < 0 ? '' : cues[found].text
}

/** Cues as LRC lines, for the Text node's text box. */
export const toLrc = (cues: Cue[]) =>
  cues.map((c) => `[${String(Math.floor(c.t / 60)).padStart(2, '0')}:${(c.t % 60).toFixed(2).padStart(5, '0')}]${c.text}`)
