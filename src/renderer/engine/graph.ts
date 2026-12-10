// The patch model: nodes, wires and run order. No DOM or three.js here, so it's unit-tested (test/graph.test.ts).
// Wires connect by slot NAME, not position, so adding / removing / reordering params never mis-wires a saved scene.

export type SlotType = 'texture' | 'number'
export interface Slot {
  name: string
  type: SlotType
  label?: string // display name (e.g. 'red' for 'hue' in rgb mode)
  data?: any // outputs: this frame's value
}
export interface Widget {
  type: string // slider | combo | toggle | button | text, or a custom widget with draw()
  name: string
  value: any
  callback?: (v: any) => void
  options?: any // slider: { min, max, precision }; combo: { values: string[] | () => string[] }
  label?: string // display override (live "slider → value" text, file names…)
  marker?: number | null // slider: the value actually in use when a wire moves it
  // custom widgets (waveform scrubber, transport)
  computeSize?: (width: number) => [number, number]
  draw?: (ctx: CanvasRenderingContext2D, node: GraphNode, width: number, y: number) => void
  mouse?: (e: { type: string }, pos: number[], node: GraphNode, width: number) => boolean
}
export interface Link {
  id: number
  from: number // node id
  out: string // output name
  to: number
  in: string // input name
}
export interface Group {
  id: number
  title: string
  pos: [number, number]
  size: [number, number]
}

/** Base node. The API mirrors the small part of litegraph the node classes were written against. */
export class GraphNode {
  static type = ''
  id = 0
  title = ''
  pos: [number, number] = [0, 0] // relative to its group when grouped
  group: number | null = null
  flags: { collapsed?: boolean; bypass?: boolean } = {}
  properties: Record<string, any> = {}
  inputs: Slot[] = []
  outputs: Slot[] = []
  widgets: Widget[] = []
  graph: Graph | null = null
  boxcolor: string | null = null // '#f33' = this node failed (shown as a red dot)
  size: [number, number] = [0, 0] // unused by the editor; kept so node code that sets it is harmless

  get type() {
    return (this.constructor as typeof GraphNode).type
  }

  addInput(name: string, type: SlotType) {
    this.inputs.push({ name, type })
  }
  addOutput(name: string, type: SlotType) {
    this.outputs.push({ name, type })
  }
  addWidget(type: string, name: string, value: any, callback?: (v: any) => void, options: any = {}): Widget {
    const w = { type, name, value, callback, options }
    this.widgets.push(w)
    return w
  }
  addCustomWidget(w: Widget) {
    this.widgets.push(w)
    return w
  }
  computeSize(): [number, number] {
    return this.size
  }

  getInputData(slot: number) {
    return this.graph?.inputData(this, this.inputs[slot]?.name)
  }
  getInputDataByName(name: string) {
    return this.graph?.inputData(this, name)
  }
  findInputSlot(name: string) {
    return this.inputs.findIndex((i) => i.name === name)
  }
  setOutputData(slot: number, v: any) {
    if (this.outputs[slot]) this.outputs[slot].data = v
  }
  getOutputData(slot: number) {
    return this.outputs[slot]?.data
  }
  /** Wire output `outSlot` to `target`'s input `inSlot` (by index, for code; links store names). */
  connect(outSlot: number, target: GraphNode, inSlot: number) {
    return this.graph?.connect(this, this.outputs[outSlot]?.name, target, target.inputs[inSlot]?.name) ?? null
  }

  // hooks
  onExecute?(): void
  onConfigure?(info: any): void
  onRemoved?(): void
  onSerialize?(o: any): void
  /** Picture inputs this node ignores this frame (a Switcher's decks not in play), so what feeds only them can rest. */
  idleInputs?(): string[]
  /** Undo / redo: set saved widget values on this live node (only ones that differ; `skip` = leave alone). */
  restoreValues?(info: any, skip: Set<string>): void

  serialize() {
    const o: any = { id: this.id, type: this.type, title: this.title, pos: [...this.pos], group: this.group, flags: { ...this.flags }, properties: structuredClone(this.properties) }
    this.onSerialize?.(o)
    return o
  }
  configure(info: any) {
    this.pos = toPos(info.pos)
    this.group = info.group ?? null
    this.flags = { ...(info.flags ?? {}) }
    if (info.title) this.title = info.title
    Object.assign(this.properties, info.properties ?? {})
    this.onConfigure?.(info)
  }
}

