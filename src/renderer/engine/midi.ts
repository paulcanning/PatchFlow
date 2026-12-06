// MIDI in: Web MIDI (Electron allows it, see the permission handler in main). Feeds MIDI In nodes and slider mappings.
import type { Graph, Widget } from './graph'

export interface MidiMsg {
  kind: 'cc' | 'note'
  ch: number // 1-16
  num: number // CC number or note number
  value: number // 0..1 (CC value / note velocity, 0 = note off)
  input: string
}

export const midi = {
  inputs: [] as string[],
  last: new Map<string, number>(), // `${kind}:${ch}:${num}` → value, so a node can read the current position any time
  listeners: new Set<(m: MidiMsg) => void>(),
  learning: null as null | ((m: MidiMsg) => void) // next message goes here instead (MIDI learn)
}
let graph: Graph | null = null

export async function initMidi(g: Graph) {
  graph = g
  if (!navigator.requestMIDIAccess) return
  try {
    const access = await navigator.requestMIDIAccess()
    const hook = () => {
      midi.inputs = [...access.inputs.values()].map((i) => i.name ?? 'MIDI input')
      access.inputs.forEach((i) => (i.onmidimessage = (e) => handleMidi(e.data, i.name ?? '')))
    }
    hook()
    access.onstatechange = hook // controllers plugged in later
  } catch (e) {
    console.warn('MIDI unavailable:', e)
  }
}

/** One raw MIDI message (exported so the self-test can play a controller). */
export function handleMidi(data: Uint8Array | number[], input = '') {
  const [status, d1, d2 = 0] = data
  const type = status & 0xf0, ch = (status & 0x0f) + 1
  let m: MidiMsg | null = null
  if (type === 0xb0) m = { kind: 'cc', ch, num: d1, value: d2 / 127, input }
  else if (type === 0x90 || type === 0x80) m = { kind: 'note', ch, num: d1, value: type === 0x90 ? d2 / 127 : 0, input }
  if (!m) return
  midi.last.set(`${m.kind}:${m.ch}:${m.num}`, m.value)
  if (midi.learning) {
    if (m.kind === 'note' && m.value === 0) return // learn on press, not release
    const learn = midi.learning
    midi.learning = null
    return learn(m)
  }
  midi.listeners.forEach((f) => f(m))
  // sliders mapped with "MIDI learn": the controller sweeps the slider's whole range
  if (m.kind !== 'cc' || !graph) return
  for (const n of graph.nodes)
    for (const w of n.widgets) {
      const map = (w as any).midi
      if (map && map.ch === m.ch && map.cc === m.num) setFromMidi(w, m.value)
    }
}

function setFromMidi(w: Widget, v: number) {
  const { min, max, step } = w.options
  let x = min + v * (max - min)
  if (step) x = Math.round(x / step) * step
  w.value = x
  w.callback?.(x)
}

export const describe = (m: { kind: string; ch: number; num: number }) =>
  m.kind === 'cc' ? `CC ${m.num} · ch ${m.ch}` : `note ${['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m.num % 12]}${Math.floor(m.num / 12) - 1} · ch ${m.ch}`
