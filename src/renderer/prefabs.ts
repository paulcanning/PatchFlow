import { createNode, fromLitegraph, registry, type Graph, type GraphNode, type Group, type Link } from './engine/graph'
import speaker from './assets/prefabs/Speaker.patchflow?raw'

// Prefabs: a few nodes saved to a scene file of their own, inserted into any scene as a group. A prefab file is an
// ordinary scene (open it to edit it) whose nodes sit in one group; any scene file can be inserted the same way.

/** Shipped with the app (made in the app, saved with Save prefab…). */
export const BUILT_IN: { name: string; json: string }[] = [{ name: 'Speaker', json: speaker }]

/** A prefab file: the nodes, at their on-screen places and sizes, in one group named `name` that wraps them. */
export function prefabFile(nodes: { info: any; x: number; y: number; w: number; h: number }[], links: Iterable<Link>, name: string, res: { w: number; h: number }) {
  const x0 = Math.min(...nodes.map((n) => n.x)) - 20, y0 = Math.min(...nodes.map((n) => n.y)) - 44 // a group's padding (see Group)
  const x1 = Math.max(...nodes.map((n) => n.x + n.w)) + 20, y1 = Math.max(...nodes.map((n) => n.y + n.h)) + 20
  const ids = new Set(nodes.map((n) => n.info.id))
  return JSON.stringify({
    version: 2,
    res,
    graph: {
      nodes: nodes.map((n) => ({ ...n.info, pos: [n.x - x0, n.y - y0], group: 1 })),
      links: [...links].filter((l) => ids.has(l.from) && ids.has(l.to)), // wires to nodes left out are dropped
      groups: [{ id: 1, title: name, pos: [0, 0], size: [x1 - x0, y1 - y0] }]
    }
  })
}

/**
 * Add a scene or prefab file's nodes and wires to `graph` (keeping what's there) in a new group named `name`, its top
 * left corner at `at`. Groups inside it are flattened into the one. Returns the group and the new nodes.
 */
export function insertPrefab(graph: Graph, json: string, name: string, at: [number, number]) {
  const d = JSON.parse(json)
  if (![1, 2].includes(d?.version) || !d.graph) throw new Error('not a PatchFlow scene or prefab')
  const s = Array.isArray(d.graph.links) && d.graph.links.some((l: any) => Array.isArray(l)) ? fromLitegraph(d.graph) : d.graph
  const groups = new Map<number, any>((s.groups ?? []).map((g: any) => [g.id, g]))
  const xy = (p: any) => [Number(p?.[0] ?? 0), Number(p?.[1] ?? 0)]
  const abs = (info: any) => {
    const g = groups.get(info.group), p = xy(info.pos)
    return g ? [xy(g.pos)[0] + p[0], xy(g.pos)[1] + p[1]] : p
  }
  const known = (s.nodes ?? []).filter((n: any) => registry.has(n.type) || void console.warn(`Unknown node type in prefab: ${n.type}`))
  if (!known.length) throw new Error('it has no nodes')
  // the box round everything: its groups, and its loose nodes at a typical node size (they're measured only once drawn)
  const boxes = [
    ...[...groups.values()].filter((g) => known.some((n: any) => n.group === g.id)).map((g) => [...xy(g.pos), xy(g.pos)[0] + xy(g.size)[0], xy(g.pos)[1] + xy(g.size)[1]]),
    ...known.filter((n: any) => !groups.has(n.group)).map((n: any) => [abs(n)[0] - 20, abs(n)[1] - 44, abs(n)[0] + 260, abs(n)[1] + 140])
  ]
  const x0 = Math.min(...boxes.map((b) => b[0])), y0 = Math.min(...boxes.map((b) => b[1]))
  const g: Group = graph.addGroup(name, at, [Math.max(...boxes.map((b) => b[2])) - x0, Math.max(...boxes.map((b) => b[3])) - y0])
  const made = new Map<number, GraphNode>()
  for (const info of known) {
    const n = graph.add(createNode(info.type))
    n.configure({ ...info, pos: [abs(info)[0] - x0, abs(info)[1] - y0], group: g.id })
    made.set(info.id, n)
  }
  for (const l of s.links ?? []) made.get(l.from) && made.get(l.to) && graph.connect(made.get(l.from), l.out, made.get(l.to), l.in)
  return { group: g, nodes: [...made.values()] }
}
