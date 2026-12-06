// Phone remote: which controls it shows, and applying what it sends (tested in test/remote.test.ts).
// A control is on the remote when its widget has `remote = true` (right-click it → "Show on phone remote").
import type { Graph, Widget } from './graph'

export const REMOTE_KINDS = ['slider', 'toggle', 'combo', 'button']

export function remoteControls(graph: Graph) {
  return graph.nodes.flatMap((n) =>
    n.widgets
      .filter((w: any) => w.remote && REMOTE_KINDS.includes(w.type))
      .map((w) => {
        const values = w.type === 'combo' ? (typeof w.options.values === 'function' ? w.options.values() : w.options.values) : undefined
        return { id: `${n.id}:${w.name}`, node: n.title, name: w.label && w.type === 'button' ? w.label : w.name, type: w.type, value: w.value, min: w.options?.min, max: w.options?.max, step: w.options?.step, values }
      })
  )
}

/**
 * Apply a value the phone sent to the control `id` (`<node id>:<widget name>`). It comes off the network, so only
 * controls marked for the remote can be changed, and the value must fit the control: a number in range, a listed option.
 */
export function applyRemote(graph: Graph, id: string, value: unknown) {
  const i = id.indexOf(':'), n = graph.getNodeById(Number(id.slice(0, i)))
  const w: Widget | undefined = n?.widgets.find((w: any) => w.name === id.slice(i + 1) && w.remote)
  if (!w) return false
  if (w.type === 'button') return w.callback?.(w.value), true
  let v: any
  if (w.type === 'slider') {
    if (typeof value !== 'number' || !isFinite(value)) return false
    v = Math.min(w.options.max, Math.max(w.options.min, value))
  } else if (w.type === 'toggle') v = !!value
  else if (w.type === 'combo') {
    const values = typeof w.options.values === 'function' ? w.options.values() : w.options.values
    if (!values?.includes(value)) return false
    v = value
  } else return false
  w.value = v
  w.callback?.(v) // whole-number sliders snap here, toggles start / stop things
  return true
}