// litegraph saved positions as Float32Array → {"0": x, "1": y}
const toPos = (p: any): [number, number] => (p ? [Number(p[0] ?? 0), Number(p[1] ?? 0)] : [0, 0])

const isPicture = (s: Slot) => s.type === 'texture'
/** Bypass switches a node off without unwiring it; only nodes with outputs (an Output or recorder would just freeze). */
export const bypassed = (n: GraphNode | null) => !!n?.flags.bypass && n.outputs.length > 0

export const registry = new Map<string, typeof GraphNode>()
export function createNode(type: string): GraphNode | null {
  const C = registry.get(type)
  return C ? new (C as any)() : null
}

export class Graph {
  nodes: GraphNode[] = []
  links = new Map<number, Link>()
  groups: Group[] = []
  version = 0 // bumped on every structural change; the editor re-renders on it
  private lastId = 0
  private lastLinkId = 0
  private order: GraphNode[] | null = null
  private intoInput = new Map<string, Link>() // `${nodeId}:${inputName}` → link
  private listeners = new Set<() => void>()

  subscribe = (fn: () => void) => (this.listeners.add(fn), () => this.listeners.delete(fn))
  changed() {
    this.version++
    this.order = null
    this.intoInput = new Map([...this.links.values()].map((l) => [`${l.to}:${l.in}`, l]))
    this.listeners.forEach((fn) => fn())
  }

  add(n: GraphNode, id?: number) {
    n.id = id ?? ++this.lastId
    this.lastId = Math.max(this.lastId, n.id)
    n.graph = this
    this.nodes.push(n)
    this.changed()
    return n
  }
  remove(n: GraphNode) {
    for (const l of [...this.links.values()]) if (l.from === n.id || l.to === n.id) this.links.delete(l.id)
    this.nodes = this.nodes.filter((x) => x !== n)
    n.onRemoved?.()
    n.graph = null
    this.changed()
  }
  getNodeById(id: number) {
    return this.nodes.find((n) => n.id === id) ?? null
  }

  addGroup(title: string, pos: [number, number], size: [number, number], id?: number) {
    const g = { id: id ?? ++this.lastId, title, pos, size }
    this.lastId = Math.max(this.lastId, g.id)
    this.groups.push(g)
    this.changed()
    return g
  }
  removeGroup(g: Group) {
    for (const n of this.nodes) if (n.group === g.id) (n.pos = [n.pos[0] + g.pos[0], n.pos[1] + g.pos[1]]), (n.group = null)
    this.groups = this.groups.filter((x) => x !== g)
    this.changed()
  }
  /** Position in the editor's coordinates (grouped nodes store theirs relative to the group). */
  absPos(n: GraphNode): [number, number] {
    const g = n.group != null && this.groups.find((g) => g.id === n.group)
    return g ? [g.pos[0] + n.pos[0], g.pos[1] + n.pos[1]] : n.pos
  }

  /** Same type, different nodes, and no loop (an output feeding back into its own chain). */
  canConnect(a: GraphNode, out: string, b: GraphNode, inp: string) {
    const o = a?.outputs.find((s) => s.name === out), i = b?.inputs.find((s) => s.name === inp)
    if (!o || !i || o.type !== i.type || a === b) return false
    const seen = new Set<number>(), stack = [b.id]
    while (stack.length) {
      const id = stack.pop()
      if (id === a.id) return false
      if (seen.has(id)) continue
      seen.add(id)
      for (const l of this.links.values()) if (l.from === id) stack.push(l.to)
    }
    return true
  }
  /** An input takes one wire: connecting replaces whatever was plugged in. */
  connect(a: GraphNode, out: string, b: GraphNode, inp: string, id?: number): Link | null {
    if (!this.canConnect(a, out, b, inp)) return null
    const old = this.intoInput.get(`${b.id}:${inp}`)
    if (old) this.links.delete(old.id)
    const l = { id: id ?? ++this.lastLinkId, from: a.id, out, to: b.id, in: inp }
    this.lastLinkId = Math.max(this.lastLinkId, l.id)
    this.links.set(l.id, l)
    this.changed()
    return l
  }
  disconnect(id: number) {
    if (this.links.delete(id)) this.changed()
  }
  inputData(n: GraphNode, inp: string) {
    const l = this.intoInput.get(`${n.id}:${inp}`)
    return l ? this.getNodeById(l.from)?.outputs.find((o) => o.name === l.out)?.data : undefined
  }

