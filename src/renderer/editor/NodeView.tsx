import { Handle, Position, type NodeProps } from '@xyflow/react'
import { memo, useReducer, useRef, useState } from 'react'
import type { GraphNode, Slot, Widget } from '../engine/graph'
import { describe, midi } from '../engine/midi'
import { setText, useLive } from './live'
import { KIND_NAME, slotKind } from './kinds'

const fmt = (v: number, precision?: number) => (precision === 0 ? String(Math.round(v)) : Number(v).toFixed(3))
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Inline text box: Enter / blur commits, Esc cancels. (Electron has no window.prompt.) */
function InlineEdit({ value, onDone, type = 'text', label }: { value: string; onDone: (v: string | null) => void; type?: string; label: string }) {
  return (
    <input
      className="inline-edit nodrag"
      aria-label={label}
      type={type}
      step="any"
      autoFocus
      defaultValue={value}
      onFocus={(e) => e.currentTarget.select()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onDone(e.currentTarget.value)
        if (e.key === 'Escape') onDone(null)
        e.stopPropagation() // keep editor shortcuts (delete, F, P) out of the box
      }}
      onBlur={(e) => onDone(e.currentTarget.value)}
    />
  )
}

function Slider({ w }: { w: Widget }) {
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), reset = useRef<HTMLButtonElement>(null)
  const [editing, setEditing] = useState(false)
  const [menu, setMenu] = useState(false)
  const { min, max, step, precision, default: def } = w.options
  const zero = min <= 0 && max >= 0 ? 0 : min // "off" for most params; the min when 0 is out of range
  const set = (v: number) => {
    w.value = Math.min(max, Math.max(min, v))
    w.callback?.(w.value)
    if (input.current) input.current.value = String(w.value)
  }
  useLive(() => {
    const el = box.current
    if (!el) return
    ;(el.children[0] as HTMLElement).style.width = `${clamp01((w.value - min) / (max - min)) * 100}%`
    const marker = el.children[1] as HTMLElement
    marker.style.display = w.marker == null ? 'none' : ''
    if (w.marker != null) marker.style.left = `${clamp01((w.marker - min) / (max - min)) * 100}%`
    const m = (w as any).midi
    setText(el.children[2], (w as any).learning ? 'move a MIDI control…' : (w.label ?? `${w.name}  ${fmt(w.value, precision)}`) + (m ? '  ᴹ' : ''))
    if (input.current && document.activeElement !== input.current && Number(input.current.value) !== w.value) input.current.value = String(w.value)
    reset.current?.classList.toggle('changed', def !== undefined && Math.abs(w.value - def) > 1e-9)
    el.classList.toggle('on-remote', !!(w as any).remote)
  })
  return (
    <div className="w-slider" ref={box} onContextMenu={(e) => (e.preventDefault(), e.stopPropagation(), setMenu(true))}>
      <div className="fill" />
      <div className="marker" />
      <span className="txt" />
      <input
        ref={input}
        className="nodrag"
        type="range"
        aria-label={w.name}
        title="Double-click: type a value · right-click: reset / zero · Delete: reset · 0: zero"
        min={min}
        max={max}
        step={step ?? (max - min) / 1000}
        defaultValue={w.value}
        onInput={(e) => {
          w.value = Number(e.currentTarget.value)
          w.callback?.(w.value)
        }}
        onDoubleClick={() => setEditing(true)}
        onKeyDown={(e) => {
          if (e.key === 'Delete' || e.key === 'Backspace') set(def ?? zero)
          else if (e.key === '0') set(zero)
          else return
          e.preventDefault()
          e.stopPropagation() // don't let the editor delete the node
        }}
      />
      {def !== undefined && (
        <button ref={reset} className="reset nodrag" title={`Reset to ${fmt(def, precision)}`} aria-label={`Reset ${w.name} to default`} onClick={() => set(def)}>
          ↺
        </button>
      )}
      {menu && (
        <div className="slider-menu nodrag" role="menu" onMouseLeave={() => setMenu(false)} onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
          {def !== undefined && (
            <button role="menuitem" onClick={() => (set(def), setMenu(false))}>
              Reset to default ({fmt(def, precision)})
            </button>
          )}
          <button role="menuitem" onClick={() => (set(zero), setMenu(false))}>
            {zero === 0 ? 'Set to 0' : `Set to min (${fmt(zero, precision)})`}
          </button>
          <button role="menuitem" onClick={() => (setMenu(false), setEditing(true))}>
            Type a value…
          </button>
          <button
            role="menuitem"
            onClick={() => {
              setMenu(false)
              ;(w as any).learning = true
              midi.learning = (m) => {
                ;(w as any).learning = false
                if (m.kind === 'cc') (w as any).midi = { ch: m.ch, cc: m.num }
              }
            }}
          >
            MIDI learn (move a knob / fader)
          </button>
          <RemoteItem w={w} done={() => setMenu(false)} />
          {(w as any).midi && (
            <button role="menuitem" onClick={() => ((w as any).midi = null, setMenu(false))}>
              Forget MIDI ({describe({ kind: 'cc', ch: (w as any).midi.ch, num: (w as any).midi.cc })})
            </button>
          )}
        </div>
      )}
      {editing && (
        <InlineEdit
          label={`${w.name} exact value`}
          type="number"
          value={String(w.value)}
          onDone={(v) => {
            setEditing(false)
            if (v !== null && v.trim() !== '' && isFinite(Number(v))) set(Number(v))
          }}
        />
      )}
    </div>
  )
}

