import type { Graph, Widget } from './engine/graph'

// Snapshots: 8 stored "looks" (every slider / dropdown / switch), recalled with an optional morph.
// Sources, output windows and recording are left alone, so recalling a look never cuts your input or a screen.
const KINDS = ['slider', 'combo', 'toggle']
const SKIP = new Set(['source', 'display', 'monitor', 'loop', 'record', 'warp', 'edit warp', 'show fps', 'syphon', 'syphon size', 'stream', 'stream size', 'mode@output/Output'])
const keep = (nodeType: string, w: Widget) => KINDS.includes(w.type) && !SKIP.has(w.name) && !SKIP.has(`${w.name}@${nodeType}`)

type Snap = Record<number, Record<string, any>>
export let snapshots: (Snap | null)[] = Array(8).fill(null)
let morph: { tweens: { w: Widget; a: number; b: number }[]; start: number; ms: number } | null = null

export function storeSnapshot(graph: Graph, i: number) {
  snapshots[i] = Object.fromEntries(graph.nodes.map((n) => [n.id, Object.fromEntries(n.widgets.filter((w) => keep(n.type, w)).map((w) => [w.name, w.value]))]))
}

export function recallSnapshot(graph: Graph, i: number, seconds: number) {
  const s = snapshots[i]
  if (!s) return false
  const tweens = []
  for (const n of graph.nodes) {
    const vals = s[n.id]
    if (!vals) continue
    for (const w of n.widgets) {
      if (!keep(n.type, w) || !(w.name in vals) || vals[w.name] === w.value) continue
      if (w.type === 'slider' && seconds > 0) tweens.push({ w, a: w.value, b: vals[w.name] })
      else (w.value = vals[w.name]), w.callback?.(w.value) // switches and dropdowns change at once
    }
  }
  morph = tweens.length ? { tweens, start: performance.now(), ms: seconds * 1000 } : null
  return true
}

/** Advance a running morph (call once a frame). */
export function tickSnapshots() {
  if (!morph) return
  const t = Math.min(1, (performance.now() - morph.start) / morph.ms), e = t * t * (3 - 2 * t)
  for (const { w, a, b } of morph.tweens) {
    w.value = a + (b - a) * e
    w.callback?.(w.value) // whole-number sliders snap in their callback
  }
  if (t >= 1) morph = null
}

export const loadSnapshots = (s: any) => (snapshots = Array.from({ length: 8 }, (_, i) => s?.[i] ?? null))
