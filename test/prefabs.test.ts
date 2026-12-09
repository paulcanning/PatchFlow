import { beforeAll, expect, it } from 'vitest'
import { Graph, GraphNode, createNode, registry } from '../src/renderer/engine/graph'
import { BUILT_IN, insertPrefab, prefabFile } from '../src/renderer/prefabs'

class Num extends GraphNode {
  static type = 'test/Num'
  constructor() {
    super()
    this.addInput('in', 'number')
    this.addOutput('out', 'number')
    this.addWidget('slider', 'v', 0.5)
  }
  onSerialize(o: any) {
    o.wv = { v: this.widgets[0].value }
  }
  onConfigure(info: any) {
    if (info.wv) this.widgets[0].value = info.wv.v
  }
}
beforeAll(() => registry.set(Num.type, Num))

/** Three chained nodes at (100, 100), (400, 100), (400, 300) in a graph; the last one is left out of the prefab. */
const scene = () => {
  const g = new Graph(), [a, b, c] = [0, 1, 2].map(() => g.add(createNode('test/Num')))
  a.pos = [100, 100], b.pos = [400, 100], c.pos = [400, 300]
  ;(b as any).widgets[0].value = 0.9
  g.connect(a, 'out', b, 'in'), g.connect(b, 'out', c, 'in')
  return { g, a, b, c }
}

it('saves the chosen nodes in one group that wraps them, keeping only their own wires and their values', () => {
  const { g, a, b } = scene()
  const f = JSON.parse(prefabFile([a, b].map((n) => ({ info: n.serialize(), x: n.pos[0], y: n.pos[1], w: 240, h: 120 })), g.links.values(), 'Pair', { w: 1920, h: 1080 }))
  expect(f.version).toBe(2)
  expect(f.graph.groups).toEqual([{ id: 1, title: 'Pair', pos: [0, 0], size: [300 + 240 + 40, 120 + 64] }])
  expect(f.graph.nodes.map((n: any) => [n.pos, n.group])).toEqual([[[20, 44], 1], [[320, 44], 1]])
  expect(f.graph.links).toHaveLength(1) // b → c dropped: c isn't in it
  expect(f.graph.nodes[1].wv.v).toBe(0.9)
})

it('inserts a prefab into a scene as a new group: the scene stays, wires and values come along, new ids', () => {
  const { g, a, b } = scene()
  const json = prefabFile([a, b].map((n) => ({ info: n.serialize(), x: n.pos[0], y: n.pos[1], w: 240, h: 120 })), g.links.values(), 'Pair', { w: 1920, h: 1080 })
  const { group, nodes } = insertPrefab(g, json, 'My pair', [1000, 50])
  expect(g.nodes).toHaveLength(5)
  expect(group).toMatchObject({ title: 'My pair', pos: [1000, 50], size: [580, 184] })
  expect(nodes.map((n) => [n.group, n.pos])).toEqual([[group.id, [20, 44]], [group.id, [320, 44]]])
  expect(nodes.map((n) => g.absPos(n))).toEqual([[1020, 94], [1320, 94]])
  expect(new Set([...g.nodes.map((n) => n.id), group.id]).size).toBe(6) // nothing shares an id
  expect([...g.links.values()].filter((l) => l.from === nodes[0].id && l.to === nodes[1].id)).toHaveLength(1)
  expect((nodes[1] as any).widgets[0].value).toBe(0.9)
  expect(g.links.size).toBe(3)
})

it('inserts any scene: its groups are flattened into the one, loose nodes placed where they were', () => {
  const json = JSON.stringify({
    version: 2,
    graph: {
      nodes: [{ id: 7, type: 'test/Num', pos: [10, 10], group: 3 }, { id: 8, type: 'test/Num', pos: [500, 0], group: null }, { id: 9, type: 'test/Nope', pos: [0, 0] }],
      links: [{ id: 1, from: 7, out: 'out', to: 8, in: 'in' }],
      groups: [{ id: 3, title: 'G', pos: [100, 100], size: [300, 200] }]
    }
  })
  const g = new Graph(), { group, nodes } = insertPrefab(g, json, 'Scene', [0, 0])
  expect(nodes).toHaveLength(2) // the unknown type is skipped
  expect(g.groups).toHaveLength(1)
  // box: group G (100,100)–(400,300) and node 8 at (500, 0) as (480, −44)–(760, 140)
  expect(group.size).toEqual([660, 344])
  expect(nodes.map((n) => n.pos)).toEqual([[10, 154], [400, 44]])
  expect(g.links.size).toBe(1)
})

it('refuses a file that is not a scene', () => {
  expect(() => insertPrefab(new Graph(), '{"hello":1}', 'x', [0, 0])).toThrow(/not a PatchFlow/)
  expect(() => insertPrefab(new Graph(), JSON.stringify({ version: 2, graph: { nodes: [] } }), 'x', [0, 0])).toThrow(/no nodes/)
})

it('the built-in prefabs are prefab files: one group round all their nodes', () => {
  for (const p of BUILT_IN) {
    const d = JSON.parse(p.json)
    expect(d.graph.groups, p.name).toHaveLength(1)
    expect(d.graph.nodes.length, p.name).toBeGreaterThan(1)
    expect(d.graph.nodes.every((n: any) => n.group === 1), p.name).toBe(true)
  }
})
