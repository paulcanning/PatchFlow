import { beforeAll, describe, expect, it } from 'vitest'
import { Graph, GraphNode, createNode, fromLitegraph, registry } from '../src/renderer/engine/graph'

class Src extends GraphNode {
  static type = 'test/Src'
  constructor() {
    super()
    this.addOutput('out', 'number')
    this.addOutput('img', 'texture')
    this.addWidget('slider', 'v', 0.5)
  }
  onExecute() {
    this.setOutputData(0, this.widgets[0].value)
  }
  onSerialize(o: any) {
    o.wv = { v: this.widgets[0].value }
  }
  onConfigure(info: any) {
    if (info.wv) this.widgets[0].value = info.wv.v
  }
  restoreValues(info: any) {
    if (info.wv) this.widgets[0].value = info.wv.v
  }
}
class Add extends GraphNode {
  static type = 'test/Add'
  constructor() {
    super()
    this.addInput('a', 'number')
    this.addInput('b', 'number')
    this.addOutput('sum', 'number')
  }
  onExecute() {
    this.setOutputData(0, (this.getInputDataByName('a') ?? 0) + (this.getInputDataByName('b') ?? 0))
  }
}
beforeAll(() => [Src, Add].forEach((C) => registry.set(C.type, C)))

const make = () => {
  const g = new Graph()
  const s = g.add(createNode('test/Src')), x = g.add(createNode('test/Add')), y = g.add(createNode('test/Add'))
  return { g, s, x, y }
}

describe('Graph', () => {
  it('runs upstream first, whatever order nodes were added in', () => {
    const g = new Graph()
    const y = g.add(createNode('test/Add')), x = g.add(createNode('test/Add')), s = g.add(createNode('test/Src'))
    g.connect(s, 'out', x, 'a')
    g.connect(x, 'sum', y, 'a')
    g.connect(s, 'out', y, 'b')
    g.step()
    expect(y.getOutputData(0)).toBe(1) // (0.5) + 0.5, only right if x ran before y
  })

  it('refuses wrong types, self-wires and loops; one wire per input', () => {
    const { g, s, x, y } = make()
    expect(g.connect(s, 'img', x, 'a')).toBeNull() // texture → number
    expect(g.connect(x, 'sum', x, 'a')).toBeNull()
    g.connect(x, 'sum', y, 'a')
    expect(g.connect(y, 'sum', x, 'b')).toBeNull() // would loop
    g.connect(s, 'out', y, 'a') // replaces x → y.a
    expect([...g.links.values()].filter((l) => l.to === y.id && l.in === 'a')).toHaveLength(1)
    expect([...g.links.values()][0].from).toBe(s.id)
  })

  it('a node that throws is marked, the rest still run', () => {
    const { g, s, x } = make()
    g.connect(s, 'out', x, 'a')
    s.onExecute = () => {
      throw new Error('boom')
    }
    const errs: string[] = []
    g.step((n) => errs.push(n.type))
    expect(errs).toEqual(['test/Src'])
    expect(s.boxcolor).toBe('#f33')
    expect(x.getOutputData(0)).toBe(0)
  })

  it('save → load keeps nodes, wires (by name), values, groups', () => {
    const { g, s, x } = make()
    g.connect(s, 'out', x, 'b')
    s.widgets[0].value = 0.25
    const grp = g.addGroup('Audio', [100, 100], [400, 300])
    x.group = grp.id
    x.pos = [20, 30]
    const g2 = new Graph()
    g2.configure(JSON.parse(JSON.stringify(g.serialize())))
    expect(g2.nodes).toHaveLength(3)
    expect([...g2.links.values()][0]).toMatchObject({ from: s.id, out: 'out', to: x.id, in: 'b' })
    expect(g2.getNodeById(s.id).widgets[0].value).toBe(0.25)
    expect(g2.absPos(g2.getNodeById(x.id))).toEqual([120, 130])
  })
})

describe('litegraph scenes', () => {
  // as saved before the React Flow editor: slot-index links, a scrambled input list (the old duplicate-inputs bug),
  // Float32Array-style positions and a group rectangle
  const lg = {
    nodes: [
      { id: 1, type: 'test/Src', pos: { 0: 10, 1: 20 }, outputs: [{ name: 'out', links: [7] }, { name: 'img' }], wv: { v: 0.9 } },
      { id: 2, type: 'test/Add', pos: { 0: 250, 1: 60 }, inputs: [{ name: 'b', link: null }, { name: 'a', link: null }, { name: 'a', link: 7 }] }
    ],
    links: [[7, 1, 0, 2, 2, 'number']],
    groups: [{ title: 'FX', bounding: [200, 0, 300, 200] }]
  }

  it('wires by the input that held the link, not its index', () => {
    expect(fromLitegraph(lg).links).toEqual([{ id: 7, from: 1, out: 'out', to: 2, in: 'a' }])
  })

  it('loads into a working graph with the group membership', () => {
    const g = new Graph()
    g.configure(lg)
    g.step()
    const add = g.getNodeById(2)
    expect(add.getOutputData(0)).toBeCloseTo(0.9)
    expect(g.groups).toHaveLength(1)
    expect(add.group).toBe(g.groups[0].id)
    expect(g.absPos(add)).toEqual([250, 60])
    expect(g.getNodeById(1).group).toBeNull()
  })
})