  /** Depth of each node in the flow (sources = 0): run order and the Arrange columns. */
  levels() {
    const level = new Map<GraphNode, number>(), byId = new Map(this.nodes.map((n) => [n.id, n]))
    const indeg = new Map(this.nodes.map((n) => [n.id, 0]))
    for (const l of this.links.values()) indeg.set(l.to, (indeg.get(l.to) ?? 0) + 1)
    const queue = this.nodes.filter((n) => !indeg.get(n.id))
    queue.forEach((n) => level.set(n, 0))
    for (let i = 0; i < queue.length; i++) {
      const n = queue[i]
      for (const l of this.links.values()) {
        if (l.from !== n.id) continue
        const m = byId.get(l.to)
        if (!m) continue
        level.set(m, Math.max(level.get(m) ?? 0, level.get(n) + 1))
        indeg.set(m.id, indeg.get(m.id) - 1)
        if (!indeg.get(m.id)) queue.push(m)
      }
    }
    return level
  }
  runOrder() {
    if (!this.order) {
      const level = this.levels()
      this.order = [...this.nodes].sort((a, b) => (level.get(a) ?? 0) - (level.get(b) ?? 0))
    }
    return this.order
  }

  /**
   * Run every node once, upstream first. A node that throws is marked and skipped; the rest of the show goes on.
   * With `shown` (the nodes on screen besides the outputs), only what's seen runs: nodes that make numbers or have no
   * outputs (outputs, audio, MIDI, clocks…) always run, and pull in what they read; a picture nobody is looking at
   * (a hidden Switcher deck, an unwired generator) is skipped until it's needed again.
   */
  step(onError?: (n: GraphNode, e: unknown) => void, shown?: (GraphNode | null)[]) {
    if (!shown) return this.runOrder().forEach((n) => this.exec(n, onError))
    const done = new Set<GraphNode>(), into = new Map<number, Link[]>(), byId = new Map(this.nodes.map((n) => [n.id, n]))
    for (const l of this.links.values()) into.set(l.to, [...(into.get(l.to) ?? []), l])
    const isNumber = (n: GraphNode, l: Link) => n.inputs.find((i) => i.name === l.in)?.type === 'number'
    const pull = (n: GraphNode | undefined) => {
      if (!n || done.has(n)) return
      done.add(n)
      const links = into.get(n.id) ?? []
      for (const l of links) if (isNumber(n, l)) pull(byId.get(l.from)) // first: a Switcher's select decides which decks it needs
      const idle = bypassed(n) ? n.inputs.filter((i) => i !== n.inputs.find(isPicture)).map((i) => i.name) : (n.idleInputs?.() ?? [])
      for (const l of links) if (!isNumber(n, l) && !idle.includes(l.in)) pull(byId.get(l.from))
      this.exec(n, onError)
    }
    for (const n of this.runOrder()) if (!n.outputs.length || n.outputs.some((o) => o.type !== 'texture') || shown.includes(n)) pull(n)
  }
  private exec(n: GraphNode | null, onError?: (n: GraphNode, e: unknown) => void) {
    if (bypassed(n)) {
      // bypassed: it doesn't run; its first picture input goes straight out of its first picture output, the rest give nothing
      const into = n.inputs.find(isPicture), out = n.outputs.find(isPicture)
      for (const o of n.outputs) o.data = undefined
      if (into && out) out.data = this.inputData(n, into.name)
      return
    }
    if (n?.onExecute) {
      try {
        n.onExecute()
        if (n.boxcolor === '#f33' && (n as any)._failed) (n.boxcolor = null), ((n as any)._failed = false)
      } catch (e) {
        if (!(n as any)._failed) onError?.(n, e)
        ;(n as any)._failed = true
        n.boxcolor = '#f33'
      }
    }
  }

  clear() {
    for (const n of this.nodes) n.onRemoved?.(), (n.graph = null)
    this.nodes = []
    this.links.clear()
    this.groups = []
    this.lastId = this.lastLinkId = 0
    this.changed()
  }

  serialize() {
    return { nodes: this.nodes.map((n) => n.serialize()), links: [...this.links.values()], groups: this.groups.map((g) => ({ ...g })) }
  }