function Combo({ w }: { w: Widget }) {
  const [, refresh] = useReducer((x) => x + 1, 0) // option lists can change (devices, displays): re-read on open
  const sel = useRef<HTMLSelectElement>(null)
  const values: string[] = (typeof w.options.values === 'function' ? w.options.values() : w.options.values) ?? []
  useLive(() => {
    if (sel.current && sel.current.value !== String(w.value) && document.activeElement !== sel.current) refresh()
  })
  return (
    <label className="w-combo">
      <span className="name">{w.name}</span>
      <select
        ref={sel}
        className="nodrag nowheel"
        value={w.value ?? ''}
        onFocus={() => (w.options.onOpen?.(), refresh())}
        onMouseDown={() => (w.options.onOpen?.(), refresh())}
        onChange={(e) => {
          w.value = e.target.value
          w.callback?.(w.value)
          refresh()
        }}
      >
        {!values.includes(w.value) && <option value={w.value ?? ''}>{w.value || '—'}</option>}
        {values.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
    </label>
  )
}

function Toggle({ w }: { w: Widget }) {
  const box = useRef<HTMLInputElement>(null)
  useLive(() => {
    if (box.current && box.current.checked !== !!w.value) box.current.checked = !!w.value
  })
  return (
    <label className="w-toggle">
      <span>{w.name}</span>
      <input
        ref={box}
        className="nodrag"
        type="checkbox"
        defaultChecked={!!w.value}
        onChange={(e) => {
          w.value = e.target.checked
          w.callback?.(w.value)
        }}
      />
    </label>
  )
}

function Button({ w }: { w: Widget }) {
  const b = useRef<HTMLButtonElement>(null)
  useLive(() => setText(b.current, w.label || w.name))
  return <button ref={b} className="w-button nodrag" onClick={() => w.callback?.(w.value)} />
}

function Text({ w }: { w: Widget }) {
  const t = useRef<HTMLInputElement>(null)
  useLive(() => {
    if (t.current && document.activeElement !== t.current && t.current.value !== String(w.value)) t.current.value = String(w.value)
  })
  return (
    <label className="w-text">
      <span>{w.name}</span>
      <input
        ref={t}
        className="nodrag"
        defaultValue={w.value}
        onChange={(e) => {
          w.value = e.target.value
          w.callback?.(w.value)
        }}
      />
    </label>
  )
}

/** Widgets that draw themselves (waveform scrubber, transport): a canvas, redrawn every frame. */
function Custom({ w, node }: { w: Widget; node: GraphNode }) {
  const c = useRef<HTMLCanvasElement>(null)
  const height = w.computeSize?.(200)[1] ?? 24
  useLive(() => {
    const el = c.current
    if (!el || !el.clientWidth) return
    const dpr = devicePixelRatio, W = el.clientWidth
    if (el.width !== Math.round(W * dpr)) (el.width = Math.round(W * dpr)), (el.height = Math.round(height * dpr))
    const ctx = el.getContext('2d')
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, height)
    w.draw?.(ctx, node, W, 0)
  })
  const send = (e: React.PointerEvent<HTMLCanvasElement>, type: string) => {
    const r = e.currentTarget.getBoundingClientRect()
    w.mouse?.({ type }, [e.clientX - r.left, e.clientY - r.top], node, r.width)
  }
  return (
    <canvas
      ref={c}
      className="w-custom nodrag"
      style={{ height }}
      onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), send(e, 'mousedown'))}
      onPointerMove={(e) => e.buttons && send(e, 'mousemove')}
      onPointerUp={(e) => send(e, 'mouseup')}
    />
  )
}

