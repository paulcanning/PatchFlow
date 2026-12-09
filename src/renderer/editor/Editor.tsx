import { MODEL_EXTENSIONS } from '../engine/model'
import { res } from '../engine/gl'
import { BUILT_IN, insertPrefab, prefabFile } from '../prefabs'
import {
  MiniMap,
  NodeResizer,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  SelectionMode,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type Node,
  type NodeChangeset,
  type NodeProps
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { createNode, type Graph, type GraphNode, type Group } from '../engine/graph'
import { AddMenu, fits, type MenuItem } from './AddMenu'
import './editor.css'
import { arrangeGraph } from './layout'
import { NodeView } from './NodeView'
import { Wire } from './Wire'
import { KIND_COLOUR, KIND_DASH, slotKind } from './kinds'

const EXT = { audio: ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'aif', 'aiff'], video: ['mp4', 'webm', 'mov', 'm4v', 'mkv'], image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'bmp', 'svg'], model: MODEL_EXTENSIONS, isf: ['fs', 'isf'] }
const NODE_FOR = { audio: 'audio/Audio In', video: 'sources/Video In', image: 'sources/Image', model: '3d/3D Object', isf: 'sources/ISF shader' }
const mediaKind = (path: string) => {
  const ext = path.split('.').pop()?.toLowerCase()
  return (Object.keys(EXT) as (keyof typeof EXT)[]).find((k) => EXT[k].includes(ext))
}
const nodeId = (h: string | null | undefined) => (h ?? '').slice(2) // 'i:size' / 'o:out' → slot name
/** Run after React Flow has taken in a model change (re-render + measure), e.g. to fit the new layout. */
export const settled = (fn: () => void) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(fn)), 0)

/** What the toolbar (main.ts) can ask of the editor. Filled in once the editor mounts. */
export const editorApi = {
  fit: () => {},
  zoomIn: () => {},
  zoomOut: () => {},
  zoom100: () => {},
  arrange: async () => {},
  toggleCollapse: () => {},
  /** B: bypass the selected nodes, or turn them back on if they all are. */
  toggleBypass: () => {},
  collapseLabel: () => 'Collapse all',
  group: () => {},
  ungroup: () => {},
  selectedNodes: (): GraphNode[] => [],
  /** The nodes as a prefab file (see prefabs.ts), laid out as they are on screen. */
  prefabJson: (_nodes: GraphNode[], _name: string) => '',
  /** Save the selected nodes, or the selected group's, as a prefab (asks where, in the Prefabs folder). */
  savePrefab: async () => {},
  dropFile: (_path: string, _x: number, _y: number) => {},
  // Edit menu (⌘C / ⌘V / ⌘X / ⌘D / ⌘A) when no text box has focus
  copy: () => false as boolean,
  paste: () => {},
  cut: () => {},
  duplicate: () => {},
  selectAll: () => {},
  onSelect: (_n: GraphNode | null) => {}
}

function GroupView({ data, selected }: NodeProps<any>) {
  const g: Group = data.group
  const [editing, setEditing] = useState(false)
  return (
    <div className={`av-group${selected ? ' selected' : ''}`}>
      <NodeResizer isVisible={selected} minWidth={160} minHeight={80} lineClassName="grp-line" handleClassName="grp-handle" />
      {editing ? (
        <input
          className="inline-edit nodrag"
          aria-label="Group name"
          autoFocus
          defaultValue={g.title}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
            e.stopPropagation()
          }}
          onBlur={(e) => (setEditing(false), e.currentTarget.value.trim() && (g.title = e.currentTarget.value.trim()), data.graph.changed())}
        />
      ) : (
        <div className="grp-title" title="Double-click to rename" onDoubleClick={() => setEditing(true)}>
          {g.title}
        </div>
      )}
    </div>
  )
}

const nodeTypes = { av: NodeView, group: GroupView }
const edgeTypes = { wire: Wire }

function toFlowNodes(graph: Graph, prev: Map<string, Node>): Node[] {
  const keep = (id: string) => ({ selected: prev.get(id)?.selected ?? false, measured: prev.get(id)?.measured })
  return [
    ...graph.groups.map((g) => ({
      id: `g${g.id}`,
      type: 'group',
      position: { x: g.pos[0], y: g.pos[1] },
      width: g.size[0],
      height: g.size[1],
      zIndex: -1,
      data: { group: g, graph },
      ...keep(`g${g.id}`)
    })),
    ...graph.nodes.map((n) => ({
      id: String(n.id),
      type: 'av',
      position: { x: n.pos[0], y: n.pos[1] },
      parentId: n.group != null && graph.groups.some((g) => g.id === n.group) ? `g${n.group}` : undefined,
      data: { node: n, rev: graph.version },
      ...keep(String(n.id))
    }))
  ]
}

