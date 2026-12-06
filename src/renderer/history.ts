import type { Graph } from './engine/graph'

// Undo / redo for the whole patch: nodes, wires, positions, groups, slider values, code, warp corners…
// A step is recorded shortly after the user stops interacting (a slider drag or node move = one step).
// Restoring changes only what differs (Graph.applyState), so undo never restarts media or closes windows.

const LIMIT = 100
// switching these from undo would start / stop things behind your back
const SKIP = new Set(['record', 'syphon', 'stream', 'show fps', 'edit warp'])

export function createHistory(graph: Graph, onChange: () => void) {
  const snap = () => JSON.stringify(graph.serialize())
  const past: string[] = [], future: string[] = [] // mutated in place: undo / redo hold references to them
  const pastIds: number[] = [], futureIds: number[] = []
  let current = snap(), timer = 0, restoring = false, id = 0, nextId = 1

  /** Record a step if anything changed since the last one. */
  function checkpoint() {
    clearTimeout(timer)
    if (restoring) return
    const now = snap()
    if (now === current) return
    past.push(current)
    pastIds.push(id)
    if (past.length > LIMIT) past.shift(), pastIds.shift()
    future.length = futureIds.length = 0
    current = now
    id = nextId++
    onChange()
  }
  const soon = () => (clearTimeout(timer), (timer = window.setTimeout(checkpoint, 300)))

  function go(from: string[], to: string[], fromIds: number[], toIds: number[]) {
    checkpoint() // an edit still settling counts as its own step
    if (!from.length) return
    to.push(current)
    toIds.push(id)
    id = fromIds.pop()
    restoring = true
    graph.applyState(JSON.parse(from.pop()), SKIP)
    restoring = false
    current = snap() // the graph's own serialisation, so the next comparison is like for like
    onChange()
  }

  return {
    soon,
    checkpoint,
    undo: () => go(past, future, pastIds, futureIds),
    redo: () => go(future, past, futureIds, pastIds),
    /** Identifies the current state (compare with the one you saved to know about unsaved changes). */
    stateId: () => (checkpoint(), id),
    /** After New / Open / restore: start a fresh history. */
    reset() {
      clearTimeout(timer)
      past.length = future.length = pastIds.length = futureIds.length = 0
      current = snap()
      id = nextId++
      onChange()
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0
  }
}