/** Multi-line code (Custom shader): applies on blur or ⌘/Ctrl+Enter. */
function Code({ w }: { w: Widget }) {
  const t = useRef<HTMLTextAreaElement>(null)
  const apply = () => t.current && t.current.value !== w.value && ((w.value = t.current.value), w.callback?.(w.value))
  return (
    <textarea
      ref={t}
      className="w-code nodrag nowheel"
      aria-label={w.name}
      spellCheck={false}
      defaultValue={w.value}
      onBlur={apply}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) e.preventDefault(), apply()
        if (e.key === 'Tab') e.preventDefault(), document.execCommand('insertText', false, '  ')
        e.stopPropagation()
      }}
    />
  )
}

/** Read-only status line (e.g. shader compile errors), from w.label. */
function Info({ w }: { w: Widget }) {
  const d = useRef<HTMLDivElement>(null)
  useLive(() => {
    setText(d.current, w.label ?? '')
    d.current?.classList.toggle('err', !!w.label?.startsWith('⚠'))
  })
  return <div ref={d} className="w-info" role="status" />
}

const RemoteItem = ({ w, done }: { w: Widget; done: () => void }) => (
  <button role="menuitem" onClick={() => (((w as any).remote = !(w as any).remote), done())}>
    {(w as any).remote ? 'Remove from phone remote' : 'Show on phone remote'}
  </button>
)

/** Switches, dropdowns and buttons: right-click to put them on the phone remote (sliders have it in their own menu). */
function RemoteMenu({ w, children }: { w: Widget; children: React.ReactNode }) {
  const [menu, setMenu] = useState(false)
  const on = !!(w as any).remote
  return (
    <div className={`w-remote${on ? ' on-remote' : ''}`} title={on ? 'On the phone remote (right-click to remove)' : undefined} onContextMenu={(e) => (e.preventDefault(), e.stopPropagation(), setMenu(true))}>
      {children}
      {menu && (
        <div className="slider-menu nodrag" role="menu" onMouseLeave={() => setMenu(false)} onKeyDown={(e) => e.key === 'Escape' && setMenu(false)}>
          <RemoteItem w={w} done={() => setMenu(false)} />
        </div>
      )}
    </div>
  )
}

const WIDGETS = { slider: Slider, combo: Combo, toggle: Toggle, button: Button, text: Text, code: Code, info: Info }

function InputRow({ node, s }: { node: GraphNode; s: Slot }) {
  const t = useRef<HTMLSpanElement>(null)
  useLive(() => setText(t.current, s.label ?? s.name))
  // a connected input hands the pointer to its wire's end (grab it to move / unplug); an empty one can start a wire
  const connected = [...(node.graph?.links.values() ?? [])].some((l) => l.to === node.id && l.in === s.name)
  return (
    <div className="slot in">
      <Handle
        type="target"
        position={Position.Left}
        id={`i:${s.name}`}
        className={`h-${slotKind(s, 'in')}${connected ? ' connected' : ''}`}
        isConnectableStart={!connected}
        title={`Takes a ${KIND_NAME[slotKind(s, 'in')]}${connected ? '' : '. Drag to wire it to a new node'}`}
      />
      <span ref={t} />
    </div>
  )
}

