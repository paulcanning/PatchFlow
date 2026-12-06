import ELK from 'elkjs/lib/elk.bundled.js'
import type { Graph } from '../engine/graph'

const elk = new ELK()

/**
 * Arrange: ELK's layered layout, left → right by signal flow, minimising wire crossings. Groups are ELK compound nodes,
 * so their members are laid out inside them and the group is sized to fit; unconnected bits are packed side by side.
 * `size(id)` gives each node's on-screen size (collapsed nodes are small).
 */
export async function arrangeGraph(graph: Graph, size: (id: string) => { width: number; height: number }) {
  const node = (id: number) => ({ id: String(id), ...size(String(id)) })
  const root = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.hierarchyHandling': 'INCLUDE_CHILDREN', // lay out across group boundaries
      'elk.spacing.nodeNode': '30',
      'elk.layered.spacing.nodeNodeBetweenLayers': '60',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.aspectRatio': '1.8' // how separate chains are packed together
    },
    children: [
      ...graph.groups.map((g) => ({
        id: `g${g.id}`,
        layoutOptions: { 'elk.padding': '[top=44,left=20,bottom=20,right=20]' },
        children: graph.nodes.filter((n) => n.group === g.id).map((n) => node(n.id))
      })),
      ...graph.nodes.filter((n) => n.group == null || !graph.groups.some((g) => g.id === n.group)).map((n) => node(n.id))
    ],
    edges: [...graph.links.values()].map((l) => ({ id: `e${l.id}`, sources: [String(l.from)], targets: [String(l.to)] }))
  }
  const out = await elk.layout(root as any)
  for (const c of out.children ?? []) {
    if (c.id.startsWith('g')) {
      const g = graph.groups.find((g) => `g${g.id}` === c.id)
      g.pos = [c.x, c.y]
      g.size = [c.width, c.height]
      for (const k of c.children ?? []) graph.getNodeById(Number(k.id)).pos = [k.x, k.y] // relative to the group, as stored
    } else graph.getNodeById(Number(c.id)).pos = [c.x, c.y]
  }
}