  /**
   * Make the graph match a saved state (undo / redo), changing only what differs: nodes that stay are the same live
   * objects (playing media, GPU state, open windows untouched). A node whose properties changed (file, code) reloads.
   */
  applyState(d: any, skip = new Set<string>()) {
    const want = new Map<number, any>((d.nodes ?? []).map((i: any) => [i.id, i]))
    for (const n of [...this.nodes]) if (want.get(n.id)?.type !== n.type) this.remove(n)
    this.groups = (d.groups ?? []).map((g: any) => ({ ...g, pos: toPos(g.pos), size: toPos(g.size) }))
    for (const info of d.nodes ?? []) {
      let n = this.getNodeById(info.id)
      if (!n) {
        n = createNode(info.type)
        if (!n) continue
        this.add(n, info.id)
        n.configure(info)
        continue
      }
      if (JSON.stringify(n.properties) !== JSON.stringify(info.properties ?? {})) n.configure(info)
      else {
        n.pos = toPos(info.pos)
        n.group = info.group ?? null
        n.flags = { ...(info.flags ?? {}) }
        if (info.title) n.title = info.title
        n.restoreValues?.(info, skip)
      }
    }
    const key = (l: Link) => `${l.from}:${l.out}>${l.to}:${l.in}`
    const wantLinks = new Set<string>((d.links ?? []).map(key))
    for (const l of [...this.links.values()]) if (!wantLinks.has(key(l))) this.links.delete(l.id)
    const have = new Set([...this.links.values()].map(key))
    for (const l of d.links ?? []) {
      const a = this.getNodeById(l.from), b = this.getNodeById(l.to)
      if (!have.has(key(l)) && a && b) this.connect(a, l.out, b, l.in, l.id)
    }
    this.changed()
  }

  /** Load a patch: this app's format, or a litegraph one (scenes saved before the React Flow editor). */
  configure(data: any) {
    this.clear()
    const d = isLitegraph(data) ? fromLitegraph(data) : data
    for (const g of d.groups ?? []) this.addGroup(g.title, toPos(g.pos), toPos(g.size), g.id)
    for (const info of d.nodes ?? []) {
      const n = createNode(info.type)
      if (!n) {
        console.warn(`Unknown node type in scene: ${info.type}`)
        continue
      }
      this.add(n, info.id)
      n.configure(info)
    }
    for (const l of d.links ?? []) {
      const a = this.getNodeById(l.from), b = this.getNodeById(l.to)
      if (a && b) this.connect(a, l.out, b, l.in, l.id)
    }
  }
}

export const isLitegraph = (d: any) => Array.isArray(d?.links) && d.links.some((l: any) => Array.isArray(l) || 'origin_id' in (l ?? {}))

/**
 * litegraph scenes: links are [id, fromNode, fromSlot, toNode, toSlot, type] by slot INDEX. The output is looked up by
 * index (outputs never moved); the input by which saved input holds the link id (input lists could be scrambled).
 * Groups were rectangles: a node inside one becomes its member.
 */
export function fromLitegraph(d: any) {
  const info = new Map<number, any>((d.nodes ?? []).map((n: any) => [n.id, n]))
  const links = (d.links ?? []).flatMap((raw: any) => {
    const [id, from, fromSlot, to] = Array.isArray(raw) ? raw : [raw.id, raw.origin_id, raw.origin_slot, raw.target_id]
    const out = info.get(from)?.outputs?.[fromSlot]?.name
    const inp = info.get(to)?.inputs?.find((i: any) => i.link === id)?.name
    return out && inp ? [{ id, from, out, to, in: inp }] : []
  })
  const groups = (d.groups ?? []).map((g: any, i: number) => {
    const [x, y, w, h] = toPos4(g.bounding)
    return { id: 1e6 + i, title: g.title ?? 'Group', pos: [x, y], size: [w, h] }
  })
  const nodes = (d.nodes ?? []).map((n: any) => {
    const [x, y] = toPos(n.pos)
    const g = groups.find((g) => x >= g.pos[0] && y >= g.pos[1] && x < g.pos[0] + g.size[0] && y < g.pos[1] + g.size[1])
    return { ...n, pos: g ? [x - g.pos[0], y - g.pos[1]] : [x, y], group: g?.id ?? null }
  })
  return { nodes, links, groups }
}
const toPos4 = (b: any) => [0, 1, 2, 3].map((i) => Number(b?.[i] ?? 0))