function toFlowEdges(graph: Graph, prev: Map<string, Edge>): Edge[] {
  return [...graph.links.values()].map((l) => {
    const out = graph.getNodeById(l.from)?.outputs.find((o) => o.name === l.out) ?? { name: l.out, type: 'number' }
    const id = `l${l.id}`
    return { id, type: 'wire', source: String(l.from), target: String(l.to), sourceHandle: `o:${l.out}`, targetHandle: `i:${l.in}`, selected: prev.get(id)?.selected ?? false, data: { link: l.id, colour: KIND_COLOUR[slotKind(out, 'out')], dash: KIND_DASH[slotKind(out, 'out')], remove: () => graph.disconnect(l.id) } }
  })
}

type Menu = { x: number; y: number; accepts?: (t: string) => boolean; items?: MenuItem[]; prefabs?: MenuItem[]; onPick?: (t: string) => void }

function Flow({ graph }: { graph: Graph }) {
  const rf = useReactFlow()
  const version = useSyncExternalStore(graph.subscribe, () => graph.version)
  const [nodes, setNodes] = useState<Node[]>([])
  const [edges, setEdges] = useState<Edge[]>([])
  const [menu, setMenu] = useState<Menu | null>(null)
  const [dragging, setDragging] = useState<'new' | 'move' | null>(null) // what releasing a wire drag will do
  const reconnecting = useRef(false), reconnected = useRef(false)
  const clipboard = useRef<any>(null)

  // structural change in the model → rebuild what React Flow shows (keeping selection and measured sizes)
  useEffect(() => {
    setNodes((prev) => toFlowNodes(graph, new Map(prev.map((n) => [n.id, n]))))
    setEdges((prev) => toFlowEdges(graph, new Map(prev.map((e) => [e.id, e]))))
  }, [graph, version])

  const nodeOf = (id: string) => graph.getNodeById(Number(id))
  const groupOf = (id: string) => graph.groups.find((g) => `g${g.id}` === id)

  const onNodesChange = useCallback(
    (changes: NodeChangeset) => {
      for (const c of changes as Iterable<any>) {
        if (c.type === 'position' && c.position) {
          const n = nodeOf(c.id) ?? groupOf(c.id)
          if (n) n.pos = [c.position.x, c.position.y]
        }
        if (c.type === 'dimensions' && c.resizing && c.dimensions) {
          const g = groupOf(c.id)
          if (g) g.size = [c.dimensions.width, c.dimensions.height]
        }
      }
      setNodes((nds) => changes.applyTo(nds))
    },
    [graph]
  )
  const onEdgesChange = useCallback((changes: EdgeChangeset) => setEdges((eds) => changes.applyTo(eds)), [])

  const canConnect = (c: Connection | Edge) => graph.canConnect(nodeOf(c.source), nodeId(c.sourceHandle), nodeOf(c.target), nodeId(c.targetHandle))
  const connect = (c: Connection | Edge) => graph.connect(nodeOf(c.source), nodeId(c.sourceHandle), nodeOf(c.target), nodeId(c.targetHandle))

  /** New node from the menu at a screen point; if it came from a dropped wire, plug it in. */
  const addAt = (type: string, x: number, y: number, wire?: { node: string; handle: string; fromOutput: boolean; slotType: string }) => {
    const n = createNode(type)
    if (!n) return
    const p = rf.screenToFlowPosition({ x, y })
    n.pos = [p.x, p.y]
    graph.add(n)
    if (wire) {
      const other = nodeOf(wire.node)
      if (wire.fromOutput) {
        const inp = n.inputs.find((s) => s.type === wire.slotType)
        if (inp) graph.connect(other, nodeId(wire.handle), n, inp.name)
      } else {
        const out = n.outputs.find((s) => s.type === wire.slotType)
        if (out) graph.connect(n, out.name, other, nodeId(wire.handle))
      }
    }
    setMenu(null)
  }

  const selected = () => rf.getNodes().filter((n) => n.selected)
  const selectedAV = () => selected().map((n) => nodeOf(n.id)).filter(Boolean)

  const copy = () => {
    const ns = selectedAV()
    if (!ns.length) return false
    const ids = new Set(ns.map((n) => n.id))
    clipboard.current = { nodes: ns.map((n) => ({ ...n.serialize(), pos: graph.absPos(n), group: null })), links: [...graph.links.values()].filter((l) => ids.has(l.from) && ids.has(l.to)) }
    return true
  }
  const paste = () => {
    const c = clipboard.current
    if (!c) return
    const map = new Map<number, GraphNode>()
    for (const info of c.nodes) {
      const n = createNode(info.type)
      if (!n) continue
      graph.add(n)
      n.configure({ ...info, pos: [info.pos[0] + 40, info.pos[1] + 40] })
      map.set(info.id, n)
    }
    for (const l of c.links) map.get(l.from) && map.get(l.to) && graph.connect(map.get(l.from), l.out, map.get(l.to), l.in)
    c.nodes = c.nodes.map((info) => ({ ...info, pos: [info.pos[0] + 40, info.pos[1] + 40] })) // next paste steps further
    const fresh = new Set([...map.values()].map((n) => String(n.id)))
    requestAnimationFrame(() => setNodes((nds) => nds.map((n) => ({ ...n, selected: fresh.has(n.id) }))))
  }

  /** A prefab (or any scene file) added at a screen point as a group, selected; one undo step. */
  const insert = (json: string, name: string, x: number, y: number) => {
    try {
      const p = rf.screenToFlowPosition({ x, y })
      const { group } = insertPrefab(graph, json, name, [p.x, p.y])
      requestAnimationFrame(() => setNodes((nds) => nds.map((n) => ({ ...n, selected: n.id === `g${group.id}` }))))
    } catch (e) {
      alert(`Couldn't insert "${name}": ${e?.message ?? e}`)
    }
  }
  const prefabMenu = async (x: number, y: number) => {
    const mine = await window.av.prefabList().catch(() => [])
    const items: MenuItem[] = [
      ...BUILT_IN.map((b) => ({ label: b.name, run: () => insert(b.json, b.name, x, y) })),
      ...mine.map((m) => ({ label: m.name, run: () => void window.av.readScene(m.path).then((r) => (r ? insert(r.json, m.name, x, y) : alert(`Couldn't read "${m.name}"`))) })),
      { label: 'Show prefabs folder…', run: () => window.av.prefabReveal() }
    ]
    setMenu((m) => (m && m.x === x && m.y === y && !m.accepts ? { ...m, prefabs: items } : m))
  }

  // ---- toolbar API
  const sizeOf = (id: string) => {
    const n = rf.getNode(id)
    return { width: n?.measured?.width ?? 240, height: n?.measured?.height ?? 120 }
  }
  Object.assign(editorApi, {
    fit: () => rf.fitView({ padding: '40px', duration: 200 }),
    zoomIn: () => rf.zoomIn({ duration: 150 }),
    zoomOut: () => rf.zoomOut({ duration: 150 }),
    zoom100: () => rf.zoomTo(1, { duration: 150 }),
    arrange: async () => {
      // ELK needs real node sizes: wait (up to ~1 s) until the editor has measured every node, e.g. just after loading
      for (let i = 0; i < 60 && !rf.getNodes().every((n) => n.measured?.width); i++) await new Promise((r) => requestAnimationFrame(r))
      await arrangeGraph(graph, sizeOf) // undo (⌘Z) puts it back
      graph.changed()
      settled(() => editorApi.fit())
    },
    toggleCollapse: () => {
      const t = selectedAV().length ? selectedAV() : graph.nodes
      const collapse = !t.every((n) => n.flags.collapsed)
      for (const n of t) n.flags.collapsed = collapse
      graph.changed()
    },
    toggleBypass: () => {
      const t = selectedAV().filter((n) => n.outputs.length)
      if (!t.length) return
      const off = !t.every((n) => n.flags.bypass)
      for (const n of t) n.flags.bypass = off
      graph.changed()
    },
    collapseLabel: () => {
      const sel = selectedAV(), t = sel.length ? sel : graph.nodes
      return `${t.length && t.every((n) => n.flags.collapsed) ? 'Expand' : 'Collapse'} ${sel.length ? 'selected' : 'all'}`
    },
    group: () => {
      const ns = selectedAV().filter((n) => n.group == null)
      if (!ns.length) return
      const box = ns.map((n) => ({ p: graph.absPos(n), s: sizeOf(String(n.id)) }))
      const x0 = Math.min(...box.map((b) => b.p[0])) - 20, y0 = Math.min(...box.map((b) => b.p[1])) - 44
      const x1 = Math.max(...box.map((b) => b.p[0] + b.s.width)) + 20, y1 = Math.max(...box.map((b) => b.p[1] + b.s.height)) + 20
      const g = graph.addGroup('Group', [x0, y0], [x1 - x0, y1 - y0])
      for (const n of ns) (n.pos = [graph.absPos(n)[0] - x0, graph.absPos(n)[1] - y0]), (n.group = g.id)
      graph.changed()
    },
    ungroup: () => {
      for (const n of selected()) {
        const g = groupOf(n.id) ?? graph.groups.find((g) => g.id === nodeOf(n.id)?.group)
        if (g) graph.removeGroup(g)
      }
    },
    selectedNodes: selectedAV,
    prefabJson: (ns: GraphNode[], name: string) =>
      prefabFile(ns.map((n) => ({ info: n.serialize(), x: graph.absPos(n)[0], y: graph.absPos(n)[1], w: sizeOf(String(n.id)).width, h: sizeOf(String(n.id)).height })), graph.links.values(), name, { ...res }),
    savePrefab: async () => {
      const groups = selected().map((n) => groupOf(n.id)).filter(Boolean)
      const ns = [...new Set([...selectedAV(), ...graph.nodes.filter((n) => groups.some((g) => g.id === n.group))])]
      if (!ns.length) return alert('Select the nodes (or the group) to save as a prefab first.')
      const name = groups.length === 1 ? groups[0].title : 'Prefab'
      await window.av.prefabSave(editorApi.prefabJson(ns, name), name)
    },
    copy,
    paste,
    cut: () => copy() && selectedAV().forEach((n) => graph.remove(n)),
    duplicate: () => copy() && paste(),
    selectAll: () => setNodes((nds) => nds.map((n) => ({ ...n, selected: true }))),
    dropFile: (path: string, x: number, y: number) => {
      // onto a node that takes files: load it there; onto empty canvas: a new node of the right kind
      const el = document.elementFromPoint(x, y)?.closest('.react-flow__node') as HTMLElement | null
      const target: any = el && nodeOf(el.dataset.id)
      const load = (kind: keyof typeof NODE_FOR) => {
        const svgOnCurve = target?.type === 'sources/Curve' && /\.svg$/i.test(path) // an SVG dropped on a Curve: trace it
        if (target?.loadFile && (NODE_FOR[kind] === target.type || (kind === 'video' && target.type === 'audio/Audio In') || svgOnCurve)) return target.loadFile(path)
        const n: any = createNode(NODE_FOR[kind])
        const p = rf.screenToFlowPosition({ x, y })
        n.pos = [p.x, p.y]
        graph.add(n)
        n.loadFile(path)
      }
      // a scene or prefab file: its nodes join this scene, as a group (opening a scene is File ▸ Open)
      if (/\.(patchflow|avscene)$/i.test(path))
        return void window.av.readScene(path).then((r) => (r ? insert(r.json, path.split(/[\\/]/).pop().replace(/\.\w+$/, ''), x, y) : alert(`Couldn't read ${path}`)))
      const kind = mediaKind(path)
      if (kind) return load(kind)
      // no extension we know: a folder of images is an image sequence
      void window.av.listImages(path).then((l) => (l?.length ? load('image') : console.warn(`Not a media file or image folder: ${path}`)))
    }
  })

  return (
    <>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        reconnectRadius={14}
        onConnectStart={() => setDragging(reconnecting.current ? 'move' : 'new')} // React Flow reports a wire move as a connect too
        forceColorMode="dark"
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        isValidConnection={canConnect}
        onConnect={connect}
        onNodesDelete={(ns) => ns.forEach((n) => (nodeOf(n.id) ? graph.remove(nodeOf(n.id)) : groupOf(n.id) && graph.removeGroup(groupOf(n.id))))}
        onEdgesDelete={(es) => es.forEach((e) => graph.disconnect(e.data.link as number))}
        edgesReconnectable
        onReconnectStart={() => ((reconnecting.current = true), (reconnected.current = false), setDragging('move'))}
        onReconnect={(old, c) => {
          reconnected.current = true
          if (!canConnect(c as Connection)) return
          graph.disconnect(old.data.link as number)
          connect(c as Connection)
        }}
        onReconnectEnd={(_e, edge) => {
          if (!reconnected.current) graph.disconnect(edge.data.link as number) // dragged a wire off into space: unplug it
          reconnecting.current = false
          setDragging(null)
        }}
        onConnectEnd={(e, s: any) => {
          setDragging(null)
          if (reconnecting.current || s.isValid || !s.fromNode || !s.fromHandle) return
          const fromOutput = s.fromHandle.type === 'source', node = nodeOf(s.fromNode.id)
          const slotType = (fromOutput ? node.outputs : node.inputs).find((x) => x.name === nodeId(s.fromHandle.id))?.type
          const { clientX: x, clientY: y } = 'changedTouches' in e ? e.changedTouches[0] : e
          setMenu({ x, y, accepts: (t) => fits(t, slotType, fromOutput), onPick: (t) => addAt(t, x, y, { node: s.fromNode.id, handle: s.fromHandle.id, fromOutput, slotType }) })
        }}
        onPaneContextMenu={(e) => (e.preventDefault(), setMenu({ x: e.clientX, y: e.clientY, onPick: (t) => addAt(t, e.clientX, e.clientY) }), void prefabMenu(e.clientX, e.clientY))}
        onNodeContextMenu={(e, n) => {
          e.preventDefault()
          const node = nodeOf(n.id), g = groupOf(n.id)
          const items: MenuItem[] = node
            ? [
                { label: node.flags.collapsed ? 'Expand' : 'Collapse', run: () => ((node.flags.collapsed = !node.flags.collapsed), graph.changed()) },
                ...(node.outputs.length ? [{ label: node.flags.bypass ? 'Turn back on  B' : 'Bypass  B', run: () => ((node.flags.bypass = !node.flags.bypass), graph.changed()) }] : []),
                { label: 'Duplicate  ⌘D', run: () => (setNodes((nds) => nds.map((x) => ({ ...x, selected: x.id === n.id }))), requestAnimationFrame(() => copy() && paste())) },
                ...(node.group != null ? [{ label: 'Remove from group', run: () => ((node.pos = graph.absPos(node)), (node.group = null), graph.changed()) }] : []),
                { label: 'Delete', run: () => graph.remove(node) }
              ]
            : [
                { label: 'Ungroup (keep nodes)', run: () => graph.removeGroup(g) },
                { label: 'Delete group and its nodes', run: () => (graph.nodes.filter((x) => x.group === g.id).forEach((x) => graph.remove(x)), graph.removeGroup(g)) }
              ]
          setMenu({ x: e.clientX, y: e.clientY, items })
        }}
        onNodeDragStop={(_e, _n, dragged) => {
          // dropping a node onto a group joins it; dragging it out leaves
          let moved = false
          for (const d of dragged) {
            const node = nodeOf(d.id)
            if (!node) continue
            const abs = graph.absPos(node), s = sizeOf(d.id), cx = abs[0] + s.width / 2, cy = abs[1] + s.height / 2
            const g = graph.groups.find((g) => cx > g.pos[0] && cy > g.pos[1] && cx < g.pos[0] + g.size[0] && cy < g.pos[1] + g.size[1])
            if ((g?.id ?? null) === node.group) continue
            node.pos = g ? [abs[0] - g.pos[0], abs[1] - g.pos[1]] : abs
            node.group = g?.id ?? null
            moved = true
          }
          if (moved) graph.changed()
        }}
        onSelectionChange={({ nodes: sel }) => {
          const last = [...sel].reverse().find((n) => n.type === 'av')
          editorApi.onSelect(last ? nodeOf(last.id) : null)
        }}
        deleteKeyCode={['Backspace', 'Delete']}
        multiSelectionKeyCode={['Meta', 'Shift']}
        selectionOnDrag // drag on empty canvas = box-select (touching nodes count)
        selectionMode={SelectionMode.Partial}
        panOnDrag={[1]} // pan: middle-drag, Space-drag, or two-finger scroll
        panOnScroll
        zoomOnPinch
        minZoom={0.05}
        maxZoom={2}
        fitView
        proOptions={{ hideAttribution: true }}
      >
        <MiniMap pannable zoomable nodeColor={(n) => (n.type === 'group' ? '#2a3448' : '#555')} maskColor="rgba(0,0,0,0.6)" style={{ background: '#1b1b1b' }} />
      </ReactFlow>
      {menu && <AddMenu {...menu} onClose={() => setMenu(null)} />}
      {dragging && (
        <div className="drag-hint" role="status">
          {dragging === 'new' ? 'Drop on an input to connect · in empty space to add a node there' : 'Drop on another input to move this wire · in empty space to unplug it'}
        </div>
      )}
    </>
  )
}

export function mountEditor(el: HTMLElement, graph: Graph) {
  createRoot(el).render(
    <ReactFlowProvider>
      <Flow graph={graph} />
    </ReactFlowProvider>
  )
}