function OutputRow({ s }: { s: Slot }) {
  const t = useRef<HTMLSpanElement>(null), bar = useRef<HTMLDivElement>(null)
  useLive(() => {
    const v = s.data
    const num = s.type === 'number' && typeof v === 'number'
    setText(t.current, num ? `${s.name} ${v.toFixed(2)}` : s.name)
    if (bar.current) bar.current.style.width = num ? `${clamp01(Math.abs(v)) * 40}px` : '0'
  })
  return (
    <div className="slot out">
      <span ref={t} />
      <div ref={bar} className="meter" />
      <Handle type="source" position={Position.Right} id={`o:${s.name}`} className={`h-${slotKind(s, 'out')}`} title={`Gives a ${KIND_NAME[slotKind(s, 'out')]}. Drag to make a new wire`} />
    </div>
  )
}

export type AVFlowNode = { id: string; data: { node: GraphNode; rev: number }; type: 'av' }

/** A node card. `rev` changes when the node itself changes (collapse, rename) so memo re-renders it. */
export const NodeView = memo(function NodeView({ data, selected }: NodeProps<any>) {
  const node: GraphNode = data.node
  const dot = useRef<HTMLSpanElement>(null)
  useLive(() => dot.current?.classList.toggle('err', node.boxcolor === '#f33'))
  const collapsed = !!node.flags.collapsed
  const toggle = () => ((node.flags.collapsed = !collapsed), node.graph?.changed())
  const off = !!node.flags.bypass
  const [renaming, setRenaming] = useState(false)
  return (
    <div className={`av-node t-${node.type.replace(/\W+/g, '-')}${selected ? ' selected' : ''}${collapsed ? ' collapsed' : ''}${off ? ' bypassed' : ''}`}>
      <div className="head">
        <button className="fold nodrag" onClick={toggle} aria-label={collapsed ? 'Expand node' : 'Collapse node'} aria-expanded={!collapsed}>
          {collapsed ? '▸' : '▾'}
        </button>
        {renaming ? (
          <InlineEdit
            label="Node name"
            value={node.title}
            onDone={(v) => {
              setRenaming(false)
              if (v?.trim()) (node.title = v.trim()), node.graph?.changed()
            }}
          />
        ) : (
          <span className="title" title="Double-click to rename" onDoubleClick={() => setRenaming(true)}>
            {node.title}
          </span>
        )}
        <span ref={dot} className="dot" title="red: this node has a problem (see its file / source)" />
        {node.outputs.length > 0 && (
          <button
            className="power nodrag"
            onClick={() => ((node.flags.bypass = !off), node.graph?.changed())}
            aria-pressed={!off}
            aria-label={off ? 'Bypassed: turn node back on (B)' : 'Bypass node (B)'}
            title={off ? 'Bypassed: its picture passes straight through. Click (or B) to turn it back on' : 'Bypass (B): switch it off without unwiring'}
          >
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M8 1.5v6M4.2 4a5.2 5.2 0 1 0 7.6 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          </button>
        )}
        {collapsed && (
          // keep every handle so wires stay attached; stacked on the title bar
          <>
            {node.inputs.map((s) => (
              <Handle key={s.name} type="target" position={Position.Left} id={`i:${s.name}`} className={`h-${slotKind(s, 'in')}`} />
            ))}
            {node.outputs.map((s) => (
              <Handle key={s.name} type="source" position={Position.Right} id={`o:${s.name}`} className={`h-${slotKind(s, 'out')}`} />
            ))}
          </>
        )}
      </div>
      {!collapsed && (
        <>
          <div className="slots">
            <div className="ins">
              {node.inputs.map((s) => (
                <InputRow key={s.name} node={node} s={s} />
              ))}
            </div>
            <div className="outs">
              {node.outputs.map((s) => (
                <OutputRow key={s.name} s={s} />
              ))}
            </div>
          </div>
          <div className="widgets">
            {node.widgets.map((w, i) => {
              const C = WIDGETS[w.type]
              if (C && ['toggle', 'combo', 'button'].includes(w.type))
                return (
                  <RemoteMenu key={w.name + i} w={w}>
                    <C w={w} />
                  </RemoteMenu>
                )
              return C ? <C key={w.name + i} w={w} /> : w.draw ? <Custom key={w.name + i} w={w} node={node} /> : null
            })}
          </div>
        </>
      )}
    </div>
  )
})
