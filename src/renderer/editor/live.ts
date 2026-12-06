import { useEffect, useRef } from 'react'

// Values that change every frame (slider markers, meters, labels, the scrubber) are written straight to the DOM by these
// updaters, run once per frame from the main loop. React only re-renders on structural changes (nodes, wires, groups).
const live = new Set<() => void>()
export const runLive = () => live.forEach((f) => f())

export function useLive(fn: () => void) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    const f = () => ref.current()
    live.add(f)
    f()
    return () => void live.delete(f)
  }, [])
}

/** Set text only when it changed (cheap to call every frame). */
export function setText(el: Element | null, text: string) {
  if (el && el.textContent !== text) el.textContent = text
}
