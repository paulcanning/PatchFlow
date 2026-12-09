import { useEffect, useMemo, useRef, useState } from 'react'
import { createNode, registry } from '../engine/graph'

export interface MenuItem {
  label: string
  run: () => void
}

/** Right-click / dropped-wire menu: searchable node list (optionally only types that fit `accepts`), or plain items. */
export function AddMenu({ x, y, accepts, items, prefabs, onPick, onClose }: {
  x: number
  y: number
  accepts?: (type: string) => boolean
  items?: MenuItem[]
  prefabs?: MenuItem[] // listed under the nodes, searched with them
  onPick?: (type: string) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const types = useMemo(() => [...registry.keys()].filter((t) => !accepts || accepts(t)).sort(), [accepts])
  const shown = types.filter((t) => t.toLowerCase().includes(q.toLowerCase()))
  const byCat = new Map<string, string[]>()
  for (const t of shown) {
    const c = t.split('/')[0]
    byCat.set(c, [...(byCat.get(c) ?? []), t])
  }
  useEffect(() => {
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && onClose()
    addEventListener('pointerdown', away, true)
    return () => removeEventListener('pointerdown', away, true)
  }, [onClose])
  // keep on screen
  const left = Math.min(x, innerWidth - 240), top = Math.min(y, innerHeight - 340)

  return (
    <div className="add-menu" ref={box} style={{ left, top }} role="menu">
      {items ? (
        items.map((it) => (
          <button key={it.label} role="menuitem" onClick={() => (it.run(), onClose())}>
            {it.label}
          </button>
        ))
      ) : (
        <>
          <input
            autoFocus
            placeholder="Add node…"
            aria-label="Search nodes"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose()
              if (e.key === 'Enter' && shown[0]) onPick?.(shown[0])
              e.stopPropagation()
            }}
          />
          <div className="list">
            {[...byCat].map(([cat, ts]) => (
              <div key={cat}>
                <div className="cat">{cat}</div>
                {ts.map((t) => (
                  <button key={t} role="menuitem" onClick={() => onPick?.(t)}>
                    {t.split('/').pop()}
                  </button>
                ))}
              </div>
            ))}
            {prefabs && (
              <div>
                <div className="cat">prefabs</div>
                {prefabs
                  .filter((p) => p.label.toLowerCase().includes(q.toLowerCase()))
                  .map((p, i) => (
                    <button key={i} role="menuitem" onClick={() => (p.run(), onClose())}>
                      {p.label}
                    </button>
                  ))}
              </div>
            )}
            {!shown.length && !prefabs?.some((p) => p.label.toLowerCase().includes(q.toLowerCase())) && <div className="empty">nothing matches</div>}
          </div>
        </>
      )}
    </div>
  )
}

/** Slot types each node type has, read once from a throwaway instance (some constructors allocate media / geometry). */
const slotCache = new Map<string, { ins: string[]; outs: string[] }>()
function slots(type: string) {
  if (!slotCache.has(type)) {
    const n = createNode(type)
    slotCache.set(type, { ins: n?.inputs.map((s) => s.type) ?? [], outs: n?.outputs.map((s) => s.type) ?? [] })
    n?.onRemoved?.()
  }
  return slotCache.get(type)
}
/** Does `type` have a slot that fits a wire of `slotType` (an input if the wire comes from an output)? */
export const fits = (type: string, slotType: string, needInput: boolean) => (needInput ? slots(type).ins : slots(type).outs).includes(slotType)