describe('applyState (undo / redo)', () => {
  it('restores values, positions, wires and nodes, keeping nodes that stay as the same live objects', () => {
    const { g, s, x, y } = make()
    g.connect(s, 'out', x, 'a')
    const before = JSON.parse(JSON.stringify(g.serialize()))
    // edit: move, change a value, rewire, delete a node, add one
    s.pos = [500, 500]
    s.widgets[0].value = 0.9
    g.disconnect([...g.links.values()][0].id)
    g.connect(s, 'out', y, 'b')
    g.remove(x)
    const extra = g.add(createNode('test/Add'))
    g.applyState(before)
    expect(g.getNodeById(s.id)).toBe(s) // same object: nothing restarted
    expect(s.pos).toEqual([0, 0])
    expect(s.widgets[0].value).toBe(0.5)
    expect(g.nodes.includes(extra)).toBe(false)
    const xx = g.getNodeById(x.id)
    expect(xx?.type).toBe('test/Add') // the deleted node is back, same id
    expect([...g.links.values()].map((l) => `${l.from}.${l.out}>${l.to}.${l.in}`)).toEqual([`${s.id}.out>${x.id}.a`])
    g.step()
    expect(xx.getOutputData(0)).toBe(0.5)
  })
})

describe('step with what is shown: only what is seen runs', () => {
  const runs: string[] = []
  class Pic extends GraphNode {
    static type = 'test/Pic'
    constructor() {
      super()
      this.addOutput('img', 'texture')
    }
    onExecute() {
      runs.push(this.title)
      this.setOutputData(0, this.title)
    }
  }
  class Deck extends GraphNode {
    static type = 'test/Deck'
    constructor() {
      super()
      this.addInput('select', 'number')
      this.addInput('a', 'texture')
      this.addInput('b', 'texture')
      this.addOutput('img', 'texture')
    }
    idleInputs() {
      return [(this.getInputDataByName('select') ?? 0) > 0.5 ? 'a' : 'b']
    }
    onExecute() {
      this.setOutputData(0, this.getInputDataByName((this.getInputDataByName('select') ?? 0) > 0.5 ? 'b' : 'a'))
    }
  }
  class Out extends GraphNode {
    static type = 'test/Out'
    seen: any
    constructor() {
      super()
      this.addInput('in', 'texture')
    }
    onExecute() {
      this.seen = this.getInputDataByName('in')
    }
  }
  it('runs the deck in play and not the hidden one, follows select the same frame, and runs a previewed loose node', () => {
    const g = new Graph()
    const sel = g.add(new Src()) as Src, deck = g.add(new Deck()), out = g.add(new Out()) as Out
    const [a, b, loose] = ['A', 'B', 'loose'].map((t) => Object.assign(g.add(new Pic()), { title: t }))
    g.connect(sel, 'out', deck, 'select')
    g.connect(a, 'img', deck, 'a')
    g.connect(b, 'img', deck, 'b')
    g.connect(deck, 'img', out, 'in')
    sel.widgets[0].value = 0
    runs.length = 0
    g.step(undefined, [null])
    expect(runs).toEqual(['A'])
    expect(out.seen).toBe('A')
    sel.widgets[0].value = 1 // a cut: B runs this very frame, A rests
    runs.length = 0
    g.step(undefined, [null])
    expect(runs).toEqual(['B'])
    expect(out.seen).toBe('B')
    runs.length = 0
    g.step(undefined, [loose])
    expect(runs.sort()).toEqual(['B', 'loose'])
    runs.length = 0
    g.step() // no list: everything, as before
    expect(runs.sort()).toEqual(['A', 'B', 'loose'])
  })
})

describe('bypass', () => {
  class Fx extends GraphNode {
    static type = 'test/Fx'
    runs = 0
    constructor() {
      super()
      this.addInput('amount', 'number')
      this.addInput('src', 'texture')
      this.addOutput('level', 'number')
      this.addOutput('out', 'texture')
    }
    onExecute() {
      this.runs++
      this.setOutputData(0, 1)
      this.setOutputData(1, 'fx')
    }
  }
  class Sink extends GraphNode {
    static type = 'test/Sink'
    runs = 0
    constructor() {
      super()
      this.addInput('src', 'texture')
    }
    onExecute() {
      this.runs++
    }
  }
  it('passes the first picture input straight through, without running the node, and saves with the scene', () => {
    const g = new Graph(), s = g.add(new Src()), fx = g.add(new Fx()) as Fx, sink = g.add(new Sink()) as Sink
    s.setOutputData(1, 'pic')
    g.connect(s, 'img', fx, 'src')
    g.connect(fx, 'out', sink, 'src')
    fx.flags.bypass = true
    sink.flags.bypass = true // nothing to pass on: a node without outputs ignores it
    for (const shown of [undefined, [fx]]) {
      g.step(undefined, shown)
      expect(fx.runs).toBe(0)
      expect(fx.getOutputData(1)).toBe('pic')
      expect(fx.getOutputData(0)).toBeUndefined()
    }
    expect(sink.runs).toBe(2)
    expect(g.serialize().nodes.find((n: any) => n.id === fx.id).flags.bypass).toBe(true)
    fx.flags.bypass = false
    g.step()
    expect(fx.getOutputData(1)).toBe('fx')
  })
})
