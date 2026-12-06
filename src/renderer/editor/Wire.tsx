import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react'

/**
 * A wire. Hover thickens it; selected it turns white with a glow and shows a × to delete it.
 * The grab-dots at its ends (React Flow's reconnect anchors, styled in editor.css) pick the wire up to move / unplug it.
 */
export function Wire(p: EdgeProps<any>) {
  const [path, mx, my] = getBezierPath(p)
  const colour = p.data?.colour ?? '#888'
  return (
    <>
      <BaseEdge
        id={p.id}
        path={path}
        interactionWidth={20}
        className={`wire${p.selected ? ' selected' : ''}`}
        style={{ stroke: p.selected ? '#fff' : colour, strokeDasharray: p.data?.dash, strokeLinecap: p.data?.dash ? 'round' : undefined, filter: p.selected ? `drop-shadow(0 0 4px ${colour})` : undefined }}
      />
      {p.selected && (
        <EdgeLabelRenderer>
          <button
            className="wire-delete nodrag nopan"
            style={{ transform: `translate(-50%, -50%) translate(${mx}px, ${my}px)` }}
            title="Delete this wire (or press Delete)"
            aria-label="Delete wire"
            onClick={() => p.data?.remove?.()}
          >
            ×
          </button>
        </EdgeLabelRenderer>
      )}
    </>
  )
}
